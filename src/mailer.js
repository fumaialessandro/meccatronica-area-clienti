// Invio email e motore dei promemoria.
const nodemailer = require("nodemailer");
const S = require("./scadenze");
const DB = require("./db");

const FROM = process.env.MAIL_FROM || "Meccatronica Fumai <info@meccatronicafumai.it>";
const TEL = process.env.OFFICINA_TEL || "366 159 0519";

let transport = null;
function getTransport() {
  if (transport) return transport;
  if (!process.env.SMTP_HOST) return null; // modalità "prova": nessun invio reale
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE) === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport;
}

async function inviaEmail(to, subject, text) {
  const t = getTransport();
  if (!t) {
    console.log(`[PROVA email] a=${to} | oggetto="${subject}"`);
    return { dryRun: true };
  }
  return t.sendMail({ from: FROM, to, subject, text });
}

function testoPromemoria(cliente, veicolo, tipo, scadenzaISO, baseUrl) {
  const nome = cliente.nome ? cliente.nome.split(" ")[0] : "ciao";
  const data = S.formatIt(scadenzaISO);
  const cosa = tipo === "revisione" ? "la revisione" : "il tagliando";
  const targa = veicolo.targa || "";
  const modello = veicolo.modello || "la tua auto";
  const oggetto = tipo === "revisione"
    ? `Promemoria revisione in scadenza — ${targa}`
    : `Promemoria tagliando — ${modello} ${targa}`;
  const extra = tipo === "revisione"
    ? "La revisione è obbligatoria per circolare: prenota per tempo per evitare sanzioni."
    : "Quando preferisci possiamo fissarti un appuntamento comodo.";
  const unsub = `${baseUrl}/disiscrizione/${cliente.unsub_token}`;
  const testo =
`Ciao ${nome},

ti ricordiamo che ${cosa} della tua ${modello} (${targa}) è in scadenza il ${data}.
${extra}

Puoi prenotare rispondendo a questa email o scrivendoci/chiamando il ${TEL}.

A presto,
Meccatronica Fumai
Via Cesenatico, Modugno (BA) · ${TEL}

—
Se non desideri più ricevere questi promemoria: ${unsub}`;
  return { oggetto, testo };
}

// Controlla tutte le scadenze e invia i promemoria dovuti.
async function eseguiPromemoria({ oggi = new Date(), baseUrl = process.env.BASE_URL || "http://localhost:3000" } = {}) {
  const veicoli = DB.veicoliConCliente();
  const esito = { controllati: veicoli.length, inviati: 0, saltati: 0, dettagli: [] };

  for (const v of veicoli) {
    const scadenze = [
      { tipo: "tagliando", iso: S.prossimoTagliando(v) },
      { tipo: "revisione", iso: S.prossimaRevisione(v) },
    ];
    for (const s of scadenze) {
      if (!s.iso) continue;
      const giorni = S.giorniA(s.iso, oggi);
      const ms = S.milestoneAttuale(giorni);
      if (!ms) continue;                       // fuori dalle finestre 60/30/15
      if (!v.consenso) { esito.saltati++; continue; }
      if (!v.email) { esito.saltati++; continue; }
      if (DB.giaInviato(v.id, s.tipo, ms, s.iso)) { esito.saltati++; continue; }

      const { oggetto, testo } = testoPromemoria(
        { nome: v.cliente_nome, email: v.email, unsub_token: v.unsub_token }, v, s.tipo, s.iso, baseUrl
      );
      try {
        await inviaEmail(v.email, oggetto, testo);
        DB.registraInvio(v.id, s.tipo, ms, s.iso);
        esito.inviati++;
        esito.dettagli.push(`${v.targa}: ${s.tipo} (${ms} gg) -> ${v.email}`);
      } catch (e) {
        esito.dettagli.push(`ERRORE ${v.targa} ${s.tipo}: ${e.message}`);
      }
    }
  }
  return esito;
}

module.exports = { inviaEmail, eseguiPromemoria, testoPromemoria };
