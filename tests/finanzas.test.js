// Correr con: node --test tests/finanzas.test.js
const test = require('node:test'), eq = require('node:assert').deepStrictEqual;
const F = require('../finanzas.js'), C = require('../core.js');
const mv = (type, amount, date = '2026-12-10', group) => ({ type, amount, date, group, cat: 'c1' });
const B = { income: 1000000, nec: 62.5, aho: 18.75, gus: 18.75 };

test('formato de pesos argentinos', () => {
  eq([1200000, 0, 999, 5000, -1500, 1234.5].map(F.money), ['$1.200.000', '$0', '$999', '$5.000', '-$1.500', '$1.234,50']);
  eq(['1.200.000', '1200000', '$ 1.200.000,50', '5000'].map(C.parseMoney), [1200000, 1200000, 1200000.5, 5000]);
});
test('disponible = ingresos - gastos - aportes + retiros', () => {
  const r = F.monthSummary([mv('ingreso', 1000), mv('gasto', 300, undefined, 'nec'), mv('gasto', 100, undefined, 'gus'), mv('aporte', 200), mv('retiro', 50)], '2026-12');
  eq(r.disponible, 450); eq(r.gastos, 400); eq(r.ahorro, 150); eq(r.grupos, { nec: 300, aho: 150, gus: 100 });
});
test('un aporte al ahorro no cuenta como gasto', () => { const r = F.monthSummary([mv('ingreso', 1000), mv('aporte', 200)], '2026-12'); eq(r.gastos, 0); eq(r.disponible, 800); });
test('cada mes cuenta solo sus movimientos', () => { eq(F.monthSummary([mv('gasto', 10, '2026-11-30', 'nec'), mv('gasto', 20, '2026-12-01', 'nec'), mv('gasto', 40, '2026-12-31', 'nec'), mv('gasto', 80, '2027-01-01', 'nec')], '2026-12').gastos, 60); });
test('los centavos dan exactos', () => { eq(F.monthSummary([mv('ingreso', 0.3), mv('gasto', 0.1, undefined, 'nec'), mv('gasto', 0.2, undefined, 'gus')], '2026-12').disponible, 0); });
test('mes vacío da cero', () => eq(F.monthSummary([], '2026-12').disponible, 0));
test('los porcentajes deben sumar 100', () => {
  eq(F.budgetError(B), ''); eq(F.budgetError({ ...B, nec: 33.33, aho: 33.33, gus: 33.34 }), '');
  for (const bad of [{ gus: 18 }, { nec: NaN }, { nec: 120, aho: -20, gus: 0 }, { income: 0 }]) eq(F.budgetError({ ...B, ...bad }) !== '', true);
  eq(F.parsePct('62,5'), 62.5);
});
test('montos por grupo, y las partes suman el ingreso', () => {
  eq(F.budgetAmounts(B), { nec: 625000, aho: 187500, gus: 187500 });
  const p = F.budgetAmounts({ income: 1000001.01, nec: 33.33, aho: 33.33, gus: 33.34 }); eq(Math.round((p.nec + p.aho + p.gus) * 100), 100000101);
});
test('cambiar el presupuesto no altera meses anteriores', () => {
  let b = F.setBudget({}, '2026-10', B, '2026-10'); b = F.setBudget(b, '2026-12', { ...B, income: 2 }, '2026-12');
  eq(['2026-09', '2026-10', '2026-11', '2026-12', '2027-03'].map(m => F.budgetFor(b, m)?.income), [undefined, 1000000, 1000000, 2, 2]);
});
test('corregir un mes pasado cambia solo ese mes', () => {
  let b = F.setBudget({}, '2026-10', B, '2026-10'); b = F.setBudget(b, '2026-11', { ...B, income: 5 }, '2027-01');
  eq(['2026-10', '2026-11', '2026-12', '2027-01'].map(m => F.budgetFor(b, m).income), [1000000, 5, 1000000, 1000000]);
});
test('cambiar el grupo de una categoría respeta los meses anteriores', () => eq(F.regroup([mv('gasto', 1, '2026-11-30', 'gus'), mv('gasto', 1, '2026-12-01', 'gus')], 'c1', 'nec', '2026-12').map(m => m.group), ['gus', 'nec']));
test('pagar el resumen no es un gasto', () => { for (const t of ['tarjeta', 'Resumen Visa', 'pago de la tarjeta', 'Mastercard']) eq(F.isCardPayment(t), true); for (const t of ['tarjeta SUBE', 'súper', 'alquiler', 'visado']) eq(F.isCardPayment(t), false); });
test('detecta números de tarjeta o CBU', () => { eq(F.hasAccountNumber('4509 1234 5678 9012'), true); eq(F.hasAccountNumber('cuota 3 de 12, 150.000'), false); });
test('carga rápida', () => {
  const q = t => { const r = C.parseQuick(t, '2026-12-30'); return [r.kind, r.type, r.amount, r.title, r.date]; };
  eq(q('gasté 12.500 en súper'), ['move', 'gasto', 12500, 'súper', '2026-12-30']); eq(q('gasté 3000 en taxi ayer'), ['move', 'gasto', 3000, 'taxi', '2026-12-29']);
  eq(q('cobré 500.000'), ['move', 'ingreso', 500000, '', '2026-12-30']); eq(q('ahorré 50000'), ['move', 'aporte', 50000, '', '2026-12-30']);
});
test('la migración conserva gastos, cumpleaños y vencimientos', () => {
  const old = { v: 1, events: [], expenses: [{ id: 'a', title: 'Súper', amount: 100, cat: 'Comida', date: '2026-12-01' }], dues: [{ id: 'v', title: 'Luz', cat: 'Casa' }], dates: [{ id: 'd', title: 'Mamá', kind: 'cumple', date: '1970-05-02', before: 1 }, { id: 'e', title: 'DNI', kind: 'tramite', date: '2027-02-01', before: 30 }] };
  const n = F.migrate(old); eq([n.moves.length, n.moves[0].group, n.moves[0].note, n.dues[0].cat, n.v], [1, 'nec', 'Súper', 'cat-casa', 2]);
  eq(n.events.map(e => [e.title, e.repeat, e.remind]), [['Cumple de Mamá', 'yearly', 1440], ['DNI', 'none', 43200]]); eq(F.migrate(n), n);
  const at = new Date(2027, 0, 2, 9, 5).getTime(); eq(C.dueReminders({ ...n, tasks: [], profile: { summary: '09:00' }, notified: {} }, at).map(r => r.title), ['DNI']);
});
test('una vez por mes: se anota solo, una sola vez, en cada mes', () => {
  const cats = [{ id: 'fac', group: 'nec' }], fx = [{ id: 'f', type: 'gasto', amount: 100, cat: 'fac', pay: 'Débito', note: '', last: '2026-11' }];
  const r = F.addFixed(fx, [], cats, '2027-01'); eq(r.moves.map(m => [m.date, m.amount, m.group]), [['2026-12-01', 100, 'nec'], ['2027-01-01', 100, 'nec']]); eq(r.fixed[0].last, '2027-01');
  eq(F.addFixed(r.fixed, r.moves, cats, '2027-01'), null); eq(F.addFixed(r.fixed, [], cats, '2027-01'), null); // borrado a mano: no vuelve
  const c = F.changeFixed(r.fixed, r.moves, 'f', '2027-01', { type: 'gasto', amount: 150, cat: 'fac', group: 'nec', pay: '', note: '' }); eq(c.moves.map(m => m.amount), [100, 150]);
  eq(F.addFixed(c.fixed, c.moves, cats, '2027-02').moves.at(-1).amount, 150);
  const S = { events: [], tasks: [], dues: [], moves: r.moves, fixed: r.fixed, cats: [{ id: 'fac', name: 'Facultad' }], notified: {}, profile: { summary: '09:00' } };
  eq(C.dueReminders(S, new Date(2027, 0, 1, 9, 1).getTime()).map(x => x.title), ['Hoy se paga: Facultad']); eq(C.dueReminders(S, new Date(2027, 0, 2, 9, 1).getTime()), []);
});
test('la versión de sw.js está al día (si falla: node version.js)', () => { const v = require('../version.js'); eq(v.current, v.version); });
