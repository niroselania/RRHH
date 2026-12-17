const $ = s => document.querySelector(s);
const el = (t, props = {}, ...kids) => { const e = Object.assign(document.createElement(t), props); e.append(...kids); return e; };
let gente = [], puestos = [], editId = null;
const form = $('#ficha'), dlg = $('#dlg');
async function api(url, opt = {}) {
  if (opt.json) { opt.body = JSON.stringify(opt.json); opt.headers = { 'Content-Type': 'application/json' }; }
  const r = await fetch('/api/' + url, opt), d = await r.json();
  if (r.status === 401 && url !== 'login') { show(false); throw new Error(d.error); }
  if (!r.ok) throw new Error(d.error);
  return d;
}
function show(ok) { $('#login').hidden = ok; $('#app').hidden = !ok; }
async function load() {
  [gente, puestos] = await Promise.all([api('personal'), api('puestos')]);
  show(true);
  fill($('#fArea'), 'Todas las áreas', [...new Set(puestos.map(p => p.area).concat(gente.map(p => p.area)))]);
  fill($('#fLocal'), 'Todos los locales', [...new Set(gente.map(p => p.local))]);
  $('#areas').replaceChildren(...[...new Set(puestos.map(p => p.area))].map(a => el('option', { value: a })));
  $('#gente').replaceChildren(...gente.map(p => el('option', { value: full(p) })));
  render(); renderPuestos();
}
function fill(sel, first, vals) {
  const cur = sel.value;
  sel.replaceChildren(el('option', { value: '', textContent: first }), ...vals.filter(Boolean).sort().map(v => el('option', { textContent: v })));
  sel.value = vals.includes(cur) ? cur : '';
}
const full = p => (p.nombre + ' ' + p.apellido).trim();
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function render() {
  const act = gente.filter(p => p.estado !== 'Baja');
  const stat = (n, t) => el('div', { className: 'stat' }, el('b', { textContent: n }), el('span', { textContent: t }));
  $('#stats').replaceChildren(stat(act.length, 'Activos'), stat(act.filter(p => p.modalidad === 'Eventual').length, 'Eventuales'),
    stat(act.filter(p => p.local === 'Buenos Aires').length, 'Buenos Aires'), stat(act.filter(p => p.local === 'Bariloche').length, 'Bariloche'));
  const q = norm($('#q').value), a = $('#fArea').value, l = $('#fLocal').value, e = $('#fEstado').value;
  const list = gente.filter(p => (!a || p.area === a) && (!l || p.local === l) && (!e || p.estado === e)
    && (!q || norm([full(p), p.puesto, p.dni, p.cuil, p.email].join(' ')).includes(q)));
  $('#rows').replaceChildren(...list.map(p => el('tr', { onclick: () => open_(p) },
    el('td', {}, el('span', { className: 'av', textContent: (p.nombre[0] || '') + (p.apellido[0] || '') }), full(p)),
    ...['puesto', 'area', 'local', 'modalidad', 'jefe'].map(k => el('td', { textContent: p[k] })))));
  $('#empty').hidden = list.length > 0;
}
function renderPuestos() {
  const by = Object.groupBy(puestos, p => p.area);
  $('#puestosList').replaceChildren(...Object.entries(by).map(([area, ps]) => el('div', { className: 'card' }, el('h4', { textContent: area }),
    ...ps.map(p => el('div', {}, el('span', { textContent: p.nombre }),
      el('small', { textContent: gente.filter(g => g.estado !== 'Baja' && g.puesto.toLowerCase() === p.nombre.toLowerCase()).length }),
      el('button', { textContent: '✕', title: 'Eliminar puesto', onclick: async () => {
        if (!confirm('¿Eliminar el puesto ' + p.nombre + '?')) return;
        try { await api('puestos/' + p.id, { method: 'DELETE' }); load(); } catch (x) { alert(x.message); } } }))))));
}
function open_(p) {
  editId = p ? p.id : null; form.reset();
  const names = puestos.map(x => x.nombre);
  if (p && p.puesto && !names.includes(p.puesto)) names.push(p.puesto);
  form.puesto.replaceChildren(el('option'), ...names.map(n => el('option', { textContent: n })));
  if (p) for (const k in p) if (form.elements[k]) form.elements[k].value = p[k];
  $('#dlgTitle').textContent = p ? full(p) : 'Nueva persona';
  $('#del').hidden = !p; dlg.showModal();
}
form.puesto.onchange = () => { const p = puestos.find(x => x.nombre === form.puesto.value); if (p) form.area.value = p.area; };
form.onsubmit = async ev => {
  ev.preventDefault();
  try { await api('personal' + (editId ? '/' + editId : ''), { method: editId ? 'PUT' : 'POST', json: Object.fromEntries(new FormData(form)) }); dlg.close(); load(); }
  catch (x) { alert(x.message); }
};
$('#del').onclick = async () => {
  if (!confirm('Esto borra la ficha para siempre. Si la persona se fue, conviene ponerla en estado Baja.\n\n¿Eliminar igual?')) return;
  await api('personal/' + editId, { method: 'DELETE' }); dlg.close(); load();
};
$('#cancel').onclick = () => dlg.close();
$('#new').onclick = () => open_(null);
['#q', '#fArea', '#fLocal', '#fEstado'].forEach(s => $(s).oninput = render);
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('main').forEach(m => m.hidden = m.id !== b.dataset.tab);
});
$('#addPuesto').onsubmit = async ev => {
  ev.preventDefault(); const f = ev.target;
  try { await api('puestos', { method: 'POST', json: Object.fromEntries(new FormData(f)) }); f.reset(); load(); } catch (x) { alert(x.message); }
};
$('#file').onchange = async ev => {
  const body = new FormData(); body.append('file', ev.target.files[0]);
  try { const r = await api('import', { method: 'POST', body }); alert(`Listo: ${r.nuevos} nuevas, ${r.actualizados} actualizadas`); load(); }
  catch (x) { alert(x.message); }
  ev.target.value = '';
};
$('#login').onsubmit = async ev => {
  ev.preventDefault(); $('#loginErr').textContent = '';
  try { await api('login', { method: 'POST', json: { password: $('#pass').value } }); $('#pass').value = ''; load(); }
  catch (x) { $('#loginErr').textContent = x.message; }
};
$('#logout').onclick = async () => { await api('logout', { method: 'POST' }); show(false); };
load().catch(() => show(false));
