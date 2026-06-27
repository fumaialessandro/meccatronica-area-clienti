// Logica di calcolo delle scadenze (tagliando e revisione).
// Nessuna dipendenza esterna: facile da testare.

const MESI = ["gennaio","febbraio","marzo","aprile","maggio","giugno",
  "luglio","agosto","settembre","ottobre","novembre","dicembre"];

function toISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const g = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${g}`;
}

// Aggiunge mesi gestendo i fine-mese (es. 31 gen + 1 mese = 28/29 feb).
function addMonths(iso, months) {
  if (!iso) return null;
  const d = new Date(iso + "T00:00:00");
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, dim));
  return toISO(d);
}

function prossimoTagliando(v) {
  if (!v.ultimo_tagliando) return null;
  const mesi = v.intervallo_tagliando_mesi || 12;
  return addMonths(v.ultimo_tagliando, mesi);
}

function prossimaRevisione(v) {
  if (v.ultima_revisione) return addMonths(v.ultima_revisione, 24);
  if (v.immatricolazione) return addMonths(v.immatricolazione, 48); // prima revisione
  return null;
}

function giorniA(iso, oggi = new Date()) {
  if (!iso) return null;
  const a = new Date(iso + "T00:00:00");
  const t = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
  return Math.round((a - t) / 86400000);
}

function stato(giorni) {
  if (giorni === null || giorni === undefined) return { key: "NA", label: "—" };
  if (giorni < 0) return { key: "SCADUTO", label: "Scaduto" };
  if (giorni <= 15) return { key: "15G", label: "15 giorni" };
  if (giorni <= 30) return { key: "1M", label: "1 mese" };
  if (giorni <= 60) return { key: "2M", label: "2 mesi" };
  return { key: "OK", label: "In regola" };
}

// Restituisce l'unica milestone applicabile oggi (60/30/15) o null.
function milestoneAttuale(giorni) {
  if (giorni === null || giorni === undefined) return null;
  if (giorni >= 0 && giorni <= 15) return 15;
  if (giorni > 15 && giorni <= 30) return 30;
  if (giorni > 30 && giorni <= 60) return 60;
  return null;
}

function formatIt(iso) {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return `${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`;
}

function etichettaGiorni(giorni) {
  if (giorni === null || giorni === undefined) return "—";
  if (giorni < 0) return `Scaduto da ${-giorni} giorni`;
  if (giorni === 0) return "Scade oggi";
  return `Tra ${giorni} giorni`;
}

module.exports = {
  toISO, addMonths, prossimoTagliando, prossimaRevisione,
  giorniA, stato, milestoneAttuale, formatIt, etichettaGiorni, MESI,
};
