const express = require('express'), multer = require('multer'), ExcelJS = require('exceljs');
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const { db, dir } = require('./db');

const PASSWORD = process.env.ADMIN_PASSWORD;
if (!PASSWORD) { console.error('Falta la variable ADMIN_PASSWORD'); process.exit(1); }
const keyFile = path.join(dir, '.session-key');
if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(32), { mode: 0o600 });
const key = fs.readFileSync(keyFile);
const sign = s => crypto.createHmac('sha256', key).update(s + '|' + PASSWORD).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(
  crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());

const FIELDS = [
  ['nombre','Nombre'],['apellido','Apellido'],['puesto','Puesto'],['area','Área'],['local','Local'],
  ['modalidad','Modalidad'],['jefe','Reporta a'],['estado','Estado'],['ingreso','Fecha de ingreso'],
  ['baja','Fecha de baja'],['dni','DNI'],['cuil','CUIL'],['nacimiento','Fecha de nacimiento'],
  ['telefono','Teléfono'],['email','Email'],['domicilio','Domicilio'],['emergencia','Contacto de emergencia'],['notas','Notas']];
const keys = FIELDS.map(f => f[0]);
const clean = o => Object.fromEntries(keys.map(k => [k, String(o[k] ?? '').trim()]));
const insert = p => db.prepare(`INSERT INTO personal (${keys}) VALUES (${keys.map(() => '?')})`)
  .run(...keys.map(k => p[k]));
const update = (id, p) => db.prepare(`UPDATE personal SET ${keys.map(k => k + '=?')} WHERE id=?`)
  .run(...keys.map(k => p[k]), id);

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'" });
  if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '100kb' }));
// Bloqueo simple por IP: 5 intentos fallidos => 15 minutos
const fails = new Map();
app.post('/api/login', (req, res) => {
  const ip = req.ip, f = fails.get(ip) || { n: 0, until: 0 };
  if (f.until > Date.now()) return res.status(429).json({ error: 'Demasiados intentos. Probá de nuevo en 15 minutos' });
  if (!same(req.body.password || '', PASSWORD)) {
    f.n++; if (f.n >= 5) { f.n = 0; f.until = Date.now() + 15 * 60e3; } fails.set(ip, f);
    return setTimeout(() => res.status(401).json({ error: 'Clave incorrecta' }), 800);
  }
  fails.delete(ip);
  const exp = String(Date.now() + 12 * 3600e3);
  res.setHeader('Set-Cookie', `s=${exp}.${sign(exp)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`);
  res.json({ ok: true });
});
app.post('/api/logout', (req, res) => {
  res.setHeader('Set-Cookie', 's=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); res.json({ ok: true });
});
app.use('/api', (req, res, next) => {
  const m = /(?:^|;\s*)s=(\d+)\.([a-f0-9]+)/.exec(req.headers.cookie || '');
  if (m && +m[1] > Date.now() && same(m[2], sign(m[1]))) return next();
  res.status(401).json({ error: 'Iniciá sesión' });
});

const log = (accion, detalle) => db.prepare('INSERT INTO auditoria (fecha, accion, detalle) VALUES (?, ?, ?)')
  .run(new Date().toISOString(), accion, detalle);
app.get('/api/auditoria', (req, res) => res.json(db.prepare('SELECT * FROM auditoria ORDER BY id DESC LIMIT 200').all()));
app.get('/api/personal', (req, res) =>
  res.json(db.prepare('SELECT * FROM personal ORDER BY apellido COLLATE NOCASE, nombre').all()));
app.post('/api/personal', (req, res) => {
  const p = clean(req.body);
  if (!p.nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  p.estado ||= 'Activo'; insert(p); log('alta', `${p.nombre} ${p.apellido}`); res.json({ ok: true });
});
app.put('/api/personal/:id', (req, res) => {
  const p = clean(req.body);
  if (!p.nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  const old = db.prepare('SELECT * FROM personal WHERE id=?').get(req.params.id);
  if (!old) return res.status(404).json({ error: 'No existe esa ficha' });
  update(req.params.id, p);
  const cambios = keys.filter(k => String(old[k] ?? '') !== p[k]);
  if (cambios.length) log('edición', `${p.nombre} ${p.apellido}: ${cambios.join(', ')}`);
  res.json({ ok: true });
});
app.delete('/api/personal/:id', (req, res) => {
  const old = db.prepare('SELECT nombre, apellido FROM personal WHERE id=?').get(req.params.id);
  if (old) log('eliminación', `${old.nombre} ${old.apellido}`);
  db.prepare('DELETE FROM personal WHERE id=?').run(req.params.id); res.json({ ok: true });
});

app.get('/api/puestos', (req, res) => res.json(db.prepare('SELECT * FROM puestos ORDER BY area, id').all()));
app.post('/api/puestos', (req, res) => {
  const n = String(req.body.nombre || '').trim(), a = String(req.body.area || '').trim();
  if (!n || !a) return res.status(400).json({ error: 'Completá puesto y área' });
  try { db.prepare('INSERT INTO puestos (nombre, area) VALUES (?, ?)').run(n, a); }
  catch { return res.status(400).json({ error: 'Ese puesto ya existe' }); }
  res.json({ ok: true });
});
app.delete('/api/puestos/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM puestos WHERE id=?').get(req.params.id);
  if (p && db.prepare('SELECT 1 FROM personal WHERE puesto = ? COLLATE NOCASE').get(p.nombre))
    return res.status(400).json({ error: 'Hay personas con ese puesto, cambiáselo primero' });
  db.prepare('DELETE FROM puestos WHERE id=?').run(req.params.id); res.json({ ok: true });
});

app.get('/api/export', async (req, res) => {
  log('exportación', 'Excel completo');
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Personal');
  ws.columns = FIELDS.map(([k, h]) => ({ key: k, header: h, width: 22 }));
  ws.getRow(1).font = { bold: true };
  ws.addRows(db.prepare('SELECT * FROM personal ORDER BY apellido, nombre').all());
  res.attachment(`personal-${new Date().toISOString().slice(0, 10)}.xlsx`);
  await wb.xlsx.write(res); res.end();
});
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5e6 } });
app.post('/api/import', upload.single('file'), async (req, res) => {
  let ws;
  if (!req.file) return res.status(400).json({ error: 'Elegí un archivo' });
  try { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(req.file.buffer); ws = wb.worksheets[0]; }
  catch { return res.status(400).json({ error: 'No pude leer el archivo. Tiene que ser .xlsx' }); }
  if (!ws) return res.status(400).json({ error: 'El archivo no tiene hojas' });
  const cols = {};
  ws?.getRow(1).eachCell((c, i) => {
    const f = FIELDS.find(f => f[1].toLowerCase() === c.text.trim().toLowerCase());
    if (f) cols[i] = f[0];
  });
  if (!Object.values(cols).includes('nombre')) return res.status(400).json({ error: 'Falta la columna Nombre' });
  let nuevos = 0, actualizados = 0;
  const kname = (n, a) => (n + '|' + (a || '')).toLowerCase();
  const existentes = new Map(db.prepare('SELECT * FROM personal').all().map(r => [kname(r.nombre, r.apellido), r]));
  db.exec('BEGIN');
  try {
    ws.eachRow((row, n) => {
      if (n === 1) return;
      const got = {};
      for (const [i, k] of Object.entries(cols)) {
        const c = row.getCell(+i);
        got[k] = (c.value instanceof Date ? c.value.toISOString().slice(0, 10) : c.text).trim();
      }
      if (!got.nombre) return;
      const old = existentes.get(kname(got.nombre, got.apellido));
      if (old) {
        for (const k in got) if (!got[k]) delete got[k];   // una celda vacía no pisa lo ya cargado
        update(old.id, clean({ ...old, ...got })); actualizados++;
      } else { const p = clean(got); p.estado ||= 'Activo'; insert(p); existentes.set(kname(p.nombre, p.apellido), p); nuevos++; }
    });
    log('importación', `${nuevos} nuevas, ${actualizados} actualizadas`);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); return res.status(500).json({ error: e.message }); }
  res.json({ nuevos, actualizados });
});

app.use(express.static(path.join(__dirname, 'public')));
app.listen(process.env.PORT || 3000, () => console.log('RRHH escuchando en', process.env.PORT || 3000));
