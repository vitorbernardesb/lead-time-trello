// ==========================================================================
//  Entrada/saida do browser: download de arquivos e carga sob demanda de libs.
// ==========================================================================

// Espera antes de liberar a URL temporária do arquivo (o download já começou).
var OBJECT_URL_REVOKE_DELAY_MS = 1000;
// Qualidade da imagem WEBP exportada (0–1): nítida e bem menor que PNG.
var WEBP_QUALITY = 0.92;

export function downloadCSV(filename, rows) {
  var csv = rows.map(function(row) {
    return row.map(function(cell) {
      // {raw: '...'} pula o escape de fórmula (usado pelo =HYPERLINK intencional)
      var isRaw = cell && typeof cell === 'object' && cell.raw !== undefined;
      var s = String(isRaw ? cell.raw : (cell === null || cell === undefined ? '' : cell));
      // anti formula-injection (OWASP): célula iniciando com = + - @ TAB ou CR vira texto no Excel
      if (!isRaw && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
      if (s.indexOf(';') !== -1 || s.indexOf('"') !== -1 || s.indexOf('\n') !== -1 || s.indexOf('\r') !== -1) {
        s = '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    }).join(';');
  }).join('\r\n');
  var bom = '﻿';
  var blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

// ─── CARREGAMENTO PREGUIÇOSO DE LIBS (on-demand) ─
// Carregadas só ao clicar em exportar → zero impacto na renderização em tempo real.
// Hash de integridade (SRI) de cada biblioteca externa: o navegador recusa o
// arquivo se o conteúdo servido pelo CDN não for exatamente este.
// Ao trocar a versão de uma lib, o hash TEM de ser recalculado.
var CDN_LIBS = {
  xlsx:        { name: 'XLSX',        src: 'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js',   global: 'XLSX',        integrity: 'sha384-OUW9euuUyxyHcAhTqbhI+Iyb8LMssXt/cpz0yXhs9UWG2/R/uaWdakx/4cfww7Vb' },
  html2canvas: { name: 'html2canvas', src: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js', global: 'html2canvas', integrity: 'sha384-ZZ1pncU3bQe8y31yfZdMFdSpttDoPmOZg2wguVK9almUodir1PghgT0eY7Mrty8H' },
  jspdf:       { name: 'jsPDF',       src: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',         global: 'jspdf',       integrity: 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk' }
};

function loadCdnLib(lib, cb) {
  if (window[lib.global]) return cb();
  var s = document.createElement('script');
  s.src = lib.src;
  s.integrity = lib.integrity;
  s.crossOrigin = 'anonymous';
  s.onload = function() { cb(); };
  // mensagem amigável (sem URL), igual à que o relatório do board já mostrava
  s.onerror = function() { cb(new Error('Falha ao carregar biblioteca ' + lib.name + '.')); };
  document.head.appendChild(s);
}
export function loadXLSXLib(cb)     { loadCdnLib(CDN_LIBS.xlsx, cb); }
export function loadHtml2Canvas(cb) { loadCdnLib(CDN_LIBS.html2canvas, cb); }
export function loadJsPDF(cb)       { loadCdnLib(CDN_LIBS.jspdf, cb); }

// ─── FEEDBACK DE LOADING NOS BOTÕES (reutilizável) ─
export function setBtnLoading(btn, on) {
  if (!btn) return;
  if (on) {
    btn.disabled = true;
    btn.dataset.label = btn.textContent;
    btn.textContent = '⏳ Exportando…';
  } else {
    btn.disabled = false;
    if (btn.dataset.label) btn.textContent = btn.dataset.label;
  }
}

export function downloadCanvas(canvas, base) {
  // WEBP: menor que PNG e nítido como ele; se o browser não codificar WEBP, cai p/ PNG.
  canvas.toBlob(function(blob) {
    if (blob && blob.type === 'image/webp') { triggerDownload(blob, base + '.webp'); return; }
    canvas.toBlob(function(png) { if (png) triggerDownload(png, base + '.png'); }, 'image/png');
  }, 'image/webp', WEBP_QUALITY);
}
export function triggerDownload(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(function() { URL.revokeObjectURL(url); }, OBJECT_URL_REVOKE_DELAY_MS);
}
