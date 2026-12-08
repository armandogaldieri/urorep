# urorep

Ripasso a flashcard dei tuoi documenti di studio, in stile app di lingue: lezioni brevi per argomento, ripetizione spaziata, XP, obiettivo giornaliero e serie di giorni consecutivi.

## Come si usa

1. **Nuovi quiz**: manda il PDF a Claude (in una sessione aperta su questa cartella) e digli in quale argomento metterlo. Claude prepara le domande in italiano e le pubblica: dopo circa un minuto le trovi nell'app.
2. **Lezioni**: ogni argomento è un percorso di lezioni da 8–12 esercizi (flashcard, scelta multipla, vero/falso, completamento). Le domande sbagliate tornano finché non le indovini.
3. **Ripasso**: dopo una lezione le carte tornano nel riquadro *Ripasso* quando stai per dimenticarle.
4. **Schede**: la sezione *Schede* raccoglie tabelle, punti chiave e figure di ogni documento, divise per lezione. Dopo ogni risposta compare il *mini ripasso* con la scheda collegata alla domanda (in *Impostazioni* puoi scegliere: sempre, solo se sbagli, a richiesta).
5. **Dubbi**: se una domanda non ti convince, tocca la bandierina in alto durante il quiz e scrivi il dubbio. In *Impostazioni → Dubbi sulle domande* li ritrovi tutti: tocca *Copia per Claude*, incolla il testo nella chat e Claude li ricontrolla sul documento.
6. **Sincronizzazione**: in *Impostazioni → Sincronizzazione* incolla un codice GitHub con il solo permesso `gist`; usa lo stesso codice su telefono e computer.

## Accesso con password

Quiz, schede e figure sono cifrati: il sito chiede la password una volta per dispositivo. Chi ha la password vede i contenuti, ma **non** i tuoi progressi, che restano sul tuo telefono e nel tuo Gist privato. In *Impostazioni → Accesso* puoi far dimenticare la password a un dispositivo.

## Installare sul telefono

- **iPhone (Safari)**: apri il sito → *Condividi* → *Aggiungi alla schermata Home*.
- **Android (Chrome)**: apri il sito → menu ⋮ → *Installa app*.

Funziona anche offline; i progressi si sincronizzano quando torni online.

Le istruzioni tecniche (formato dei quiz, struttura del codice) sono in [CLAUDE.md](CLAUDE.md).
