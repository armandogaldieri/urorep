# Stato dei lavori (aggiornato al 10/12/2026)

Note di passaggio tra sessioni. Leggile all'inizio di ogni sessione e aggiornale quando chiudi un lavoro.

## Fatto
- App 1.5.0: home e Schede con macro-categorie (Anatomia / Linee guida / Chirurgia, più Guida), sotto-argomenti per organo che scorrono in orizzontale, lezioni in verticale; swipe orizzontale per cambiare categoria (home, Schede) o scheda (dettaglio scheda).
- Mazzi pubblicati (Linee guida): Prostata (`eau-prostata-2026`), Vescica (`eau-nmibc-2026`, `eau-mibc-2026`), Alta via escretrice (`eau-utuc-2026`).
- Ambiente cloud "urorep": ha accesso a uroweb.org (testo ufficiale delle linee guida EAU) per verificare i dubbi.

## Da fare

### 1. Pubblicare su `main`
Il ramo `main-c1qbt0` contiene la versione 1.5.0 (Schede come i quiz + swipe) non ancora su `main`. L'utente deve confermare prima del push su `main`.

### 2. Correzioni da dubbi (in attesa del sì dell'utente)
Verificate sul testo EAU Prostate Cancer (uroweb.org, capitoli "diagnostic-evaluation" e "treatment"). Le carte sono corrette ma vanno arricchite; mantenere gli stessi id.
- `eau-prostata-2026:c35` (augmented prophylaxis): aggiungere in `explain` che negli RCT gli schemi erano fluorochinolone + aminoglicoside (4 RCT) o + cefalosporina (1 RCT); in Europa i fluorochinoloni vanno evitati (forte, motivi regolatori); per l'augmented senza fluorochinoloni "no standard combination has been established". Prima opzione resta la profilassi mirata su tampone rettale/coprocoltura. (§5.6.4)
- `c31` (via transperineale): aggiungere che è raccomandazione forte nonostante prove a bassa certezza. (§5.6.4)
- `c46` (fragili → solo terapia palliativa sintomatica, forte): chiarire i tre gruppi del §6.1.5: fit/vulnerabili con deficit reversibili → trattamento standard (debole); deficit irreversibili → trattamento adattato o watchful waiting (debole); fragili → solo terapia palliativa sintomatica (forte).
- `c53` (niente confermativa dopo RM upfront + biopsie mirate e perilesionali): aggiungere "raccomandazione debole". (§6.2.1.c)
- `c54` (PSA-DT < 3 anni → RM e ri-biopsia, forte): nessuna modifica.
- `c55` (cambio di trattamento basato sulla progressione bioptica, debole): aggiungere che anche l'ansia del paziente è motivo valido di trattamento attivo, che con aspettativa di vita < 10 anni o nuove comorbidità si passa a watchful waiting, e che la progressione alla RM richiede prima una biopsia di conferma. (§6.2.1.b.8–9)

### 3. Mazzi dai libri (sessione sul PC)
Libri in `C:\Users\lollo\OneDrive\Desktop\specializzazione\libri` (anche cartella Drive "urorep - libri"). Fonte più autorevole: **Campbell-Walsh**. Cercare i capitoli negli indici e mostrarli all'utente prima di partire.
- **Anatomia** (category `Anatomia`): addome e retroperitoneo in generale, rene, vescica, prostata, pene e scroto. Le immagini sono fondamentali.
- **Chirurgia** (category `Chirurgia`):
  - topic `Basi di chirurgia` (topicOrder 0): accessi, strumenti, tecniche ecc.
  - interventi, partendo dai maggiori: prostatectomia radicale robotica; cistectomia robotica e open; nefrectomia radicale e parziale, robotica e open; idrocele; varicocele; orchiectomia; TURP; HoLEP; TURBT.
- **Figure**: l'utente ha scelto di includere le figure ritagliate dai libri (Campbell compreso, per tutti i libri), per uso personale di studio con contenuti cifrati. Questo vale come eccezione decisa dall'utente alla regola del CLAUDE.md sulle figure "con permesso".
