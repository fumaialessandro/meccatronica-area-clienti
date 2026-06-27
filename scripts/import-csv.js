// Importa clienti/veicoli da un file CSV.
// Uso:  node scripts/import-csv.js clienti.csv
// Colonne attese (intestazione, separatore , o ;):
// targa,modello,cliente,telefono,email,immatricolazione,ultimo_tagliando,intervallo,ultima_revisione,consenso
// Le date possono essere AAAA-MM-GG oppure GG/MM/AAAA.

const fs = require("fs");
const DB = require("../src/db");

function parseCSV(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n").filter(l => l.trim() !== "");
  if (!lines.length) return [];
  const sep = lines[0].includes(";") && !lines[0].includes(",") ? ";" : (lines[0].split(";").length > lines[0].split(",").length ? ";" : ",");
  const parseLine = (line) => {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else {
        if (ch === '"') q = true;
        else if (ch === sep) { out.push(cur); cur = ""; }
        else cur += ch;
      }
    }
    out.push(cur);
    return out.map(s => s.trim());
  };
  const head = parseLine(lines[0]).map(h => h.toLowerCase());
  return lines.slice(1).map(l => {
    const cells = parseLine(l), row = {};
    head.forEach((h, i) => row[h] = cells[i] || "");
    return row;
  });
}

function toISO(v) {
  if (!v) return null;
  v = v.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

const file = process.argv[2];
if (!file) { console.error("Indica il file: node scripts/import-csv.js clienti.csv"); process.exit(1); }

const rows = parseCSV(fs.readFileSync(file, "utf8"));
let creati = 0, saltati = 0;
for (const r of rows) {
  const targa = (r.targa || "").toUpperCase().replace(/\s+/g, "");
  if (!targa) { saltati++; continue; }
  if (DB.veicoloPerTarga(targa)) { saltati++; continue; }
  let cliente = DB.trovaClientePerTelefono(r.telefono);
  const consenso = ["", "1", "si", "sì", "true", "x"].includes((r.consenso || "1").toLowerCase());
  const clienteId = cliente ? cliente.id : DB.creaCliente({
    nome: r.cliente, telefono: r.telefono, email: r.email, consenso,
  });
  DB.creaVeicolo(clienteId, {
    targa, modello: r.modello,
    immatricolazione: toISO(r.immatricolazione),
    intervallo_tagliando_mesi: Number(r.intervallo) || 12,
    ultimo_tagliando: toISO(r.ultimo_tagliando),
    ultima_revisione: toISO(r.ultima_revisione),
  });
  creati++;
}
console.log(`Import completato: ${creati} veicoli aggiunti, ${saltati} saltati.`);
