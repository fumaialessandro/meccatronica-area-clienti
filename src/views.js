// Pagine HTML (template literal) in stile Meccatronica Fumai.
const S = require("./scadenze");

const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function layout(title, body, { admin = false } = {}) {
  return `<!DOCTYPE html><html lang="it"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
</head><body>
<div class="shell">
  <header class="bar">
    <a class="brand" href="${admin ? "/admin" : "/"}">
      <span class="badge"></span>
      <span><b>FUMAI</b><small>${admin ? "Pannello officina" : "Area clienti"}</small></span>
    </a>
    ${admin ? `<nav class="topnav"><a href="/admin">Clienti</a><a href="/admin/nuovo">+ Aggiungi</a><a href="/admin/logout">Esci</a></nav>` : ""}
  </header>
  ${body}
</div>
</body></html>`;
}

function badge(st) {
  const cls = { SCADUTO: "st-red", "15G": "st-red", "1M": "st-amber", "2M": "st-amber", OK: "st-ok", NA: "st-na" }[st.key] || "st-na";
  return `<span class="pill ${cls}">${esc(st.label)}</span>`;
}

// ---- Login cliente ----
function login(errore) {
  return layout("Accesso clienti — Meccatronica Fumai", `
  <div class="center">
    <div class="card login">
      <span class="eyebrow">Accesso clienti</span>
      <h1>Le tue scadenze, sempre a portata di mano</h1>
      <p class="sub">Accedi con la targa e il numero di telefono che hai lasciato in officina.</p>
      ${errore ? `<div class="err">${esc(errore)}</div>` : ""}
      <form method="post" action="/accedi">
        <label>Targa</label>
        <input name="targa" placeholder="AB123CD" autocomplete="off" style="text-transform:uppercase" required>
        <label>Numero di telefono</label>
        <input name="telefono" inputmode="tel" placeholder="3661590519" autocomplete="off" required>
        <button class="btn btn-primary" type="submit">Accedi &rarr;</button>
      </form>
      <p class="alt">Non sei ancora registrato? <a href="/registrati">Registrati</a></p>
    </div>
  </div>`);
}

// ---- Registrazione cliente (pubblica) ----
function registrati(errore, v = {}) {
  const val = (x) => esc(x || "");
  return layout("Registrati — Meccatronica Fumai", `
  <div class="center">
    <div class="card login" style="max-width:480px">
      <span class="eyebrow">Nuovo cliente</span>
      <h1>Registrati all'area clienti</h1>
      <p class="sub">Inserisci i tuoi dati e quelli della tua auto: ti avviseremo al momento giusto per tagliando e revisione.</p>
      ${errore ? `<div class="err">${esc(errore)}</div>` : ""}
      <form method="post" action="/registrati">
        <input type="text" name="azienda" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <label>Nome e cognome</label><input name="nome" value="${val(v.nome)}" required>
        <label>Telefono</label><input name="telefono" inputmode="tel" value="${val(v.telefono)}" required>
        <label>Email</label><input name="email" type="email" value="${val(v.email)}" required>
        <label>Targa</label><input name="targa" style="text-transform:uppercase" value="${val(v.targa)}" required>
        <label>Modello auto</label><input name="modello" value="${val(v.modello)}">
        <label>Data di immatricolazione (facoltativa)</label><input name="immatricolazione" type="date" value="${val(v.immatricolazione)}">
        <label class="consent"><input type="checkbox" name="consenso" required> Acconsento al trattamento dei miei dati e a ricevere i promemoria di scadenza.</label>
        <button class="btn btn-primary" type="submit">Registrati &rarr;</button>
      </form>
      <p class="alt">Sei già registrato? <a href="/">Accedi</a></p>
    </div>
  </div>`);
}

// ---- Area cliente ----

// ---- Area cliente ----
function cardScadenza(titolo, ico, iso, oggi) {
  const g = S.giorniA(iso, oggi), st = S.stato(g);
  const dots = [60, 30, 15].map(t => {
    const sent = g !== null && g <= t;
    const lab = t === 60 ? "2 mesi prima" : t === 30 ? "1 mese prima" : "15 giorni prima";
    return `<div class="r ${sent ? "sent" : ""}"><span class="dot"></span><span>${lab}</span><span class="tag">${sent ? "inviato" : "in programma"}</span></div>`;
  }).join("");
  return `<div class="sc">
    <div class="top"><div class="t"><span class="ico">${ico}</span><h3>${esc(titolo)}</h3></div>${badge(st)}</div>
    <div class="date">${esc(S.formatIt(iso))}</div>
    <div class="days">${esc(S.etichettaGiorni(g))}</div>
    <div class="rem"><div class="lab">Promemoria automatici</div>${dots}</div>
  </div>`;
}

function area(cliente, veicoli, oggi) {
  const gear = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>';
  const shield = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>';
  const blocchi = veicoli.map(v => `
    <div class="veh-block">
      <div class="veh-head"><span class="plate">${esc(v.targa)}</span> ${esc(v.modello || "")}</div>
      <div class="grid">
        ${cardScadenza("Prossimo tagliando", gear, S.prossimoTagliando(v), oggi)}
        ${cardScadenza("Prossima revisione", shield, S.prossimaRevisione(v), oggi)}
      </div>
      ${v.ultimo_tagliando ? `<div class="last">Ultimo tagliando effettuato: <b>${esc(S.formatIt(v.ultimo_tagliando))}</b></div>` : ""}
    </div>`).join("");
  return layout("La tua area — Meccatronica Fumai", `
  <div class="welcome">
    <span class="eyebrow">La tua area</span>
    <h1>Ciao ${esc((cliente.nome || "").split(" ")[0] || "")}!</h1>
    <a class="btn btn-ghost small" href="/logout">Esci</a>
  </div>
  ${blocchi || "<p class='sub'>Nessun veicolo associato.</p>"}
  <p class="foot">Hai una domanda? Scrivici su WhatsApp al ${esc(process.env.OFFICINA_TEL || "366 159 0519")}.</p>`);
}

// ---- Admin: login ----
function adminLogin(errore) {
  return layout("Accesso officina", `
  <div class="center">
    <div class="card login">
      <span class="eyebrow">Pannello officina</span>
      <h1>Accesso riservato</h1>
      ${errore ? `<div class="err">${esc(errore)}</div>` : ""}
      <form method="post" action="/admin/login">
        <label>Password</label>
        <input name="password" type="password" required autofocus>
        <button class="btn btn-primary" type="submit">Entra &rarr;</button>
      </form>
    </div>
  </div>`, { admin: false });
}

// ---- Admin: elenco ----
function adminList(veicoli, oggi, msg) {
  const righe = veicoli.map(v => {
    const gt = S.giorniA(S.prossimoTagliando(v), oggi), stt = S.stato(gt);
    const gr = S.giorniA(S.prossimaRevisione(v), oggi), str = S.stato(gr);
    return { v, gt, stt, gr, str, urg: Math.min(gt == null ? 99999 : gt, gr == null ? 99999 : gr) };
  }).sort((a, b) => a.urg - b.urg);

  const corpo = righe.map(({ v, stt, str }) => `<tr>
    <td><b>${esc(v.targa)}</b><div class="mut">${esc(v.modello || "")}</div>${(!S.prossimoTagliando(v) && !S.prossimaRevisione(v)) ? '<span class="pill st-na">date da completare</span>' : ''}</td>
    <td>${esc(v.cliente_nome || "")}<div class="mut">${esc(v.telefono || "")}</div></td>
    <td>${esc(S.formatIt(S.prossimoTagliando(v)))} ${badge(stt)}</td>
    <td>${esc(S.formatIt(S.prossimaRevisione(v)))} ${badge(str)}</td>
    <td>${v.consenso ? "" : '<span class="pill st-na">no promemoria</span>'}</td>
    <td><a class="link" href="/admin/${v.id}">modifica</a></td>
  </tr>`).join("");

  return layout("Clienti — Pannello officina", `
  <div class="admin-head">
    <div><span class="eyebrow">Pannello officina</span><h1>Clienti e scadenze</h1></div>
    <form method="post" action="/admin/invia-promemoria"><button class="btn btn-primary small" type="submit">Invia promemoria ora</button></form>
  </div>
  ${msg ? `<div class="ok-msg">${esc(msg)}</div>` : ""}
  <div class="card table-card">
    <table>
      <thead><tr><th>Veicolo</th><th>Cliente</th><th>Prossimo tagliando</th><th>Prossima revisione</th><th></th><th></th></tr></thead>
      <tbody>${corpo || `<tr><td colspan="6" class="mut">Nessun cliente. <a class="link" href="/admin/nuovo">Aggiungine uno</a>.</td></tr>`}</tbody>
    </table>
  </div>
  <p class="foot">Le righe sono ordinate per urgenza. Rosso = entro 15 giorni o scaduto · Giallo = 1–2 mesi · Verde = in regola.</p>`, { admin: true });
}

// ---- Admin: form nuovo/modifica ----
function adminForm(v, isNew) {
  const val = (x) => esc(x || "");
  return layout((isNew ? "Nuovo cliente" : "Modifica cliente") + " — Officina", `
  <div class="admin-head"><div><span class="eyebrow">${isNew ? "Nuovo" : "Modifica"}</span><h1>${isNew ? "Aggiungi cliente e veicolo" : "Modifica scheda"}</h1></div></div>
  <form method="post" class="card form" action="${isNew ? "/admin/nuovo" : "/admin/" + v.id}">
    <h3>Cliente</h3>
    <div class="row">
      <div><label>Nome e cognome</label><input name="nome" value="${val(v.cliente_nome || v.nome)}"></div>
      <div><label>Telefono</label><input name="telefono" value="${val(v.telefono)}"></div>
    </div>
    <div class="row">
      <div><label>Email</label><input name="email" type="email" value="${val(v.email)}"></div>
      <div class="chk"><label><input type="checkbox" name="consenso" ${(!v || v.consenso) ? "checked" : ""}> Invia promemoria a questo cliente</label></div>
    </div>
    <h3>Veicolo</h3>
    <div class="row">
      <div><label>Targa</label><input name="targa" style="text-transform:uppercase" value="${val(v.targa)}" required></div>
      <div><label>Modello</label><input name="modello" value="${val(v.modello)}"></div>
    </div>
    <div class="row">
      <div><label>Immatricolazione</label><input name="immatricolazione" type="date" value="${val(v.immatricolazione)}"></div>
      <div><label>Intervallo tagliando (mesi)</label><input name="intervallo" type="number" min="1" value="${esc(v.intervallo_tagliando_mesi || 12)}"></div>
    </div>
    <div class="row">
      <div><label>Ultimo tagliando</label><input name="ultimo_tagliando" type="date" value="${val(v.ultimo_tagliando)}"></div>
      <div><label>Ultima revisione (se fatta)</label><input name="ultima_revisione" type="date" value="${val(v.ultima_revisione)}"></div>
    </div>
    <div class="form-actions">
      <button class="btn btn-primary" type="submit">${isNew ? "Crea" : "Salva"}</button>
      <a class="btn btn-ghost" href="/admin">Annulla</a>
    </div>
  </form>
  ${isNew ? "" : `<form method="post" action="/admin/${v.id}/elimina" onsubmit="return confirm('Eliminare questa scheda?')"><button class="btn btn-danger small" type="submit">Elimina scheda</button></form>`}`,
    { admin: true });
}

// ---- Pagina messaggio generica / disiscrizione ----
function messaggio(titolo, testo) {
  return layout(titolo, `<div class="center"><div class="card login"><h1>${esc(titolo)}</h1><p class="sub">${esc(testo)}</p><a class="btn btn-ghost" href="/">Torna all'accesso</a></div></div>`);
}

module.exports = { layout, login, registrati, area, adminLogin, adminList, adminForm, messaggio, esc };
