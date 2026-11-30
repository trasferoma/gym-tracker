# SPEC — programma-allenamento

**Obiettivo:** introdurre il **programma di allenamento**, un'etichetta con nome e un elenco di **giornate** che si applica agli allenamenti già registrati, così che un nuovo allenamento possa partire dall'ultima volta completata di una giornata del programma, con ripetizioni e pesi aggiornati.

**Contesto**
- Modello: `src/domain/workout.ts` definisce `Workout` (`id`, `workoutDate`, `status`, `notes`, `muscleGroups`, `createdAt`, `updatedAt`) senza alcun riferimento a un programma; `WorkoutOperationOutcome` è il tipo di esito con `reason` italiana. Nessun file di `src/` contiene oggi la parola «program» (verificato con `grep -i`).
- Copia esistente: `copyWorkoutStructure(source, workoutDate)` in `src/domain/workoutCopy.ts` costruisce il nuovo allenamento campo per campo (id nuovi a tutti i livelli, raggruppamenti con tipo e tempi, **ripetizioni e peso di ogni serie**, spunte azzerate, note di serie e di giornata vuote, stato `draft`). Un campo nuovo di `Workout` **non** viene copiato se non lo si aggiunge esplicitamente.
- Candidati alla copia: `useWorkoutHistory().copyCandidates` (`src/composables/useWorkoutHistory.ts`) sono i 20 allenamenti più recenti, ordinati per `workoutDate` decrescente e `createdAt` crescente, bozze comprese. `NewWorkoutView.vue` tiene `copyFromId` e chiama `draft.createDraft(selectedDate, source)`.
- Bozza: `useWorkoutDraft` (`src/composables/useWorkoutDraft.ts`) espone un metodo per operazione; ogni modifica passa da `commitWorkout` (aggiorna `updatedAt`, schedula l'autosave) o da `applyOutcome` per gli esiti rifiutabili. `createDraft` salva subito con `saveWorkout`.
- Persistenza: `src/persistence/gymTrackerDatabase.ts`, classe esportata `GymTrackerDatabase` con nome parametrico, `version(1)` e `version(2).upgrade(...)`, tabelle `workouts` (indici `id, workoutDate, status, createdAt`) e `appMeta`. `workoutRepository.ts` ha `saveWorkouts` (bulkPut senza transazione), `replaceAllWorkouts` e `resetAllLocalData` (transazioni Dexie; il secondo azzera `workouts` e la data dell'ultimo backup). La migrazione si prova già in `gymTrackerDatabase.spec.ts` creando un database grezzo con Dexie e riaprendolo con la classe.
- Backup: `BACKUP_FORMAT_VERSION = 2` e `BackupFile { formatVersion, exportedAt, workouts }` in `backupFormat.ts`; `validateBackupFile` in `backupValidation.ts` con funzioni `requireXxx`, `requireContiguousPositions` e `requireExactFormatVersion`, che rifiuta ogni versione diversa dalla costante con «Versione del formato non supportata: attesa N, trovata …». **La validazione ricostruisce ogni oggetto campo per campo**: `parseWorkout` (riga 58) restituisce solo i campi elencati, quindi un campo nuovo va letto e restituito esplicitamente, altrimenti sparisce all'import; `parseExerciseSet` (righe 114–116) è il modello per un campo facoltativo con `exactOptionalPropertyTypes` (chiave omessa se assente). `planImport(fileWorkouts, localWorkouts)` in `backupImportPlan.ts` unisce per `id` con vincitore l'`updatedAt` più recente e produce il riepilogo (`totalInFile`, `newCount`, `alreadyPresentCount`, `newerThanLocalCount`); `backupImportService.ts` scrive; `useBackup.ts` orchestra, `ImportSummaryCard.vue` mostra il riepilogo.
- Fixture con la versione del formato, da aggiornare: valide a 2 in `backupValidation.spec.ts` (righe 15, 67, 90), `backupExport.spec.ts` (7, 13), `useBackup.spec.ts` (36, 69, 79, 93, 112); «versione ignota» a 1 in `backupValidation.spec.ts:79`, `backupImportService.spec.ts:58`, `useBackup.spec.ts:59`. Il test «senza il campo workouts» (`backupValidation.spec.ts:89-97`) passa `{ formatVersion: 2, exportedAt }` e si aspetta un motivo che contenga `workouts`.
- Interfaccia: `src/router/index.ts` con `PrimaryRouteName = 'home' | 'history' | 'data'` e rotte secondarie `new`, `workout` (memoria della provenienza in `beforeEach`); `AppTabBar.vue` con 3 voci su griglia a 3 colonne; icone SVG inline in `AppIcon.vue` (nessuna adatta a «programma»); `WorkoutDetailView.vue` con la card di data e note in testa e `ConfirmDialog` per le eliminazioni; `ExercisePicker.vue` come modello di campo nome con conferma e annulla; `src/presentation/clusterLabels.ts` come modello di etichette italiane.
- File di esempio: `gym-tracker-backup-esempio.json` in radice al repository, gitignorato (`.gitignore:20`), in **formato 2**: con il formato 3 verrebbe rifiutato. **Non esiste uno script per rigenerarlo**: la cartella `c:\build\git\gym-tracker-lavoro` non esiste più, e in `scripts/` c'è solo `check-node-version.mjs`. Strumenti presenti senza dipendenze nuove: `node_modules/.bin/vite-node` (dipendenza transitiva di Vitest 3) esegue un file TypeScript risolvendo l'alias `@/`; nel compito precedente ha rifiutato file fuori dalla radice del repository. ESLint (`eslint .`, `eslint.config.js`) ignora solo `dist/**` e `dev-dist/**`: qualunque cartella o script aggiunto nella radice verrebbe controllato.
- `APP_VERSION` è `v1.0.009` (`src/appVersion.ts`).
- Pattern da riusare: tipi `readonly` e trasformazioni immutabili; esito `applied | rejected` con `reason` italiana; `generateId()`; `reindexPositions` in `domain/positions.ts`; transazioni Dexie solo in `persistence/`; test di persistenza su `fake-indexeddb` con pulizia in `afterEach`; test di componente con `// @vitest-environment jsdom`.

**Comportamento atteso**

Modello (nomi inglesi nel codice, decisione 16; in interfaccia «programma» e «giornata»):

| Entità | Campi |
| --- | --- |
| `TrainingProgram` | `id`, `name` (testo libero, senza spazi ai bordi, non vuoto), `days` (lista ordinata di `TrainingProgramDay`), `createdAt`, `updatedAt` |
| `TrainingProgramDay` | `id`, `name` (come sopra), `position` (contigua da 0, ordine di creazione) |
| `Workout.programAssignment` | facoltativo: `{ programId, dayId }`. Assente = allenamento non associato. Mai `null`, mai solo il programma senza giornata |

- Il programma **non contiene esercizi né serie**: si popola solo associando allenamenti. Giornate e programmi sono riferiti **per identificativo**: rinominarli si riflette ovunque senza riscrivere gli allenamenti.
- **Anagrafica.** Creare un programma (nasce senza giornate), rinominarlo, eliminarlo; aggiungere, rinominare, eliminare giornate. Nome vuoto dopo il trim → rifiuto con motivo. **Creando o rinominando dall'app**, un nome già usato (programmi fra loro, giornate dentro lo stesso programma) → rifiuto con motivo (decisione 4). Il confronto ignora **solo** maiuscole e spazi ai bordi: gli accenti contano («Gambà» e «Gamba» sono nomi diversi). In rinomina il controllo esclude, per `id`, l'elemento rinominato: «prova» → «Prova» è accettato. Ogni modifica aggiorna `updatedAt` del programma.
- **Eliminazione** di un programma o di una giornata, sempre dopo conferma con il numero di allenamenti coinvolti (decisione 5): gli allenamenti **restano** e perdono solo l'associazione, con `updatedAt` aggiornato (decisione 8); eliminazione e dissociazione avvengono in **una sola transazione**. Eliminare una giornata non tocca gli allenamenti delle altre giornate.
- **Elenco dei programmi** (nuova voce «Programmi» nella barra, decisione 1): nome e numero di giornate, in ordine alfabetico (decisione 11); stato vuoto esplicito; creazione di un programma.
- **Dettaglio del programma**: nome modificabile, giornate previste in ordine di creazione con, per ciascuna, il **contatore** degli allenamenti associati (bozze e completati, decisione 9). Nessun elenco degli allenamenti associati.
- **Associazione.** Dal dettaglio di qualunque allenamento, bozza o completato, presente o passato: associare a un programma e a una sua giornata, cambiare l'associazione, toglierla. Si sceglie una giornata esistente o se ne crea una nuova al volo con un nome: la giornata entra subito nel programma e l'allenamento risulta associato a essa. L'associazione non tocca gruppi, raggruppamenti, esercizi, serie, stato né data, e non è soggetta alle regole del completamento: un allenamento completato resta completato. Passa da `commitWorkout` come ogni altra modifica (autosave, `updatedAt`). Senza programmi esistenti, la scheda rimanda alla schermata Programmi (decisione 15).
- **Nuovo allenamento da programma.** In «Nuovo allenamento», oltre a «Parti da zero» e alla copia di una giornata precedente (invariate), si può scegliere una giornata di un programma. La base è l'**allenamento completato con `workoutDate` più recente** associato a quella giornata; a parità di data vince il `createdAt` più recente (decisione 3). Le bozze sono ignorate anche se più recenti; il momento dell'associazione e `updatedAt` non contano. La copia segue le regole di `copyWorkoutStructure` (ripetizioni e peso di ogni serie compresi) e il nuovo allenamento **eredita programma e giornata**. Prima di creare, la schermata mostra quale giornata farà da base (data e gruppi).
- **Giornata senza allenamenti completati**: si crea una bozza vuota già associata alla giornata, con un avviso esplicito prima della creazione (decisione 2).
- La copia da una giornata precedente (flusso esistente) **non** eredita l'associazione (decisione 10).
- **Persistenza.** Schema Dexie alla **versione 3** (decisione 13): nuova tabella `programs` (chiave `id`); `workouts` e `appMeta` invariate. La migrazione da 2 non trasforma nulla: un allenamento senza `programAssignment` è non associato. Le dichiarazioni `version(1)` e `version(2)` restano. «Azzera tutti i dati» svuota anche i programmi.
- **Backup in formato 3**: `{ formatVersion: 3, exportedAt, programs, workouts }`, con `programAssignment` negli allenamenti associati e assente negli altri. Ogni altra versione, **la 2 compresa**, è rifiutata con il messaggio esistente («attesa 3, trovata 2»): nessuna lettura né conversione dei formati precedenti.
- **Validazione del backup**, prima di toccare il database: `programs` è un elenco obbligatorio (anche vuoto); ogni programma ha `id`, `name` non vuoto, `createdAt`, `updatedAt` e `days` con `id`, `name` non vuoto e posizioni contigue; id dei programmi unici nel file, id delle giornate unici nel file. **L'unicità dei nomi non si controlla**: un file con due programmi «Prova», o con due giornate «Giorno A» nello stesso programma, è valido. `programAssignment`, se presente, è un oggetto con `programId` e `dayId` non vuoti. Un allenamento che punta a un programma inesistente nel file, o a una giornata che non appartiene a quel programma, fa **rifiutare l'intero file** con un motivo che indica la posizione dell'allenamento (decisione 6). L'allenamento letto da un file valido **conserva** `programAssignment` identico al file (chiave assente se assente nel file): un backup ripristinato riporta le associazioni.
- **Unione** («Unisci»): i programmi si uniscono per `id` con unità di merge il **programma intero**, giornate comprese, e vince l'`updatedAt` più recente; gli allenamenti come oggi. Un programma del file con lo stesso nome di uno locale ma `id` diverso entra come programma a sé: **i nomi duplicati portati dall'import sono ammessi**, non vengono rifiutati né fusi, e l'utente li rinomina dopo. Dopo l'unione, un allenamento che punta a un programma o a una giornata assenti dal risultato perde l'associazione senza altre modifiche (decisione 7). Programmi e allenamenti si scrivono in **una sola transazione**. Il riepilogo mostra anche il numero di programmi nel file.
- **Sostituzione** («Sostituisci tutto»): programmi e allenamenti del database sono rimpiazzati da quelli del file in una sola transazione, associazioni comprese.
- **File di esempio** portato al formato 3 con una trasformazione del file esistente, senza dipendenze nuove e senza script nel repository (decisioni 14 e 17).
- Invarianti: completamento, autosave, copia esistente, raggruppamenti, conteggi e storico invariati; nessun allenamento eliminato da operazioni sui programmi; Dexie solo in `persistence/`.
- Al termine: `APP_VERSION` incrementata, build e deploy secondo `CLAUDE.md`.

**Vincoli**
- Retrocompatibile sui **dati già nel dispositivo**: la migrazione allo schema 3 non perde né altera alcun allenamento. **Nessuna compatibilità con i backup in formato 2** (scelta dell'utente, come per la versione 2): un backup esportato dal telefono prima dell'aggiornamento verrà rifiutato dalla nuova versione e resta una copia leggibile, non un ripristino dall'app.
- Riusare i pattern presenti: esito `applied | rejected` con `reason` italiana per i rifiuti rivolti all'utente; eccezioni per gli errori di programmazione (id inesistente, giornata che non appartiene al programma indicato); validazione nello stile `requireXxx`.
- Dexie solo in `persistence/`; nessuna logica di dominio in componenti e viste; nessun colore fuori da `tokens.css`; icone SVG inline in `AppIcon.vue`; nessuna dipendenza nuova; 4 spazi, alias `@/`, test `*.spec.ts` accanto al codice; interfaccia in italiano, codice in inglese.
- Nessun campo derivato persistito (niente contatori salvati, niente «ultimo completato» salvato).
- Nessuno script, copia di file o build di appoggio dentro il repository: ESLint li controllerebbe e comparirebbero in `git status`.
- `prototype/` non si tocca.

**Fuori scope**
- Esercizi, serie o schede salvate nel programma; obiettivi, progressioni automatiche, calendario o pianificazione per data.
- Riordino delle giornate; più di una giornata per allenamento; associazione al solo programma senza giornata.
- Elenco degli allenamenti associati nel dettaglio del programma; filtro dello storico per programma; etichetta del programma nelle card di storico e Home (decisione 12).
- Creazione di un programma dalla scheda di associazione (decisione 15).
- Fusione o rinomina automatica dei programmi con nomi duplicati portati da un import.
- Lettura o conversione dei backup in formato 1 o 2.
- Uno script permanente per generare il file di esempio.
- «Strada A» (raggruppamenti fra gruppi muscolari diversi).

**Decisioni prese** — confermate dall'utente; il resto del documento le dà per acquisite
1. **Anagrafica nella barra**: quarta voce «Programmi», rotte `/programmi` e `/programmi/:id` — è un concetto primario, raggiunto a ogni nuovo ciclo.
2. **Giornata senza allenamenti completati**: bozza vuota già associata, con avviso «Nessun allenamento completato per questa giornata: partirai da zero» — è la prima volta del programma, che altrimenti non potrebbe partire dal programma.
3. **Due completati nella stessa data**: vince il `createdAt` più recente — è l'ultimo registrato quel giorno.
4. **Nomi duplicati creati dall'app**: rifiutati, ignorando maiuscole e spazi ai bordi ma non gli accenti; la rinomina esclude l'elemento stesso — nei selettori due «Giorno A» sarebbero indistinguibili. Quelli portati da un import sono ammessi (vedi «Unione»).
5. **Conferma di eliminazione** sempre, anche con zero allenamenti, con il conteggio nel testo — un solo comportamento prevedibile.
6. **Backup con riferimento inesistente**: file rifiutato per intero — l'app mantiene i riferimenti integri, quindi un file incoerente è corrotto o modificato a mano.
7. **Riferimenti pendenti dopo l'unione**: associazione tolta, `updatedAt` invariato — è una riparazione, non una modifica dell'utente, e rifatta a ogni import dà lo stesso risultato.
8. **Dissociazione per eliminazione**: aggiorna `updatedAt` degli allenamenti — così un backup più vecchio non reintroduce all'unione l'associazione a un programma eliminato.
9. **Contatore della giornata**: conta bozze e completati — mostra quante volte la giornata è stata usata.
10. **Copia da giornata precedente**: non eredita l'associazione — comportamento esistente invariato, l'associazione si fa dal dettaglio.
11. **Ordinamento**: programmi in ordine alfabetico, giornate in ordine di creazione — si ritrovano per nome; le giornate seguono la sequenza pensata.
12. **Etichetta del programma su storico e Home**: fuori scope — non richiesta.
13. **Versione 3 ai programmi**: schema Dexie 3 e formato di backup 3; la «strada A», quando ripresa, userà schema 4 e formato 4 — i programmi arrivano prima.
14. **File di esempio in formato 3**: trasformazione mirata del JSON esistente con uno script usa-e-getta nuovo nella scratchpad, eseguito con `vite-node`, che aggiunge un programma «Esempio» con due giornate associate ad alcuni dei 21 allenamenti e scrive solo se `validateBackupFile` lo accetta — si vede subito il flusso e la validazione dell'app garantisce il formato.
15. **Nessun programma esistente nella scheda di associazione**: messaggio con collegamento a Programmi, nessuna creazione di programma al volo — il requisito chiede solo la giornata al volo.
16. **Nomi inglesi**: `TrainingProgram`, `TrainingProgramDay`, campo `programAssignment` — `Program` da solo è ambiguo nel codice.
17. **Cartella di appoggio** `c:\build\git\gym-tracker-appoggio\programma-allenamento\`, fuori dal repository e creata in Fase 1, per la copia di sicurezza del file di esempio in formato 2, la build di `v1.0.009` e i worktree — dentro il repository `.gitignore` copre solo il nome esatto del file di esempio ed ESLint controllerebbe una build in radice.
18. **Nomi di soli spazi in un backup** (decisa il 2026-11-30, dopo la revisione funzionale): un programma o una giornata il cui `name` è vuoto dopo il trim fa rifiutare il file, come un nome vuoto; un nome con spazi ai bordi ma non vuoto è accettato così com'è — chiude il caso dell'etichetta invisibile senza irrigidire l'import di file ritoccati a mano.

**Definition of done** — criteri verificabili; i criteri 1–17b sono coperti da almeno un test automatico; 18–20 sono verificati in revisione o a mano
1. Creare un programma con un nome dà un programma senza giornate, nome senza spazi ai bordi, `createdAt` e `updatedAt` valorizzati; nome vuoto o già usato (maiuscole e spazi ai bordi ignorati, accenti distinti: «Gambà» accanto a «Gamba» è accettato) è rifiutato con motivo; la rinomina segue le stesse regole escludendo per `id` il programma rinominato, quindi ammette il nome attuale e il cambio di sole maiuscole («prova» → «Prova»).
2. Aggiungere una giornata la mette in coda con posizione contigua; nome vuoto o già presente nel programma (stesse regole del criterio 1) è rifiutato con motivo; la rinomina segue le stesse regole escludendo per `id` la giornata rinominata (cambio di sole maiuscole accettato); eliminare una giornata ricompatta le posizioni.
3. Associare un allenamento (bozza o completato) a una giornata imposta `programAssignment` senza cambiare stato, data, gruppi, raggruppamenti, esercizi e serie; una giornata che non appartiene al programma indicato è un errore di programmazione; togliere l'associazione elimina il campo; una nuova associazione sostituisce la precedente.
4. `assignToProgramDay` e `clearProgramAssignment` di `useWorkoutDraft` aggiornano `updatedAt` e persistono via autosave, anche su un allenamento completato, che resta completato.
5. Eliminare un programma lo toglie dall'archivio; gli allenamenti associati restano, senza `programAssignment` e con `updatedAt` aggiornato; gli altri allenamenti restano identici; se la scrittura fallisce a metà, programmi e allenamenti restano come prima.
6. Eliminare una giornata la toglie dal programma (con `updatedAt` aggiornato); gli allenamenti di quella giornata perdono l'associazione, quelli delle altre giornate la conservano; in caso di errore nulla cambia.
7. Rinominare programma o giornata non modifica alcun allenamento, e la risoluzione dell'associazione di un allenamento restituisce i nomi nuovi.
8. Il contatore di una giornata conta gli allenamenti associati a quella giornata, bozze e completati, e nessun altro.
9. La base di una giornata è il completato con `workoutDate` più recente; una bozza più recente è ignorata; a parità di data vince il `createdAt` più recente; allenamenti di altre giornate e `updatedAt` non contano; nessun completato → nessuna base.
10. Il nuovo allenamento da una giornata ne copia la base come `copyWorkoutStructure` (ripetizioni e peso di ogni serie, id nuovi, stato `draft`, data scelta) ed eredita programma e giornata; senza base nasce una bozza vuota associata.
11. Scenario dell'utente: programma «Prova», giornata con Panca piana 4×8 a 10 kg completata; la settimana dopo l'allenamento generato dal programma porta 10 kg, viene portato a 12 kg e completato; la settimana dopo ancora l'allenamento generato parte da 12 kg.
12. La copia da una giornata precedente resta com'è e non porta `programAssignment`.
13. Migrazione: un database creato in versione 2 con allenamenti, riaperto con `GymTrackerDatabase` in versione 3, conserva gli allenamenti identici e ha la tabella `programs` vuota; il file dichiara le versioni 1, 2 e 3.
14. Export: `formatVersion: 3`, `programs` e `workouts` presenti, `programAssignment` presente solo sugli allenamenti associati.
15. Import, validazione: un file valido in versione 3 è accettato; sono rifiutati con motivo `programs` mancante, programma o giornata con nome vuoto, posizioni delle giornate non contigue, id di programma o di giornata duplicato, `programAssignment` malformato, riferimento a un programma assente, riferimento a una giornata assente o di un altro programma; `formatVersion: 2` (e ogni valore diverso da 3) è rifiutato con «Versione del formato non supportata»; in ogni rifiuto il database resta identico.
15b. Andata e ritorno del backup: con programma «Prova», giornata «Giorno A», tre allenamenti associati e uno no, `validateBackupFile(buildBackupFile(content, now))` è valido e restituisce gli allenamenti con `programAssignment` identico all'originale, e senza la chiave `programAssignment` (non `undefined`) l'allenamento non associato.
16. Import, scrittura: l'unione sceglie per ogni programma il documento con `updatedAt` più recente, giornate comprese; un allenamento rimasto con un riferimento pendente perde l'associazione con `updatedAt` invariato; la sostituzione rimpiazza programmi e allenamenti in una transazione; dopo «Unisci» e dopo «Sostituisci tutto» con un file in formato 3 valido, gli allenamenti in archivio hanno `programAssignment` identico al file; il riepilogo riporta il numero di programmi nel file; «Azzera tutti i dati» svuota anche i programmi.
16b. Nomi duplicati portati dall'import: un file con due programmi dallo stesso nome, o con due giornate dallo stesso nome nello stesso programma, supera la validazione; unendo un file il cui programma «Prova» ha `id` diverso dal «Prova» locale, il risultato contiene entrambi i programmi, ciascuno con le sue giornate e i suoi allenamenti associati, senza fusione.
17. La scheda di associazione mostra «Prova · Giorno A» per un allenamento associato, emette la scelta di una giornata esistente, la creazione di una giornata nuova con il suo nome e la rimozione (test di componente in `jsdom`).
17b. Giornata creata al volo: quando `addDay` del composable dei programmi si conclude, l'elenco `programs` contiene già il programma con la giornata nuova, e associare l'allenamento con il programma riletto da quell'elenco riesce, mentre con il programma di prima della creazione è un errore di programmazione (test del composable e del dominio); che la vista usi il programma riletto si verifica in revisione e a mano.
18. Interfaccia: voce «Programmi» nella barra, elenco e dettaglio dei programmi con contatori, conferme di eliminazione con conteggio, scheda di associazione nel dettaglio dell'allenamento (giornata al volo compresa), sezione «Parti da un programma» in Nuovo allenamento con anteprima della base o avviso; nessun colore fuori da `tokens.css`.
19. Build, typecheck, lint e test verdi; `CLAUDE.md`, `README.md` e `spec-gym-tracker.md` descrivono programmi, schema 3 e formato 3; il file di esempio è in formato 3 e passa `validateBackupFile`, e nessuno script o copia è entrata nel repository; `APP_VERSION` incrementata e build pubblicata in `Production`.
20. Nessuna modifica non richiesta a modello, contratti, altre viste o `prototype/`; Dexie importato solo in `persistence/`; nessuna dipendenza nuova.

**Esempio** (istanza concreta — solo illustrativo)
```ts
// Programma «Prova» con una giornata «Giorno A».
//   10 nov  completato  Giorno A  Panca piana 4×8 @ 10 kg
//   17 nov  generato da Prova · Giorno A → parte da 10 kg; l'utente mette 12 kg e completa
//   18 nov  bozza       Giorno A  (ignorata: non è completata)
//   24 nov  generato da Prova · Giorno A → base = 17 nov (completato più recente) → parte da 12 kg
// Rinomino «Giorno A» in «Push»: nessun allenamento viene riscritto, tutti mostrano «Prova · Push».
// Esporto e reimporto con «Sostituisci tutto»: le associazioni tornano identiche.
// Unisco un backup di un altro telefono con un suo «Prova» (id diverso): ora ho due «Prova», li rinomino io.
// Elimino «Prova»: i tre allenamenti restano, senza associazione.

export interface TrainingProgramDay {
    readonly id: string;
    readonly name: string;
    readonly position: number;
}

export interface TrainingProgram {
    readonly id: string;
    readonly name: string;
    readonly days: readonly TrainingProgramDay[];
    readonly createdAt: string;
    readonly updatedAt: string;
}

export interface WorkoutProgramAssignment {
    readonly programId: string;
    readonly dayId: string;
}

// Workout guadagna: readonly programAssignment?: WorkoutProgramAssignment | undefined;

export function findLatestCompletedWorkoutOfDay(
        workouts: readonly Workout[], assignment: WorkoutProgramAssignment): Workout | undefined {
    const completedOfDay = workouts.filter((workout) => (
        workout.status === 'completed' && isAssignedToProgramDay(workout, assignment)
    ));
    return completedOfDay.reduce<Workout | undefined>(pickMoreRecentByDateThenCreation, undefined);
}

// Validazione: il campo facoltativo si restituisce come in parseExerciseSet, mai con valore undefined.
//   return programAssignment === undefined
//           ? { id, workoutDate, status, notes, muscleGroups, createdAt, updatedAt }
//           : { id, workoutDate, status, notes, muscleGroups, createdAt, updatedAt, programAssignment };
//
// Un file in versione 2 è rifiutato dal controllo esistente:
//   validateBackupFile({ formatVersion: 2, ... })
//   → { valid: false, reason: 'Versione del formato non supportata: attesa 3, trovata 2.' }
```
