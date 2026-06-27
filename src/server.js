// Server dell'applicazione: rotte, accesso, invio automatico.
require("dotenv").config();
const express = require("express");
const crypto = require("crypto");
const path = require("path");
const cron = require("node-cron");

const DB = require("./db");
const V = require("./views");
const { eseguiPromemoria } = require("./mailer");

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.SESSION_SECRET || "cambia-questa-chiave";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "fumai";
const CRON_KEY = process.env.CRON_KEY || "";

app.use(express.urlencoded({ extended: false }));
app.use("/styles.css", express.static(path.join(__dirname, "..", "public", "styles.css")));
app.use("/logo.png", express.static(path.join(__dirname, "..", "public", "logo.png")));

// ---- cookie firmati (senza dipendenze) ----
function sign(val) {
  const h = crypto.createHmac("sha256", SECRET).update(val).digest("base64url");
  return val + "." + h;
}
function unsign(s) {
  if (!s) return null;
  const i = s.lastIndexOf(".");
  if (i < 0) return null;
  const val = s.slice(0, i), sig = s.slice(i + 1);
  const exp = crypto.createHmac("sha256", SECRET).update(val).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(exp);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? val : null;
}
function cookies(req) {
  const out = {};
  (req.headers.cookie || "").split(";").forEach(p => {
    const i = p.indexOf("="); if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function setCookie(res, name, val, maxAge) {
  res.append("Set-Cookie", `${name}=${encodeURIComponent(val)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}`);
}
function clearCookie(res, name) {
  res.append("Set-Cookie", `${name}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

function clienteLoggato(req) {
  const id = unsign(cookies(req).sess);
  return id ? DB.getCliente(Number(id)) : null;
}
function requireAdmin(req, res, next) {
  if (unsign(cookies(req).adm) === "ok") return next();
  res.redirect("/admin/login");
}

// ================= CLIENTE =================
app.get("/", (req, res) => {
  const c = clienteLoggato(req);
  if (c) return res.redirect("/area");
  res.send(V.login());
});

app.post("/accedi", (req, res) => {
  const v = DB.veicoloPerTarga(req.body.targa);
  if (!v) return res.send(V.login("Targa o telefono non corretti."));
  const cl = DB.getCliente(v.cliente_id);
  if (!cl || DB.soloCifre(cl.telefono) !== DB.soloCifre(req.body.telefono)) {
    return res.send(V.login("Targa o telefono non corretti."));
  }
  setCookie(res, "sess", sign(String(cl.id)), 60 * 60 * 24 * 30);
  res.redirect("/area");
});

app.get("/area", (req, res) => {
  const c = clienteLoggato(req);
  if (!c) return res.redirect("/");
  res.send(V.area(c, DB.veicoliDelCliente(c.id), new Date()));
});

app.get("/logout", (req, res) => { clearCookie(res, "sess"); res.redirect("/"); });

app.get("/disiscrizione/:token", (req, res) => {
  const c = DB.clientePerUnsub(req.params.token);
  if (!c) return res.send(V.messaggio("Link non valido", "Non abbiamo trovato questa iscrizione."));
  DB.impostaConsenso(c.id, 0);
  res.send(V.messaggio("Disiscrizione completata", "Non riceverai più i promemoria automatici. Puoi sempre contattarci quando vuoi."));
});

// ---- Registrazione pubblica ----
app.get("/registrati", (req, res) => res.send(V.registrati()));

app.post("/registrati", (req, res) => {
  const b = req.body;
  if (b.azienda) return res.redirect("/"); // honeypot anti-spam
  if (!b.nome || !b.telefono || !b.email || !b.targa)
    return res.send(V.registrati("Compila tutti i campi obbligatori.", b));
  if (!b.consenso)
    return res.send(V.registrati("Per registrarti serve il consenso ai promemoria.", b));
  if (DB.veicoloPerTarga(b.targa))
    return res.send(V.registrati("Questa targa risulta già registrata: usa la pagina di accesso.", b));

  let cliente = DB.trovaClientePerTelefono(b.telefono);
  const dati = { nome: b.nome, telefono: b.telefono, email: b.email, consenso: 1 };
  const clienteId = cliente ? (DB.aggiornaCliente(cliente.id, dati), cliente.id) : DB.creaCliente(dati);
  DB.creaVeicolo(clienteId, {
    targa: b.targa, modello: b.modello,
    immatricolazione: b.immatricolazione || null, intervallo_tagliando_mesi: 12,
  });
  res.send(V.messaggio("Registrazione completata",
    "Grazie! Ora puoi accedere con la tua targa e il tuo numero di telefono. Le date dei tuoi interventi le completiamo noi in officina."));
});

// ================= ADMIN =================
app.get("/admin/login", (req, res) => res.send(V.adminLogin()));
app.post("/admin/login", (req, res) => {
  const ok = Buffer.from(req.body.password || "");
  const exp = Buffer.from(ADMIN_PASSWORD);
  const valid = ok.length === exp.length && crypto.timingSafeEqual(ok, exp);
  if (!valid) return res.send(V.adminLogin("Password errata."));
  setCookie(res, "adm", sign("ok"), 60 * 60 * 12);
  res.redirect("/admin");
});
app.get("/admin/logout", (req, res) => { clearCookie(res, "adm"); res.redirect("/admin/login"); });

app.get("/admin", requireAdmin, (req, res) => {
  res.send(V.adminList(DB.veicoliConCliente(), new Date(), req.query.msg));
});

app.get("/admin/nuovo", requireAdmin, (req, res) => res.send(V.adminForm({}, true)));

app.post("/admin/nuovo", requireAdmin, (req, res) => {
  const b = req.body;
  let cliente = DB.trovaClientePerTelefono(b.telefono);
  const clienteId = cliente
    ? (DB.aggiornaCliente(cliente.id, { nome: b.nome, telefono: b.telefono, email: b.email, consenso: b.consenso }), cliente.id)
    : DB.creaCliente({ nome: b.nome, telefono: b.telefono, email: b.email, consenso: b.consenso });
  try {
    DB.creaVeicolo(clienteId, {
      targa: b.targa, modello: b.modello, immatricolazione: b.immatricolazione || null,
      intervallo_tagliando_mesi: Number(b.intervallo) || 12,
      ultimo_tagliando: b.ultimo_tagliando || null, ultima_revisione: b.ultima_revisione || null,
    });
  } catch (e) {
    return res.send(V.messaggio("Targa già presente", "Esiste già un veicolo con questa targa."));
  }
  res.redirect("/admin");
});

app.get("/admin/:id", requireAdmin, (req, res) => {
  const v = DB.veicoloConCliente(Number(req.params.id));
  if (!v) return res.redirect("/admin");
  res.send(V.adminForm(v, false));
});

app.post("/admin/:id", requireAdmin, (req, res) => {
  const v = DB.veicoloConCliente(Number(req.params.id));
  if (!v) return res.redirect("/admin");
  const b = req.body;
  DB.aggiornaCliente(v.cliente_id, { nome: b.nome, telefono: b.telefono, email: b.email, consenso: b.consenso });
  DB.aggiornaVeicolo(v.id, {
    targa: b.targa, modello: b.modello, immatricolazione: b.immatricolazione || null,
    intervallo_tagliando_mesi: Number(b.intervallo) || 12,
    ultimo_tagliando: b.ultimo_tagliando || null, ultima_revisione: b.ultima_revisione || null,
  });
  res.redirect("/admin");
});

app.post("/admin/:id/elimina", requireAdmin, (req, res) => {
  DB.eliminaVeicolo(Number(req.params.id));
  res.redirect("/admin");
});

app.post("/admin/invia-promemoria", requireAdmin, async (req, res) => {
  const r = await eseguiPromemoria();
  res.redirect("/admin?msg=" + encodeURIComponent(`Controllati ${r.controllati} veicoli · inviati ${r.inviati} promemoria.`));
});

// Endpoint per cron esterno (se l'hosting va in pausa). Esempio: /cron/run?key=XYZ
app.get("/cron/run", async (req, res) => {
  if (!CRON_KEY || req.query.key !== CRON_KEY) return res.status(403).send("no");
  const r = await eseguiPromemoria();
  res.json(r);
});

// ---- pianificazione giornaliera (08:00) ----
cron.schedule(process.env.CRON_ORARIO || "0 8 * * *", async () => {
  const r = await eseguiPromemoria();
  console.log(`[cron] ${new Date().toISOString()} inviati ${r.inviati}/${r.controllati}`);
}, { timezone: process.env.TZ || "Europe/Rome" });

app.listen(PORT, () => console.log(`Meccatronica Fumai — area clienti su http://localhost:${PORT}`));
