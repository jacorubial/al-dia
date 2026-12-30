'use strict';
// ---------- Datos ----------
const KEY = 'aldia-datos', DRAFT = 'aldia-bienvenida';
const COLORS = ['#0d7680', '#1f5fd0', '#c4314b', '#b8500a', '#2f7d3a', '#8a3b8f', '#4a5560'];
const EMPTY = () => ({ v: 2, profile: null, events: [], tasks: [], projects: [], notes: [], dues: [], moves: [], fixed: [], cats: defaultCats(), budgets: {}, lastPay: 'Débito', notified: {},
  templates: [
    { id: 'tpl1', name: 'Preparar una clase', steps: '7 Definir tema y objetivo\n5 Armar la presentación\n3 Preparar la actividad\n1 Repasar y juntar materiales\n0 Dar la clase' },
    { id: 'tpl2', name: 'Organizar un modelo', steps: '45 Definir fecha y lugar\n35 Armar el equipo y repartir roles\n28 Abrir inscripciones\n14 Preparar guías y materiales\n7 Confirmar asistentes\n1 Repaso general con el equipo\n0 Día del modelo' }] });
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
// Trae los datos guardados y, si son de una versión anterior, los convierte dejando una copia de lo viejo.
function open_(x) { if (x.profile && (x.v || 1) < 2) { try { localStorage.setItem(KEY + '-antes-de-finanzas', JSON.stringify(x)); } catch {} } return { ...EMPTY(), ...(Object.keys(x).length ? migrate(x) : {}), ...(x.notes && { notes: x.notes.map(n => ({ ...n, text: n.text.replace(/^\[x\] ?/gim, '☑ ').replace(/^\[ ?\] ?/gm, '☐ ') })) }) }; } // las notas viejas tenían casilleros
let S = open_(read(KEY, {})), saveFailed = false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); saveFailed = false; } catch { saveFailed = true; toast('No se pudo guardar en este dispositivo.'); } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s[0].toUpperCase() + s.slice(1);
const find = (k, id) => S[k].find(x => x.id === id);
const framed = window.top !== window;
function commit(fn, msg) { const old = JSON.stringify(S); fn(); save(); render(); if (msg && !saveFailed) toast(msg, () => { S = JSON.parse(old); save(); render(); }); }
let tt; function toast(msg, undo) {
  clearTimeout(tt); $('#toast').innerHTML = `<div><span>${esc(msg)}</span>${undo ? '<button>Deshacer</button>' : '<i style="width:12px"></i>'}</div>`;
  if (undo) $('#toast button').onclick = () => { undo(); $('#toast').innerHTML = ''; };
  tt = setTimeout(() => $('#toast').innerHTML = '', 6000);
}
const I = Object.fromEntries(Object.entries({
  hoy: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.500 12H22M5 5l1.700 1.700M17.300 17.300 19 19M19 5l-1.700 1.700M6.700 17.300 5 19"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2.500v4M16 2.500v4"/>', tareas: '<path d="M4 6.500l1.500 1.500L8.500 5M4 16l1.500 1.500 3-3M12 7h8M12 16.500h8"/>',
  notas: '<path d="M5 3h14v12l-6 6H5zM19 15h-6v6M9 8h6M9 12h4"/>', finanzas: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10.500h18M15 15.500h2.500M6 6l9-3 1.500 3"/>',
  mas: '<path d="M12 5v14M5 12h14"/>', izq: '<path d="M15 5l-7 7 7 7"/>', der: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>' }).map(([k, v]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`]));

const areas = () => S.profile?.areas || [];
const colorOf = a => areas().find(x => x.name === a)?.color || S.profile?.accent || COLORS[0];
const longDate = d => `${DAYS[D(d).getDay()]} ${D(d).getDate()} de ${MONTHS[D(d).getMonth()]}`;
const nice = d => { const n = diff(d, today()); return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 1 && n < 7 ? DAYS[D(d).getDay()] : `${D(d).getDate()} ${MONTHS[D(d).getMonth()].slice(0, 3)}${D(d).getFullYear() !== D(today()).getFullYear() ? ' ' + D(d).getFullYear() : ''}`; };

// Todo lo que pasa un día, junto y ordenado
function itemsOn(d) {
  const out = [];
  for (const e of S.events) { const occ = occursOn(e, d); if (occ) out.push({ k: 'ev', id: e.id, occ, title: e.title, start: e.allDay ? null : e.start, end: e.end, color: colorOf(e.area), sub: e.place }); }
  for (const t of S.tasks) if (t.date === d) out.push({ k: 'task', id: t.id, occ: d, title: t.title, start: t.time || null, end: t.time ? hhmm(Math.min(1439, mins(t.time) + (t.dur || 45))) : null, color: colorOf(t.area), done: t.done, prio: t.prio });
  for (const v of S.dues) if (v.date === d) out.push({ k: 'due', id: v.id, occ: d, title: 'Vence ' + v.title, start: null, color: '#b8500a' });
  return out.sort((a, b) => (a.start || '').localeCompare(b.start || ''));
}
const load = d => { const it = itemsOn(d).filter(i => !i.done && (i.k === 'ev' || i.k === 'task')); const h = it.reduce((s, i) => s + (i.start ? (mins(i.end) - mins(i.start)) / 60 : i.k === 'task' ? .75 : 0), 0); return { h, n: it.length, over: h > 12 || it.length >= 7 || it.filter(i => i.prio === 3).length >= 3 }; };

// ---------- Pantallas ----------
const VIEWS = { hoy: 'Hoy', calendario: 'Calendario', tareas: 'Tareas', notas: 'Notas', finanzas: 'Finanzas' };
const view = () => { const h = location.hash.slice(1).split('/')[0]; return VIEWS[h] ? h : 'hoy'; };
const ui = { cal: S.profile?.calView || (innerWidth > 700 ? 'week' : 'three'), day: today(), tasks: 'lista', month: today().slice(0, 7), q: '', project: null, scroll: null, showDone: false };
const CH = 52;

function render() {
  document.documentElement.style.setProperty('--ac', S.profile?.accent || COLORS[0]);
  if (!S.profile) return welcome();
  editing = false;
  const v = view(), old = $('main'), keep = old && old.dataset.v === v ? old.scrollTop : 0, g = $('.grid'); if (g) ui.scroll = g.scrollTop;
  const title = v === 'calendario' ? cap(MONTHS[D(ui.day).getMonth()]) + ' ' + D(ui.day).getFullYear() : v === 'hoy' ? 'JR' : VIEWS[v];
  $('#app').innerHTML = `<div class="shell"><header><h1>${title}</h1><button class="ic" data-a="settings" aria-label="Ajustes"><span class="pic">${esc((S.profile.name || 'A')[0].toUpperCase())}</span></button></header>
  <main class="${v === 'calendario' ? 'cal' : ''}" data-v="${v}">${{ hoy: vToday, calendario: vCal, tareas: vTasks, notas: vNotes, finanzas: vFin }[v]()}</main>
  <nav aria-label="Secciones">${Object.entries(VIEWS).map(([k, n]) => `<a href="#${k}" ${k === v ? 'aria-current="page"' : ''}><span>${I[k]}</span>${n}</a>`).join('')}</nav>
  <button class="fab" data-a="quick" aria-label="Agregar">${I.mas}</button></div>`;
  if (v === 'notas') { $('.fab').hidden = !!openNote(); wireNote(); }
  $('main').scrollTop = keep;
  const ng = $('.grid'); if (ng) ng.scrollTop = ui.scroll ?? Math.max(0, (ui.day === today() || ui.cal !== 'day' ? new Date().getHours() - 1.5 : mins(S.profile.wake || '08:00') / 60 - .5) * CH);
}
const itemRow = i => `<div class="row">${i.k === 'task' ? `<button class="chk ${i.done ? 'on' : ''}" data-a="done" data-id="${i.id}" aria-label="Completar" aria-pressed="${!!i.done}"></button>` : `<i class="dot" style="--c:${i.color}"></i>`}<button class="t ${i.done ? 'isdone' : ''}" data-a="open" data-k="${i.k}" data-id="${i.id}" data-occ="${i.occ}">${esc(i.title)}<small>${i.start ? `${i.start} a ${i.end}` : i.k === 'task' ? 'Sin horario' : 'Todo el día'}${i.sub ? ' · ' + esc(i.sub) : ''}</small></button></div>`;
function taskRow(t) {
  const late = !t.done && t.date && t.date < today(), p = find('projects', t.project);
  const sub = [t.date && nice(t.date) + (t.time ? ' ' + t.time : ''), t.repeat !== 'none' && 'se repite', p?.name, t.area].filter(Boolean).map(esc).join(' · ');
  return `<div class="row"><button class="chk ${t.done ? 'on' : ''}" style="--p:${t.prio === 3 ? 'var(--red)' : t.prio === 2 ? 'var(--act)' : 'var(--dim)'}" data-a="done" data-id="${t.id}" aria-label="Completar" aria-pressed="${!!t.done}"></button><button class="t ${t.done ? 'isdone' : ''}" data-a="open" data-k="task" data-id="${t.id}">${esc(t.title)}${sub ? `<small class="${late ? 'late' : ''}">${sub}</small>` : ''}</button></div>`;
}
const sec = (t, body, btn = '') => `<section><div class="sh"><h2>${t}</h2>${btn}</div>${body}</section>`;
const btn = (a, t, x = '', c = 'lnk') => `<button class="${c}" data-a="${a}" ${x}>${t}</button>`;

function vToday() {
  const d = today(), h = new Date().getHours(), its = itemsOn(d), pend = its.filter(i => !i.done), P = S.profile;
  const late = S.tasks.filter(t => !t.done && t.date && t.date < d), top = S.tasks.filter(t => !t.done && !its.some(i => i.id === t.id) && !late.includes(t)).sort((a, b) => b.prio - a.prio || (a.date || '9').localeCompare(b.date || '9')).slice(0, 3);
  const days = [...Array(7)].map((_, i) => addDays(d, i)), L = days.map(load), over = days.filter((_, i) => L[i].over), max = Math.max(8, ...L.map(x => x.h));
  const soon = [...S.dues.filter(v => diff(v.date, d) <= 7).map(v => ({ k: 'due', id: v.id, date: v.date, title: v.title, x: v.amount ? money(v.amount) : 'Vencimiento' }))].sort((a, b) => a.date.localeCompare(b.date));
  const bday = P.birth && P.birth.slice(5) === d.slice(5);
  const sunday = D(d).getDay() === 0, wk = S.tasks.filter(t => t.done && t.doneAt >= addDays(d, -6)).length;
  return `<div class="hero"><h2>${bday ? '¡Feliz cumple' : h < 6 || h >= 20 ? 'Buenas noches' : h < 13 ? 'Buen día' : 'Buenas tardes'}, ${esc(P.name)}${bday ? '!' : ''}</h2><p>${cap(longDate(d))}. ${pend.length ? `Te ${pend.length === 1 ? 'queda 1 cosa' : `quedan ${pend.length} cosas`} para hoy.` : 'No te queda nada para hoy.'}</p>${P.focus ? `<p>Tu objetivo: <b>${esc(P.focus)}</b></p>` : ''}
  <div class="week">${days.map((x, i) => `<button data-a="goto" data-d="${x}" class="${L[i].over ? 'over' : ''}" aria-label="${longDate(x)}: ${L[i].n} cosas${L[i].over ? ', muy cargado' : ''}"><i><b style="height:${Math.round(L[i].h / max * 100)}%"></b></i>${i ? DAYS[D(x).getDay()].slice(0, 3) : 'hoy'}</button>`).join('')}</div></div>
  ${over.length ? `<div class="note"><p><b>Ojo con ${over.map(x => nice(x)).join(', ')}.</b> ${over.length > 1 ? 'Son días muy cargados' : 'Es un día muy cargado'}: fijate si podés pasar algo a otro momento.</p>${btn('goto', 'Ver el día', `data-d="${over[0]}"`)}</div>` : ''}
  ${notifState() === 'default' && !framed ? `<div class="note"><p>Activá las notificaciones para que te lleguen los recordatorios.</p>${btn('notif', 'Activar', '', 'pri')}</div>` : ''}
  ${sunday ? `<div class="note"><p><b>Revisión de la semana.</b> Completaste ${wk} ${wk === 1 ? 'tarea' : 'tareas'} y ${late.length ? `quedaron ${late.length} atrasadas` : 'no quedó nada atrasado'}. La semana que viene tenés ${[1, 2, 3, 4, 5, 6, 7].reduce((s, i) => s + load(addDays(d, i)).n, 0)} cosas agendadas.</p>${btn('gweek', 'Ver la semana que viene')}</div>` : ''}
  ${sec('Hoy', its.map(itemRow).join('') || '<p class="empty">Día libre. Tocá + para agregar algo.</p>')}
  ${late.length ? sec('Atrasadas', late.map(taskRow).join(''), btn('latetoday', 'Pasar a hoy')) : ''}
  ${top.length ? sec('Para adelantar', top.map(taskRow).join('')) : ''}
  ${soon.length ? sec('Se viene', soon.map(x => `<div class="row"><button class="t" data-a="open" data-k="${x.k}" data-id="${x.id}">${esc(x.title)}<small class="${x.date < d ? 'late' : ''}">${x.date < d ? 'Venció ' : ''}${nice(x.date)} · ${x.x}</small></button>${x.k === 'due' ? btn('pay', 'Pagado', `data-id="${x.id}"`, 'sec') : ''}</div>`).join('')) : ''}`;
}

// ---------- Calendario ----------
const CV = { day: 'Día', three: '3 días', week: 'Semana', month: 'Mes', agenda: 'Agenda' };
function vCal() {
  const tray = S.tasks.filter(t => !t.done && !t.date);
  const top = `<div class="tools">${btn('today', 'Hoy', '', 'sec')}${btn('prev', I.izq, 'aria-label="Anterior"', 'ic')}${btn('next', I.der, 'aria-label="Siguiente"', 'ic')}<select id="calview" aria-label="Vista">${Object.entries(CV).map(([k, n]) => `<option value="${k}" ${k === ui.cal ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
  ${tray.length && ui.cal !== 'agenda' ? `<div class="tray"><span class="dim">Arrastrá al día:</span>${tray.map(t => `<button data-a="open" data-k="task" data-id="${t.id}" data-drag="task|${t.id}|" style="--c:${colorOf(t.area)}">${esc(t.title)}</button>`).join('')}</div>` : ''}`;
  return top + (ui.cal === 'month' ? cMonth() : ui.cal === 'agenda' ? cAgenda() : cGrid());
}
const attrs = i => `data-a="open" data-k="${i.k}" data-id="${i.id}" data-occ="${i.occ}" ${i.k === 'ev' || i.k === 'task' ? `data-drag="${i.k}|${i.id}|${i.occ}"` : ''} style="--c:${i.color}`;
const pill = i => `<button class="pill ${i.k === 'task' ? 'task' : ''} ${i.done ? 'dn' : ''}" ${attrs(i)}">${esc(i.title)}</button>`;
function calDays() { return ui.cal === 'day' ? [ui.day] : ui.cal === 'three' ? [0, 1, 2].map(i => addDays(ui.day, i)) : [...Array(7)].map((_, i) => addDays(monday(ui.day), i)); }
function lay(list) { // reparte los eventos que se superponen en columnas
  let group = [], end = -1; const out = [];
  const flush = () => { const cols = []; for (const i of group) { let c = cols.findIndex(e => e <= i.a); if (c < 0) c = cols.length; cols[c] = i.b; i.c = c; } group.forEach(i => i.n = cols.length); out.push(...group); group = []; };
  for (const i of list.map(x => ({ ...x, a: mins(x.start), b: Math.max(mins(x.end), mins(x.start) + 25) })).sort((x, y) => x.a - y.a || y.b - x.b)) { if (i.a >= end) { flush(); end = -1; } group.push(i); end = Math.max(end, i.b); }
  flush(); return out;
}
function cGrid() {
  const ds = calDays(), n = new Date(), all = ds.map(itemsOn);
  return `<div class="hd" style="--n:${ds.length}"><span></span>${ds.map(d => `<button data-a="goto" data-d="${d}" class="${d === today() ? 'now' : ''}" aria-label="${longDate(d)}">${DAYS[D(d).getDay()].slice(0, 3)}<b>${D(d).getDate()}</b></button>`).join('')}</div>
  <div class="ad" style="--n:${ds.length}"><span></span>${ds.map((d, i) => `<div data-day="${d}">${all[i].filter(x => !x.start).map(pill).join('')}</div>`).join('')}</div>
  <div class="grid"><div class="gi" style="--n:${ds.length}"><div class="hrs">${[...Array(23)].map((_, i) => `<span style="top:${(i + 1) * CH}px">${i + 1}:00</span>`).join('')}</div>${ds.map((d, x) => `<div class="col" data-col="${d}">${lay(all[x].filter(i => i.start)).map(i => `<button class="ev ${i.k === 'task' ? 'task' : ''} ${i.done ? 'dn' : ''}" ${attrs(i)};top:${i.a / 60 * CH}px;height:${(i.b - i.a) / 60 * CH}px;left:${i.c / i.n * 100}%;width:${100 / i.n}%"><b>${esc(i.title)}</b><span>${i.start}</span></button>`).join('')}${d === today() ? `<div class="nowl" style="top:${(n.getHours() + n.getMinutes() / 60) * CH}px"></div>` : ''}</div>`).join('')}</div></div>`;
}
function cMonth() {
  const m = ui.day.slice(0, 7), st = monday(m + '-01'), rows = Math.ceil((diff(m + '-01', st) + lastDay(D(ui.day))) / 7), max = innerHeight > 760 ? 3 : 2;
  return `<div class="wd">${['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(x => `<span>${x}</span>`).join('')}</div><div class="month">${[...Array(rows * 7)].map((_, i) => { const d = addDays(st, i), it = itemsOn(d), k = it.length > max ? max - 1 : max; return `<div class="cell ${d === today() ? 'now' : ''} ${d.startsWith(m) ? '' : 'out'}" data-day="${d}" data-a="goto" data-d="${d}"><b>${D(d).getDate()}</b>${it.slice(0, k).map(pill).join('')}${it.length > k ? `<small>+${it.length - k}</small>` : ''}</div>`; }).join('')}</div>`;
}
function cAgenda() {
  let h = ''; for (let i = 0; i < 60; i++) { const d = addDays(ui.day, i), it = itemsOn(d); if (it.length) h += `<h3>${cap(longDate(d))}</h3>${it.map(itemRow).join('')}`; }
  return `<div class="agenda">${h || '<p class="empty">No hay nada agendado en los próximos 60 días.</p>'}</div>`;
}
function shift(n) { ui.day = ui.cal === 'month' ? addMonths(ui.day.slice(0, 7) + '-01', n) : addDays(ui.day, n * { day: 1, three: 3, week: 7, agenda: 30 }[ui.cal]); render(); }

// ---------- Tareas ----------
function vTasks() {
  const T = { lista: 'Lista', proyectos: 'Proyectos', plantillas: 'Plantillas' };
  const seg = `<div class="seg">${Object.entries(T).map(([k, n]) => btn('tab', n, `data-t="${k}" aria-pressed="${ui.tasks === k}"`, '')).join('')}</div>`;
  if (ui.tasks === 'plantillas') return seg + `<p class="dim">Elegís la fecha final y se crea un proyecto con todas las tareas ya fechadas.</p>` + S.templates.map(t => `<div class="row"><button class="t" data-a="open" data-k="tpl" data-id="${t.id}">${esc(t.name)}<small>${steps(t).length} tareas</small></button>${btn('usetpl', 'Usar', `data-id="${t.id}"`, 'sec')}</div>`).join('') + btn('new', 'Nueva plantilla', 'data-k="tpl"');
  if (ui.tasks === 'proyectos') {
    const p = find('projects', ui.project);
    if (!p) return seg + (S.projects.map(p => { const ts = S.tasks.filter(t => t.project === p.id), dn = ts.filter(t => t.done).length; return `<div class="row"><button class="t" data-a="project" data-id="${p.id}">${esc(p.name)}<small>${dn} de ${ts.length} tareas hechas</small><div class="bar" style="margin-top:6px"><b style="width:${ts.length ? dn / ts.length * 100 : 0}%"></b></div></button></div>`; }).join('') || '<p class="empty">Todavía no tenés proyectos. Creá uno o arrancá desde una plantilla.</p>') + btn('new', 'Nuevo proyecto', 'data-k="project"');
    const C = { todo: 'Pendiente', doing: 'En curso', done: 'Hecho' }, ks = Object.keys(C), st = t => t.done ? 'done' : t.status === 'doing' ? 'doing' : 'todo';
    return `<div class="sh">${btn('project', 'Volver', 'data-id=""')}${btn('open', 'Editar', `data-k="project" data-id="${p.id}"`)}</div><h2 style="margin-bottom:12px">${esc(p.name)}</h2><div class="board">${ks.map((k, i) => { const ts = S.tasks.filter(t => t.project === p.id && st(t) === k).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')); return `<div><h3>${C[k]} (${ts.length})</h3>${ts.map(t => `<div class="card"><button class="t" data-a="open" data-k="task" data-id="${t.id}">${esc(t.title)}${t.date ? `<br><small class="dim">${nice(t.date)}</small>` : ''}</button><div class="mv">${i ? btn('move', I.izq, `data-id="${t.id}" data-to="${ks[i - 1]}" aria-label="Pasar a ${C[ks[i - 1]]}"`) : '<i></i>'}${i < 2 ? btn('move', I.der, `data-id="${t.id}" data-to="${ks[i + 1]}" aria-label="Pasar a ${C[ks[i + 1]]}"`) : ''}</div></div>`).join('')}${k === 'todo' ? btn('new', 'Agregar tarea', `data-k="task" data-project="${p.id}"`) : ''}</div>`; }).join('')}</div>`;
  }
  const d = today(), o = S.tasks.filter(t => !t.done).sort((a, b) => (a.date || '').localeCompare(b.date || '') || b.prio - a.prio), G = [['Atrasadas', t => t.date && t.date < d], ['Hoy', t => t.date === d], ['Próximos 7 días', t => t.date > d && t.date <= addDays(d, 7)], ['Más adelante', t => t.date && t.date > addDays(d, 7)], ['Sin fecha', t => !t.date]], dn = S.tasks.filter(t => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || ''));
  return seg + (o.length ? '' : '<p class="empty">No tenés tareas pendientes.</p>') + G.map(([n, f]) => { const l = o.filter(f); return l.length ? sec(n, l.map(taskRow).join('')) : ''; }).join('') + btn('new', 'Nueva tarea', 'data-k="task"') + (dn.length ? btn('showdone', ui.showDone ? 'Ocultar hechas' : `Ver hechas (${dn.length})`) + (ui.showDone ? dn.slice(0, 100).map(taskRow).join('') : '') : '');
}
const steps = t => t.steps.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^(\d+)\s+(.+)/); return m ? { n: +m[1], title: m[2] } : { n: 0, title: l }; });
function toggleTask(id) {
  const t = find('tasks', id); if (!t) return;
  if (!t.done && t.repeat !== 'none' && t.date) {
    const nx = nextDate(t, t.date < today() ? addDays(today(), -1) : t.date);
    return commit(() => { S.tasks.push({ ...t, id: uid(), done: true, doneAt: today(), repeat: 'none' }); if (nx) t.date = nx; else S.tasks = S.tasks.filter(x => x !== t); }, nx ? `Hecha. La próxima es ${nice(nx)}.` : 'Hecha');
  }
  commit(() => { t.done = !t.done; t.doneAt = t.done ? today() : null; if (!t.done) t.status = 'todo'; }, t.done ? 'Tarea reabierta' : 'Tarea hecha');
}

// ---------- Notas ----------
// En la lista va solo el título. Al tocarla se lee en su propia pantalla (#notas/id) y se edita ahí mismo.
const noteTitle = n => n.title || n.text.trim().split('\n')[0].slice(0, 80) || 'Sin título';
const openNote = () => view() === 'notas' ? find('notes', location.hash.split('/')[1]) : null;
const noteList = () => { const q = ui.q.toLowerCase(); return S.notes.filter(n => (n.title + '\n' + n.text).toLowerCase().includes(q)).sort((a, b) => b.at - a.at).map(n => `<div class="row"><button class="t" data-a="note" data-id="${n.id}">${esc(noteTitle(n))}</button></div>`).join('') || `<p class="empty">${ui.q ? 'No encontré ninguna nota con eso.' : 'Todavía no tenés notas.'}</p>`; };
function vNotes() {
  const n = openNote();
  if (!n) return `${btn('new', 'Agregar nota', 'data-k="note" style="width:100%;margin:4px 0 12px"', 'pri')}<input id="q" type="search" placeholder="Buscar en las notas" value="${esc(ui.q)}" aria-label="Buscar"><div class="notes">${noteList()}</div>`;
  return `<div class="sh" style="margin:0 -12px">${btn('noteback', 'Volver')}${btn('notedone', 'Listo', 'id="notedone" hidden')}</div><article class="read"><textarea id="n-title" rows="1" readonly aria-label="Título" maxlength="120">${esc(noteTitle(n))}</textarea><textarea id="n-text" rows="1" readonly aria-label="Descripción" placeholder="Tocá acá para escribir">${esc(n.text)}</textarea></article>
  <div class="chips">${btn('noteto', 'Pasar a tarea', 'data-k="task"', '')}${btn('noteto', 'Pasar a evento', 'data-k="ev"', '')}${btn('notedel', 'Borrar', '', 'del')}</div>`;
}
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
function wireNote() {
  const id = openNote()?.id; if (!id) return;
  for (const [el, k] of [[$('#n-title'), 'title'], [$('#n-text'), 'text']]) {
    grow(el);
    // Un toque pasa de leer a escribir en el mismo lugar. El blur y focus hacen que aparezca el teclado.
    el.onclick = () => { if (!el.readOnly) return; el.readOnly = false; el.blur(); el.focus(); };
    el.onfocus = () => { if (!el.readOnly) $('#notedone').hidden = false; };
    el.oninput = () => { if (k === 'title') el.value = el.value.replace(/\n/g, ' '); grow(el); const n = find('notes', id); if (!n || (k === 'title' && !el.value.trim())) return; n[k] = k === 'title' ? el.value.trim() : el.value; n.at = Date.now(); save(); };
    el.onkeydown = e => { if (k === 'title' && e.key === 'Enter') { e.preventDefault(); el.blur(); } };
    el.onblur = () => { if (el.readOnly) return; setTimeout(() => { if (document.activeElement === el || !el.isConnected) return; el.readOnly = true; const n = find('notes', id); if (k === 'title' && n) { el.value = noteTitle(n); grow(el); } if (![...document.querySelectorAll('.read textarea')].some(t => !t.readOnly)) $('#notedone').hidden = true; }, 0); };
  }
}

// ---------- Finanzas ----------
const thisMonth = () => today().slice(0, 7), monthName = m => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const catName = id => find('cats', id)?.name || 'Sin categoría', cats = () => S.cats.filter(c => !c.off);
const TYPES = { gasto: 'Gasto', ingreso: 'Ingreso', aporte: 'Ahorro' };
function vFin() {
  const m = ui.month, R = monthSummary(S.moves, m), B = budgetFor(S.budgets, m), A = B && budgetAmounts(B), d = today();
  const list = S.moves.filter(x => x.date.startsWith(m)).map((x, i) => [x, i]).sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1]).map(x => x[0]);
  const bar = g => { const used = R.grupos[g], max = A?.[g], over = g !== 'aho' && max !== undefined && used > max, left = A && max - used;
    return `<div class="grp"><div><b>${GROUPS[g]}</b><span>${money(used)}${A ? ` de ${money(max)}` : ''}</span></div>${A ? `<div class="bar" role="img" aria-label="${GROUPS[g]}: ${max ? Math.round(used / max * 100) : 0}%"><b class="${over ? 'over' : ''}" style="width:${max ? Math.max(0, Math.min(100, used / max * 100)) : used > 0 ? 100 : 0}%"></b></div><small class="${over ? 'late' : 'dim'}">${g === 'aho' ? (left > 0 ? `Te falta ahorrar ${money(left)}` : 'Llegaste a lo que querías ahorrar') : over ? `Te pasaste ${money(-left)}` : `Te quedan ${money(left)}`}</small>` : ''}</div>`; };
  let last = '';
  return `<div class="hero fin"><div class="sh">${btn('mon', I.izq, 'data-n="-1" aria-label="Mes anterior"', 'ic')}<b>${cap(monthName(m))}</b>${btn('mon', I.der, 'data-n="1" aria-label="Mes siguiente"', 'ic')}</div><p>Disponible</p><h2>${money(R.disponible)}</h2><dl>${[['Ingresos', R.ingresos], ['Gastos', R.gastos], ['Ahorro', R.ahorro]].map(([a, b]) => `<div><dt>${a}</dt><dd>${money(b)}</dd></div>`).join('')}</dl></div>
  <div class="chips add">${btn('new', 'Cargar gasto', 'data-k="move" data-type="gasto"', 'pri')}${btn('new', 'Ingreso', 'data-k="move" data-type="ingreso"', 'sec')}${btn('new', 'Ahorro', 'data-k="move" data-type="aporte"', 'sec')}</div>
  ${B ? '' : `<div class="note"><p><b>Armá tu presupuesto.</b> Decime cuánto entra por mes y te muestro cuánto podés usar en cada grupo.</p>${btn('budget', 'Armar presupuesto', '', 'pri')}</div>`}
  ${sec('Presupuesto', ['nec', 'aho', 'gus'].map(bar).join(''), B ? btn('budget', 'Editar') : '')}
  ${S.fixed.length ? sec('Una vez por mes', S.fixed.map(x => { const mv = S.moves.filter(y => y.fixed === x.id).sort((a, b) => b.date.localeCompare(a.date))[0]; return `<div class="row"><button class="t" ${mv ? `data-a="open" data-k="move" data-id="${mv.id}"` : ''}>${esc(x.type === 'gasto' ? catName(x.cat) : x.type === 'ingreso' ? x.cat : 'Aporte al ahorro')}<small>${[money(x.amount), x.note].filter(Boolean).map(esc).join(' · ')}</small></button>${btn('unfix', 'No repetir', `data-id="${x.id}"`, 'sec')}</div>`; }).join('')) : ''}
  ${sec('Vencimientos', S.dues.slice().sort((a, b) => a.date.localeCompare(b.date)).map(v => `<div class="row"><button class="t" data-a="open" data-k="due" data-id="${v.id}">${esc(v.title)}<small class="${v.date < d ? 'late' : ''}">${v.date < d ? 'Venció ' : ''}${nice(v.date)}${v.amount ? ' · ' + money(v.amount) : ''}</small></button>${btn('pay', 'Pagado', `data-id="${v.id}"`, 'sec')}</div>`).join('') || '<p class="empty">Tarjeta, alquiler, suscripciones: te aviso el día antes.</p>', btn('new', 'Agregar', 'data-k="due"'))}
  ${sec('Movimientos', list.map(x => { const h = x.date !== last ? `<h3 class="day">${cap(x.date === d ? 'hoy' : longDate(x.date))}</h3>` : ''; last = x.date; const main = x.type === 'gasto' ? catName(x.cat) : x.type === 'aporte' ? 'Aporte al ahorro' : x.type === 'retiro' ? 'Retiro del ahorro' : x.cat || 'Ingreso'; return `${h}<div class="row"><button class="t" data-a="open" data-k="move" data-id="${x.id}">${esc(main)}<small>${[x.note, x.pay, find('fixed', x.fixed) && 'una vez por mes'].filter(Boolean).map(esc).join(' · ')}</small></button><b class="${x.type === 'ingreso' ? 'in' : ''}">${x.type === 'ingreso' || x.type === 'retiro' ? '+' : '-'}${money(x.amount)}</b></div>`; }).join('') || '<p class="empty">Todavía no hay movimientos en este mes.</p>')}
  ${sec('Categorías', ['nec', 'gus'].map(g => `<p class="dim" style="margin:4px 0 8px">${GROUPS[g]}</p><div class="chips" style="margin-bottom:12px">${cats().filter(c => c.group === g).map(c => `<button data-a="open" data-k="cat" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>`).join(''), btn('new', 'Agregar', 'data-k="cat"'))}`;
}
// Pone los puntos de miles mientras se escribe
function moneyInput(i, after) {
  const fmt = v => { const [a, b] = v.replace(/[^\d,]/g, '').split(/,(.*)/s), n = a.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, '.'); return b === undefined ? n : (n || '0') + ',' + b.replace(/\D/g, '').slice(0, 2); };
  i.addEventListener('input', e => {
    const typed = !e.inputType || /^(insertText|insertComposition|delete)/.test(e.inputType); let v = i.value, p = i.selectionStart ?? v.length;
    if (e.data === '.' && v[p - 1] === '.') v = v.slice(0, p - 1) + ',' + v.slice(p); // algunos teclados solo traen punto
    if (!typed) v = String(parseMoney(v)).replace('.', ',');
    const right = v.slice(p).replace(/[^\d,]/g, '').length; i.value = fmt(v);
    let q = i.value.length, k = right; while (k > 0 && q > 0) { q--; if (/[\d,]/.test(i.value[q])) k--; } try { i.setSelectionRange(q, q); } catch {}
    after?.();
  });
}
const amountText = n => n ? money(n).slice(1) : '';
// Anota lo que se repite todos los meses. Devuelve true si agregó algo.
function monthly() { const r = addFixed(S.fixed, S.moves, S.cats, thisMonth()); if (r) Object.assign(S, r); return !!r; }
function budgetSheet() {
  const m = ui.month, B = budgetFor(S.budgets, m) || { income: '', nec: 62.5, aho: 18.75, gus: 18.75 }, past = m < thisMonth();
  const get = v => ({ income: parseMoney(v.income), nec: parsePct(v.nec), aho: parsePct(v.aho), gus: parsePct(v.gus) });
  const fm = sheet('Presupuesto de ' + monthName(m), f('income', 'Ingreso esperado por mes', 'text', amountText(B.income), 'inputmode="decimal" autocomplete="off" required placeholder="0"') + ['nec', 'aho', 'gus'].map(g => `<label class="pct"><span>${GROUPS[g]}<small class="dim" id="amt-${g}"></small></span><input name="${g}" id="f-${g}" inputmode="decimal" autocomplete="off" required value="${pctText(B[g])}" aria-label="${GROUPS[g]}, porcentaje"><i>%</i></label>`).join('') + `<p id="pctsum" aria-live="polite"></p><p class="dim">${past ? `Cambia solo ${monthName(m)}. Los demás meses quedan igual.` : `Vale desde ${monthName(m)} en adelante. Los meses anteriores quedan igual.`}</p>`, v => {
    const b = get(v), er = budgetError(b); if (er) return er;
    dlg.close(); commit(() => S.budgets = setBudget(S.budgets, m, b, thisMonth()), 'Presupuesto guardado');
  });
  const show = () => { const b = get(Object.fromEntries(new FormData(fm))), sum = Math.round((b.nec + b.aho + b.gus) * 100) / 100, a = b.income && Number.isFinite(sum) ? budgetAmounts(b) : null; ['nec', 'aho', 'gus'].forEach(g => $('#amt-' + g).textContent = a && sum === 100 ? money(a[g]) : a ? money(b.income * b[g] / 100) : ''); $('#pctsum').textContent = Number.isFinite(sum) ? `Suma: ${pctText(sum)}%${sum === 100 ? '' : sum < 100 ? `. Falta ${pctText(100 - sum)}%` : `. Sobra ${pctText(sum - 100)}%`}` : 'Completá los tres porcentajes.'; $('#pctsum').className = sum === 100 ? 'dim' : 'late'; };
  moneyInput($('#f-income'), show); fm.addEventListener('input', show); show(); if (!B.income) $('#f-income').focus();
}
// Formulario de movimientos: tipo, monto y categoría con un toque
function wireMove(fm, x) {
  const T = $('#f-type'), C = $('#f-cat'), box = $('#catbox'), pay = $('#f-pay');
  const count = {}; S.moves.slice(-80).forEach(m => count[m.cat] = (count[m.cat] || 0) + 1);
  const draw = () => {
    const t = T.value, opts = t === 'gasto' ? [...cats(), ...(find('cats', C.value)?.off ? [find('cats', C.value)] : [])].map(c => [c.id, c.name]).sort((a, b) => (count[b[0]] || 0) - (count[a[0]] || 0)) : t === 'ingreso' ? INCOMES.map(n => [n, n]) : [];
    if (!opts.some(o => o[0] === C.value)) C.value = t === 'ingreso' ? INCOMES[0] : '';
    box.innerHTML = opts.length ? `<div class="chips">${opts.map(([id, n]) => `<button type="button" data-cat="${esc(id)}" aria-pressed="${C.value === id}">${esc(n)}</button>`).join('')}</div>` : `<p class="dim">${t === 'aporte' ? 'No cuenta como gasto: baja tu disponible y suma a tu ahorro.' : ''}</p>`;
    fm.querySelectorAll('[data-type]').forEach(b => b.setAttribute('aria-pressed', b.dataset.type === t));
    const ev = $('#f-every').value; fm.querySelectorAll('[data-every]').forEach(b => b.setAttribute('aria-pressed', b.dataset.every === ev));
    if ($('#freqtip')) $('#freqtip').hidden = !ev; $('#f-date').parentElement.hidden = !!ev; $('#f-date').parentElement.style.display = ev ? 'none' : ''; $('#datepay').style.gridTemplateColumns = ev ? '1fr' : '';
    $('#cardtip').hidden = !(t === 'gasto' && pay.value === 'Crédito');
  };
  fm.addEventListener('click', e => { const c = e.target.closest('[data-cat]'), t = e.target.closest('[data-type]'), q = e.target.closest('[data-every]'); if (q) $('#f-every').value = q.dataset.every; else if (c) C.value = c.dataset.cat; else if (t) { T.value = t.dataset.type; } else return; $('.err').textContent = ''; draw(); });
  pay.addEventListener('change', draw); moneyInput($('#f-amount')); draw();
}

// ---------- Formularios ----------
const REP = { none: 'No se repite', daily: 'Todos los días', weekdays: 'De lunes a viernes', weekly: 'Todas las semanas', biweekly: 'Cada dos semanas', monthly: 'Todos los meses', yearly: 'Todos los años' };
const REM = { '-1': 'Sin aviso', 0: 'En el momento', 10: '10 minutos antes', 30: '30 minutos antes', 60: '1 hora antes', 1440: '1 día antes', 4320: '3 días antes', 10080: '1 semana antes', 43200: '1 mes antes' };
const opt = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${esc(k)}" ${String(v) === k ? 'selected' : ''}>${esc(n)}</option>`).join('');
const same = a => Object.fromEntries(a.map(x => [x, x]));
const f = (n, l, type, v, x = '') => `<label>${l}<input name="${n}" id="f-${n}" type="${type}" value="${esc(v ?? '')}" ${x}></label>`;
const sel = (n, l, o, v) => `<label>${l}<select name="${n}" id="f-${n}">${opt(o, v)}</select></label>`;
const areaSel = v => sel('area', 'Área', { '': 'Sin área', ...same(areas().map(a => a.name)) }, v || '');
const dayPick = v => `<div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button type="button" data-pick="${i}" aria-pressed="${v.includes(i)}">${DAYS[i].slice(0, 3)}</button>`).join('')}</div>`;
const LIST = { ev: 'events', task: 'tasks', project: 'projects', tpl: 'templates', note: 'notes', move: 'moves', cat: 'cats', due: 'dues' };
const F = {
  ev: { n: ['Nuevo evento', 'Editar evento'], def: () => ({ title: '', date: today(), start: hhmm(Math.min(22, new Date().getHours() + 1) * 60), allDay: false, repeat: 'none', remind: 10, area: '', skip: [] }),
    html: (x, o) => f('title', 'Título', 'text', x.title, 'required') + `<label class="in"><input type="checkbox" name="allDay" id="f-allDay" ${x.allDay ? 'checked' : ''}>Todo el día</label><div class="two">${f('date', 'Fecha', 'date', o?.occ || x.date, 'required')}<span data-if="allday">${f('endDate', 'Hasta', 'date', x.endDate ? addDays(o?.occ || x.date, diff(x.endDate, x.date)) : '')}</span></div><div class="two" data-if="timed">${f('start', 'Empieza', 'time', x.start || '09:00')}${f('end', 'Termina', 'time', x.end || hhmm(Math.min(1439, mins(x.start || '09:00') + 60)))}</div>` + sel('repeat', 'Repetición', x.repeat === 'custom' ? { ...REP, custom: (x.days || []).map(d => DAYS[d]).join(', ') } : REP, x.repeat) + `<span data-if="rep">${f('until', 'Repetir hasta (opcional)', 'date', x.until)}</span>` + sel('remind', 'Aviso', REM, x.remind) + areaSel(x.area) + f('place', 'Lugar', 'text', x.place) + `<label>Notas<textarea name="notes" id="f-notes">${esc(x.notes)}</textarea></label>` + (o?.occ && x.repeat !== 'none' ? sel('scope', 'Aplicar cambios a', { one: 'Solo este día', all: 'Toda la serie' }, 'one') : ''),
    get(v, x) { v.allDay = !!v.allDay; v.remind = +v.remind; if (v.allDay) { if (v.endDate && v.endDate < v.date) return 'La fecha final no puede ser antes que la inicial.'; if (!v.endDate || v.endDate === v.date) v.endDate = null; } else { v.endDate = null; if (!v.start || !v.end) return 'Completá los horarios.'; if (v.end <= v.start) return 'El evento tiene que terminar después de empezar.'; } if (v.repeat === 'none') v.until = ''; if (v.until && v.until < v.date) return 'La repetición no puede terminar antes de empezar.'; } },
  task: { n: ['Nueva tarea', 'Editar tarea'], def: () => ({ title: '', date: '', time: '', prio: 1, repeat: 'none', remind: 0, area: '', project: '', done: false, status: 'todo' }),
    html: x => f('title', 'Tarea', 'text', x.title, 'required') + `<div class="two">${f('date', 'Fecha', 'date', x.date)}${f('time', 'Hora', 'time', x.time)}</div>` + sel('dur', 'Cuánto lleva', { 15: '15 minutos', 30: '30 minutos', 45: '45 minutos', 60: '1 hora', 90: '1 hora y media', 120: '2 horas', 180: '3 horas' }, x.dur || 45) + sel('prio', 'Prioridad', { 1: 'Normal', 2: 'Importante', 3: 'Urgente' }, x.prio) + sel('repeat', 'Repetición', REP, x.repeat) + sel('remind', 'Aviso', REM, x.remind) + sel('project', 'Proyecto', { '': 'Sin proyecto', ...Object.fromEntries(S.projects.map(p => [p.id, p.name])) }, x.project || '') + areaSel(x.area) + `<label>Notas<textarea name="notes" id="f-notes">${esc(x.notes)}</textarea></label>`,
    get(v) { v.prio = +v.prio; v.remind = +v.remind; v.dur = +v.dur; if ((v.time || v.repeat !== 'none') && !v.date) v.date = today(); } },
  project: { n: ['Nuevo proyecto', 'Editar proyecto'], def: () => ({ name: '' }), html: x => f('name', 'Nombre', 'text', x.name, 'required') },
  tpl: { n: ['Nueva plantilla', 'Editar plantilla'], def: () => ({ name: '', steps: '' }), html: x => f('name', 'Nombre', 'text', x.name, 'required') + `<label>Tareas<textarea name="steps" id="f-steps" rows="8" required placeholder="7 Definir el tema">${esc(x.steps)}</textarea></label><p class="dim">Una por línea. El número es cuántos días antes de la fecha final hay que hacerla.</p>`, get(v) { if (!steps(v).length) return 'Agregá al menos una tarea.'; } },
  note: { n: ['Nueva nota', 'Nueva nota'], def: () => ({ title: '', text: '' }), html: x => f('title', 'Título', 'text', x.title, 'required maxlength="120"') + `<label>Descripción<textarea name="text" id="f-text" rows="8">${esc(x.text)}</textarea></label>`, get(v) { v.at = Date.now(); } },
  move: { n: ['Nuevo movimiento', 'Editar movimiento'], def: () => ({ type: 'gasto', amount: '', cat: '', date: today(), pay: S.lastPay, note: '' }),
    html: x => `<div class="chips types">${Object.entries(x.type === 'retiro' ? { ...TYPES, retiro: 'Retiro' } : TYPES).map(([k, n]) => `<button type="button" data-type="${k}">${n}</button>`).join('')}</div><input type="hidden" name="type" id="f-type" value="${x.type}"><input type="hidden" name="cat" id="f-cat" value="${esc(x.cat)}"><label class="amount">Monto<span>$<input name="amount" id="f-amount" type="text" inputmode="decimal" autocomplete="off" required placeholder="0" value="${amountText(x.amount)}"></span></label><div id="catbox"></div>${find('fixed', x.fixed) ? sel('scope', 'Aplicar cambios a', { all: 'Este mes y los siguientes', one: 'Solo este mes' }, 'all') : '<div class="chips freq"><button type="button" data-every="">Solo esta vez</button><button type="button" data-every="mes">Una vez por mes</button></div><p class="dim" id="freqtip" hidden>Se anota solo el 1 de cada mes, sin que tengas que cargarlo.</p>'}<input type="hidden" name="every" id="f-every" value=""><div class="two" id="datepay">${f('date', 'Fecha', 'date', x.date, 'required')}${sel('pay', 'Medio de pago', { ...(x.pay ? {} : { '': 'Sin especificar' }), ...same(PAYS) }, x.pay)}</div><p class="dim" id="cardtip" hidden>Anotá la compra acá. Cuando pagues el resumen no lo cargues, así no se cuenta dos veces.</p>` + f('note', 'Nota (opcional)', 'text', x.note, 'maxlength="140"'),
    get(v, x) {
      v.amount = parseMoney(v.amount); if (!v.amount) return 'Poné un monto mayor a cero.';
      if (v.type === 'gasto' && !v.cat) return 'Elegí una categoría.';
      if (hasAccountNumber(v.note)) return 'No guardes números de tarjetas ni de cuentas en la nota.';
      if (v.type === 'gasto' && isCardPayment(v.note)) return 'El pago del resumen no se anota como gasto: cargá cada compra cuando la hacés.';
      // El grupo queda fijo en el movimiento, salvo que cambie la categoría
      v.group = v.type === 'gasto' ? (x.type === 'gasto' && x.cat === v.cat && x.group ? x.group : find('cats', v.cat).group) : '';
      if (v.pay) S.lastPay = v.pay;
    },
    save(x, v, id) {
      const { every, scope, ...d } = v, m = id ? x.date.slice(0, 7) : thisMonth();
      if (every) { // pasa a repetirse; si es nuevo, arranca este mes
        const fid = 'mes-' + uid(), n = { ...x, ...d, id: id || `${fid}-${m}`, fixed: fid, date: id ? x.date : m + '-01' };
        S.fixed.push({ id: fid, type: d.type, amount: d.amount, cat: d.cat, pay: d.pay, note: d.note, last: m });
        S.moves = id ? S.moves.map(y => y.id === id ? n : y) : [...S.moves, n]; monthly();
      } else if (id) { if (scope === 'all') Object.assign(S, changeFixed(S.fixed, S.moves, x.fixed, m, d)); Object.assign(find('moves', id), d); }
      else S.moves.push({ ...x, ...d, id: uid() });
    } },
  cat: { n: ['Nueva categoría', 'Editar categoría'], def: () => ({ name: '', group: 'nec' }), html: x => f('name', 'Nombre', 'text', x.name, 'required maxlength="30"') + sel('group', 'Grupo', { nec: GROUPS.nec, gus: GROUPS.gus }, x.group) + '<p class="dim">Si cambiás el grupo, vale desde este mes. Los meses anteriores quedan igual.</p>',
    get(v, x) { if (S.cats.some(c => c.id !== x.id && !c.off && c.name.toLowerCase() === v.name.toLowerCase())) return 'Ya tenés una categoría con ese nombre.'; }, after(x) { S.moves = regroup(S.moves, x.id, x.group, thisMonth()); } },
  due: { n: ['Nuevo vencimiento', 'Editar vencimiento'], def: () => ({ title: '', amount: '', date: today(), repeat: 'monthly', cat: (cats().find(c => c.name === 'Casa') || cats()[0]).id }), html: x => f('title', 'Qué vence', 'text', x.title, 'required') + f('amount', 'Monto (opcional)', 'text', amountText(x.amount), 'inputmode="decimal"') + f('date', 'Fecha', 'date', x.date, 'required') + sel('repeat', 'Repetición', { none: 'Una sola vez', monthly: 'Todos los meses', yearly: 'Todos los años' }, x.repeat) + sel('cat', 'Categoría', Object.fromEntries(S.cats.filter(c => !c.off || c.id === x.cat).map(c => [c.id, c.name])), x.cat) + '<p class="dim">Al marcarlo como pagado se anota el gasto. Si es el resumen de la tarjeta, no se anota.</p>', get(v) { if (hasAccountNumber(v.title)) return 'No guardes números de tarjetas ni de cuentas.'; v.amount = parseMoney(v.amount); v.dia = D(v.date).getDate(); } }
};
const picks = () => [...document.querySelectorAll('[data-pick][aria-pressed=true]')].map(b => +b.dataset.pick);
const dlg = $('#sheet');
function sheet(title, body, onSubmit, extra = '', label = 'Guardar') {
  dlg.innerHTML = `<form class="sheet" novalidate><div class="sh"><h2>${title}</h2><button type="button" class="ic" data-a="close" aria-label="Cerrar">${I.x}</button></div>${body}<p class="err" role="alert"></p><div class="act">${extra || '<i></i>'}${onSubmit ? `<button class="pri">${label}</button>` : ''}</div></form>`;
  const fm = dlg.querySelector('form');
  fm.onsubmit = e => { e.preventDefault(); const bad = [...fm.elements].find(i => i.required && !i.value.trim()); if (bad || !fm.checkValidity()) { $('.err').textContent = bad ? 'Completá los campos obligatorios.' : 'Revisá los datos.'; (bad || fm.querySelector(':invalid'))?.focus(); return; } const v = Object.fromEntries([...new FormData(fm)].map(([k, x]) => [k, x.trim()])); const er = onSubmit(v); if (er) $('.err').textContent = er; };
  const sync = () => { const s = (n, on) => fm.querySelectorAll(`[data-if=${n}]`).forEach(e => e.hidden = !on); const a = $('#f-allDay')?.checked; s('allday', a); s('timed', !a); s('rep', $('#f-repeat')?.value !== 'none'); fm.querySelectorAll('.two[hidden]').forEach(e => e.style.display = 'none'); fm.querySelectorAll('.two:not([hidden])').forEach(e => e.style.display = ''); };
  fm.addEventListener('change', sync); sync();
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
  return fm;
}
function edit(k, id, o = {}) {
  const T = F[k], x = id ? find(LIST[k], id) : { ...T.def(), ...o.init }; if (!x) return;
  const occ = k === 'ev' && id ? (o.occ || x.date) : null;
  const fm = sheet(T.n[id ? 1 : 0], T.html(x, id ? { occ } : null), v => {
    const er = T.get?.(v, x); if (er) return er;
    dlg.close();
    commit(() => {
      const scope = v.scope; delete v.scope;
      if (T.save) T.save(x, { ...v, scope }, id);
      else if (!id) S[LIST[k]].push({ ...x, ...v, id: uid() });
      else if (occ && x.repeat !== 'none' && scope === 'one') { x.skip = [...(x.skip || []), occ]; S.events.push({ ...x, ...v, id: uid(), repeat: 'none', until: '', skip: [] }); }
      else { if (occ) { const n = diff(v.date, occ); if (v.endDate) v.endDate = addDays(v.endDate, diff(x.date, occ)); v.date = addDays(x.date, n); x.skip = (x.skip || []).map(s => addDays(s, n)); } Object.assign(x, v); T.after?.(x); }
    }, 'Guardado');
  }, id ? (k === 'ev' && x.repeat !== 'none' ? '<button type="button" class="del" data-rm="one">Borrar este día</button><button type="button" class="del" data-rm="all">Borrar la serie</button>' : `<button type="button" class="del" data-rm="all">${k === 'move' && find('fixed', x.fixed) ? 'Borrar este mes' : 'Borrar'}</button>`) : '');
  fm.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { dlg.close(); commit(() => { if (b.dataset.rm === 'one') x.skip = [...(x.skip || []), occ]; else if (k === 'cat') x.off = true; else { S[LIST[k]] = S[LIST[k]].filter(y => y !== x); if (k === 'project') { S.tasks.forEach(t => { if (t.project === id) t.project = ''; }); ui.project = null; } } }, 'Borrado'); });
  if (k === 'ev') { let len = mins($('#f-end').value) - mins($('#f-start').value); $('#f-start').onchange = e => { if (e.target.value) $('#f-end').value = hhmm(Math.min(1439, mins(e.target.value) + Math.max(15, len))); }; $('#f-end').onchange = () => { const n = mins($('#f-end').value || '0:0') - mins($('#f-start').value || '0:0'); if (n > 0) len = n; }; }
  if (k === 'move') wireMove(fm, x);
  if (k === 'cat' && cats().length < 2) fm.querySelector('[data-rm]')?.remove();
  if (k === 'due') moneyInput($('#f-amount'));
  if (!id) fm.querySelector('input:not([type=checkbox],[type=hidden])')?.focus();
}
// Carga rápida
function quick() {
  const w = r => (({ event: 'Evento', task: 'Tarea', note: 'Nota' }[r.kind] || TYPES[r.type]) + ': ' + (r.kind === 'move' ? [money(r.amount), r.title, r.type === 'gasto' && catName(guessCat(r.title)), r.date !== today() && nice(r.date)].filter(Boolean).join(', ') : r.title || '…') + (r.kind === 'move' ? '' : r.date ? `, ${longDate(r.date)}` : '') + (r.start ? ` a las ${r.start}${r.end ? ' hasta las ' + r.end : ''}` : '') + (r.repeat !== 'none' ? `. ${REP[r.repeat]}` : ''));
  const fm = sheet('Agregar', `<label>Escribilo como lo dirías<input id="f-quick" name="q" autocomplete="off" placeholder="Reunión el jueves 18hs"></label><p id="prev" class="dim" aria-live="polite">También entiende “gasté 5000 en súper” o “nota: idea para el taller”.</p><div class="chips">${[['ev', 'Evento'], ['task', 'Tarea'], ['note', 'Nota'], ['move', 'Gasto o ingreso'], ['due', 'Vencimiento']].map(([k, n]) => `<button type="button" data-a="new" data-k="${k}">${n}</button>`).join('')}</div>`, v => {
    const r = parseQuick(v.q); if (!r.title && r.kind !== 'move') return 'Escribí qué querés agregar.';
    if (r.kind === 'move') { if (!r.amount) return 'Poné un monto mayor a cero.'; if (hasAccountNumber(r.title)) return 'No guardes números de tarjetas ni de cuentas.'; if (r.type === 'gasto' && isCardPayment(r.title)) return 'El pago del resumen no se anota como gasto: las compras ya las cargaste.'; }
    dlg.close();
    commit(() => {
      if (r.kind === 'event') S.events.push({ ...F.ev.def(), id: uid(), title: r.title, date: r.date, start: r.start || '09:00', allDay: !r.start, end: r.end || hhmm(Math.min(1439, mins(r.start || '09:00') + 60)), repeat: r.repeat });
      else if (r.kind === 'move') { const c = r.type === 'gasto' ? guessCat(r.title) : ''; S.moves.push({ id: uid(), type: r.type, amount: r.amount, cat: r.type === 'ingreso' ? INCOMES.find(n => r.title.toLowerCase().includes(n.toLowerCase())) || (r.title ? 'Otros ingresos' : 'Sueldo') : c, group: c ? find('cats', c).group : '', date: r.date, pay: S.lastPay, note: r.title ? cap(r.title) : '' }); }
      else if (r.kind === 'note') S.notes.push({ id: uid(), title: cap(r.title.slice(0, 120)), text: r.title.length > 120 ? r.title : '', at: Date.now() });
      else S.tasks.push({ ...F.task.def(), id: uid(), title: r.title, date: r.date || '', repeat: r.repeat });
    }, w(r));
  }, '', 'Agregar');
  $('#f-quick').oninput = e => { const t = e.target.value.trim(); $('#prev').textContent = t ? w(parseQuick(t)) : ''; }; $('#f-quick').focus();
}
// Adivina la categoría: primero por su nombre, después por palabras comunes
const guessCat = t => { t = t.toLowerCase(); const L = cats(), g = [['Comida', /s[uú]per|comida|almuerzo|cena|caf[eé]|verdu|\bpan\b|kiosco|delivery/], ['Transporte', /\bsube\b|uber|taxi|nafta|cole|tren|didi|cabify/], ['Salidas', /salida|\bbar\b|cine|birra|entrada|recital/], ['Casa', /\bluz\b|\bgas\b|alquiler|internet|expensas/], ['Salud', /farmacia|m[eé]dico|gimnasio/], ['Ropa', /ropa|zapat/], ['Suscripciones', /netflix|spotify|suscrip/], ['Facultad', /facu|universidad|apunte|matr[ií]cula/]].find(c => c[1].test(t))?.[0]; return (L.find(c => t.includes(c.name.toLowerCase())) || L.find(c => c.name === g) || L.find(c => c.name === 'Otros') || L[0]).id; };

// ---------- Bienvenida ----------
const AREAS = ['Trabajo', 'Uniendo Metas', 'Facultad', 'Personal', 'Familia y amigos', 'Salud'];
let W = read(DRAFT, null), editing = false;
const W0 = () => ({ step: 0, name: 'Jaco', birth: '', work: [], from: '09:00', to: '18:00', inCal: true, wake: '08:00', sleep: '23:30', areas: ['Trabajo', 'Uniendo Metas', 'Facultad', 'Personal'], likes: '', focus: '', summary: '09:00', accent: COLORS[0], ...(S.profile || {}) });
const chips = (list, on, key) => `<div class="chips" data-set="${key}">${list.map(x => `<button type="button" data-v="${esc(x)}" aria-pressed="${on.includes(x)}">${esc(x)}</button>`).join('')}</div>`;
const Q = [
  () => `<h1>Hola. Esta es tu app.</h1><p>Te hago unas preguntas para dejarla a tu medida. Tus respuestas quedan guardadas en este dispositivo y las podés cambiar cuando quieras.</p><label>¿Cómo te digo?<input name="name" value="${esc(W.name)}" autocomplete="given-name"></label>`,
  () => `<h1>¿Cuándo cumplís años?</h1><p>Para saludarte ese día.</p><label>Fecha de nacimiento<input type="date" name="birth" value="${W.birth}" max="${today()}"></label>`,
  () => `<h1>¿Qué días trabajás?</h1><p>Si no tenés días fijos, seguí de largo.</p>${dayPick(W.work)}<div class="two"><label>Desde<input type="time" name="from" value="${W.from}"></label><label>Hasta<input type="time" name="to" value="${W.to}"></label></div><label class="in"><input type="checkbox" name="inCal" ${W.inCal ? 'checked' : ''}>Mostrar el trabajo en el calendario</label>`,
  () => `<h1>¿A qué hora arranca y termina tu día?</h1><div class="two"><label>Me levanto<input type="time" name="wake" value="${W.wake}"></label><label>Me acuesto<input type="time" name="sleep" value="${W.sleep}"></label></div><label>¿A qué hora te aviso lo del día?<input type="time" name="summary" value="${W.summary}"></label>`,
  () => `<h1>¿En qué áreas se divide tu vida?</h1><p>Cada una tiene su color en el calendario.</p>${chips([...new Set([...AREAS, ...W.areas])], W.areas, 'areas')}<label>Agregar otra<input name="more" placeholder="Escribila y tocá Seguir"></label>`,
  () => `<h1>¿Qué te gustaría lograr este año?</h1><p>Lo vas a ver todos los días en la pantalla de inicio.</p><label>Tu objetivo<input name="focus" maxlength="90" value="${esc(W.focus)}"></label><label>¿Qué te gusta hacer en tu tiempo libre?<textarea name="likes">${esc(W.likes)}</textarea></label>`,
  () => `<h1>Elegí tu color</h1><div class="chips">${COLORS.map((c, i) => `<button type="button" class="sw" data-color="${c}" style="background:${c};border-color:#ffffff80" aria-label="Color ${i + 1}" aria-pressed="${W.accent === c}"></button>`).join('')}</div><h1 style="font-size:28px;margin-top:14px">¿Te mando recordatorios?</h1><p>${framed ? 'En esta vista previa no se pueden activar. En la app instalada, sí.' : { granted: 'Las notificaciones ya están activadas.', denied: 'Están bloqueadas. Se activan desde los permisos del sitio en Chrome.', none: 'Este navegador no las permite.' }[notifState()] || 'Tu celular te va a pedir permiso al tocar el botón.'}</p>${!framed && notifState() === 'default' ? '<div class="chips"><button type="button" data-a="notif">Activar notificaciones</button></div>' : ''}`
];
function welcome() {
  if (!W) W = W0();
  W.step = Math.min(W.step, Q.length - 1);
  document.documentElement.style.setProperty('--ac', W.accent);
  $('#app').innerHTML = `<div class="wel"><div class="bar" role="progressbar" aria-label="Avance" aria-valuenow="${W.step + 1}" aria-valuemax="${Q.length}"><b style="width:${(W.step + 1) / Q.length * 100}%"></b></div><form id="wf" novalidate>${Q[W.step]()}<p class="err" style="color:inherit" role="alert"></p></form><footer>${W.step ? '<button type="button" data-w="-1">Atrás</button>' : '<i></i>'}<button class="go" form="wf">${W.step === Q.length - 1 ? 'Empezar' : 'Seguir'}</button></footer></div>`;
  const fm = $('#wf'), keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(W)); } catch {} };
  const grab = () => { for (const i of fm.elements) if (i.name && i.name !== 'more') W[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); if (W.step === 2) W.work = picks(); const s = fm.querySelector('[data-set]'); if (s) { const k = s.dataset.set; W[k] = [...s.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.v); const m = fm.more.value.trim(); if (m && !W[k].includes(m)) W[k].push(m); } keep(); };
  fm.onchange = () => { const m = fm.more?.value; if (m === undefined) grab(); };
  fm.onclick = e => { const b = e.target.closest('[data-v],[data-color]'); if (!b) return; if (b.dataset.color) { W.accent = b.dataset.color; keep(); welcome(); } else b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); };
  fm.onsubmit = e => { e.preventDefault(); grab(); const er = W.step === 0 && !W.name ? 'Decime cómo te llamo.' : W.step === 2 && W.work.length && (!W.from || W.to <= W.from) ? 'La hora de salida tiene que ser después de la de entrada.' : W.step === 3 && !W.summary ? 'Elegí a qué hora te aviso.' : ''; if (er) { fm.querySelector('.err').textContent = er; return; } if (W.step < Q.length - 1) { W.step++; keep(); welcome(); } else finish(); };
  const bk = $('[data-w]'); if (bk) bk.onclick = () => { grab(); W.step--; keep(); welcome(); };
}
function finish() {
  const old = S.areasOld || [], p = { ...W, areas: W.areas.map((n, i) => old.find(a => a.name === n) || { name: n, color: COLORS[i % COLORS.length] }) }; delete p.step;
  S.profile = p; delete S.areasOld;
  S.events = S.events.filter(e => e.src !== 'work');
  if (p.work.length && p.inCal) S.events.push({ ...F.ev.def(), id: uid(), src: 'work', title: 'Trabajo', date: monday(today()), start: p.from, end: p.to, repeat: 'custom', days: p.work, remind: -1, area: p.areas.some(a => a.name === 'Trabajo') ? 'Trabajo' : '' });
  // El lunes de referencia solo cuenta si se trabaja los lunes
  const w = S.events.find(e => e.src === 'work'); if (w) while (!p.work.includes(D(w.date).getDay())) w.date = addDays(w.date, 1);
  save(); W = null; editing = false; try { localStorage.removeItem(DRAFT); } catch {}
  navigator.storage?.persist?.().catch(() => {}); location.hash = '#hoy'; render();
}
function settings() {
  const P = S.profile, n = notifState(), rows = [['Nombre', P.name], ['Cumpleaños', P.birth && `${D(P.birth).getDate()} de ${MONTHS[D(P.birth).getMonth()]}`], ['Trabajo', P.work.length && `${P.work.map(d => DAYS[d].slice(0, 3)).join(', ')} de ${P.from} a ${P.to}`], ['Tu día', `${P.wake} a ${P.sleep}`], ['Resumen diario', P.summary], ['Áreas', P.areas.map(a => a.name).join(', ')], ['Objetivo', P.focus], ['Tiempo libre', P.likes]].filter(r => r[1]);
  const fm = sheet('Ajustes', `<h3>Sobre vos</h3><div>${rows.map(([a, b]) => `<div class="row"><span class="dim" style="flex:0 0 118px">${a}</span><span style="overflow-wrap:anywhere">${esc(b)}</span></div>`).join('')}</div><button type="button" class="sec" data-a="redo">Cambiar mis respuestas</button>
  <h3>Notificaciones</h3><p class="dim">${framed ? 'No funcionan en esta vista previa.' : { granted: 'Activadas. Por ahora llegan mientras la app está abierta o recién minimizada. Los avisos perdidos del día aparecen al volver a abrirla.', denied: 'Bloqueadas. Se activan desde los permisos del sitio en Chrome.', none: 'Este navegador no las permite.', default: 'Todavía no están activadas.' }[n]}</p>${framed ? '' : n === 'default' ? btn('notif', 'Activar', 'type="button"', 'sec') : n === 'granted' ? btn('test', 'Probar una notificación', 'type="button"', 'sec') : ''}
  <h3>Tus datos</h3><p class="dim">Están solo en este dispositivo. Si borrás los datos de Chrome, se pierden: guardá una copia cada tanto.</p><div class="chips">${framed ? '' : '<button type="button" data-b="down">Descargar copia</button>'}<button type="button" data-b="copy">Copiar copia</button></div><label>Recuperar una copia<input type="file" id="f-file" accept=".json,application/json"></label>`, null);
  fm.querySelectorAll('[data-b]').forEach(b => b.onclick = async () => { const j = JSON.stringify(S); if (b.dataset.b === 'copy') { try { await navigator.clipboard.writeText(j); b.textContent = 'Copiada'; } catch { b.textContent = 'No se pudo copiar'; } return; } const u = URL.createObjectURL(new Blob([j], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `jr-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); });
  $('#f-file').onchange = async e => { try { const x = JSON.parse(await e.target.files[0].text()), E = EMPTY(); if (!x.profile?.name || !Array.isArray(x.profile.areas) || Object.keys(E).some(k => k in x && Array.isArray(E[k]) !== Array.isArray(x[k]))) throw 0; dlg.close(); commit(() => { S = open_(x); }, 'Copia recuperada'); } catch { $('.err').textContent = 'Ese archivo no es una copia de la app.'; } };
}

// ---------- Notificaciones ----------
function notifState() { return 'Notification' in window && 'serviceWorker' in navigator ? Notification.permission : 'none'; }
async function notify(title, body, tag) { const r = await navigator.serviceWorker.ready; return r.showNotification(title, { body, tag, icon: 'icon-192.png', badge: 'badge-96.png', lang: 'es-AR', vibrate: [120, 60, 120] }); }
async function askNotif() { const p = await Notification.requestPermission(); if (p === 'granted') notify('Listo', 'Acá te van a llegar tus recordatorios.', 'hola').catch(() => {}); if (editing || !S.profile) return welcome(); if (dlg.open) settings(); render(); }
function tick() {
  if (!S.profile) return;
  S = { ...S, ...read(KEY, {}) }; // por si hay otra ventana abierta
  if (monthly()) { save(); if (!dlg.open && !editing) render(); }
  if (notifState() !== 'granted') return;
  const now = Date.now(), R = dueReminders(S, now), d = today(), k = 'resumen:' + d;
  if (now >= at(d, S.profile.summary) && now < at(d, S.profile.summary) + 3 * 36e5 && !S.notified[k]) { const n = itemsOn(d).filter(i => !i.done); R.unshift({ key: k, title: `Tu día, ${S.profile.name}`, body: n.length ? n.slice(0, 5).map(i => (i.start ? i.start + ' ' : '') + i.title).join('\n') : 'No tenés nada agendado para hoy.' }); }
  if (!R.length) return;
  for (const r of R) { S.notified[r.key] = now; notify(r.title, r.body, r.key).catch(() => {}); }
  for (const [x, t] of Object.entries(S.notified)) if (now - t > 40 * 864e5) delete S.notified[x];
  save();
}

// ---------- Acciones ----------
const A = {
  quick: () => view() === 'finanzas' ? edit('move') : view() === 'notas' ? edit('note') : quick(),
  note: b => { ui.inNote = true; location.hash = '#notas/' + b.id; }, noteback: () => { if (ui.inNote) { ui.inNote = false; history.back(); } else location.replace('#notas'); }, notedone: () => document.activeElement?.blur(),
  noteto: b => { const n = openNote(); edit(b.k, null, { init: { title: noteTitle(n), notes: n.text } }); }, notedel: () => { const n = openNote(); A.noteback(); commit(() => S.notes = S.notes.filter(x => x.id !== n.id), 'Nota borrada'); }, settings, close: () => dlg.close(), notif: askNotif, test: () => notify('Funciona', 'Así te van a llegar los recordatorios.', 'prueba').catch(() => toast('No se pudo mostrar.')),
  redo() { dlg.close(); W = { ...W0(), step: 0, areas: S.profile.areas.map(a => a.name) }; S.areasOld = S.profile.areas; const p = S.profile; S.profile = null; welcome(); S.profile = p; editing = true; },
  open: b => edit(b.k, b.id, { occ: b.occ }), new: b => edit(b.k, null, { init: { ...(b.project && { project: b.project }), ...(b.type && { type: b.type }) } }), done: b => toggleTask(b.id),
  goto: b => { ui.day = b.d; ui.cal = 'day'; ui.scroll = null; if (view() !== 'calendario') location.hash = '#calendario'; else render(); },
  gweek: () => { ui.day = addDays(today(), 1); ui.cal = 'week'; location.hash = '#calendario'; }, latetoday: () => commit(() => S.tasks.forEach(t => { if (!t.done && t.date && t.date < today()) t.date = today(); }), 'Pasadas a hoy'),
  today: () => { ui.day = today(); ui.scroll = null; $('.grid')?.remove(); render(); }, prev: () => shift(-1), next: () => shift(1), tab: b => { ui.tasks = b.t; ui.project = null; render(); }, budget: budgetSheet, unfix: b => commit(() => S.fixed = S.fixed.filter(x => x.id !== b.id), 'No se repite más. Lo ya anotado queda.'), project: b => { ui.project = b.id || null; render(); }, showdone: () => { ui.showDone = !ui.showDone; render(); },
  mon: b => { ui.month = addMonths(ui.month + '-01', +b.n).slice(0, 7); render(); },
  move: b => commit(() => { const t = find('tasks', b.id); t.status = b.to; t.done = b.to === 'done'; t.doneAt = t.done ? today() : null; }),
  pay: b => { const v = find('dues', b.id), card = isCardPayment(v.title), adds = v.amount && !card; commit(() => { if (adds) S.moves.push({ id: uid(), type: 'gasto', amount: v.amount, cat: v.cat, group: find('cats', v.cat)?.group || 'nec', date: today(), pay: S.lastPay, note: v.title }); if (v.repeat === 'none') S.dues = S.dues.filter(x => x !== v); else { v.dia = v.dia || D(v.date).getDate(); const n = addMonths(v.date.slice(0, 7) + '-01', v.repeat === 'yearly' ? 12 : 1); v.date = n.slice(0, 8) + pad(Math.min(v.dia, lastDay(D(n)))); } }, adds ? 'Pagado y sumado a tus gastos' : card ? 'Pagado. No se suma: las compras ya están cargadas.' : 'Pagado'); },
  usetpl: b => { const t = find('templates', b.id); sheet(esc(t.name), f('name', 'Nombre del proyecto', 'text', t.name, 'required') + f('date', 'Fecha final', 'date', addDays(today(), Math.max(...steps(t).map(s => s.n))), 'required') + areaSel(''), v => { dlg.close(); const pid = uid(); ui.tasks = 'proyectos'; ui.project = pid; commit(() => { S.projects.push({ id: pid, name: v.name }); steps(t).forEach(s => S.tasks.push({ ...F.task.def(), id: uid(), title: s.title, date: addDays(v.date, -s.n), project: pid, area: v.area })); }, 'Proyecto creado'); }, '', 'Crear'); }
};
document.addEventListener('click', e => {
  if (dragged) { dragged = false; e.preventDefault(); e.stopPropagation(); return; }
  const pk = e.target.closest('[data-pick]'); if (pk) return pk.setAttribute('aria-pressed', pk.getAttribute('aria-pressed') !== 'true');
  const b = e.target.closest('[data-a]'); if (b) return A[b.dataset.a]?.(b.dataset);
  const c = e.target.closest('.col'); if (c) { const m = Math.max(0, Math.min(1410, Math.floor((e.clientY - c.getBoundingClientRect().top) / CH * 2) * 30)); edit('ev', null, { init: { date: c.dataset.col, start: hhmm(m) } }); }
  const a = e.target.closest('.ad [data-day]'); if (a) edit('ev', null, { init: { date: a.dataset.day, allDay: true } });
}, true);
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
document.addEventListener('change', e => { if (e.target.id === 'calview') { ui.cal = e.target.value; if (S.profile) S.profile.calView = ui.cal; save(); ui.scroll = null; $('.grid')?.remove(); render(); } });
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; $('.notes').innerHTML = noteList(); } });
addEventListener('hashchange', () => { ui.scroll = null; if (dlg.open) dlg.close(); render(); });

// Arrastrar: con el dedo se mantiene apretado un momento; con mouse, directo.
let drag = null, dragged = false;
const place = e => { drag.g.style.left = e.clientX - drag.dx + 'px'; drag.g.style.top = e.clientY - drag.dy + 'px'; document.querySelector('.drop')?.classList.remove('drop'); drag.t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-col],[data-day]'); drag.t?.classList.add('drop'); const g = $('.grid'); if (g) { const r = g.getBoundingClientRect(); if (e.clientY > r.bottom - 50) g.scrollTop += 10; else if (e.clientY > r.top && e.clientY < r.top + 40) g.scrollTop -= 10; } };
function lift(e) { const r = drag.el.getBoundingClientRect(), g = drag.el.cloneNode(true); drag.on = true; drag.tray = !!drag.el.closest('.tray'); drag.dx = Math.min(e.clientX - r.left, 60); drag.dy = drag.tray ? 10 : e.clientY - r.top; g.className += ' ghost'; Object.assign(g.style, { width: Math.max(90, r.width) + 'px', height: r.height + 'px', background: getComputedStyle(drag.el).getPropertyValue('--c') || 'var(--ac)', color: '#fff' }); g.removeAttribute('data-drag'); document.body.append(g); drag.g = g; navigator.vibrate?.(15); place(e); }
const drop = () => { if (!drag) return; clearTimeout(drag.tm); drag.g?.remove(); document.querySelector('.drop')?.classList.remove('drop'); drag = null; };
document.addEventListener('pointerdown', e => { dragged = false; const el = e.target.closest('[data-drag]'); if (!el || e.button) return; drag = { el, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' }; if (drag.touch) drag.tm = setTimeout(() => drag && lift(e), 320); });
document.addEventListener('pointermove', e => { if (!drag) return; if (drag.on) return place(e); if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.touch ? drop() : lift(e); });
document.addEventListener('pointerup', e => {
  if (!drag?.on) return drop();
  const { t, dy } = drag, [k, id, occ] = drag.el.dataset.drag.split('|'); drop(); dragged = true; setTimeout(() => dragged = false, 60); if (!t) return;
  const d = t.dataset.col || t.dataset.day, time = t.dataset.col ? hhmm(Math.max(0, Math.min(1425, Math.round((e.clientY - dy - t.getBoundingClientRect().top) / CH * 4) * 15))) : null;
  const x = find(LIST[k], id);
  if (d === occ && (time === null ? !$('.grid') || !(k === 'ev' ? !x.allDay : x.time) : time === (k === 'ev' ? !x.allDay && x.start : x.time))) return;
  commit(() => {
    if (k === 'task') { x.date = d; if (time) x.time = time; else if ($('.grid')) x.time = ''; return; }
    const span = x.endDate ? diff(x.endDate, x.date) : 0, len = x.allDay ? 60 : mins(x.end) - mins(x.start), n = { date: d };
    if (time) { const s = Math.min(mins(time), 1439 - len); Object.assign(n, { allDay: false, start: hhmm(s), end: hhmm(s + len), endDate: null }); } else if ($('.grid')) n.allDay = true;
    if (span && !time) n.endDate = addDays(d, span);
    if (x.repeat !== 'none') { x.skip = [...(x.skip || []), occ]; S.events.push({ ...x, ...n, id: uid(), repeat: 'none', until: '', skip: [], src: '' }); } else Object.assign(x, n);
  }, `Movido a ${nice(d)}${time ? ' ' + time : ''}`);
});
document.addEventListener('pointercancel', drop);
document.addEventListener('touchmove', e => { if (drag?.on) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-drag]')) e.preventDefault(); });
let sw = null;
document.addEventListener('touchstart', e => { sw = e.target.closest('main.cal') && !e.target.closest('.tray') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener('touchend', e => { if (!sw || drag?.on || dragged) return; const x = e.changedTouches[0].clientX - sw[0], y = e.changedTouches[0].clientY - sw[1]; if (Math.abs(x) > 70 && Math.abs(y) < 45) shift(x < 0 ? 1 : -1); }, { passive: true });

// Actualizaciones: la versión nueva se baja sola y se aplica al tocar "Actualizar". Los datos no se tocan.
function offerUpdate(reg) {
  if (!reg.waiting || !navigator.serviceWorker.controller || $('#update')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="update" role="status"><span>Hay una versión nueva</span><button id="upd-go">Actualizar</button><button id="upd-x" class="ic" aria-label="Más tarde">${I.x}</button></div>`);
  $('#upd-x').onclick = () => $('#update').remove();
  $('#upd-go').onclick = e => {
    e.target.textContent = 'Actualizando…'; e.target.disabled = true;
    navigator.serviceWorker.addEventListener('controllerchange', () => { try { sessionStorage.setItem('actualizada', '1'); } catch {} location.reload(); }, { once: true });
    reg.waiting ? reg.waiting.postMessage('actualizar') : location.reload();
  };
}
if ('serviceWorker' in navigator && !framed) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
  const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'installed') offerUpdate(reg); });
  offerUpdate(reg); watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing));
  const check = () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => {}); };
  document.addEventListener('visibilitychange', check); setInterval(check, 30 * 6e4);
}).catch(() => {});
try { if (sessionStorage.getItem('actualizada')) { sessionStorage.removeItem('actualizada'); setTimeout(() => toast('JR ya está actualizada.'), 1700); } } catch {}
// Cambiar las respuestas no toca los datos hasta terminar; si se cierra antes, todo sigue igual.
if (S.profile) { W = null; }
const intro = $('#intro'), endIntro = () => intro?.remove(); // un toque la saltea
intro?.addEventListener('animationend', e => { if (e.target === intro) endIntro(); }); intro?.addEventListener('click', endIntro); setTimeout(endIntro, 2500);
if (S.profile) { monthly(); save(); } render(); tick(); setInterval(tick, 20000);
let lastDay_ = today();
document.addEventListener('visibilitychange', () => { if (document.hidden) return; tick(); if (editing || dlg.open || !S.profile) return; if (lastDay_ !== today()) { ui.day = lastDay_ = today(); } render(); });
