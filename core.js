// Lógica sin pantalla: fechas, repeticiones, carga rápida y recordatorios.
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (s, n) => { const d = D(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, lastDay(d))); return iso(d); };
const lastDay = d => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
const diff = (a, b) => Math.round((D(a) - D(b)) / 864e5);
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const monday = s => addDays(s, -((D(s).getDay() + 6) % 7));
const at = (s, t) => { const d = D(s), [h, m] = t.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime(); };
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// ¿Empieza una repetición de x el día d?
function startsOn(x, d) {
  if (d < x.date || (x.until && d > x.until) || (x.skip || []).includes(d)) return false;
  if (d === x.date) return true;
  const a = D(x.date), b = D(d), n = diff(d, x.date), dayOk = b.getDate() === Math.min(a.getDate(), lastDay(b));
  switch (x.repeat) {
    case 'daily': return true;
    case 'weekdays': return b.getDay() > 0 && b.getDay() < 6;
    case 'custom': return (x.days || []).includes(b.getDay());
    case 'weekly': return n % 7 === 0;
    case 'biweekly': return n % 14 === 0;
    case 'monthly': return dayOk;
    case 'yearly': return dayOk && a.getMonth() === b.getMonth();
  }
  return false;
}
// Devuelve el día en que empezó la ocurrencia que cubre d (sirve para eventos de varios días) o null.
function occursOn(x, d) {
  const span = x.allDay && x.endDate ? Math.min(365, Math.max(0, diff(x.endDate, x.date))) : 0;
  if (d < x.date || (!span && x.repeat === 'none' && d !== x.date)) return null;
  for (let k = 0; k <= span; k++) { const s = addDays(d, -k); if (s < x.date) break; if (startsOn(x, s)) return s; }
  return null;
}
function nextDate(x, after) {
  for (let i = 1; i <= 800; i++) { const d = addDays(after, i); if (startsOn({ ...x, skip: [] }, d)) return d; }
  return null;
}

// Entiende frases como "parcial de Economía el jueves 18hs".
function parseQuick(text, now = today()) {
  let raw = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const r = { kind: 'task', title: '', date: null, start: null, end: null, repeat: 'none' };
  const take = re => { const m = flat(raw).match(re); if (m) raw = (raw.slice(0, m.index) + ' ' + raw.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); return m; };
  let m = take(/^(gaste|pague|cobre|ahorre)\s+\$?\s*(\d[\d.]*(?:,\d+)?)(?=\s|$)\s*(?:pesos\b\s*)?/);
  if (m) {
    const ayer = take(/(?:^|\s)ayer$/); take(/^(?:en|de|por|para)\s+/);
    return { ...r, kind: 'move', type: { cobre: 'ingreso', ahorre: 'aporte' }[m[1]] || 'gasto', amount: parseMoney(m[2]), title: raw, date: ayer ? addDays(now, -1) : now };
  }
  const forced = take(/^(tarea|evento|nota):?\s+/)?.[1];
  if (forced === 'nota') return { ...r, kind: 'note', title: raw };

  const part = (h, p) => p && /tarde|noche/.test(p) && h < 12 ? h + 12 : h;
  const P = '(?:\\s+de la (manana|tarde|noche))?', H = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:hs?\\b|horas?\\b)?';
  const ok = (h, mi) => h < 24 && mi < 60;
  const span = flat(raw).match(new RegExp(`(?:^|\\s)(?:de |desde las )?(?:las )?${H}\\s*(?:a|hasta|-)\\s*(?:las )?${H}${P}(?=\\s|$)`));
  if (span && !/\/$/.test(span[0]) && (/\bde |desde|hs?\b|:|horas/.test(span[0]))) {
    const a = part(+span[1], span[5]), b = part(+span[3], span[5]), am = +(span[2] || 0), bm = +(span[4] || 0);
    if (ok(a, am) && ok(b, bm) && b * 60 + bm > a * 60 + am) {
      r.start = hhmm(a * 60 + am); r.end = hhmm(b * 60 + bm);
      raw = (raw.slice(0, span.index) + ' ' + raw.slice(span.index + span[0].length)).trim();
    }
  }
  if (!r.start) {
    for (const re of [`(?:^|\\s)a las? ${H}${P}(?=\\s|$|,)`, `(?:^|\\s)(\\d{1,2}):(\\d{2})\\s*(?:hs?\\b)?${P}(?=\\s|$|,)`, `(?:^|\\s)(\\d{1,2})()\\s*(?:hs?|horas)${P}(?=\\s|$|,)`]) {
      const t = flat(raw).match(new RegExp(re));
      if (t && ok(part(+t[1], t[3]), +(t[2] || 0))) { r.start = hhmm(part(+t[1], t[3]) * 60 + +(t[2] || 0)); take(new RegExp(re)); break; }
    }
  }
  if (!r.start && take(/(?:^|\s)al mediodia\b/)) r.start = '12:00';

  const names = DAYS.map(flat).join('|'), wd = n => DAYS.map(flat).indexOf(n);
  const next = n => addDays(now, ((n - D(now).getDay() + 6) % 7) + 1);
  if (m = take(new RegExp(`(?:^|\\s)(?:todos los|cada)\\s+(${names})s?\\b`))) { r.repeat = 'weekly'; r.date = D(now).getDay() === wd(m[1]) ? now : next(wd(m[1])); }
  else if (take(/(?:^|\s)(?:todos los dias|cada dia)\b/)) { r.repeat = 'daily'; r.date = now; }
  else if (take(/(?:^|\s)(?:todos los meses|cada mes)\b/)) { r.repeat = 'monthly'; r.date = now; }
  if (take(/(?:^|\s)pasado manana\b/)) r.date = addDays(now, 2);
  else if (take(/(?:^|\s)manana\b/)) r.date = addDays(now, 1);
  else if (take(/(?:^|\s)hoy\b/)) r.date = now;
  else if (m = take(/(?:^|\s)(?:en|dentro de) (\d{1,3}) (dia|semana|mes)(?:e?s)?\b/)) r.date = m[2] === 'mes' ? addMonths(now, +m[1]) : addDays(now, m[1] * (m[2] === 'semana' ? 7 : 1));
  else if (r.repeat !== 'weekly' && (m = take(new RegExp(`(?:^|\\s)(?:el |este |para el |proximo |el proximo )?(${names})(?: que viene| proximo)?\\b(?! \\d)`)))) r.date = next(wd(m[1]));
  const valid = (y, mo, d) => mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(y, mo, 0).getDate();
  const setDate = (d, mo, y) => {
    const Y = D(now).getFullYear(); y = y ? (+y < 100 ? 2000 + +y : +y) : null;
    if (!valid(y || 2028, mo, d)) return;
    let s = `${y || Y}-${pad(mo)}-${pad(d)}`; if (!y && s < now) s = `${Y + 1}-${pad(mo)}-${pad(d)}`;
    r.date = iso(D(s));
  };
  const lead = `(?:^|\\s)(?:el |para el )?(?:(?:${names}) )?`;
  if (m = take(new RegExp(`${lead}(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?(?=\\s|$|,)`))) setDate(+m[1], +m[2], m[3]);
  else if (m = take(new RegExp(`${lead}(\\d{1,2}) de (${MONTHS.join('|')})(?: del? (\\d{4}))?\\b`))) setDate(+m[1], MONTHS.indexOf(m[2]) + 1, m[3]);

  r.title = raw.replace(/\s+(el|para el|a|de|para)$/i, '').replace(/^[,.\s]+|[,.\s]+$/g, '');
  if (r.title) r.title = r.title[0].toUpperCase() + r.title.slice(1);
  if (r.start && !r.date) r.date = now;
  r.kind = forced === 'tarea' ? 'task' : r.start || forced === 'evento' ? 'event' : 'task';
  if (r.kind === 'event' && !r.date) r.date = now;
  return r;
}
// "12.500,50" → 12500.5   "12.5" → 12.5   "12.500" → 12500
function parseMoney(s) {
  s = String(s).replace(/[^\d.,]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Math.round((parseFloat(s) || 0) * 100) / 100;
}

// Avisos que corresponden ahora. Cada uno tiene una clave para no repetirse.
function dueReminders(S, now = Date.now()) {
  const out = [], t0 = iso(new Date(now)), wake = S.profile?.summary || '09:00', done = S.notified || {};
  const push = (key, when, limit, title, body) => { if (when <= now && now <= limit && !done[key]) out.push({ key, title, body }); };
  const lead = m => m === 0 ? 'Ahora' : m < 60 ? `En ${m} minutos` : m < 1440 ? `En ${m / 60} h` : m === 1440 ? 'Mañana' : `En ${m / 1440} días`;
  for (let i = 0; i <= 31; i++) {
    const d = addDays(t0, i);
    for (const e of S.events) {
      if (e.remind < 0 || !startsOn(e, d)) continue;
      const start = at(d, e.allDay ? wake : e.start);
      push(`e:${e.id}:${d}:${e.start}`, start - e.remind * 6e4, e.allDay ? at(d, '23:59') : start + 18e5, e.title,
        `${e.allDay ? (i ? lead(i * 1440) : 'Hoy') : `${i ? DAYS[D(d).getDay()] + ' ' : ''}${e.start}`}${e.place ? ' · ' + e.place : ''}`);
    }
    for (const t of S.tasks) {
      if (t.done || t.remind < 0 || t.date !== d) continue;
      const start = at(d, t.time || wake);
      push(`t:${t.id}:${d}:${t.time || ''}`, start - t.remind * 6e4, at(d, '23:59'), t.title, `Tarea para ${i ? DAYS[D(d).getDay()] : 'hoy'}${t.time ? ' a las ' + t.time : ''}`);
    }
    if (i < 2) for (const v of S.dues) if (v.date === d)
      push(`v:${v.id}:${d}:${i}`, at(t0, wake), at(t0, '23:59'), `Vence ${v.title}`, i ? 'Mañana' : 'Hoy');
  }
  const m = t0.slice(0, 7); // gastos de una vez por mes: aviso el día 1
  for (const x of S.moves || []) if (x.type === 'gasto' && x.date === m + '-01' && (S.fixed || []).some(f => f.id === x.fixed))
    push(`f:${x.fixed}:${m}`, at(m + '-01', wake), at(m + '-01', '23:59'), `Hoy se paga: ${x.note || S.cats.find(c => c.id === x.cat)?.name || 'gasto mensual'}`, 'Ya está anotado en Finanzas.');
  return out;
}
if (typeof module !== 'undefined') module.exports = { parseQuick, parseMoney, startsOn, occursOn, nextDate, addMonths, addDays, dueReminders, iso, D };
