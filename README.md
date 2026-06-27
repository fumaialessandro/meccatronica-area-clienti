# Area Clienti — Meccatronica Fumai

Applicazione che gestisce le scadenze dei clienti (tagliando e revisione) e invia
**promemoria automatici** via email a 2 mesi, 1 mese e 15 giorni dalla scadenza.
Comprende: accesso clienti (targa + telefono), area personale con le scadenze, e un
**pannello per l'officina** per inserire e aggiornare i dati.

Tutto in un solo programma, con database SQLite (un file `dati.db`): niente servizi esterni
obbligatori a parte un account email per l'invio.

---

## 1. Avvio in locale (per provarla)

Serve [Node.js](https://nodejs.org) versione 18 o superiore.

```bash
cd app
npm install
cp .env.example .env      # poi apri .env e metti almeno ADMIN_PASSWORD e SESSION_SECRET
npm start
```

Apri il browser su `http://localhost:3000`.

- Area clienti: `http://localhost:3000/`
- Pannello officina: `http://localhost:3000/admin`  (password = quella nel file `.env`)

> Senza configurare l'email (campo `SMTP_HOST` vuoto) l'app funziona in **modalità prova**:
> i promemoria non vengono inviati davvero, ma stampati nel terminale. Utile per i test.

---

## 2. Inserire i clienti

Due modi:

1. **A mano**: dal pannello officina → "+ Aggiungi".
2. **Registrazione dal sito (dai clienti)**: i clienti si registrano da soli alla pagina
   pubblica `/registrati` (collega lì un pulsante "Area clienti" del sito). Compaiono subito nel
   pannello con l'etichetta "date da completare": tu aggiungi le date al primo intervento.
3. **Importazione dal file Excel** (utile solo per caricare in blocco i clienti già esistenti):
   (l'ordine non conta, contano i nomi nell'intestazione):

   `targa, modello, cliente, telefono, email, immatricolazione, ultimo_tagliando, intervallo, ultima_revisione, consenso`

   poi:

   ```bash
   node scripts/import-csv.js clienti.csv
   ```

Le date possono essere `AAAA-MM-GG` o `GG/MM/AAAA`.

---

## 3. Attivare l'invio email reale

Nel file `.env` compila i dati SMTP del tuo provider email (Aruba, Register, Brevo, Gmail, ...):

```
SMTP_HOST=smtp.tuoprovider.it
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=info@meccatronicafumai.it
SMTP_PASS=la-password
MAIL_FROM=Meccatronica Fumai <info@meccatronicafumai.it>
```

Per non finire nello spam, conviene impostare **SPF e DKIM** sul dominio (lo fa il provider email/hosting).

---

## 4. Come partono i promemoria

- Ogni giorno alle 08:00 (impostabile con `CRON_ORARIO`) l'app controlla tutte le scadenze
  e invia i promemoria dovuti, una sola volta per ciascuna soglia (2 mesi / 1 mese / 15 giorni).
- Si possono inviare anche manualmente dal pannello officina con "Invia promemoria ora".
- Se l'hosting "va in pausa" quando non riceve visite, usa un cron esterno gratuito
  (es. cron-job.org) che ogni mattina apre questo indirizzo:
  `https://IL-TUO-DOMINIO/cron/run?key=LA-CHIAVE`  (imposta `CRON_KEY` nel `.env`).

---

## 5. Messa online

L'app è un normale server Node. Funziona su:

- **Render / Railway / Fly.io** (semplici, anche con piani gratuiti/economici): colleghi questa
  cartella, imposti le variabili del `.env` nel pannello del servizio, comando di avvio `npm start`.
- **Un piccolo VPS** (es. con `pm2 start src/server.js`).

Per integrarla col sito attuale, pubblicala su un sotto-indirizzo tipo `area.meccatronicafumai.it`
e fai puntare lì i pulsanti "Area clienti" del sito.

> Nota su SQLite: su alcuni hosting il disco è temporaneo. Per non perdere i dati, monta un
> disco persistente e imposta `DB_PATH` su quel percorso, oppure usa un piccolo VPS.

---

## 6. Privacy

L'app gestisce dati personali e invia comunicazioni: prevedi un'informativa privacy, il consenso
del cliente (gestito dal campo "Invia promemoria") e il link di disiscrizione (già incluso in fondo
a ogni email). Per la conformità GDPR conviene una verifica con un consulente.

---

## Struttura

```
app/
  src/
    server.js     server e rotte
    db.js         database SQLite
    scadenze.js   calcolo date e stati
    mailer.js     email + motore promemoria
    views.js      pagine HTML
  public/         logo + foglio di stile
  scripts/
    import-csv.js importazione clienti
  .env.example    configurazione
```
