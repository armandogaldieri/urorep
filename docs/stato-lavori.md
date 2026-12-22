# Stato dei lavori (aggiornato al 22/12/2026)

Note di passaggio tra sessioni. Leggile all'inizio di ogni sessione e aggiornale quando chiudi un lavoro.

## Fatto
- App 1.5.0: home e Schede con macro-categorie (Anatomia / Linee guida / Chirurgia, più Guida), sotto-argomenti per organo che scorrono in orizzontale, lezioni in verticale; swipe orizzontale per cambiare categoria (home, Schede) o scheda (dettaglio scheda).
- Mazzi pubblicati (Linee guida): Prostata (`eau-prostata-2026`), Vescica (`eau-nmibc-2026`, `eau-mibc-2026`), Alta via escretrice (`eau-utuc-2026`).
- Dubbi sul carcinoma prostatico (c31, c35, c46, c53, c55) verificati sul testo EAU e corretti il 10/12/2026 (spiegazioni arricchite, stessi id).
- **Anatomia › Rene e uretere** (`anat-rene-uretere`, 11/12/2026): Campbell 12ª ed. cap. 84 (PDF p. 2482–2507), 7 lezioni, 71 carte, 18 schede, 11 figure. Pubblicato.
- **Anatomia › Vescica** (`anat-vescica`): Campbell cap. 109 (pelvi maschile, vescica, uretere pelvico) + Glenn cap. 17; 14 lezioni, 153 carte, 31 schede, 23 figure. La lezione 12 (controllo della minzione) è fisiologia dal Glenn: eliminabile se l'utente vuole solo anatomia.
- **Anatomia › Pene e scroto** (`anat-pene-scroto`): Campbell cap. 63, 82, 83 + Glenn cap. 56, 64; 10 lezioni, 119 carte, 24 schede, 20 figure.
- **Chirurgia › Basi di chirurgia** (`chir-basi`): Campbell cap. 8, 10, 13, 14, 15 + Hinman cap. 1–7; 12 lezioni, 135 carte, 34 schede, 21 figure.
- **Chirurgia › Nefrectomia** (`chir-nefrectomia`): Campbell cap. 101, 102 + Hinman cap. 8, 9, 12, 13; 11 lezioni, 130 carte, 24 schede, 19 figure. Nel PDF del Campbell sembra mancare una pagina tra p. 2260 e 2261 (complicanze intraoperatorie della radicale).
- **Chirurgia › TURP e HoLEP** (`chir-turp-holep`): Campbell cap. 146 + Hinman cap. 67–68 + Glenn cap. 30; 14 lezioni, 146 carte, 35 schede, 18 figure.
- **Chirurgia › Idrocele, varicocele e orchiectomia** (`chir-scroto`): Campbell cap. 83 + cap. 67 (varicocelectomia) + Hinman cap. 108, 109 + Glenn cap. 58, 59, 73; 11 lezioni (comprese vasectomia e dolore scrotale cronico), 132 carte, 29 schede, 21 figure.
- **Chirurgia › Prostatectomia radicale robotica** (`chir-rarp`): Campbell cap. 156 (+155 per confronto) + Hinman cap. 78–79 + Glenn cap. 33; 13 lezioni, 142 carte, 27 schede, 23 figure.
- **Chirurgia › Cistectomia** (`chir-cistectomia`): Campbell cap. 138 + Hinman cap. 48, 49, 51, 54 + Glenn cap. 19–20 (solo testo); 11 lezioni, 130 carte, 27 schede, 25 figure.
- **Chirurgia › TURBT** (`chir-turbt`): Campbell cap. 138 (sezione TURBT), 13, 15 + Hinman cap. 46; 5 lezioni, 57 carte, 15 schede, 6 figure. Le fonti non trattano second look, diverticoli, en bloc.
- **Anatomia › Addome e retroperitoneo** (`anat-retroperitoneo`): Campbell cap. 75 + cap. 9 (incisioni); 11 lezioni, 124 carte, 27 schede, 22 figure.
- **Anatomia › Prostata** (`anat-prostata`): Campbell cap. 109 e 155, Glenn cap. 29, Hinman cap. 72; 8 lezioni, 87 carte, 20 schede, 18 figure.
- **Dubbi del 19/12/2026** (8 voci) verificati sui testi e corretti:
  - `anat-retroperitoneo`: tolte c6 (livelli midollari) e c46 (continuità del mesentere), **id da non riusare**; c41 con spiegazione e scheda r27 (manovra di Kocher, Hinman Fig. 8.7); c43/r9 con figura della linea di Toldt (Campbell Fig. 102.13).
  - `eau-prostata-2026`: c62 semplificata, nuova c132 (quando iniziare l'ADT con la RT), schede r25 (RT e ADT) e r26 (ADT nel watchful waiting); c67 spiegata meglio; c72 riformulata (boost focale).
  - `chir-rarp`: c27 e nuova scheda r27 con il confronto tra i trocar dell'Hinman e quelli dell'IMM.
- **Preferenze dell'utente sulle carte**: niente curiosità da singolo studio o dettagli senza uso clinico/chirurgico; spiegare le manovre, non solo nominarle; RT e terapia medica in parole semplici; figure per i passaggi chirurgici. La pratica dell'IMM si può aggiungere nelle schede, sempre indicata come non presa dai libri.
- CLAUDE.md: sezione "Lavoro tra sessioni" (pull all'inizio, stato-lavori + push con conferma alla fine, locale = libri/mazzi, cloud = piccole modifiche e dubbi).
- `tools/validate-decks.mjs` accetta file singoli (`node tools/validate-decks.mjs decks-src/x.json`): serve a validare un mazzo non ancora in `index.json`.
- Ambiente cloud "urorep": ha accesso a uroweb.org (testo ufficiale delle linee guida EAU) per verificare i dubbi.

## Ambiente sul PC (sessione locale)
- Repository: `C:\Users\lollo\OneDrive\Desktop\claude apps depository\urorep`.
- Libri: `C:\Users\lollo\OneDrive\Desktop\specializzazione\libri\` → `Campbell- Walsh-Wein UROLOGY 12th Ed.pdf` (4000+ p.), `hinman.pdf` (Hinman's Atlas of Urologic Surgery, 967 p.), `Glenn.pdf` (Glenn's Urologic Surgery, 1580 p.).
- Installati: Node.js LTS (winget), Python 3.13 con `pypdfium2`, `pypdf`, `pillow` (pip --user). Se `node` non è nel PATH della shell: `$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")`.
- Python: lanciare gli script con `python -E -P` (non `-I`, che esclude i pacchetti installati con --user).
- Linee guida EAU 2026 in PDF: `C:\Users\lollo\OneDrive\Desktop\linee guida\` (prostata: `Prostate full 2026.pdf`).
- Anteprima locale senza password: copiare l'app nello scratchpad con `decks-src/` al posto di `decks/` (senza `vault.json`) e servirla su 127.0.0.1.
- `decks-src/` e `.vault-password` sono già ricostruiti in locale (ignorati da git). Git: identità e `core.autocrlf false` impostati solo per questo repository.

## Metodo per i mazzi dai libri
1. **Indice**: `python -E -P tools/pdf-toc.py <pdf>` stampa i capitoli con la pagina PDF.
2. **Testo**: `python -E -P tools/pdf-extract.py <pdf> <pag_inizio> <pag_fine> <out.txt>` → testo per pagina, con le coordinate delle immagini (`immagini: [(l, b, r, t)]`, punti PDF con origine in basso a sinistra). Scrivere l'output nello scratchpad, mai nel repository. Le figure "eFig." del Campbell sono su pagine numerate es. `1865.e1`.
3. **Figure**: `python -E -P tools/pdf-crop.py <pdf> <jobs.json>`; jobs = lista di `{"page": N, "out": "decks-src/img/<deck-id>/fig-<n>.webp"}`, opzionale `"boxes": [[l,b,r,t]]` se la pagina ha più figure (altrimenti prende tutte le immagini della pagina), `"rotate": 90`. Lo script **aggiunge automaticamente le etichette** delle tavole (testo vettoriale accanto all'immagine, es. Netter) e salva in **WebP** (qualità 72, larghezza max 1000 px, di solito 30–200 KB). Controllare a vista almeno le tavole con etichette.
4. `ref` delle carte = pagina **stampata** del libro (es. `p. 1869`, `Fig. 84.16`), non quella del PDF. Il PDF del **Glenn non ha numeri di pagina stampati**: usare `Glenn, cap. N` + figura.
   Il Glenn ha qualche errore/contrasto (es. IPB dalla zona centrale, bandellette all'apice a ore 2 e 10): in caso di contrasto prevale il Campbell.
6. **Lavoro in parallelo**: un agente per mazzo, con il brief comune (sezioni sopra + CLAUDE.md). Ogni agente scrive solo `decks-src/<id>.json` e `decks-src/img/<id>/`, valida col file singolo; `index.json`, `vault.mjs encrypt` e git li fa la sessione principale, un mazzo alla volta.
5. Format → validate → `node tools/vault.mjs encrypt` → commit → push su `main` (con conferma dell'utente).

## Mazzi dai libri (tabella iniziale: tutti FATTI all'11/12/2026)
Prossimi passi possibili: altri capitoli (es. infertilità, uretra, derivazioni urinarie, surrene, PCNL/ureteroscopia), revisione dei dubbi che l'utente segnalerà nell'app.

Fonte più autorevole: **Campbell-Walsh**; Hinman (atlante, tecnica passo-passo e figure) e Glenn come integrazione. Le immagini sono fondamentali.

**Figure**: l'utente ha scelto di includere le figure ritagliate dai libri (Campbell compreso, per tutti i libri), per uso personale di studio con contenuti cifrati. Vale come eccezione decisa dall'utente alla regola del CLAUDE.md sulle figure "con permesso".

### Anatomia (category `Anatomia`; topicOrder: Addome e retroperitoneo 1, Rene e uretere 2, Vescica 3, Prostata 4, Pene e scroto 5)
| Topic | Fonte principale (pagina PDF) | Integrazioni |
|---|---|---|
| ~~Addome e retroperitoneo~~ FATTO | Campbell cap. 75 Anatomy of the Retroperitoneum (p. 2210) | Campbell cap. 9 incisioni (p. 177) |
| ~~Rene e uretere~~ FATTO | Campbell cap. 84 (p. 2482) | Glenn cap. 1 (p. 51) |
| ~~Vescica~~ FATTO | Campbell cap. 109 Anatomy of the Male Pelvis (p. 3228) | Glenn cap. 17 Anatomy of the Bladder (p. 266) |
| ~~Prostata~~ FATTO | Campbell cap. 109 (p. 3228); cap. 155 "Surgical Anatomy" (p. 4648) | Glenn cap. 29 (p. 435); Hinman cap. 72 (p. 561) |
| ~~Pene e scroto~~ FATTO | Campbell cap. 63 Male Reproductive System (p. 1809); cap. 82 "Surgical Anatomy of the Penis and Male Perineum" (p. 2404); cap. 83 "Surgical Anatomy of the Scrotum" (p. 2457) | Glenn cap. 56 testicolo (p. 853), cap. 64 pene e scroto (p. 942) |

### Chirurgia (category `Chirurgia`)
| Topic | Campbell (pagina PDF) | Hinman / Glenn |
|---|---|---|
| ~~Basi di chirurgia~~ FATTO (topicOrder 0): accessi, strumenti, tecniche | cap. 8–10 Principles of Urologic Surgery (p. 158–195), 13 Endoscopy (p. 238), 14 Laparoscopic and Robotic (p. 258), 15 Energy Modalities (p. 321) | Hinman cap. 1–7 (p. 22–81) |
| ~~Nefrectomia~~ FATTO (open e robotica) | cap. 101 Open Surgery of the Kidney (p. 2985), cap. 102 Laparoscopic and Robotic Surgery of the Kidney (p. 3037) | Hinman 8, 9, 12, 13 (p. 82–148); Glenn 2, 3, 6 |
| ~~Cistectomia~~ FATTO (open e robotica) | cap. 138 Surgical Management of Bladder Cancer (p. 4145: TURBT, cistectomia M/F, robotica) | Hinman 48, 49, 54 (p. 374–424); Glenn 19, 28 |
| ~~Prostatectomia radicale robotica~~ FATTO | cap. 156 (p. 4668); cap. 155 open (p. 4648) | Hinman 79 (p. 617); Glenn 33 |
| ~~TURP e HoLEP~~ FATTO | cap. 146 Minimally Invasive and Endoscopic Management of BPH (p. 4462) | Hinman 67, 68 (p. 512–530); Glenn 30 |
| ~~TURBT~~ FATTO | cap. 138 (p. 4145) | Hinman 46 (p. 366) |
| ~~Idrocele, varicocele, orchiectomia~~ FATTO | cap. 83 Surgery of the Scrotum (p. 2457); sezione "Varicocelectomy" (p. 1958) | Hinman 108, 109, 117 (p. 804–851); Glenn 53, 58, 59, 73 |

Prima di ogni mazzo: chiedere all'utente conferma di category/topic se diversi da quelli qui sopra. Un mazzo per fonte principale (es. `anat-vescica`, `chir-rarp`), id carte `c1…` progressivi.

## Versione inglese (21/12/2026)
- FATTO: interfaccia completa in inglese (`js/i18n.js`, scelta in Impostazioni → Lingua o dalla schermata password), supporto a `decks-src/en/` in vault e validatore, v1.6.0 / cache v8. Tradotto il mazzo `benvenuto`.
- FATTO (22/12/2026): tradotti in inglese **tutti i 16 mazzi** (`decks-src/en/`, 2307 carte e schede), validati e cifrati. Argomenti inglesi comuni: Prostate, Bladder, Upper urinary tract, Kidney and ureter, Abdomen and retroperitoneum, Penis and scrotum, Surgical basics, TURBT, Robotic radical prostatectomy, TURP and HoLEP, Cystectomy, Nephrectomy, Hydrocele, varicocele and orchiectomy (devono restare identici tra mazzi dello stesso argomento).
- Ortografia: **americana** per i mazzi dai libri (Campbell, Hinman, Glenn), **britannica** per le EAU (come il testo originale, anche -ise: "randomised", "localised"). Nei cloze sono accettate entrambe le grafie.
- Controlli fatti: numeri identici all'italiano in ogni carta/scheda (virgola decimale → punto), nessun distrattore uguale alla risposta, anteprima nell'app in inglese. Alcuni cloze sono stati riformulati per la grammatica inglese (stesso concetto, stessi id).
- Quando si corregge una carta italiana, **correggere anche `decks-src/en/<id>.json`** (stesso id) e rivalidare.
- Possibili ritocchi all'italiano segnalati durante la traduzione (non ancora fatti): `chir-turp-holep` c69 "Collins" → "Collings" (come in r19); `chir-rarp` c30 cloze "dilatatore a {{palloncino}}" con distrattori che non si leggono bene nella frase; `anat-rene-uretere` c8 distrattore "chiusa su tutti i lati" poco coerente con la frase.
