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
  render(); renderPuestos(); renderOrg();
}
function fill(sel, first, vals) {
  const cur = sel.value;
  sel.replaceChildren(el('option', { value: '', textContent: first }), ...vals.filter(Boolean).sort().map(v => el('option', { textContent: v })));
  sel.value = vals.includes(cur) ? cur : '';
}
const full = p => (p.nombre + ' ' + p.apellido).trim();
const av = (p, cls = '') => p.foto ? el('span', { className: 'av ' + cls }, el('img', { src: `/api/fotos/${p.id}?v=${p.foto}`, alt: '', loading: 'lazy' }))
  : el('span', { className: 'av ' + cls, textContent: ini(p) });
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
    el('td', { className: 'n' }, av(p), full(p)),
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
  $('#dlgAv').replaceWith(Object.assign(p ? av(p, 'big') : el('span', { className: 'av big', textContent: '+' }), { id: 'dlgAv' }));
  $('#fotoBox').classList.toggle('off', !p); $('#fotoBox').title = p ? 'Cambiar foto' : 'Guardá la ficha para poder cargar la foto';
  $('#quitarFoto').hidden = !(p && p.foto);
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
const HERO = { personal: ['Nuestra gente', 'Las personas detrás de cada aventura.'], organigrama: ['Organigrama', 'Quién es quién y cómo trabajamos juntos.'], puestos: ['Puestos y áreas', 'Cómo nos organizamos para hacer lo que hacemos.'] };
document.querySelectorAll('header nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('header nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('main').forEach(m => m.hidden = m.id !== b.dataset.tab);
  [$('#heroTitle').textContent, $('#heroSub').textContent] = HERO[b.dataset.tab];
  if (b.dataset.tab === 'organigrama') { renderOrg(); oficial(); }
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

// ---------- Fotos ----------
$('#fotoFile').onchange = async ev => {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f || !editId) return;
  const body = new FormData(); body.append('file', f);
  try { await api('fotos/' + editId, { method: 'POST', body }); toast('Foto actualizada'); await load(); open_(gente.find(g => g.id === editId)); }
  catch (x) { toast(x.message, 1); }
};
$('#quitarFoto').onclick = async () => {
  if (!confirm('¿Quitar la foto?')) return;
  try { await api('fotos/' + editId, { method: 'DELETE' }); toast('Foto quitada'); await load(); open_(gente.find(g => g.id === editId)); }
  catch (x) { toast(x.message, 1); }
};
$('#fotos').onchange = async ev => {
  const body = new FormData(); for (const f of ev.target.files) body.append('files', f); ev.target.value = '';
  try { const r = await api('fotos', { method: 'POST', body });
    toast(`${r.asignadas} fotos cargadas` + (r.sinCoincidencia.length ? ` · ${r.sinCoincidencia.length} sin coincidencia` : ''), r.asignadas === 0);
    if (r.sinCoincidencia.length) console.warn('Fotos sin coincidencia:', r.sinCoincidencia);
    load(); }
  catch (x) { toast(x.message, 1); }
};

// ---------- Organigrama ----------
let orgVista = 'equipo', foco = null;
function arbol() {
  const act = gente.filter(p => p.estado !== 'Baja'), byName = new Map(act.map(p => [norm(full(p)), p])), hijos = new Map();
  const jefeDe = p => { const j = byName.get(norm(p.jefe)); return j && j !== p ? j : null; };
  for (const p of act) { const j = jefeDe(p); if (j) { if (!hijos.has(j.id)) hijos.set(j.id, []); hijos.get(j.id).push(p); } }
  const orden = (a, b) => (a.puesto === 'Eventual') - (b.puesto === 'Eventual') || (hijos.has(b.id) - hijos.has(a.id)) || full(a).localeCompare(full(b), 'es');
  for (const l of hijos.values()) l.sort(orden);
  const raices = act.filter(p => !jefeDe(p)).sort((a, b) => (hijos.get(b.id)?.length || 0) - (hijos.get(a.id)?.length || 0));
  const total = (p, seen = new Set()) => { if (seen.has(p.id)) return 0; seen.add(p.id); return (hijos.get(p.id) || []).reduce((n, h) => n + 1 + total(h, seen), 0); };
  return { act, hijos, raices, jefeDe, total };
}
function renderOrg() {
  const t = arbol(), view = $('#orgView');
  if (!t.act.length) { $('#crumbs').replaceChildren(); view.replaceChildren(el('p', { className: 'empty', textContent: 'Cargá personas y completá "Reporta a" para ver el organigrama.' })); return; }
  if (orgVista === 'completo') {
    $('#crumbs').replaceChildren();
    const nodo = (p, seen) => {
      const hs = seen.has(p.id) ? [] : (t.hijos.get(p.id) || []); seen.add(p.id);
      const tag = el('span', { className: 'node', onclick: e => { e.preventDefault(); open_(p); } }, av(p), el('span', {}, el('b', { textContent: full(p) }), ' ', el('small', { textContent: p.puesto })));
      if (!hs.length) return el('li', {}, tag);
      return el('li', {}, el('details', { open: true }, el('summary', {}, tag, el('span', { className: 'cnt', textContent: `▾ ${hs.length}` })), el('ul', {}, ...hs.map(h => nodo(h, seen)))));
    };
    const seen = new Set();
    view.replaceChildren(el('ul', { className: 'tree' }, ...t.raices.map(r => nodo(r, seen))));
    return;
  }
  let p = foco && t.act.find(x => x.id === foco);
  if (!p && t.raices.length === 1) p = t.raices[0];
  // Ruta
  const ruta = []; for (let x = p, seen = new Set(); x && !seen.has(x.id); seen.add(x.id), x = t.jefeDe(x)) ruta.unshift(x);
  const crumbs = [el('button', { textContent: 'Patagonia Argentina', onclick: () => { foco = null; renderOrg(); } })];
  ruta.forEach((x, i) => crumbs.push(el('i', { textContent: '/' }), i === ruta.length - 1 ? el('b', { textContent: full(x) }) : el('button', { textContent: full(x), onclick: () => { foco = x.id; renderOrg(); } })));
  $('#crumbs').replaceChildren(...crumbs);
  const tarjeta = h => {
    const n = t.hijos.get(h.id)?.length || 0;
    return el('div', { className: 'member', onclick: () => n ? (foco = h.id, renderOrg(), window.scrollTo({ top: 0, behavior: 'smooth' })) : open_(h), title: n ? 'Ver su equipo' : 'Ver ficha' },
      h.modalidad === 'Eventual' || h.puesto === 'Eventual' ? el('span', { className: 'ev', textContent: 'Eventual' }) : '',
      av(h), el('h4', { textContent: full(h) }), el('p', { textContent: [h.puesto, h.local !== 'Oficina' && h.local].filter(Boolean).join(' · ') }),
      n ? el('span', { className: 'equipo', textContent: `Equipo de ${n} →` }) : '');
  };
  if (!p) { view.replaceChildren(el('div', { className: 'team' }, ...t.raices.map(tarjeta))); return; }
  const directos = t.hijos.get(p.id) || [];
  view.replaceChildren(
    el('div', { className: 'lead' }, av(p), el('div', {}, el('h2', { textContent: full(p) }), el('p', { textContent: [p.puesto, p.area].filter(Boolean).join(' · ') }),
      el('button', { className: 'link', textContent: 'Ver ficha', onclick: () => open_(p) })),
      el('div', { className: 'nums' }, el('div', {}, el('b', { textContent: directos.length }), el('span', { textContent: 'a cargo directo' })),
        el('div', {}, el('b', { textContent: t.total(p) }), el('span', { textContent: 'en toda el área' })))),
    directos.length ? el('div', { className: 'team' }, ...directos.map(tarjeta)) : el('p', { className: 'empty', textContent: 'No tiene personas a cargo.' }));
}
document.querySelectorAll('#orgVista button').forEach(b => b.onclick = () => {
  orgVista = b.dataset.v; document.querySelectorAll('#orgVista button').forEach(x => x.classList.toggle('on', x === b)); renderOrg(); });
async function oficial() {
  const m = await api('organigrama').catch(() => null);
  $('#oficial').replaceChildren(...(m ? ['Versión oficial: ', el('a', { href: '/api/organigrama/archivo', textContent: m.nombre }),
    ` · ${new Date(m.fecha).toLocaleDateString('es-AR')}`] : ['Todavía no se subió la versión oficial']));
}
$('#orgFile').onchange = async ev => {
  const body = new FormData(); body.append('file', ev.target.files[0]); ev.target.value = '';
  try { await api('organigrama', { method: 'POST', body }); toast('Organigrama oficial subido'); oficial(); } catch (x) { toast(x.message, 1); }
};
