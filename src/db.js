// Strato database (SQLite tramite better-sqlite3).
const Database = require("better-sqlite3");
const crypto = require("crypto");
const path = require("path");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "..", "dati.db");
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS clienti (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT,
  telefono TEXT,
  email TEXT,
  consenso INTEGER DEFAULT 1,
  unsub_token TEXT
);
CREATE TABLE IF NOT EXISTS veicoli (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL,
  targa TEXT UNIQUE,
  modello TEXT,
  immatricolazione TEXT,
  intervallo_tagliando_mesi INTEGER DEFAULT 12,
  ultimo_tagliando TEXT,
  ultima_revisione TEXT,
  FOREIGN KEY (cliente_id) REFERENCES clienti(id)
);
CREATE TABLE IF NOT EXISTS promemoria_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  veicolo_id INTEGER NOT NULL,
  tipo TEXT NOT NULL,
  milestone INTEGER NOT NULL,
  scadenza TEXT NOT NULL,
  inviato_il TEXT NOT NULL,
  UNIQUE (veicolo_id, tipo, milestone, scadenza)
);
`);

const soloCifre = (s) => (s || "").replace(/\D+/g, "");

function trovaClientePerTelefono(tel) {
  const t = soloCifre(tel);
  return db.prepare("SELECT * FROM clienti WHERE replace(replace(telefono,' ',''),'+','') LIKE ?")
    .get("%" + t + "%") ||
    db.prepare("SELECT * FROM clienti").all().find(c => soloCifre(c.telefono) === t) || null;
}

function creaCliente({ nome, telefono, email, consenso }) {
  const token = crypto.randomUUID();
  const info = db.prepare(
    "INSERT INTO clienti (nome, telefono, email, consenso, unsub_token) VALUES (?,?,?,?,?)"
  ).run(nome || "", telefono || "", email || "", consenso ? 1 : 0, token);
  return info.lastInsertRowid;
}

function aggiornaCliente(id, { nome, telefono, email, consenso }) {
  db.prepare("UPDATE clienti SET nome=?, telefono=?, email=?, consenso=? WHERE id=?")
    .run(nome || "", telefono || "", email || "", consenso ? 1 : 0, id);
}

function creaVeicolo(clienteId, v) {
  const info = db.prepare(`INSERT INTO veicoli
    (cliente_id, targa, modello, immatricolazione, intervallo_tagliando_mesi, ultimo_tagliando, ultima_revisione)
    VALUES (?,?,?,?,?,?,?)`).run(
    clienteId, (v.targa || "").toUpperCase().replace(/\s+/g, ""), v.modello || "",
    v.immatricolazione || null, v.intervallo_tagliando_mesi || 12,
    v.ultimo_tagliando || null, v.ultima_revisione || null
  );
  return info.lastInsertRowid;
}

function aggiornaVeicolo(id, v) {
  db.prepare(`UPDATE veicoli SET targa=?, modello=?, immatricolazione=?,
    intervallo_tagliando_mesi=?, ultimo_tagliando=?, ultima_revisione=? WHERE id=?`).run(
    (v.targa || "").toUpperCase().replace(/\s+/g, ""), v.modello || "",
    v.immatricolazione || null, v.intervallo_tagliando_mesi || 12,
    v.ultimo_tagliando || null, v.ultima_revisione || null, id
  );
}

function veicoliConCliente() {
  return db.prepare(`SELECT v.*, c.nome AS cliente_nome, c.telefono, c.email, c.consenso, c.unsub_token
    FROM veicoli v JOIN clienti c ON c.id = v.cliente_id`).all();
}
function veicoloConCliente(id) {
  return db.prepare(`SELECT v.*, c.nome AS cliente_nome, c.telefono, c.email, c.consenso, c.unsub_token
    FROM veicoli v JOIN clienti c ON c.id = v.cliente_id WHERE v.id=?`).get(id);
}
function veicoliDelCliente(clienteId) {
  return db.prepare("SELECT * FROM veicoli WHERE cliente_id=?").all(clienteId);
}
function veicoloPerTarga(targa) {
  return db.prepare("SELECT * FROM veicoli WHERE targa=?").get((targa || "").toUpperCase().replace(/\s+/g, ""));
}
function getCliente(id) { return db.prepare("SELECT * FROM clienti WHERE id=?").get(id); }
function clientePerUnsub(token) { return db.prepare("SELECT * FROM clienti WHERE unsub_token=?").get(token); }

function eliminaVeicolo(id) {
  const v = db.prepare("SELECT cliente_id FROM veicoli WHERE id=?").get(id);
  db.prepare("DELETE FROM veicoli WHERE id=?").run(id);
  db.prepare("DELETE FROM promemoria_log WHERE veicolo_id=?").run(id);
  if (v) {
    const altri = db.prepare("SELECT COUNT(*) n FROM veicoli WHERE cliente_id=?").get(v.cliente_id).n;
    if (altri === 0) db.prepare("DELETE FROM clienti WHERE id=?").run(v.cliente_id);
  }
}

function giaInviato(veicoloId, tipo, milestone, scadenza) {
  return !!db.prepare(
    "SELECT 1 FROM promemoria_log WHERE veicolo_id=? AND tipo=? AND milestone=? AND scadenza=?"
  ).get(veicoloId, tipo, milestone, scadenza);
}
function registraInvio(veicoloId, tipo, milestone, scadenza) {
  db.prepare(
    "INSERT OR IGNORE INTO promemoria_log (veicolo_id, tipo, milestone, scadenza, inviato_il) VALUES (?,?,?,?,?)"
  ).run(veicoloId, tipo, milestone, scadenza, new Date().toISOString());
}

function impostaConsenso(clienteId, val) {
  db.prepare("UPDATE clienti SET consenso=? WHERE id=?").run(val ? 1 : 0, clienteId);
}

module.exports = {
  db, soloCifre, trovaClientePerTelefono, creaCliente, aggiornaCliente,
  creaVeicolo, aggiornaVeicolo, veicoliConCliente, veicoloConCliente,
  veicoliDelCliente, veicoloPerTarga, getCliente, clientePerUnsub,
  eliminaVeicolo, giaInviato, registraInvio, impostaConsenso,
};
