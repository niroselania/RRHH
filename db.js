const { DatabaseSync } = require('node:sqlite');
const fs = require('fs'), path = require('path');
const dir = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(path.join(dir, 'rrhh.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS puestos (
  id INTEGER PRIMARY KEY, nombre TEXT UNIQUE NOT NULL COLLATE NOCASE, area TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS personal (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL, apellido TEXT NOT NULL DEFAULT '',
  puesto TEXT DEFAULT '', area TEXT DEFAULT '', local TEXT DEFAULT '',
  modalidad TEXT DEFAULT '', jefe TEXT DEFAULT '', estado TEXT DEFAULT 'Activo',
  ingreso TEXT DEFAULT '', baja TEXT DEFAULT '', dni TEXT DEFAULT '', cuil TEXT DEFAULT '',
  nacimiento TEXT DEFAULT '', telefono TEXT DEFAULT '', email TEXT DEFAULT '',
  domicilio TEXT DEFAULT '', emergencia TEXT DEFAULT '', notas TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS fotos (id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, data BLOB NOT NULL, v INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS auditoria (id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, accion TEXT NOT NULL, detalle TEXT DEFAULT '');
`);
if (!db.prepare('SELECT count(*) n FROM puestos').get().n) {
  const ins = db.prepare('INSERT INTO puestos (nombre, area) VALUES (?, ?)');
  for (const [area, list] of Object.entries(require('./puestos.json')))
    for (const p of list) ins.run(p, area);
}
module.exports = { db, dir };
