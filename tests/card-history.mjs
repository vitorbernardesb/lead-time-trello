// Teste do cálculo do verso do card (js/card-history.js + businessMinutes).
// Dias/horas úteis dependem do fuso local: fixamos São Paulo (UTC-3, sem horário
// de verão desde 2019) ANTES de criar qualquer data. Funciona com import estático
// porque nenhum dos módulos importados cria datas ao carregar — se isso mudar,
// trocar para import dinâmico depois desta linha.
process.env.TZ = 'America/Sao_Paulo';

import assert from 'node:assert/strict';
import { businessMinutes, countBusinessDays } from '../js/core-time.js';
import { computeSegments, mergeByStage, computeTotals } from '../js/card-history.js';

// 19/06/2026 é sexta; 22/06/2026 é segunda. Horários em UTC (= local + 3h).
const FRI_16H = new Date('2026-06-19T19:00:00Z');
const MON_07H = new Date('2026-06-22T10:00:00Z');
const MON_10H = new Date('2026-06-22T13:00:00Z');
const MON_11H = new Date('2026-06-22T14:00:00Z');
const MON_12H = new Date('2026-06-22T15:00:00Z');
const WED_20H = new Date('2026-06-24T23:00:00Z');

// Atravessa o fim de semana: sex 16h–18h (120) + seg 9h–10h (60).
assert.equal(businessMinutes(FRI_16H, MON_10H), 180);
// Início antes das 9h e fim depois das 18h: 3 dias completos de 9h.
assert.equal(businessMinutes(MON_07H, WED_20H), 3 * 9 * 60);
// to <= from → 0.
assert.equal(businessMinutes(MON_10H, FRI_16H), 0);
assert.equal(businessMinutes(MON_10H, MON_10H), 0);
assert.equal(countBusinessDays(FRI_16H, MON_10H), 1);

// Timeline: A (sex 16h → seg 10h), B (seg 10h → 11h), A de novo (aberta).
const stages = [
  { name: 'A', enteredAt: FRI_16H, leftAt: MON_10H },
  { name: 'B', enteredAt: MON_10H, leftAt: MON_11H },
  { name: 'A', enteredAt: MON_11H, leftAt: null }
];
const segments = computeSegments(stages, MON_12H);
assert.deepEqual(segments, [
  { name: 'A', current: false, businessDays: 1, elapsedDays: 2, workingHours: 180, elapsedHours: 66 * 60 },
  { name: 'B', current: false, businessDays: 0, elapsedDays: 0, workingHours: 60, elapsedHours: 60 },
  { name: 'A', current: true, businessDays: 0, elapsedDays: 0, workingHours: 60, elapsedHours: 60 }
]);
// A etapa repetida funde numa linha (ordem da 1ª passagem) e fica "atual".
assert.deepEqual(mergeByStage(segments), [
  { name: 'A', current: true, businessDays: 1, elapsedDays: 2, workingHours: 240, elapsedHours: 66 * 60 + 60 },
  { name: 'B', current: false, businessDays: 0, elapsedDays: 0, workingHours: 60, elapsedHours: 60 }
]);
assert.deepEqual(computeTotals(segments), { businessDays: 1, elapsedDays: 2, workingHours: 300, elapsedHours: 66 * 60 + 120 });
// mergeByStage não altera os segmentos recebidos.
assert.equal(segments[0].workingHours, 180);

console.log('card-history: OK');
