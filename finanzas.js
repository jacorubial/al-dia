// Cálculos de Finanzas, sin pantalla. Se suma en centavos para que las cuentas den exactas.
const GROUPS = { nec: 'Necesidades', aho: 'Ahorro', gus: 'Gustos' };
const PAYS = ['Efectivo', 'Débito', 'Crédito', 'Transferencia', 'Billetera virtual'];
const INCOMES = ['Sueldo', 'Familia', 'Trabajo extra', 'Otros ingresos'];
const defaultCats = () => [['Facultad', 'nec'], ['Comida', 'nec'], ['Transporte', 'nec'], ['Casa', 'nec'], ['Salud', 'nec'], ['Salidas', 'gus'], ['Ropa', 'gus'], ['Suscripciones', 'gus'], ['Otros', 'gus']]
  .map(([name, group]) => ({ id: 'cat-' + name.toLowerCase(), name, group }));
const cents = n => Math.round(Number(n || 0) * 100);

// 1200000 → "$1.200.000"   -1500.5 → "-$1.500,50"
function money(n) {
  const c = cents(n), a = Math.abs(c), dec = a % 100;
  return (c < 0 ? '-' : '') + '$' + String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+$)/g, '.') + (dec ? ',' + String(dec).padStart(2, '0') : '');
}
const parsePct = s => { const n = parseFloat(String(s).replace('%', '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const pctText = n => String(Math.round(n * 100) / 100).replace('.', ',');

// Movimientos: ingreso, gasto, aporte (al ahorro) y retiro (del ahorro).
function monthSummary(moves, month) {
  const t = { ingreso: 0, gasto: 0, aporte: 0, retiro: 0 }, g = { nec: 0, gus: 0 };
  for (const m of moves) {
    if (!m.date.startsWith(month + '-') || !(m.type in t)) continue;
    const c = cents(m.amount); t[m.type] += c;
    if (m.type === 'gasto') g[m.group === 'nec' ? 'nec' : 'gus'] += c;
  }
  return { ingresos: t.ingreso / 100, gastos: t.gasto / 100, aportes: t.aporte / 100, retiros: t.retiro / 100, ahorro: (t.aporte - t.retiro) / 100,
    disponible: (t.ingreso - t.gasto - t.aporte + t.retiro) / 100, grupos: { nec: g.nec / 100, aho: (t.aporte - t.retiro) / 100, gus: g.gus / 100 } };
}

// Presupuesto {income, nec, aho, gus}: los porcentajes tienen que sumar 100.
function budgetError(b) {
  if (!(b.income > 0)) return 'Poné un ingreso mayor a cero.';
  const p = [b.nec, b.aho, b.gus];
  if (p.some(x => !Number.isFinite(x) || x < 0 || x > 100)) return 'Los porcentajes tienen que estar entre 0 y 100.';
  const sum = p.reduce((s, x) => s + Math.round(x * 100), 0);
  return sum === 10000 ? '' : `Los porcentajes suman ${pctText(sum / 100)}%. Tienen que sumar 100%.`;
}
// Lo que sobra del redondeo va a Gustos, así las tres partes suman justo el ingreso.
function budgetAmounts(b) {
  const t = cents(b.income), nec = Math.round(t * b.nec / 100), aho = Math.round(t * b.aho / 100);
  return { nec: nec / 100, aho: aho / 100, gus: (t - nec - aho) / 100 };
}
const nextMonth = m => { const [y, n] = m.split('-').map(Number); return n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, '0')}`; };
// Cada mes usa su presupuesto o hereda el último anterior.
function budgetFor(budgets, month) { const k = Object.keys(budgets).filter(x => x <= month).sort().pop(); return k ? budgets[k] : null; }
// Un cambio vale desde ese mes en adelante. Si el mes ya pasó, vale solo para ese mes.
function setBudget(budgets, month, b, current) {
  const out = { ...budgets }, nx = nextMonth(month);
  if (month < current && !(nx in out)) out[nx] = budgetFor(budgets, nx);
  out[month] = { ...b };
  return out;
}
// Cambiar una categoría de grupo afecta desde el mes actual; los meses anteriores quedan igual.
const regroup = (moves, catId, group, current) => moves.map(m => m.type === 'gasto' && m.cat === catId && m.date.slice(0, 7) >= current ? { ...m, group } : m);

// Movimientos de una vez por mes. `last` es el último mes ya anotado: si se borra uno, no vuelve a aparecer.
function addFixed(fixed, moves, cats, current) {
  const add = [], out = fixed.map(f => {
    let m = f.last;
    while (m < current) { m = nextMonth(m); add.push({ id: `${f.id}-${m}`, fixed: f.id, type: f.type, amount: f.amount, cat: f.cat, group: f.type === 'gasto' ? cats.find(c => c.id === f.cat)?.group || 'nec' : '', date: m + '-01', pay: f.pay, note: f.note }); }
    return m === f.last ? f : { ...f, last: m };
  });
  return add.length ? { fixed: out, moves: [...moves, ...add] } : null;
}
// Cambia el monto (u otro dato) desde un mes en adelante, sin tocar los anteriores.
function changeFixed(fixed, moves, id, from, v) {
  return { fixed: fixed.map(f => f.id === id ? { ...f, type: v.type, amount: v.amount, cat: v.cat, pay: v.pay, note: v.note } : f),
    moves: moves.map(m => m.fixed === id && m.date.slice(0, 7) >= from ? { ...m, type: v.type, amount: v.amount, cat: v.cat, group: v.group, pay: v.pay, note: v.note } : m) };
}

// Pagar el resumen no es un gasto: las compras ya se cargaron una por una.
const isCardPayment = t => /^(pago |pagar )?(de |del )?(el |la )?(resumen|tarjeta|visa|mastercard|master|amex)(?! sube)\b/i.test(t.trim());
// Números largos que parecen de tarjeta, CBU o CVU.
const hasAccountNumber = t => /(?:\d[ .-]?){13,}/.test(t || '');

// Pasa los datos de la versión anterior (gastos, cumpleaños y trámites) a la nueva, sin perder nada.
function migrate(S) {
  if ((S.v || 1) >= 2) return S;
  const cats = S.cats?.length ? S.cats : defaultCats(), byName = n => cats.find(c => c.name === n) || cats.find(c => c.name === 'Otros') || cats[0];
  const { dates = [], expenses = [], ...rest } = S;
  const moves = expenses.map(e => { const c = byName(e.cat); return { id: e.id, type: 'gasto', amount: e.amount, cat: c.id, group: c.group, date: e.date, pay: '', note: e.title || '' }; });
  const events = dates.filter(d => !d.done).map(d => ({ id: d.id, title: d.kind === 'cumple' && !/cumple/i.test(d.title) ? 'Cumple de ' + d.title : d.title, date: d.date, allDay: true, endDate: null, start: '09:00', end: '10:00', repeat: d.kind === 'cumple' ? 'yearly' : 'none', until: '', remind: (d.before || 0) * 1440, area: '', skip: [] }));
  return { ...rest, v: 2, cats, budgets: S.budgets || {}, moves: [...(S.moves || []), ...moves], events: [...(S.events || []), ...events], dues: (S.dues || []).map(v => ({ ...v, cat: byName(v.cat).id })) };
}
if (typeof module !== 'undefined') module.exports = { money, parsePct, pctText, monthSummary, budgetError, budgetAmounts, budgetFor, setBudget, regroup, addFixed, changeFixed, isCardPayment, hasAccountNumber, migrate, defaultCats, nextMonth };
