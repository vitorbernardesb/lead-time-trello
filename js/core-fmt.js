// ==========================================================================
//  Formatacao para exibicao (pt-BR) e escape de HTML.
// ==========================================================================

import { round1, pad2 } from './core-util.js';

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
  return pad2(d.getDate())+'/'+pad2(d.getMonth()+1)+'/'+d.getFullYear()+' '+pad2(d.getHours())+':'+pad2(d.getMinutes());
}

export function fmtDateBR(d) {
  d = new Date(d);
  return pad2(d.getDate())+'/'+pad2(d.getMonth()+1)+'/'+d.getFullYear();
}

// Separador decimal brasileiro: 4.5 -> "4,5".
export function decimalComma(x) { return String(x).replace('.', ','); }

export function fmtHoras(h) { return decimalComma(h) + 'h'; }
export function fmtDias(d)  { return decimalComma(d) + ' d.u.'; }
export function fmtPct(p)   { return decimalComma(round1(p)) + '%'; }
