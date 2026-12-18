// ==========================================================================
//  Cliente da REST API do Trello — o ÚNICO lugar que chama fetch na API.
//
//  Cada iframe do Power-Up tem sua própria instância (o Trello cria um iframe
//  por tela), então cada tela cria a sua fila. As três POLÍTICAS abaixo são
//  as que já existiam em cada tela, copiadas sem mudança de comportamento:
//    createConnectorFetcher  → index.html (badges, relatório, automações)
//    createDashboardFetcher  → dashboard.html
//    fetchJsonWithRetry      → card-section.html (verso do card, sem fila)
//  Limites oficiais: 100 req/10 s por token, 300 por key
//  (developer.atlassian.com/cloud/trello/guides/rest-api/rate-limits/).
//  6 req/s = 60/10 s fica abaixo do limite por token.
// ==========================================================================

import { apiUrl } from './trello-api.js';

var DEFAULT_CONCURRENCY = 4;          // requisições simultâneas em voo
var DEFAULT_RATE_PER_SEC = 6;         // NOVOS disparos por janela de 1 s
var RATE_WINDOW_MS = 1000;
var RESCHEDULE_DELAY_MS = 120;        // nova tentativa de drenar quando o orçamento do segundo acabou
var BACKOFF_BASE_MS = 1000;           // 1ª espera = 2 s (base × 2^tentativa)
var BACKOFF_MAX_MS = 8000;

// Espera exponencial com teto: tentativa 1 → 2 s, 2 → 4 s, 3 → 8 s.
export function exponentialBackoff(attempt) {
  return Math.min(BACKOFF_BASE_MS * Math.pow(2, attempt), BACKOFF_MAX_MS);
}

// ── Fila com teto de concorrência E de velocidade (proativa) ──
// O teto de concorrência sozinho não limita a VELOCIDADE de disparo: com
// muitos cards a fila drenava rápido demais e estourava o limite do Trello
// antes do primeiro 429 voltar. Por isso há também um orçamento por segundo.
//
// opts.execute(item, outcome): faz a requisição do item e termina com UMA de:
//   outcome.succeed(valor) · outcome.fail(erro) · outcome.retry(esperaMs)
// opts.isBlocked(): se true, a fila não dispara e rejeita tudo o que espera
//   com opts.blockedError() (usado pelo "token morto" do index.html).
export function createRequestQueue(opts) {
  var concurrency = opts.concurrency || DEFAULT_CONCURRENCY;
  var ratePerSec = opts.ratePerSecond || DEFAULT_RATE_PER_SEC;
  var queue = [];
  var running = 0;
  var dispatchTimes = [];             // disparos dentro da janela de 1 s corrente
  var drainScheduled = false;

  function withinRateBudget() {
    var now = Date.now();
    while (dispatchTimes.length && now - dispatchTimes[0] >= RATE_WINDOW_MS) dispatchTimes.shift();
    return dispatchTimes.length < ratePerSec;
  }
  function scheduleDrain() {
    if (drainScheduled) return;
    drainScheduled = true;
    setTimeout(function() { drainScheduled = false; drain(); }, RESCHEDULE_DELAY_MS);
  }
  function rejectAllWaiting(err) {
    while (queue.length > 0) queue.shift().reject(err);
  }
  function controlFor(item) {
    return {
      succeed: function(value) { running--; item.resolve(value); drain(); },
      fail: function(err) { running--; item.reject(err); drain(); },
      // devolve o item para a FRENTE da fila depois da espera
      retry: function(delay) {
        running--;
        setTimeout(function() { queue.unshift(item); drain(); }, delay);
      }
    };
  }
  function drain() {
    if (opts.isBlocked && opts.isBlocked()) { rejectAllWaiting(opts.blockedError()); return; }
    while (queue.length > 0 && running < concurrency) {
      if (!withinRateBudget()) { scheduleDrain(); return; }
      dispatchTimes.push(Date.now());
      running++;
      var item = queue.shift();
      opts.execute(item, controlFor(item));
    }
  }
  return {
    enqueue: function(payload) {
      return new Promise(function(resolve, reject) {
        payload.resolve = resolve; payload.reject = reject; payload.attempt = 0;
        queue.push(payload);
        drain();
      });
    },
    drain: drain,
    rejectAllWaiting: rejectAllWaiting
  };
}

// ── Política do index.html (badges, relatório, automações) ──
// Devolve a Response crua (quem chama confere r.ok). Repete só 429 e erro de
// rede (3×). 5xx volta como Response. 401 marca o token como "morto" por 60 s:
// rejeita o pedido e tudo o que espera com TOKEN_EXPIRED (evita uma rajada
// de 401 com um token revogado).
var CONNECTOR_MAX_RETRIES = 3;
var DEAD_TOKEN_COOLDOWN_MS = 60000;

export function createConnectorFetcher() {
  var tokenDead = false;
  function tokenExpiredError() { return new Error('TOKEN_EXPIRED'); }
  var q = createRequestQueue({
    isBlocked: function() { return tokenDead; },
    blockedError: tokenExpiredError,
    execute: function(item, outcome) {
      fetch(item.url, item.opts)
        .then(function(resp) {
          if (resp.status === 429 && item.attempt < CONNECTOR_MAX_RETRIES) {
            item.attempt++;
            var backoff = exponentialBackoff(item.attempt);
            console.warn('[API] 429 rate limited, retry', item.attempt, 'in', backoff + 'ms');
            outcome.retry(backoff);
            return;
          }
          if (resp.status === 401) {
            console.error('[API] 401 Unauthorized — token expirado ou revogado');
            tokenDead = true;
            setTimeout(function() { tokenDead = false; }, DEAD_TOKEN_COOLDOWN_MS);
            outcome.fail(tokenExpiredError());   // drain() vê o token morto e esvazia a fila
            return;
          }
          outcome.succeed(resp);
        })
        .catch(function(err) {
          if (item.attempt < CONNECTOR_MAX_RETRIES) {
            item.attempt++;
            var backoff = exponentialBackoff(item.attempt);
            console.warn('[API] Network error, retry', item.attempt, ':', err.message || String(err));
            outcome.retry(backoff);
          } else {
            console.error('[API] Failed after', CONNECTOR_MAX_RETRIES, 'retries:', err.message || String(err));
            outcome.fail(err);
          }
        });
    }
  });
  return function queuedFetch(url, opts) { return q.enqueue({ url: url, opts: opts }); };
}

// ── Política do dashboard.html ──
// Recebe o caminho relativo (/boards/...) e devolve o JSON. Timeout de 20 s.
// Repete 2× em 429, 5xx, erro de rede/timeout, outros 4xx e corpo com
// {error}. 401 rejeita só aquele pedido com 401_UNAUTHORIZED.
var DASHBOARD_MAX_RETRIES = 2;
var DASHBOARD_TIMEOUT_MS = 20000;
var ERROR_BODY_RETRY_STEP_MS = 1500;  // corpo com {error}: espera 1,5 s × tentativa

export function createDashboardFetcher() {
  var q = createRequestQueue({
    execute: function(item, outcome) {
      fetch(apiUrl(item.url, item.token), { signal: AbortSignal.timeout(DASHBOARD_TIMEOUT_MS) })
        .then(function(r) {
          if (r.status === 401) {
            console.error('[DASHBOARD] 401 Unauthorized — token expirado, url:', item.url.substring(0, 60));
            outcome.fail(new Error('401_UNAUTHORIZED'));
            return;
          }
          if ((r.status === 429 || r.status >= 500) && item.attempt < DASHBOARD_MAX_RETRIES) {
            item.attempt++;
            var backoff = exponentialBackoff(item.attempt);
            console.warn('[DASHBOARD] ' + r.status + ' retry', item.attempt, 'in', backoff + 'ms');
            outcome.retry(backoff);
            return;
          }
          if (!r.ok) throw new Error('Trello HTTP ' + r.status);
          return r.json().then(function(data) {
            if (data && data.error && item.attempt < DASHBOARD_MAX_RETRIES) {
              item.attempt++;
              outcome.retry(ERROR_BODY_RETRY_STEP_MS * item.attempt);
              return;
            }
            outcome.succeed(data);
          });
        })
        .catch(function(err) {
          if (err && err.message === '401_UNAUTHORIZED') { outcome.fail(err); return; }
          if (item.attempt < DASHBOARD_MAX_RETRIES) {
            item.attempt++;
            var backoff = exponentialBackoff(item.attempt);
            console.warn('[DASHBOARD] Network error, retry', item.attempt, ':', err.message || String(err));
            outcome.retry(backoff);
          } else {
            outcome.fail(err);
          }
        });
    }
  });
  return function fetchWithRetry(url, token) { return q.enqueue({ url: url, token: token }); };
}

// ── Política do verso do card (sem fila: 1 pedido por abertura do card) ──
// Repete qualquer erro (inclusive 4xx) até `retries` vezes, dobrando a espera;
// 401 lança TOKEN_EXPIRED sem repetir.
export function fetchJsonWithRetry(url, retries, delay) {
  return fetch(url).then(function(r) {
    if (r.status === 401) {
      throw new Error('TOKEN_EXPIRED');
    }
    if ((r.status === 429 || r.status >= 500) && retries > 0) {
      return new Promise(function(resolve) {
        setTimeout(function() {
          resolve(fetchJsonWithRetry(url, retries - 1, delay * 2));
        }, delay);
      });
    }
    if (!r.ok) throw new Error('API ' + r.status);
    return r.json();
  }).catch(function(err) {
    if (err && err.message === 'TOKEN_EXPIRED') throw err;
    if (retries > 0) {
      return new Promise(function(resolve) {
        setTimeout(function() {
          resolve(fetchJsonWithRetry(url, retries - 1, delay * 2));
        }, delay);
      });
    }
    throw err;
  });
}
