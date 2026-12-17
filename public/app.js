const $ = s => document.querySelector(s);
const el = (t, props = {}, ...kids) => { const e = Object.assign(document.createElement(t), props); e.append(...kids); return e; };
let gente = [], puestos = [], editId = null, estado = 'Activo', sortK = 'apellido', sortDir = 1;
const form = $('#ficha'), dlg = $('#dlg');
function toast(msg, bad) { const t = el('div', { className: 'toast' + (bad ? ' bad' : ''), textContent: msg }); $('#toasts').append(t); setTimeout(() => t.remove(), 3500); }
async function api(url, opt = {}) {
  if (opt.json) { opt.body = JSON.stringify(opt.json); opt.headers = { 'Content-Type': 'application/json' }; }
  const r = await fetch('/api/' + url, opt), d = await r.json().catch(() => ({}));
  if (r.status === 401 && url !== 'login') { show(false); throw new Error(d.error || 'Sesión vencida'); }
  if (!r.ok) throw new Error(d.error || 'Error inesperado');
  return d;
}
function show(ok) { $('#login').hidden = ok; $('#app').hidden = !ok; if (!ok) $('#pass').focus(); }
async function load() {
  [gente, puestos] = await Promise.all([api('personal'), api('puestos')]);
  show(true);
  fill($('#fArea'), 'Todas las áreas', [...new Set(puestos.map(p => p.area).concat(gente.map(p => p.area)))]);
  fill($('#fLocal'), 'Todos los locales', [...new Set(gente.map(p => p.local))]);
  $('#areas').replaceChildren(...[...new Set(puestos.map(p => p.area))].map(a => el('option', { value: a })));
  $('#gente').replaceChildren(...gente.filter(p => p.estado !== 'Baja').map(p => el('option', { value: full(p) })));
  render(); renderPuestos();
}
function fill(sel, first, vals) {
  const cur = sel.value;
  sel.replaceChildren(el('option', { value: '', textContent: first }), ...vals.filter(Boolean).sort().map(v => el('option', { textContent: v })));
  sel.value = vals.includes(cur) ? cur : '';
}
const full = p => (p.nombre + ' ' + p.apellido).trim();
const ini = p => ((p.nombre[0] || '') + (p.apellido[0] || '')).toUpperCase();
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
function antig(p) {
  if (!p.ingreso) return '';
  const a = new Date(p.ingreso + 'T00:00'), b = p.estado === 'Baja' && p.baja ? new Date(p.baja + 'T00:00') : today();
  let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) m--;
  if (m < 0) return ''; const y = Math.floor(m / 12); m %= 12;
  return y ? `${y} año${y > 1 ? 's' : ''}${m ? ` ${m} m` : ''}` : `${m} mes${m === 1 ? '' : 'es'}`;
}
const fmtDia = d => d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
function proximos() {
  const t = today(), act = gente.filter(p => p.estado !== 'Baja');
  const cumples = act.filter(p => p.nacimiento).map(p => {
    const n = new Date(p.nacimiento + 'T00:00'); let d = new Date(t.getFullYear(), n.getMonth(), n.getDate());
    if (d < t) d.setFullYear(t.getFullYear() + 1); return { p, d, dias: Math.round((d - t) / 864e5) };
  }).filter(x => x.dias <= 30).sort((a, b) => a.d - b.d);
  const anivs = act.filter(p => p.ingreso).map(p => { const n = new Date(p.ingreso + 'T00:00'); return { p, n, y: t.getFullYear() - n.getFullYear() }; })
    .filter(x => x.n.getMonth() === t.getMonth() && x.y > 0).sort((a, b) => a.n.getDate() - b.n.getDate());
  const li = (txt, sub, p) => el('li', { onclick: () => open_(p) }, el('span', { textContent: txt }), el('small', { textContent: sub }));
  $('#cumples').replaceChildren(...(cumples.length ? cumples.map(x => li(full(x.p), x.dias === 0 ? '¡Hoy! 🎉' : fmtDia(x.d), x.p))
    : [el('li', { className: 'none', textContent: 'Nada en los próximos 30 días' })]));
  $('#anivs').replaceChildren(...(anivs.length ? anivs.map(x => li(full(x.p), `${x.y} año${x.y > 1 ? 's' : ''} · ${x.n.getDate()}/${x.n.getMonth() + 1}`, x.p))
    : [el('li', { className: 'none', textContent: 'Sin aniversarios este mes' })]));
  const by = Object.entries(Object.groupBy(act, p => p.area || 'Sin área')).map(([a, l]) => [a, l.length]).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...by.map(x => x[1]));
  $('#porArea').replaceChildren(...by.map(([a, n]) => el('div', { className: 'barrow' }, el('span', { textContent: a }),
    el('span', {}, el('i', { style: `width:${(n / max) * 100}%` })), el('span', { textContent: n }))));
}
function render() {
  const act = gente.filter(p => p.estado !== 'Baja'), m = today().getMonth();
  const stat = (n, t) => el('div', { className: 'stat' }, el('b', { textContent: n }), el('span', { textContent: t }));
  const ingresos = act.filter(p => p.ingreso && new Date(p.ingreso + 'T00:00') > new Date(Date.now() - 90 * 864e5)).length;
  $('#stats').replaceChildren(stat(act.length, 'Personas activas'), stat(act.filter(p => p.local === 'Buenos Aires').length, 'Buenos Aires'),
    stat(act.filter(p => p.local === 'Bariloche').length, 'Bariloche'), stat(act.filter(p => p.modalidad === 'Eventual').length, 'Eventuales'),
    stat(ingresos, 'Ingresos últimos 90 días'));
  proximos();
  const q = norm($('#q').value), a = $('#fArea').value, l = $('#fLocal').value;
  const list = gente.filter(p => (!a || p.area === a) && (!l || p.local === l) && (!estado || p.estado === estado)
    && (!q || norm([full(p), p.puesto, p.dni, p.cuil, p.email, p.jefe].join(' ')).includes(q)))
    .sort((x, y) => sortDir * String(x[sortK] || '\uffff').localeCompare(String(y[sortK] || '\uffff'), 'es', { sensitivity: 'base' }));
  document.querySelectorAll('th').forEach(th => th.className = th.dataset.k === sortK ? (sortDir > 0 ? 'asc' : 'desc') : '');
  $('#rows').replaceChildren(...list.map(p => el('tr', { onclick: () => open_(p) },
    el('td', { className: 'n' }, el('span', { className: 'av', textContent: ini(p) }), full(p)),
    ...['puesto', 'area', 'local', 'modalidad'].map(k => el('td', { textContent: p[k] })),
    el('td', { textContent: antig(p) }),
    el('td', {}, el('span', { className: 'tag' + (p.estado === 'Baja' ? ' baja' : ''), textContent: p.estado })))));
  $('#count').textContent = `${list.length} de ${gente.length} personas`;
  $('#empty').hidden = list.length > 0;
}
function renderPuestos() {
  const by = Object.groupBy(puestos, p => p.area);
  $('#puestosList').replaceChildren(...Object.entries(by).map(([area, ps]) => el('div', { className: 'card' }, el('h4', { textContent: area }),
    ...ps.map(p => el('div', {}, el('span', { textContent: p.nombre }),
      el('small', { textContent: gente.filter(g => g.estado !== 'Baja' && g.puesto.toLowerCase() === p.nombre.toLowerCase()).length }),
      el('button', { textContent: '✕', title: 'Eliminar puesto', onclick: async () => {
        if (!confirm('¿Eliminar el puesto ' + p.nombre + '?')) return;
        try { await api('puestos/' + p.id, { method: 'DELETE' }); toast('Puesto eliminado'); load(); } catch (x) { toast(x.message, 1); } } }))))));
}
function open_(p) {
  editId = p ? p.id : null; form.reset();
  const names = puestos.map(x => x.nombre);
  if (p && p.puesto && !names.includes(p.puesto)) names.push(p.puesto);
  form.puesto.replaceChildren(el('option'), ...names.map(n => el('option', { textContent: n })));
  if (p) for (const k in p) if (form.elements[k]) form.elements[k].value = p[k];
  $('#dlgTitle').textContent = p ? full(p) : 'Nueva persona';
  $('#dlgAv').textContent = p ? ini(p) : '+';
  $('#dlgSub').textContent = p ? [p.puesto, p.area, antig(p) && 'Antigüedad: ' + antig(p)].filter(Boolean).join(' · ') : 'Completá los datos de la ficha';
  $('#del').hidden = !p; dlg.showModal();
}
form.puesto.onchange = () => { const p = puestos.find(x => x.nombre === form.puesto.value); if (p) form.area.value = p.area; };
form.estado.onchange = () => { if (form.estado.value === 'Baja' && !form.baja.value) form.baja.value = new Date().toLocaleDateString('sv'); };
form.onsubmit = async ev => {
  ev.preventDefault();
  try { await api('personal' + (editId ? '/' + editId : ''), { method: editId ? 'PUT' : 'POST', json: Object.fromEntries(new FormData(form)) });
    dlg.close(); toast(editId ? 'Ficha actualizada' : 'Persona agregada'); load(); }
  catch (x) { toast(x.message, 1); }
};
$('#del').onclick = async () => {
  if (!confirm('Esto borra la ficha para siempre. Si la persona se fue, conviene ponerla en estado Baja.\n\n¿Eliminar igual?')) return;
  try { await api('personal/' + editId, { method: 'DELETE' }); dlg.close(); toast('Ficha eliminada'); load(); } catch (x) { toast(x.message, 1); }
};
$('#cancel').onclick = $('#close').onclick = () => dlg.close();
$('#new').onclick = () => open_(null);
['#q', '#fArea', '#fLocal'].forEach(s => $(s).oninput = render);
document.querySelectorAll('#fEstado button').forEach(b => b.onclick = () => {
  estado = b.dataset.v; document.querySelectorAll('#fEstado button').forEach(x => x.classList.toggle('on', x === b)); render(); });
document.querySelectorAll('th').forEach(th => th.onclick = () => { sortDir = sortK === th.dataset.k ? -sortDir : 1; sortK = th.dataset.k; render(); });
const HERO = { personal: ['Nuestra gente', 'Las personas detrás de cada aventura.'], puestos: ['Puestos y áreas', 'Cómo nos organizamos para hacer lo que hacemos.'] };
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('main').forEach(m => m.hidden = m.id !== b.dataset.tab);
  [$('#heroTitle').textContent, $('#heroSub').textContent] = HERO[b.dataset.tab];
  $('.search').style.visibility = b.dataset.tab === 'personal' ? '' : 'hidden';
});
$('#addPuesto').onsubmit = async ev => {
  ev.preventDefault(); const f = ev.target;
  try { await api('puestos', { method: 'POST', json: Object.fromEntries(new FormData(f)) }); f.reset(); toast('Puesto agregado'); load(); } catch (x) { toast(x.message, 1); }
};
$('#file').onchange = async ev => {
  const body = new FormData(); body.append('file', ev.target.files[0]);
  try { const r = await api('import', { method: 'POST', body }); toast(`Listo: ${r.nuevos} nuevas, ${r.actualizados} actualizadas`); load(); }
  catch (x) { toast(x.message, 1); }
  ev.target.value = '';
};
$('#login').onsubmit = async ev => {
  ev.preventDefault(); $('#loginErr').textContent = '';
  try { await api('login', { method: 'POST', json: { password: $('#pass').value } }); $('#pass').value = ''; load(); }
  catch (x) { $('#loginErr').textContent = x.message; }
};
$('#logout').onclick = async () => { await api('logout', { method: 'POST' }); show(false); };
load().catch(() => show(false));
