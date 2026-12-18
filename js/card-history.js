// ==========================================================================
//  Tempo do card por etapa (verso do card) — cálculo puro, sem DOM.
//
//  Regras de exibição do verso (diferentes do dashboard, de propósito):
//    dias corridos = dias inteiros (arredonda para baixo)
//    horas corridas / horas úteis = MINUTOS (exibidos como HH:MM)
// ==========================================================================

import { countBusinessDays, businessMinutes } from './core-time.js';

var MS_PER_DAY = 86400000;
var MS_PER_MINUTE = 60000;

// Um segmento por passagem do card numa etapa. `now` fecha a etapa atual
// (sem leftAt); quem chama passa new Date().
export function computeSegments(stages, now) {
  var segments = [];
  for (var i = 0; i < stages.length; i++) {
    var s = stages[i];
    var end = s.leftAt || now;
    var ms = end.getTime() - s.enteredAt.getTime();
    segments.push({
      name: s.name,
      current: !s.leftAt,
      businessDays: countBusinessDays(s.enteredAt, end),
      elapsedDays: Math.floor(ms / MS_PER_DAY),
      workingHours: businessMinutes(s.enteredAt, end),
      elapsedHours: Math.round(ms / MS_PER_MINUTE)
    });
  }
  return segments;
}

// Soma as passagens repetidas pela mesma etapa (uma linha por etapa, na ordem
// da primeira passagem). Se alguma passagem é a atual, a linha fica "atual".
export function mergeByStage(segments) {
  var merged = [];
  var indexMap = {};
  for (var i = 0; i < segments.length; i++) {
    var seg = segments[i];
    if (indexMap.hasOwnProperty(seg.name)) {
      var existing = merged[indexMap[seg.name]];
      existing.businessDays += seg.businessDays;
      existing.elapsedDays += seg.elapsedDays;
      existing.workingHours += seg.workingHours;
      existing.elapsedHours += seg.elapsedHours;
      if (seg.current) existing.current = true;
    } else {
      indexMap[seg.name] = merged.length;
      merged.push({
        name: seg.name,
        current: seg.current,
        businessDays: seg.businessDays,
        elapsedDays: seg.elapsedDays,
        workingHours: seg.workingHours,
        elapsedHours: seg.elapsedHours
      });
    }
  }
  return merged;
}

// Lead time total = soma de todas as passagens.
export function computeTotals(segments) {
  var totals = { businessDays: 0, elapsedDays: 0, workingHours: 0, elapsedHours: 0 };
  for (var i = 0; i < segments.length; i++) {
    totals.businessDays += segments[i].businessDays;
    totals.elapsedDays += segments[i].elapsedDays;
    totals.workingHours += segments[i].workingHours;
    totals.elapsedHours += segments[i].elapsedHours;
  }
  return totals;
}
