// ==========================================================================
//  Formatacao para exibicao (pt-BR) e escape de HTML.
// ==========================================================================

import { round1 } from './core-util.js';

// Escapa os 5 caracteres que podem encerrar uma tag ou um atributo HTML.
// A versão anterior (textContent -> innerHTML) NÃO escapava aspas: um nome de
// card com " saía de dentro de title="..." e criava atributos novos (XSS).
var HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtmlChar(ch) { return HTML_ESCAPES[ch]; }
export function escHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, escapeHtmlChar);
}

export function fmtDateTime(d) {
  d = new Date(d);
  function p(n){ return String(n).padStart(2,'0'); }
  return p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes());
}

export function fmtDateBR(d) {
  d = new Date(d);
  function p(n){ return String(n).padStart(2,'0'); }
  return p(d.getDate())+'/'+p(d.getMonth()+1)+'/'+d.getFullYear();
}

export function fmtHoras(h) { return String(h).replace('.', ',') + 'h'; }
export function fmtDias(d)  { return String(d).replace('.', ',') + ' d.u.'; }
export function fmtPct(p)   { return String(round1(p)).replace('.', ',') + '%'; }
