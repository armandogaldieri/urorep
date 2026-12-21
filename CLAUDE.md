# urorep: istruzioni per Claude

urorep è una web app (PWA statica, vanilla JS, nessuna build) per ripassare a flashcard i documenti di studio dell'utente. È pubblicata con GitHub Pages da questo repository (branch `main`, cartella radice).

**All'inizio di ogni sessione leggi `docs/stato-lavori.md`** (lavori in corso e decisioni già prese) e aggiornalo quando chiudi un lavoro.

## Lavoro tra sessioni

L'utente lavora con due sessioni sullo stesso repository: una **locale** (sul PC, con i libri e i PDF) e una **cloud**. Il contesto passa solo tramite GitHub, questo file e `docs/stato-lavori.md`.

- **All'inizio di ogni lavoro**: `git pull origin main`.
- **Alla fine**: aggiorna `docs/stato-lavori.md` (fatto, da fare, decisioni prese), poi commit e push su `main` **dopo la conferma dell'utente**.
- Se mancano `decks-src/` o `.vault-password` (per esempio nella sessione cloud): chiedi la password all'utente, scrivila in `.vault-password` senza ripeterla in chat e ricostruisci i mazzi con `node tools/vault.mjs decrypt`.
- **Lavori grossi** (libri, nuovi mazzi) → sessione locale. **Piccole modifiche all'app e dubbi sulle domande** → sessione cloud.

Il lavoro ricorrente è: **l'utente manda un PDF → Claude crea un mazzo di quiz → lo pubblica**.

## Contenuti cifrati (importante)

Il repository è pubblico, ma i contenuti sono **cifrati con una password** (AES-256-GCM, chiave da PBKDF2). L'app la chiede una volta per dispositivo.

- I mazzi **in chiaro** stanno in `decks-src/` (con `decks-src/index.json` e le figure in `decks-src/img/`). Questa cartella e il file `.vault-password` sono in `.gitignore`: **non vanno mai su GitHub**, nemmeno in un commit temporaneo. Lo stesso vale per i PDF.
- Su GitHub va solo `decks/vault.json` + `decks/enc/*.bin`, generati da `node tools/vault.mjs encrypt`.
- Se `decks-src/` o `.vault-password` mancano (sessione nuova, altro computer): chiedi la password all'utente, scrivila in `.vault-password` (senza ripeterla in chat) e lancia `node tools/vault.mjs decrypt` per ricostruire `decks-src/`.
- Cambio password: nuova password in `.vault-password`, poi `node tools/vault.mjs rekey`, commit e push. Tutti dovranno inserire la password nuova.

## Come creare un mazzo da un documento

1. Leggi tutto il documento (skill `pdf` per i PDF).
2. **Chiedi all'utente dove metterlo**: macro-categoria (`category`: `Anatomia`, `Linee guida` o `Chirurgia`) e sotto-argomento per organo/tema (`topic`, es. `Prostata`, `Vescica`, `Rene`, `Basi di chirurgia`). Mostra quelli già presenti in `decks-src/` e lascia che ne scelga uno o ne crei uno nuovo. Non decidere da solo.
3. Scrivi `decks-src/<id>.json` (formato sotto) con lezioni **e schede di ripasso** (`review`), collega ogni carta alla sua scheda con `see`, e aggiungi il nome del file in `decks-src/index.json`.
4. Lancia `node tools/format-deck.mjs decks-src/<id>.json` (formato compatto: una carta per riga), poi `node tools/validate-decks.mjs` (deve dire OK) e infine `node tools/vault.mjs encrypt`.
5. Controlla con `git status` che siano cambiati solo file cifrati in `decks/` (e codice, se l'hai toccato), poi commit e push su `main` (chiedi conferma prima del push). Dopo circa un minuto il mazzo compare nell'app.

### Regole per i contenuti

- **Sempre in italiano** (versione principale), anche se il documento è in inglese. Lascia in originale sigle e termini tecnici consolidati (es. PSA, HoLEP, IPSS), con la traduzione tra parentesi la prima volta se utile.
- Solo informazioni presenti nel documento: niente fatti aggiunti a memoria. Se un dato è numerico (soglie, percentuali, dosi), riportalo esattamente.
- Usa `ref` per indicare dove si trova l'informazione (es. `"p. 12"`, `"Tab. 3"`, `"Raccomandazione 4.2"`).
- Lezioni brevi: **8–12 carte** ciascuna, una lezione per capitolo o sezione logica, titolo breve (max ~30 caratteri).
- Mescola i tipi in ogni lezione: circa 30% flashcard, 35% scelta multipla, 15% vero/falso, 20% completamento.
- Una domanda = un concetto. Distrattori plausibili, della stessa lunghezza e forma della risposta giusta; niente "tutte le precedenti".
- `explain` breve (1–2 frasi) che spiega *perché*, utile anche quando si risponde bene.
- Testo: `**grassetto**` e a capo con `\n` sono supportati; niente HTML.

### Versione inglese (`decks-src/en/`)

L'app ha una lingua per dispositivo (Impostazioni → Lingua, o il link sulla schermata della password). Interfaccia: `js/i18n.js` (dizionario con chiave = stringa italiana esatta; ogni nuova stringa in `app.js` va avvolta in `t('…')` e aggiunta a `EN`).

- La traduzione di un mazzo sta in `decks-src/en/<id>.json`: **stessa struttura e stessi id** del mazzo italiano (lezioni, carte, schede, `see`, `answer` delle mcq e ordine delle opzioni, numero di distrattori dei cloze, `src` delle immagini, righe/colonne delle tabelle). `category` resta la chiave italiana (`Anatomia`, …): l'app la traduce. Cambiano solo i testi.
- `validate-decks.mjs` controlla che ogni traduzione sia allineata; `vault.mjs encrypt` la cifra e la aggiunge a `decks_en` nel manifest.
- Mazzi senza traduzione restano in italiano anche in modalità inglese. I progressi sono comuni alle due lingue.
- Quando si corregge una carta italiana, correggere anche la traduzione (se esiste).

### Schede di ripasso (`review`)

Ogni mazzo ha anche delle schede: compaiono nella sezione **Schede** dell'app e, come **mini ripasso**, subito dopo la risposta alle carte collegate (es. domanda sui gruppi di rischio → tabella dei gruppi di rischio).

- **1–3 schede per lezione**, ciascuna su **un solo tema** e breve (deve stare sotto una domanda sul telefono): una tabella, oppure 3–6 punti, più eventualmente un riquadro `key`.
- Preferisci **tabelle** per classificazioni, soglie, dosi, criteri e algoritmi; punti elenco per le raccomandazioni; testo solo per brevi estratti. Tutto in italiano, solo dati del documento, numeri esatti, `ref` sulla scheda.
- **Ogni carta** dovrebbe avere `see` con l'id della scheda che contiene la risposta (stessa lezione). Una scheda può servire più carte.
- **Figure dai libri** (anatomia e chirurgia): usa `tools/pdf-crop.py` (WebP, etichette incluse; istruzioni in `docs/stato-lavori.md`). Per questi libri l'utente ha scelto di includere le figure anche se protette da copyright.
- **Figure**: solo se aiutano davvero (flowchart, algoritmi). Ritaglia la figura dalla pagina del PDF con `pypdfium2` (render a `scale=3`, crop, ruota di 90° se la figura è stampata in orizzontale, `quantize(64)` per pesare < 100 KB) e salvala in `decks-src/img/<deck-id>/fig-<n>.png` (viene cifrata insieme al mazzo). **Non copiare figure o tabelle riprodotte "con permesso" di altri editori** (es. "reproduced with permission of Elsevier"): riscrivile come tabella in italiano.

### ID stabili (importante)

I progressi sono salvati per `deckId:cardId`. **Non cambiare mai `id` di mazzi e carte già pubblicati**: se si rigenera o corregge un mazzo, mantieni gli id esistenti e usa id nuovi solo per le carte nuove. Convenzione: id del mazzo in kebab-case (es. `eau-bph-2025`), id carte `c1`, `c2`, … progressivi nel mazzo (non per lezione).

## Dubbi segnalati dall'utente

Durante i quiz l'utente può toccare la bandierina e segnalare un dubbio su una domanda (salvato nei suoi progressi e nel suo Gist, campo `doubts`). Quando chiede di ricontrollarli, incolla in chat il testo di *Impostazioni → Dubbi sulle domande → Copia per Claude*: ogni voce ha `[deckId:cardId]`, domanda, risposta e il suo dubbio.

1. Per ogni voce apri la carta in `decks-src/<deckId>.json` e ricontrolla nel PDF originale (pagina/sezione in `ref`). Se il PDF non è disponibile in questa sessione, chiedilo.
2. Rispondi voce per voce: il dubbio è fondato o no, con la citazione o il dato del documento. Discutine con l'utente prima di cambiare qualcosa.
3. Se la carta va corretta: modifica testo/opzioni/`explain` **mantenendo lo stesso `id`**, poi format → validate → `vault.mjs encrypt` → commit e push (con conferma), come per un mazzo nuovo.
4. Ricorda all'utente di segnare il dubbio come *Risolto* (o eliminarlo) nell'app: Claude non può modificare i suoi progressi.

## Formato del mazzo

```json
{
  "id": "eau-bph-2025",
  "title": "Linee guida EAU 2025 – LUTS/BPH",
  "category": "Linee guida",
  "topic": "Prostata",
  "topicOrder": 1,
  "source": "EAU Guidelines 2025, capitolo BPH",
  "lessons": [
    {
      "id": "l1",
      "title": "Epidemiologia",
      "cards": [
        { "id": "c1", "type": "flashcard", "front": "Domanda", "back": "Risposta", "explain": "facoltativo", "ref": "p. 3" },
        { "id": "c2", "type": "mcq", "question": "Domanda?", "options": ["A", "B", "C", "D"], "answer": 2, "explain": "…", "ref": "p. 4" },
        { "id": "c3", "type": "truefalse", "statement": "Affermazione.", "answer": false, "explain": "…" },
        { "id": "c4", "type": "cloze", "text": "Frase con {{risposta|sinonimo accettato}} mancante.", "options": ["distrattore 1", "distrattore 2", "distrattore 3"], "explain": "…", "see": "r1" }
      ]
    }
  ],
  "review": [
    {
      "id": "r1",
      "lesson": "l1",
      "title": "Prevalenza per età",
      "ref": "Tab. 2",
      "blocks": [
        { "type": "table", "title": "facoltativo", "head": ["Età", "Prevalenza"], "rows": [["50–59", "…"], ["60–69", "…"]], "note": "nota sotto la tabella, facoltativa" },
        { "type": "list", "title": "facoltativo", "items": ["punto 1", "punto 2"] },
        { "type": "key", "text": "Il concetto **da ricordare**." },
        { "type": "text", "text": "Breve estratto." },
        { "type": "image", "src": "img/eau-bph-2025/fig-3-1.png", "alt": "descrizione", "caption": "Fig. 3.1 – didascalia in italiano" }
      ]
    }
  ]
}
```

- `mcq.answer` è l'indice (da 0) dell'opzione giusta; l'app mescola le opzioni.
- `cloze`: esattamente **uno** spazio `{{…}}`; alternative accettate separate da `|` (la prima è quella mostrata). Con `options` (solo distrattori, consigliato: 3) l'utente sceglie tra parole; senza `options` deve scriverla.
- `see` (facoltativo) = id della scheda da mostrare dopo la risposta. Schede: id `r1`, `r2`, … stabili come quelli delle carte; `lesson` = id della lezione; la prima colonna delle tabelle è l'intestazione di riga; `src` delle immagini è relativo a `decks-src/`.
- Navigazione dell'app: in home le macro-categorie (`category`) sono schede in alto; sotto, i sotto-argomenti (`topic`) scorrono in orizzontale; sotto ancora, in verticale, le lezioni di ogni mazzo del sotto-argomento scelto. `category` è obbligatorio (`Anatomia`, `Linee guida`, `Chirurgia`; `Guida` solo per il mazzo di benvenuto). `topicOrder` (facoltativo, numero) ordina i sotto-argomenti nella fila orizzontale.
- Un mazzo può contenere più lezioni; più mazzi possono condividere lo stesso `topic` nella stessa `category` (una sezione per documento).

## Struttura del codice

- `index.html`, `css/app.css`, `js/app.js` (interfaccia e sessioni), `js/store.js` (stato, XP, serie, merge), `js/srs.js` (ripetizione spaziata stile SM-2), `js/sync.js` (sincronizzazione su Gist privato GitHub, con token dell'utente salvato solo nel dispositivo).
- `sw.js`: service worker rete-prima. **Quando cambi file dell'app, incrementa `CACHE` in `sw.js`** e `VERSION` in `js/app.js`.
- I quiz importati a mano dall'utente stanno nel suo dispositivo e nel Gist, non nel repository.
- Ogni persona che usa l'app ha i propri progressi (sul dispositivo e nel proprio Gist): condividere la password non condivide i progressi.
