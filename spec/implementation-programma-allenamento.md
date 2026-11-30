# IMPLEMENTATION — programma-allenamento

**Specifica di riferimento:** `spec-programma-allenamento.md`  — nel resto del documento: «la SPEC».
**Stato:** `COMPLETED`  <!-- NOT_STARTED | IN_PROGRESS | BLOCKED | COMPLETED -->

Documento di lavoro: la SPEC (il "cosa") resta stabile; qui vivono stato, piano, decisioni e problemi (il "come").

## Regole per l'agente
- Leggere `CLAUDE.md` del repository (`c:\build\git\gym-tracker\CLAUDE.md`) e la SPEC prima di toccare codice.
- All'apertura di ogni fase, annunciare la fase in una riga sola prima di qualunque altra cosa: `Fase <N>/<totale> delegata: <obiettivo>` se la fase passa a un subagent, `Fase <N>/<totale> in corso: <obiettivo>` altrimenti. L'obiettivo si copia dalla riga **Annuncio:** della fase; `<totale>` è il numero di fasi del piano operativo al momento dell'annuncio. Mai `faccio partire la fase <N>` senza obiettivo.
- Alla ripresa del lavoro, leggere prima questo file e riprendere dallo stato corrente.
- Prima di modificare, elencare i file che verranno toccati. Nessun refactoring fuori scope.
- Non modificare i requisiti della SPEC senza decisione esplicita. Le 17 «Decisioni prese» della SPEC sono chiuse dall'utente e non più in discussione.
- Dopo ogni fase: eseguire i test pertinenti e aggiornare questo file. Spuntare una voce solo dopo verifica reale, mai a priori.
- La verifica di una fase (riga **Verifica:**) e le revisioni successive non rilanciano la suite: se correggono qualcosa, eseguono solo i test strettamente legati alla correzione.
- Scelta che **non** cambia il comportamento osservabile → procedi e annotala in *Decisioni*.
- Scelta che **cambia** comportamento o criteri di accettazione, o ambiguità non risolvibile dalla SPEC → **fermati**, imposta lo stato a `BLOCKED` e registra in *Problemi aperti* / *Deviazioni*.
- **Finestra rossa del backup**: dall'apertura dell'ondata 1 (Fasi 5 e 6) alla fine della Fase 7 typecheck è atteso rosso, perché la Fase 5 elimina `saveWorkouts` e `replaceAllWorkouts` e la Fase 6 cambia forma a `BackupFile` e `planImport`, mentre i loro chiamanti (`backupImportService.ts`, `useBackup.ts`) si adattano in Fase 7. Nella stessa finestra possono essere rossi anche `backupImportService.spec.ts` e `useBackup.spec.ts`, che sono file della Fase 7. Vitest non fa typecheck: i test dei file toccati girano comunque. Il primo gate completo (typecheck, lint, suite, build) è l'ultima voce della Fase 7.
- **Nessun supporto ai formati di backup 1 e 2**: nessuna fase legge o converte file in quelle versioni; chi ne incontra il bisogno si ferma e lo registra in *Problemi aperti*.
- **Niente file di appoggio nel repository**: copie, build vecchie e script usa-e-getta stanno nella cartella di appoggio (decisione 17: `c:\build\git\gym-tracker-appoggio\programma-allenamento\`) o nella scratchpad. La cartella `c:\build\git\gym-tracker-lavoro` non esiste più e non va ricreata.
- Comandi: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` (Node 22 via `fnm`, vedi `CLAUDE.md`). Un singolo file: `npx vitest run src/domain/programAssignment.spec.ts`.
- Progetto TypeScript/Vue: le skill `java-*` non si applicano; valgono `clean-code` e `package-placement`.

## Piano operativo

**Fase 1 — Analisi, conferma dei contratti e copie di sicurezza prima di ogni modifica**
**Annuncio:** `Fase 1 in corso: conferma sul codice dei punti toccati e dei contratti del programma, e copia del file di esempio e della build v1.0.009 nella cartella di appoggio`
**Ramo:** `principale`
- [x] Confermare i punti del codice elencati nel *Contesto* della SPEC (righe delle fixture con `formatVersion`, chiamanti di `saveWorkouts`, `replaceAllWorkouts`, `resetAllLocalData`, `planImport`, `createDraft`; `parseWorkout` e `parseExerciseSet` in `backupValidation.ts`).
- [x] Confermare che nessun file di `src/` usa già «program» e che `copyWorkoutStructure` non propaga campi non elencati.
- [x] Confermare che Dexie 4 accetta `version(3).stores({ ...stessi indici, programs: 'id' })` senza `upgrade` e che le versioni precedenti restano dichiarate (lettura di `node_modules/dexie/dist/dexie.d.ts`).
- [x] Rilevare lo stile dei test esistenti (`gymTrackerDatabase.spec.ts`, `workoutRepository.spec.ts`, `useWorkoutDraft.spec.ts`, `ExerciseClusterCard.spec.ts`).
- [x] Confermare sul codice i contratti C1–C7 (tecnica contract-first, `~/.claude/modelli/contract-first.md`): forma e comportamento completi. Nessun contratto usato da un'altra fase si rinvia a una fase successiva.
- [x] Confermare "File coinvolti (effettivi)", `**Dipende da:**` e `**File toccati:**` di ogni fase.
- [x] Contare i test della suite (`npm test`) per aggiornare i numeri in `CLAUDE.md` e `README.md` in Fase 14.
- [x] **Copie di sicurezza, prima di qualunque modifica al codice**, nella cartella di appoggio (creata se manca): (a) `gym-tracker-backup-esempio.json` della radice copiato come `backup-esempio-formato2.json`; (b) build della versione attuale con Node 22: `npx vite build --outDir c:\build\git\gym-tracker-appoggio\programma-allenamento\dist-v1.0.009 --emptyOutDir` (la radice del repository resta pulita: `dist/` non viene toccata). Entrambe servono alle Fasi 13 e 15; annotare i percorsi nel registro.
- [x] Se l'esito di «Esecuzione parallela» è `parallela`: confermare il grafo e la modalità con i contratti reali prima di aprire i rami.

**Fase 2 — Tipi del programma, riferimento sull'allenamento e interfaccia del composable**
**Annuncio:** `Fase 2 delegata: tipi del programma e delle giornate, campo facoltativo programAssignment sull'allenamento e interfaccia UseTrainingPrograms`
**Verifica:** `sì — tipi di dominio che fissano il contratto di tutte le fasi successive; un campo facoltativo sbagliato con exactOptionalPropertyTypes si propaga ovunque`
**Dipende da:** nessuna oltre la Fase 1
**File toccati:** `src/domain/trainingProgram.ts` (nuovo), `src/domain/workout.ts`, `src/composables/useTrainingPrograms.ts` (nuovo, solo l'interfaccia `UseTrainingPrograms`)
**Ramo:** `principale`
- [x] `src/domain/trainingProgram.ts`: `TrainingProgramDay`, `TrainingProgram`, `TrainingProgramOperationOutcome`, `ProgramDayCreationOutcome`, `ResolvedProgramAssignment` (forma in C1).
- [x] `src/domain/workout.ts`: `WorkoutProgramAssignment` e `readonly programAssignment?: WorkoutProgramAssignment | undefined` su `Workout`, nello stile di `ExerciseSet.issue`.
- [x] `src/composables/useTrainingPrograms.ts`: solo `export interface UseTrainingPrograms` (C6), nessuna funzione.
- [x] `npm run typecheck` e `npm run lint` verdi: il campo facoltativo non rompe alcun chiamante.

**Fase 3 — Associazione dell'allenamento a una giornata e scelta della base**
**Annuncio:** `Fase 3 delegata: associazione e dissociazione, risoluzione dei nomi, contatori per giornata, ultimo completato della giornata, nuovo allenamento da una giornata, pulizia dei riferimenti pendenti`
**Verifica:** `sì — regola della base (completato più recente per data) e scenario di accettazione dell'utente`
**Dipende da:** contratto C1
**File toccati:** `src/domain/programAssignment.ts` (nuovo), `src/domain/programAssignment.spec.ts` (nuovo), `src/domain/workoutCopy.spec.ts`
**Ramo:** `principale`
- [x] Le funzioni di C2, pure, senza Vue né Dexie; `createWorkoutFromProgramDay` riusa `copyWorkoutStructure` e `createDraftWorkout`.
- [x] Test: criteri 3, 7 (parte risoluzione), 8, 9, 10, 11 della SPEC in `programAssignment.spec.ts`; criterio 17b parte dominio (`assignWorkoutToProgramDay` con il programma di prima della creazione della giornata → `Error`, con il programma che la contiene → associato); criterio 12 in `workoutCopy.spec.ts` (sorgente associata → copia senza `programAssignment`).

**Fase 4 — Anagrafica del programma e sue etichette**
**Annuncio:** `Fase 4 delegata: creazione, rinomina, giornate e loro eliminazione nel dominio, con regole sui nomi ed etichette italiane del programma`
**Verifica:** `sì — regole di rifiuto con motivo italiano e posizioni contigue delle giornate`
**Dipende da:** contratto C1
**File toccati:** `src/domain/trainingProgramStructure.ts` (nuovo), `src/domain/trainingProgramStructure.spec.ts` (nuovo), `src/presentation/programLabels.ts` (nuovo), `src/presentation/programLabels.spec.ts` (nuovo)
**Ramo:** `ramo-c`
- [x] Le funzioni di C3; i nomi si confrontano dopo trim ignorando solo le maiuscole (`localeCompare` con locale `it` e `sensitivity: 'accent'`: «Gambà» e «Gamba» restano diversi), si salvano dopo trim. In rinomina (`renameTrainingProgram`, `renameProgramDay`) il controllo dei duplicati esclude per `id` l'elemento rinominato.
- [x] Etichette di C3 (`formatProgramDayLabel`, testi delle conferme di eliminazione con `formatCount`).
- [x] Test: criteri 1 e 2 della SPEC, compresi il caso degli accenti e la rinomina che cambia solo le maiuscole («prova» → «Prova», sia per il programma sia per la giornata con `renameProgramDay`); etichette.

**Fase 5 — Schema Dexie 3 e archivio dei programmi**
**Annuncio:** `Fase 5 delegata: tabella dei programmi nello schema 3, eliminazione di programma e giornata con dissociazione in transazione, scrittura congiunta di programmi e allenamenti`
**Verifica:** `sì — migrazione dello schema e transazioni su due tabelle`
**Dipende da:** contratto C1 · `Fase 3 · implementazione · withoutProgramAssignment, isAssignedToProgram, isAssignedToProgramDay` (i test di dissociazione girano sulle funzioni reali)
**File toccati:** `src/persistence/gymTrackerDatabase.ts`, `src/persistence/gymTrackerDatabase.spec.ts`, `src/persistence/programRepository.ts` (nuovo), `src/persistence/programRepository.spec.ts` (nuovo), `src/persistence/workoutRepository.ts`, `src/persistence/workoutRepository.spec.ts`
**Ramo:** `ramo-a`
- [x] `gymTrackerDatabase.ts`: `programs!: Table<TrainingProgram, string>`; `version(3).stores({ workouts: WORKOUT_INDEXES, appMeta: 'key', programs: 'id' })` sotto le versioni 1 e 2, che restano; nessun `upgrade`.
- [x] `programRepository.ts` e le modifiche a `workoutRepository.ts` secondo C4; `saveWorkouts` e `replaceAllWorkouts` sostituite da `saveTrainingData` e `replaceAllTrainingData` (unico chiamante `backupImportService.ts`, adattato in Fase 7); `resetAllLocalData` svuota anche `programs`.
- [x] Test: criterio 13 (database grezzo in versione 2 riaperto in 3); criteri 5 e 6 sul repository, compreso il fallimento a metà con `vi.spyOn(...).mockRejectedValueOnce` come in `workoutRepository.spec.ts`; criterio 16 parte azzeramento e sostituzione transazionale (anche con allenamenti associati: `programAssignment` conservato). `afterEach` svuota anche `programs`.

**Fase 6 — Formato di backup 3: export, validazione e piano d'unione**
**Annuncio:** `Fase 6 delegata: backup in formato 3 con i programmi, validazione dei riferimenti con conservazione delle associazioni e unione dei programmi per documento intero`
**Verifica:** `sì — validazione dei riferimenti fra allenamenti e programmi, campo facoltativo da conservare e regola di unione`
**Dipende da:** contratto C1 · `Fase 3 · implementazione · dropDanglingProgramAssignments` (i test del piano d'unione la usano reale)
**File toccati:** `src/backup/backupFormat.ts`, `src/backup/backupExport.ts`, `src/backup/backupExport.spec.ts`, `src/backup/backupValidation.ts`, `src/backup/backupValidation.spec.ts`, `src/backup/backupImportPlan.ts`, `src/backup/backupImportPlan.spec.ts`
**Ramo:** `ramo-b`
- [x] `backupFormat.ts`: `BACKUP_FORMAT_VERSION = 3 as const`, `BackupContent`, `BackupFile` (C5).
- [x] `backupExport.ts`: `buildBackupFile(content, exportedAt)`.
- [x] `backupValidation.ts`: `parseTrainingProgram`, `parseProgramDay`, `requireOptionalProgramAssignment`, unicità degli id (nessun controllo di unicità sui nomi: decisione 4 e criterio 16b della SPEC), poi controllo dei riferimenti degli allenamenti contro i programmi già letti; messaggi nello stile esistente. **`parseWorkout` restituisce `programAssignment` quando presente e omette la chiave quando assente**, con lo stesso schema di `parseExerciseSet` (righe 114–116): mai la chiave con valore `undefined`. `requireExactFormatVersion` invariata.
- [x] `backupImportPlan.ts`: `planImport(fileContent, localContent)` secondo C5.
- [x] Fixture: versioni valide 2 → 3 nei file di questa fase; «versione ignota» `backupValidation.spec.ts:79` da 1 a 2, con attesa sul messaggio «attesa 3, trovata 2».
- [x] Test «senza il campo workouts» (`backupValidation.spec.ts:89-97`): passa a `{ formatVersion: 3, exportedAt, programs: [] }`, così il primo errore resta su `workouts` e non su `programs`, letto prima secondo l'ordine di C5; `programs` mancante ha un test proprio con attesa sul motivo che contiene `programs`.
- [x] Test: criteri 14, 15 (parte validazione), **15b** (andata e ritorno `validateBackupFile(buildBackupFile(content, now))` in `backupValidation.spec.ts`: `programAssignment` identico sugli associati, chiave assente sul non associato), 16 (parte unione e riferimenti pendenti), 16b (in `backupValidation.spec.ts` file con due programmi «Prova» e con due giornate omonime valido; in `backupImportPlan.spec.ts` unione di un «Prova» del file con `id` diverso dal «Prova» locale → due programmi distinti, ciascuno con le sue giornate e associazioni). Girano `src/backup/backupExport.spec.ts`, `backupValidation.spec.ts`, `backupImportPlan.spec.ts`; typecheck rosso atteso (finestra rossa).

**Fase 7 — Import su due tabelle, azzeramento e riepilogo con i programmi**
**Annuncio:** `Fase 7 delegata: applicazione di unione e sostituzione su programmi e allenamenti con le associazioni, export con i programmi e riepilogo dell'import, poi primo gate verde`
**Verifica:** `sì — orchestrazione dell'import e scrittura atomica`
**Dipende da:** `Fase 5 · implementazione · listAllPrograms, saveTrainingData, replaceAllTrainingData, resetAllLocalData` · `Fase 6 · implementazione · validateBackupFile, planImport, buildBackupFile`
**File toccati:** `src/backup/backupImportService.ts`, `src/backup/backupImportService.spec.ts`, `src/composables/useBackup.ts`, `src/composables/useBackup.spec.ts`, `src/components/backup/ImportSummaryCard.vue`, `src/components/backup/ImportSummaryCard.spec.ts`
**Ramo:** `principale`
- [x] `backupImportService.ts`: `applyMergeImport(plan)` → `saveTrainingData(plan.mergedPrograms, plan.mergedWorkouts)`; `applyReplaceImport(content)` → `replaceAllTrainingData`.
- [x] `useBackup.ts`: export con `listAllPrograms` e `listAllWorkouts`; `prepareImport` costruisce il contenuto locale con entrambi; `PendingImport` tiene il contenuto del file.
- [x] `ImportSummaryCard.vue`: riga «N programmi nel file» con `formatCount`.
- [x] Fixture: versioni valide 2 → 3 in `useBackup.spec.ts` (righe 36, 69, 79, 93, 112) con `programs: []` o programmi di prova; «versione ignota» 1 → 2 in `useBackup.spec.ts:59` e `backupImportService.spec.ts:58`.
- [x] Test: criteri 15 (database identico dopo il rifiuto) e 16 in `useBackup.spec.ts`, partendo dal JSON del file: dopo `confirmMerge` e dopo `confirmReplace` con un file in formato 3 con programma «Prova» e allenamenti associati, `listAllWorkouts` restituisce `programAssignment` identico al file e `listAllPrograms` il programma; riepilogo con i programmi; azzeramento.
- [x] **Primo gate verde**: typecheck, lint, suite completa e build.

**Fase 8 — Associazione e creazione da programma nella bozza**
**Annuncio:** `Fase 8 delegata: associare, cambiare e togliere programma e giornata dalla bozza con autosave, e creare la bozza da una giornata del programma`
**Verifica:** `sì — passaggio da commitWorkout anche su allenamenti completati e lettura della base dall'archivio`
**Dipende da:** contratto C1 · contratto C2 · `Fase 3 · implementazione · assignWorkoutToProgramDay, withoutProgramAssignment, createWorkoutFromProgramDay` (i test del composable girano sul dominio reale)
**File toccati:** `src/composables/useWorkoutDraft.ts`, `src/composables/useWorkoutDraft.spec.ts`
**Ramo:** `ramo-c`
- [x] I tre metodi di C7, con gli altri di `UseWorkoutDraft`.
- [x] Test: criterio 4; criterio 10 a livello composable (`createDraftFromProgramDay` legge gli allenamenti salvati, salva la bozza e la carica).

**Fase 9 — Gestione dei programmi nel composable**
**Annuncio:** `Fase 9 delegata: elenco, creazione, rinomina ed eliminazione di programmi e giornate con motivo di rifiuto e salvataggio immediato`
**Verifica:** `sì — orchestrazione dominio-archivio con rifiuti ed eliminazioni transazionali`
**Dipende da:** contratto C6 · `Fase 4 · implementazione · funzioni di trainingProgramStructure.ts` · `Fase 5 · implementazione · programRepository.ts` (test su `fake-indexeddb`)
**File toccati:** `src/composables/useTrainingPrograms.ts`, `src/composables/useTrainingPrograms.spec.ts` (nuovo)
**Ramo:** `principale`
- [x] `useTrainingPrograms()` che realizza C6: ogni modifica accettata aggiorna `updatedAt`, salva subito e ricarica l'elenco **prima** di risolvere la promessa; ogni rifiuto imposta `rejectionReason`. `deleteDay` applica `removeProgramDay`, aggiorna `updatedAt` e passa il programma risultante a `removeProgramDayKeepingWorkouts`.
- [x] Test: criteri 1 e 2 a livello composable (rifiuto senza scrittura), 5 e 6 (eliminazione da composable), 7 (rinomina: nessun allenamento modificato in archivio), 17b parte composable (a promessa di `addDay` risolta, `programs.value` contiene il programma con la giornata restituita).

**Fase 10 — Schermate Programmi: elenco e dettaglio con le giornate**
**Annuncio:** `Fase 10 delegata: voce Programmi nella barra, elenco dei programmi, dettaglio con giornate, contatori e conferme di eliminazione`
**Verifica:** `sì — rotte nuove, memoria della provenienza e calcoli dei contatori cablati nelle viste`
**Dipende da:** `Fase 9 · implementazione · useTrainingPrograms()` (C6 ha come forma eseguibile solo l'interfaccia: la funzione nasce in Fase 9) · `Fase 3 · implementazione · countWorkoutsByProgramDay` · `Fase 4 · implementazione · formatProgramDayLabel, describeProgramDeletion, describeProgramDayDeletion` (la fase cabla le schermate e si verifica su `npm run dev`)
**File toccati:** `src/router/index.ts`, `src/components/shell/AppTabBar.vue`, `src/components/icon/AppIcon.vue`, `src/views/ProgramListView.vue` (nuovo), `src/views/ProgramDetailView.vue` (nuovo)
**Ramo:** `principale`
- [x] `router/index.ts`: `PrimaryRouteName` con `programs`; rotte `/programmi` (`programs`) e `/programmi/:id` (`program`, `props: true`); `program` è secondaria e memorizza la provenienza come `new` e `workout`.
- [x] `AppTabBar.vue`: quattro voci (Home · Allenamenti · Programmi · Dati), griglia a 4 colonne. `AppIcon.vue`: nuova icona `clipboard` SVG inline.
- [x] `ProgramListView.vue`: elenco ordinato, numero di giornate, stato vuoto con `EmptyState`, creazione con campo nome nello stile di `ExercisePicker`, motivo di rifiuto con `InfoBanner`.
- [x] `ProgramDetailView.vue`: rinomina, giornate con contatore da `countWorkoutsByProgramDay(history.allWorkouts, program)`, aggiunta, rinomina ed eliminazione di giornata, eliminazione del programma; conferme con `ConfirmDialog` e testi di C3; dopo l'eliminazione del programma torna all'elenco.
- [x] Criterio 18 (parte anagrafica) verificato a occhio su `npm run dev`.

**Fase 11 — Associazione dal dettaglio dell'allenamento**
**Annuncio:** `Fase 11 delegata: scheda Programma nel dettaglio dell'allenamento con scelta della giornata, giornata nuova al volo associata con il programma aggiornato, e rimozione`
**Verifica:** `sì — componente con stati ed emissioni condizionali e cablaggio con due composable in sequenza`
**Dipende da:** `Fase 8 · implementazione · assignToProgramDay, clearProgramAssignment` · `Fase 9 · implementazione · useTrainingPrograms(), addDay con programs.value già aggiornato alla risoluzione` · `Fase 3 · implementazione · resolveProgramAssignment` · `Fase 4 · implementazione · formatProgramDayLabel` · `Fase 10 · implementazione · rotta programs` (rimando a Programmi quando non esistono programmi)
**File toccati:** `src/components/program/ProgramAssignmentCard.vue` (nuovo), `src/components/program/ProgramAssignmentCard.spec.ts` (nuovo), `src/views/WorkoutDetailView.vue`
**Ramo:** `principale`
- [x] `ProgramAssignmentCard.vue` presentazionale: prop `programs`, `assignment` risolta; emette `assign(programId, dayId)`, `create-day(programId, name)`, `clear`. Stati: non associato (pulsante «Associa a un programma»), associato («Prova · Giorno A», «Cambia», «Rimuovi»), selezione (programma, giornate, «Nuova giornata»), nessun programma (rimando a Programmi).
- [x] `WorkoutDetailView.vue`: carica `useTrainingPrograms().reload()` insieme a bozza e storico; su `assign` cerca il programma per id in `programs.value` e chiama `draft.assignToProgramDay`; su `create-day` chiama `addDay` e, se restituisce la giornata, **rilegge il programma per id da `programs.value`** (già ricaricato da C6) e passa quello a `draft.assignToProgramDay` — mai il programma ricevuto prima della creazione, che non contiene la giornata nuova; se `addDay` restituisce `undefined` mostra `rejectionReason` e non associa.
- [x] Test: criterio 17 in `jsdom`. Il criterio 17b è coperto in Fasi 3 e 9; la sequenza nella vista si controlla in verifica e a mano (giornata creata al volo → allenamento associato, nessun errore in console).

**Fase 12 — Nuovo allenamento da una giornata del programma**
**Annuncio:** `Fase 12 delegata: sezione Parti da un programma in Nuovo allenamento con anteprima della base o avviso e creazione della bozza associata`
**Verifica:** `sì — scelta esclusiva fra tre origini e cablaggio della creazione`
**Dipende da:** `Fase 8 · implementazione · createDraftFromProgramDay` · `Fase 9 · implementazione · useTrainingPrograms()` · `Fase 3 · implementazione · findLatestCompletedWorkoutOfDay` · `Fase 4 · implementazione · formatProgramDayLabel` · `Fase 10 · implementazione · schermate Programmi` (la prova a mano del criterio 18 e dello scenario 11 richiede programmi e giornate creati dall'interfaccia)
**File toccati:** `src/views/NewWorkoutView.vue`
**Ramo:** `principale`
- [x] La scelta diventa un'unione discriminata (`zero` · `copy` con id · `programDay` con programma e giornata), al posto di `copyFromId`.
- [x] Sezione «Parti da un programma», visibile se esiste almeno una giornata: una voce `.pick` per giornata con `formatProgramDayLabel` e, sotto, la data della base o «Nessun allenamento completato».
- [x] Creazione: per `programDay` chiama `draft.createDraftFromProgramDay`; avviso sotto la scelta quando la giornata non ha base. Origini `zero` e `copy` invariate.
- [x] Criterio 18 (parte nuovo allenamento) e scenario del criterio 11 provati a mano su `npm run dev`.

**Fase 13 — File di esempio nel formato 3**
**Annuncio:** `Fase 13 in corso: trasformazione di gym-tracker-backup-esempio.json dal formato 2 al formato 3 con un programma d'esempio, validata dall'app`
**Dipende da:** `Fase 6 · implementazione · validateBackupFile` · `Fase 1 · file · c:\build\git\gym-tracker-appoggio\programma-allenamento\backup-esempio-formato2.json`
**File toccati:** `gym-tracker-backup-esempio.json` in radice (gitignorato, fuori da `src/`); lo script vive solo nella scratchpad
**Ramo:** `principale`
- [x] Controllare che la copia di sicurezza della Fase 1 esista; se manca, farla adesso dal file in radice prima di toccarlo.
- [x] Script usa-e-getta **nuovo** in TypeScript nella scratchpad della sessione (non esiste uno script precedente da riprendere), eseguito con Node 22: `npx vite-node --root c:\build\git\gym-tracker` seguito dal percorso dello script. Importa `validateBackupFile` da `@/backup/backupValidation` e `generateId` da `@/domain/identity`. Se `vite-node` rifiuta il file fuori dalla radice (è già successo nel compito precedente): copia temporanea nella radice con estensione `.tmp.ts`, esecuzione, cancellazione immediata verificata con `git status`; annotare in *Decisioni*.
- [x] Trasformazione mirata, secondo la decisione 14: legge il file in formato 2; aggiunge `programs` con il programma «Esempio» e due giornate (nomi scelti in base ai gruppi più frequenti del file, es. «Giorno A — Petto e tricipiti», «Giorno B — Gambe»); imposta `programAssignment` sugli allenamenti coerenti con ciascuna giornata, sia completati sia bozze; lascia intatto ogni altro campo; porta `formatVersion` a 3 e `exportedAt` all'istante corrente; chiama `validateBackupFile` e **non scrive** se `valid` è `false`, stampando il motivo; altrimenti sovrascrive il file in radice con `JSON.stringify(…, null, 2)` come l'export.- [x] Conteggi del file nuovo (allenamenti, programmi, giornate, allenamenti associati per giornata) annotati nel registro per `CLAUDE.md`.
- [x] Copia dello script nella cartella di appoggio, utile se il file andrà rifatto; `git status` pulito: nessuno script né copia nel repository, il file di esempio resta ignorato.

**Fase 14 — Documentazione del programma di allenamento**
**Annuncio:** `Fase 14 in corso: CLAUDE.md, README e spec originaria aggiornati a programmi, schema 3 e formato di backup 3`
**Dipende da:** `Fasi 2–13 · implementazione · comportamento finale da descrivere`
**File toccati:** `CLAUDE.md`, `README.md`, `spec/spec-gym-tracker.md`
**Ramo:** `principale`
- [x] `CLAUDE.md`: modello dei dati (tabella `programs`, `programAssignment`), schema Dexie 3, formato 3 con la 2 rifiutata, rotte e barra a quattro voci, file di esempio con i conteggi della Fase 13 e la frase sullo script di conversione resa vera (oggi cita `c:\build\git\gym-tracker-lavoro\scripts\regenerateBackupExample.ts`, che non esiste), percorso delle spec in `spec/` del repository, numero di test.
- [x] `README.md`: entità, rotte, versione del formato.
- [x] `spec/spec-gym-tracker.md`: navigazione a quattro voci, modello e backup con rimando datato a questa SPEC.
- [x] Memoria di progetto sulla «strada A»: annotare la versione scelta (decisione 13: programmi alla 3, strada A alla 4) e che la cartella di lavoro ora è `spec/` nel repository.

**Fase 15 — Verifica complessiva del programma di allenamento**
**Annuncio:** `Fase 15 in corso: verifica di dominio, archivio, backup e schermate del programma rispetto alla SPEC, con prova della migrazione reale in browser`
**Ramo:** `principale`
- [x] Revisione funzionale con `spec-adversarial-reviewer` sull'intero compito (più fasi, migrazione e regole di unione: difetti costosi da scoprire sul telefono).
- [x] Gate: typecheck, lint, test, build verdi; criteri 18–20; `Dexie` importato solo in `persistence/`; nessun colore fuori dai token; `grep -n 'formatVersion: 2'` su `src/` trova solo i test di versione ignota.
- [x] A mano su `npm run dev`: scenario del criterio 11 con date scelte nel campo data; giornata creata al volo dalla scheda di associazione (criterio 17b, parte vista); esporta, poi «Sostituisci tutto» con lo stesso file: associazioni e contatori invariati.
- [x] Prova della migrazione reale: servire la build `dist-v1.0.009` della Fase 1 con `npx vite preview --outDir c:\build\git\gym-tracker-appoggio\programma-allenamento\dist-v1.0.009`, importare `backup-esempio-formato2.json` da Dati → Unisci; fermare, servire la build nuova (`npm run build`, `npm run preview`) sulla **stessa porta e origin**, accettare «Nuova versione disponibile»: allenamenti identici, tabella `programs` presente e vuota, nessun errore in console. Se fallisce: **non pubblicare**, stato `BLOCKED`.
- [x] Aggiornare *Decisioni/Deviazioni*.

**Fase 16 — Pubblicazione del programma di allenamento**
**Annuncio:** `Fase 16 in corso: promemoria del backup prima dell'aggiornamento, incremento di APP_VERSION, build e deploy in produzione`
**Verifica:** `no — valore di una costante di configurazione (APP_VERSION)`
**Dipende da:** `Fase 15 · implementazione · verifica complessiva conclusa senza blocchi`
**File toccati:** `src/appVersion.ts`
**Ramo:** `principale`
- [x] Ricordare all'utente di **esportare un backup dal telefono prima di aggiornare**, con il limite dichiarato: quel file è in formato 2 e la nuova versione **lo rifiuta**; è una copia leggibile, non un ripristino dall'app.
- [x] `src/appVersion.ts`: `v1.0.009` → `v1.0.010`.
- [x] Node 22 attivo, `npm run build`, `npx wrangler pages deploy dist --project-name gym-tracker --branch production --commit-dirty=true`; controllo `Environment = Production` e bundle servito coincidente con `dist/index.html` (procedura in `CLAUDE.md`, da riportare a schermo con la versione e l'esito del controllo).
- [x] Chiedere all'utente il commit (chiesto a fine lavoro, i commit li fa l'utente); portare lo stato a `COMPLETED`.

## Contratti
Tecnica **contract-first** (`~/.claude/modelli/contract-first.md`): una fase che usa ciò che un'altra produce dipende dal contratto, non dal codice, se il contratto è completo e congelato. Scritti da `spec-specialist`, confermati in Fase 1.

- **C1 — Tipi del programma e associazione sull'allenamento**
  - **Produttore:** Fase 2 · **Consumatori:** Fasi 3–12
  - **Forma:** interfaccia —
    `TrainingProgramDay { readonly id: string; readonly name: string; readonly position: number }` ·
    `TrainingProgram { readonly id: string; readonly name: string; readonly days: readonly TrainingProgramDay[]; readonly createdAt: string; readonly updatedAt: string }` ·
    `TrainingProgramOperationOutcome = { outcome: 'applied'; program: TrainingProgram } | { outcome: 'rejected'; reason: string }` ·
    `ProgramDayCreationOutcome = { outcome: 'applied'; program: TrainingProgram; day: TrainingProgramDay } | { outcome: 'rejected'; reason: string }` ·
    `ResolvedProgramAssignment { readonly program: TrainingProgram; readonly day: TrainingProgramDay }` (tutti in `src/domain/trainingProgram.ts`, campi `readonly`) ·
    in `src/domain/workout.ts`: `WorkoutProgramAssignment { readonly programId: string; readonly dayId: string }` e `Workout.programAssignment?: WorkoutProgramAssignment | undefined`.
  - **Comportamento:** nomi senza spazi ai bordi e non vuoti; `position` delle giornate contigua da 0; id delle giornate unici fra tutti i programmi (`generateId`); `programAssignment` assente = non associato, mai `null`, sempre la coppia completa; chi costruisce un `Workout` omette la chiave invece di metterla a `undefined`; `createdAt`/`updatedAt` ISO 8601.
  - **Forma eseguibile:** `src/domain/trainingProgram.ts` e il campo in `src/domain/workout.ts`, scritti in Fase 2.
  - **Finto per i test del consumatore:** oggetti letterali tipizzati nei test (programma senza giornate, con una e con due giornate; allenamento con e senza `programAssignment`).
  - **Controllo all'unione:** `npm run typecheck` verde sui consumatori.

- **C2 — Funzioni dell'associazione** (`src/domain/programAssignment.ts`)
  - **Produttore:** Fase 3 · **Consumatori:** Fasi 5, 6, 8, 10, 11, 12
  - **Forma:** interfaccia (funzioni esportate) —
    `assignWorkoutToProgramDay(workout: Workout, program: TrainingProgram, dayId: string): Workout` ·
    `withoutProgramAssignment(workout: Workout): Workout` ·
    `isAssignedToProgram(workout: Workout, programId: string): boolean` ·
    `isAssignedToProgramDay(workout: Workout, assignment: WorkoutProgramAssignment): boolean` ·
    `resolveProgramAssignment(workout: Workout, programs: readonly TrainingProgram[]): ResolvedProgramAssignment | undefined` ·
    `countWorkoutsByProgramDay(workouts: readonly Workout[], program: TrainingProgram): ReadonlyMap<string, number>` ·
    `findLatestCompletedWorkoutOfDay(workouts: readonly Workout[], assignment: WorkoutProgramAssignment): Workout | undefined` ·
    `createWorkoutFromProgramDay(workouts: readonly Workout[], program: TrainingProgram, dayId: string, workoutDate: string): Workout` ·
    `dropDanglingProgramAssignments(workouts: readonly Workout[], programs: readonly TrainingProgram[]): readonly Workout[]`
  - **Comportamento:** nessuna funzione tocca `updatedAt` (lo fanno `commitWorkout` e l'archivio). `assignWorkoutToProgramDay` lancia `Error` se `dayId` non è fra le giornate di `program` (anche quando la giornata esiste nell'archivio ma `program` è una copia precedente alla sua creazione), sostituisce un'associazione precedente e lascia invariato ogni altro campo, stato compreso. `withoutProgramAssignment` restituisce l'oggetto senza la chiave `programAssignment` (non con valore `undefined`); su un allenamento non associato restituisce un oggetto equivalente. `resolveProgramAssignment` restituisce `undefined` se non associato o se programma o giornata non esistono. `countWorkoutsByProgramDay` ha una chiave per ogni giornata del programma, anche a 0, e conta bozze e completati. `findLatestCompletedWorkoutOfDay`: solo `status === 'completed'` della coppia esatta, massimo `workoutDate`, a parità il `createdAt` più recente; lista vuota → `undefined`. `createWorkoutFromProgramDay`: con base → `copyWorkoutStructure(base, workoutDate)` più `programAssignment`; senza → `createDraftWorkout(workoutDate)` più `programAssignment`; `dayId` estraneo al programma → `Error`. `dropDanglingProgramAssignments`: stesso ordine e stessa lunghezza; toglie l'associazione solo dove programma o giornata del programma mancano, senza toccare `updatedAt`; gli altri allenamenti sono restituiti identici (stessa referenza).
  - **Forma eseguibile:** `solo nel piano — funzioni con corpo reale, nessun corpo finto in produzione`.
  - **Finto per i test del consumatore:** i consumatori di dominio usano le funzioni reali (sono pure); i test di componente di Fase 11 ricevono l'associazione già risolta come prop.
  - **Controllo all'unione:** `programAssignment.spec.ts` sui casi sopra (errore su giornata estranea e su programma precedente alla creazione della giornata, chiave assente dopo la rimozione, contatore a 0, bozza più recente ignorata, parità di data, riferimento pendente).

- **C3 — Anagrafica del programma ed etichette**
  - **Produttore:** Fase 4 · **Consumatori:** Fasi 9, 10, 11, 12
  - **Forma:** interfaccia (funzioni esportate) — in `src/domain/trainingProgramStructure.ts`:
    `createTrainingProgram(name: string, existingPrograms: readonly TrainingProgram[]): TrainingProgramOperationOutcome` ·
    `renameTrainingProgram(program: TrainingProgram, name: string, existingPrograms: readonly TrainingProgram[]): TrainingProgramOperationOutcome` ·
    `addProgramDay(program: TrainingProgram, name: string): ProgramDayCreationOutcome` ·
    `renameProgramDay(program: TrainingProgram, dayId: string, name: string): TrainingProgramOperationOutcome` ·
    `removeProgramDay(program: TrainingProgram, dayId: string): TrainingProgram` ·
    `sortProgramsByName(programs: readonly TrainingProgram[]): readonly TrainingProgram[]` —
    in `src/presentation/programLabels.ts`:
    `formatProgramDayLabel(program: TrainingProgram, day: TrainingProgramDay): string` (`'Prova · Giorno A'`) ·
    `describeProgramDeletion(associatedWorkouts: number): string` ·
    `describeProgramDayDeletion(associatedWorkouts: number): string`
  - **Comportamento:** nomi salvati dopo trim; vuoto → `rejected` con «Il nome del programma non può essere vuoto.» / «Il nome della giornata non può essere vuoto.»; duplicato (trim, poi `localeCompare(altro, 'it', { sensitivity: 'accent' }) === 0`: ignora le maiuscole, distingue gli accenti) → `rejected` con «Esiste già un programma chiamato "X".» / «Il programma ha già una giornata chiamata "X".»; «Gambà» accanto a «Gamba» è accettato; in `renameTrainingProgram` e `renameProgramDay` il controllo dei duplicati esclude per `id` l'elemento rinominato: il proprio nome attuale e il cambio di sole maiuscole («prova» → «Prova») sono accettati. Le regole sui duplicati valgono solo per queste funzioni, cioè per creazione e rinomina dall'app. `createTrainingProgram` imposta id, `days: []`, `createdAt` e `updatedAt` all'istante corrente; le altre funzioni non toccano `updatedAt`. `addProgramDay` mette la giornata in coda con id nuovo. `removeProgramDay` ricompatta le posizioni con `reindexPositions`. Id di giornata inesistente → `Error`. `sortProgramsByName` ordina con `localeCompare` locale `it` senza mutare l'ingresso. I testi di eliminazione dicono quanti allenamenti perdono l'associazione e che gli allenamenti non vengono eliminati (es. «3 allenamenti perderanno l'associazione. Gli allenamenti non vengono eliminati.»), con `formatCount`.
  - **Forma eseguibile:** `solo nel piano — funzioni con corpo reale`.
  - **Finto per i test del consumatore:** funzioni reali (pure); per il composable di Fase 9 nessun finto.
  - **Controllo all'unione:** `trainingProgramStructure.spec.ts` e `programLabels.spec.ts` sui casi sopra, compresi il caso degli accenti e la rinomina con sole maiuscole.

- **C4 — Archivio di programmi e allenamenti**
  - **Produttore:** Fase 5 · **Consumatori:** Fasi 7, 9
  - **Forma:** schema del database e interfaccia —
    schema Dexie 3: `workouts: 'id, workoutDate, status, createdAt'`, `appMeta: 'key'`, `programs: 'id'` ·
    `src/persistence/programRepository.ts`: `listAllPrograms(): Promise<readonly TrainingProgram[]>` · `findProgramById(id: string): Promise<TrainingProgram | undefined>` · `saveProgram(program: TrainingProgram): Promise<void>` · `deleteProgramKeepingWorkouts(programId: string, detachedAt: string): Promise<void>` · `removeProgramDayKeepingWorkouts(programWithoutDay: TrainingProgram, removedDayId: string, detachedAt: string): Promise<void>` ·
    `src/persistence/workoutRepository.ts`: `saveTrainingData(programs: readonly TrainingProgram[], workouts: readonly Workout[]): Promise<void>` · `replaceAllTrainingData(programs: readonly TrainingProgram[], workouts: readonly Workout[]): Promise<void>` · `resetAllLocalData(): Promise<void>` (firma invariata); `saveWorkouts` e `replaceAllWorkouts` eliminate.
  - **Comportamento:** `listAllPrograms` nell'ordine della tabella (l'ordinamento per nome è del consumatore). `deleteProgramKeepingWorkouts`: in una transazione `rw` su `programs` e `workouts` elimina il programma e riscrive ogni allenamento con `isAssignedToProgram` come `withoutProgramAssignment(workout)` con `updatedAt = detachedAt`; programma inesistente → nessun effetto, nessun errore. `removeProgramDayKeepingWorkouts`: nella stessa transazione salva `programWithoutDay` così com'è (il chiamante ha già applicato `removeProgramDay` e aggiornato `updatedAt`) e dissocia allo stesso modo solo gli allenamenti con la coppia `{ programId: programWithoutDay.id, dayId: removedDayId }`; se `programWithoutDay` contiene ancora `removedDayId` → `Error` prima di scrivere. `saveTrainingData`: `bulkPut` di entrambi in una transazione, oggetti scritti così come arrivano (associazioni comprese). `replaceAllTrainingData`: svuota e riscrive entrambe le tabelle in una transazione. `resetAllLocalData`: svuota `workouts`, `programs` e la data dell'ultimo backup in una transazione. Ogni errore Dexie si propaga come promessa rifiutata e annulla la transazione intera.
  - **Forma eseguibile:** `solo nel piano — funzioni di modulo con corpo reale, scritte in Fase 5`.
  - **Finto per i test del consumatore:** nessun mock: i consumatori girano su `fake-indexeddb` (`vitest.setup.ts`), come gli spec esistenti; il fallimento a metà si simula con `vi.spyOn(gymTrackerDatabase.workouts, 'bulkPut').mockRejectedValueOnce(...)` (o sulla tabella `programs`).
  - **Controllo all'unione:** `programRepository.spec.ts`, `workoutRepository.spec.ts` e `gymTrackerDatabase.spec.ts` (criteri 5, 6, 13, 16).

- **C5 — Formato di backup 3 e piano d'unione**
  - **Produttore:** Fase 6 · **Consumatori:** Fasi 7, 13
  - **Forma:** formato di file e interfaccia —
    ```json
    { "formatVersion": 3, "exportedAt": "2026-11-30T10:00:00.000Z",
      "programs": [ { "id": "…", "name": "Prova", "createdAt": "…", "updatedAt": "…",
                      "days": [ { "id": "…", "name": "Giorno A", "position": 0 } ] } ],
      "workouts": [ { "id": "…", "…": "campi esistenti", "programAssignment": { "programId": "…", "dayId": "…" } } ] }
    ```
    `backupFormat.ts`: `BACKUP_FORMAT_VERSION = 3 as const` · `BackupContent { readonly programs: readonly TrainingProgram[]; readonly workouts: readonly Workout[] }` · `BackupFile extends BackupContent { readonly formatVersion: typeof BACKUP_FORMAT_VERSION; readonly exportedAt: string }` ·
    `buildBackupFile(content: BackupContent, exportedAt: Date): BackupFile` ·
    `validateBackupFile(input: unknown): BackupValidationResult` (firma invariata) ·
    `planImport(fileContent: BackupContent, localContent: BackupContent): BackupImportPlan` con `BackupImportPlan { readonly summary: BackupImportSummary; readonly mergedPrograms: readonly TrainingProgram[]; readonly mergedWorkouts: readonly Workout[] }` e `BackupImportSummary` con i quattro campi esistenti più `programsInFile: number`.
  - **Comportamento:** `programAssignment` assente sugli allenamenti non associati, mai `null`. Validazione in quest'ordine: versione, `exportedAt`, `programs` (elenco obbligatorio; per ognuno `id`, `name` non vuoti, `createdAt`, `updatedAt` non vuoti, `days` con `id`, `name` non vuoti e posizioni contigue; id di programma unici; id di giornata unici nel file; nessun controllo sull'unicità dei nomi, quindi programmi o giornate omonimi sono validi), `workouts` (come oggi più `programAssignment` facoltativo: se presente oggetto con `programId` e `dayId` non vuoti, che puntano a un programma del file e a una sua giornata). **Gli allenamenti restituiti in `backup.workouts` portano `programAssignment` (nuovo oggetto con i soli `programId` e `dayId`) quando è nel file, e non hanno la chiave quando non c'è**, come `parseExerciseSet` con `issue`: andata e ritorno `validateBackupFile(buildBackupFile(content, now))` restituisce associazioni identiche. Il primo errore produce `{ valid: false, reason }` con etichetta di posizione nello stile esistente (es. «L'allenamento in posizione 4: programAssignment punta a una giornata che non appartiene al programma.»). Versione diversa da 3 → «Versione del formato non supportata: attesa 3, trovata 2.». `planImport`: programmi uniti per id, vince l'`updatedAt` più recente (stringhe ISO confrontate come oggi), a parità vince il locale; programmi con lo stesso nome e `id` diversi restano distinti, nessuna fusione per nome; allenamenti come oggi, associazioni comprese; poi `dropDanglingProgramAssignments(mergedWorkouts, mergedPrograms)`; nessuna scrittura.
  - **Forma eseguibile:** `solo nel piano — BackupFile cambia forma e rompe i chiamanti, quindi non entra nella fase dei contratti`.
  - **Finto per i test del consumatore:** oggetti `BackupFile` letterali in versione 3, uno valido con allenamenti associati e uno per ogni motivo di rifiuto usato da `useBackup.spec.ts`.
  - **Controllo all'unione:** `backupValidation.spec.ts` (compresa l'andata e ritorno del criterio 15b), `backupExport.spec.ts`, `backupImportPlan.spec.ts` (criteri 14, 15, 15b, 16, 16b).

- **C6 — Composable dei programmi** (`src/composables/useTrainingPrograms.ts`)
  - **Produttore:** Fase 9 (interfaccia scritta in Fase 2) · **Consumatori:** Fasi 10, 11, 12
  - **Forma:** interfaccia —
    ```ts
    export interface UseTrainingPrograms {
        readonly programs: Ref<readonly TrainingProgram[]>;
        readonly rejectionReason: Ref<string | undefined>;
        reload(): Promise<void>;
        createProgram(name: string): Promise<TrainingProgram | undefined>;
        renameProgram(programId: string, name: string): Promise<void>;
        deleteProgram(programId: string): Promise<void>;
        addDay(programId: string, name: string): Promise<TrainingProgramDay | undefined>;
        renameDay(programId: string, dayId: string, name: string): Promise<void>;
        deleteDay(programId: string, dayId: string): Promise<void>;
    }
    ```
  - **Comportamento:** `programs` ordinati con `sortProgramsByName`, vuoto prima del primo `reload`. Operazione accettata → `rejectionReason = undefined`, `updatedAt` all'istante corrente, salvataggio immediato (niente debounce), `programs` ricaricato **prima** che la promessa si risolva; `createProgram` e `addDay` restituiscono l'elemento creato, e a quel punto `programs.value` contiene già il programma aggiornato (per `addDay`, con la giornata nuova): il chiamante che deve associare la giornata rilegge il programma da lì. Operazione rifiutata → `rejectionReason` con il motivo di C3, nessuna scrittura, ritorno `undefined`. `deleteProgram` e `deleteDay` usano le funzioni transazionali di C4 e non toccano `rejectionReason`. Id inesistente → promessa rifiutata con `Error`. Nessuno stato condiviso fra istanze (non è un singleton).
  - **Forma eseguibile:** `src/composables/useTrainingPrograms.ts` con la sola interfaccia, Fase 2.
  - **Finto per i test del consumatore:** le viste non hanno test automatici; `ProgramAssignmentCard` riceve i programmi come prop. Se servisse, un oggetto che implementa `UseTrainingPrograms` con `ref` e funzioni `vi.fn()`: un `addDay` che aggiorna `programs.value` prima di restituire la giornata, e uno che restituisce `undefined` e imposta `rejectionReason`.
  - **Controllo all'unione:** `useTrainingPrograms.spec.ts` (rifiuto senza scrittura, eliminazione con dissociazione, rinomina senza riscrivere allenamenti, `programs.value` aggiornato alla risoluzione di `addDay`).

- **C7 — Metodi della bozza per il programma** (aggiunti a `UseWorkoutDraft`)
  - **Produttore:** Fase 8 · **Consumatori:** Fasi 11, 12
  - **Forma:** interfaccia —
    `assignToProgramDay(program: TrainingProgram, dayId: string): void` ·
    `clearProgramAssignment(): void` ·
    `createDraftFromProgramDay(workoutDate: string, program: TrainingProgram, dayId: string): Promise<Workout>`
  - **Comportamento:** i primi due richiedono un allenamento caricato (altrimenti `Error`, come `requireLoadedWorkout`), passano da `commitWorkout` (nuovo `updatedAt`, autosave) e non toccano `rejectionReason`; valgono anche su un allenamento completato, che resta completato. `assignToProgramDay` propaga l'`Error` di `assignWorkoutToProgramDay` se `program` non contiene `dayId`: il chiamante deve passare il programma aggiornato. `createDraftFromProgramDay` legge tutti gli allenamenti con `listAllWorkouts`, crea con `createWorkoutFromProgramDay`, salva subito con `saveWorkout`, azzera `rejectionReason`, imposta `workout` e restituisce la bozza, come `createDraft`. `createDraft(workoutDate, source?)` resta invariato.
  - **Forma eseguibile:** `solo nel piano — aggiungere i metodi all'interfaccia UseWorkoutDraft prima dell'implementazione romperebbe la compilazione del composable`.
  - **Finto per i test del consumatore:** `ProgramAssignmentCard` emette eventi e non chiama la bozza; le viste non hanno test automatici.
  - **Controllo all'unione:** `useWorkoutDraft.spec.ts` (criteri 4 e 10).

## Esecuzione parallela
Compilata da `spec-parallelizer`; confermata a fine Fase 1 con i contratti reali.

Ogni ondata è un **diamante**: una **divisione** (apertura dei rami dalla linea principale), i **rami** che lavorano in parallelo, una **riunione** (punto di unione) in cui il processo principale riunisce e controlla i risultati.

- **Esito:** `parallela · worktree — la stessa cartella non regge: il progetto è un solo modulo (un package.json, un tsconfig.app.json su tutto src/, vue-tsc globale) e i test della Fase 8 (ramo-c) importano gymTrackerDatabase.ts e workoutRepository.ts, che la Fase 5 (ramo-a) sta modificando`. Una sola ondata. Le Fasi 10, 11 e 12 restano in sequenza (motivo in «Ondate»).
- **Schemi:**
  - piano ricevuto: `1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12 → 13 → 14 → 15 → 16`
  - flusso proposto:

    ```text
    1 → 2 → 3 ─┬─ ramo-a: 5 ──────┬─→ 7 → 9 → 10 → 11 → 12 → 13 → 14 → 15 → 16
               ├─ ramo-b: 6 ──────┤
               └─ ramo-c: 4 → 8 ──┘
    ```

- **Ondate:**
  - `Ondata 1 · ramo-a: Fase 5 · base: commit sul branch master dopo la chiusura della Fase 3`
  - `Ondata 1 · ramo-b: Fase 6 · base: commit sul branch master dopo la chiusura della Fase 3`
  - `Ondata 1 · ramo-c: Fasi 4, 8 · base: commit sul branch master dopo la chiusura della Fase 3`
  - Fasi 10, 11, 12 non in ondata: la Fase 11 usa la rotta `programs` della Fase 10 e il comportamento di `addDay` della Fase 9 (giornata creata al volo e associata col programma riletto da `programs.value`); la prova a mano della Fase 12 (criterio 18, scenario 11) ha bisogno di programmi creati dalle schermate della Fase 10; le viste delle Fasi 10 e 12 non hanno test automatici e si controllano solo con il typecheck globale e `npm run dev`. Il punto 4 (autonomia) non regge.
  - Fase 3 resta sulla linea principale prima dell'ondata: le Fasi 5, 6 e 8 ne eseguono le funzioni reali nei test.
  - Fase 9 resta dopo l'unione: usa l'implementazione delle Fasi 4 (ramo-c) e 5 (ramo-a).
  - Fase 13 resta sulla linea principale dopo la Fase 7: usa `validateBackupFile` della Fase 6 e la copia di sicurezza della Fase 1, e lavora sul file gitignorato della radice, che nei worktree non esiste.
- **Bilancio per ondata:** `Ondata 1 · lavoro in parallelo: ramo-a Fase 5 (schema Dexie 3, programRepository, workoutRepository; 6 file) · ramo-b Fase 6 (formato 3, validazione con conservazione delle associazioni, piano d'unione; 7 file) · ramo-c Fasi 4 e 8 (anagrafica con regola sugli accenti, etichette, metodi della bozza; 6 file); quattro fasi con Verifica sì e test automatici · costo di coordinamento: nessuna fase dei contratti aggiuntiva (la Fase 2 ne fa le veci); un commit di partenza dell'utente; tre worktree con npm ci; tre unioni su file disgiunti, senza conflitti attesi; suite e controlli una volta sola all'unione · giudizio: si apre. Tre rami di peso simile, file e grafi di import disgiunti, nessun contratto attraversa i rami. Una seconda ondata (Fase 3 insieme alla 4, Fase 9 in coda alla 5) aggiungerebbe un altro giro di worktree e unioni per sovrapporre fasi di dominio brevi: scartata.`
- **Schede di consegna:**
  - **Ramo a — tabella dei programmi nello schema 3 e archivio con eliminazioni transazionali (Fase 5)**
    - **Informazioni iniziali:** worktree del branch `programma-ramo-a` in `c:\build\git\gym-tracker-appoggio\programma-allenamento\worktree-ramo-a` (cartella di appoggio della decisione 17), base il commit dopo la Fase 3; `npm ci` con Node 22 prima di iniziare. Sulla base esistono già i tipi del programma (`src/domain/trainingProgram.ts`, `programAssignment` su `Workout`) e le funzioni reali di `src/domain/programAssignment.ts` (`withoutProgramAssignment`, `isAssignedToProgram`, `isAssignedToProgramDay`): si usano, non si riscrivono. Contratti consumati: C1, C2. Contratto prodotto: C4, esattamente come scritto in «Contratti» (compreso: `saveTrainingData` scrive gli oggetti così come arrivano, associazioni comprese). File che può toccare: `src/persistence/gymTrackerDatabase.ts`, `src/persistence/gymTrackerDatabase.spec.ts`, `src/persistence/programRepository.ts` (nuovo), `src/persistence/programRepository.spec.ts` (nuovo), `src/persistence/workoutRepository.ts`, `src/persistence/workoutRepository.spec.ts`. Typecheck rosso atteso su `backupImportService.ts` (usa le funzioni eliminate): lo sistema la Fase 7; non toccare quel file.
    - **Risultato da consegnare:** i sei file; `npx vitest run src/persistence` verde; C4 rispettato (firme, transazioni, errore su giornata ancora presente, programma inesistente senza effetto, `programAssignment` conservato da sostituzione e scrittura congiunta); righe per il registro con il nome del ramo.
    - **Controllo di completezza:** tutte le voci della Fase 5 spuntabili; ogni file elencato toccato o motivato; nessun file fuori elenco; gli spec coprono i criteri 5, 6, 13 e la parte transazionale del 16 con allenamenti associati.
  - **Ramo b — formato di backup 3 con validazione dei riferimenti, conservazione delle associazioni e unione dei programmi (Fase 6)**
    - **Informazioni iniziali:** worktree del branch `programma-ramo-b` in `c:\build\git\gym-tracker-appoggio\programma-allenamento\worktree-ramo-b`, base il commit dopo la Fase 3; `npm ci` con Node 22. Sulla base esistono i tipi del programma e le funzioni reali di `src/domain/programAssignment.ts`: `planImport` usa `dropDanglingProgramAssignments` reale; per il controllo dei riferimenti si riusano quelle funzioni dove fanno lo stesso controllo, senza scriverne un equivalente. Contratti consumati: C1, C2. Contratto prodotto: C5, esattamente come scritto in «Contratti»: in particolare `parseWorkout` restituisce `programAssignment` (nuovo oggetto con i soli `programId` e `dayId`) quando è nel file e omette la chiave quando non c'è, come `parseExerciseSet` con `issue`; la validazione non controlla l'unicità dei nomi (programmi e giornate omonimi sono validi) e l'unione non fonde per nome (due «Prova» con `id` diversi restano distinti). File che può toccare: `src/backup/backupFormat.ts`, `src/backup/backupExport.ts`, `src/backup/backupExport.spec.ts`, `src/backup/backupValidation.ts`, `src/backup/backupValidation.spec.ts`, `src/backup/backupImportPlan.ts`, `src/backup/backupImportPlan.spec.ts`. Typecheck rosso atteso su `backupImportService.ts` e `useBackup.ts` (finestra rossa); non toccarli.
    - **Risultato da consegnare:** i sette file; `npx vitest run src/backup/backupExport.spec.ts src/backup/backupValidation.spec.ts src/backup/backupImportPlan.spec.ts` verde; C5 rispettato (ordine della validazione, messaggi, «attesa 3, trovata 2», andata e ritorno con associazioni identiche, nomi duplicati ammessi, unione per documento intero con il locale vincente a parità e nessuna fusione per nome); righe per il registro con il nome del ramo.
    - **Controllo di completezza:** tutte le voci della Fase 6 spuntabili; fixture di versione aggiornate solo nei file del ramo; nessun file fuori elenco; gli spec coprono i criteri 14, 15 (validazione), 15b (andata e ritorno in `backupValidation.spec.ts`), 16 (unione e riferimenti pendenti) e 16b (file con programmi e giornate omonimi valido in `backupValidation.spec.ts`; due «Prova» con `id` diversi distinti dopo l'unione in `backupImportPlan.spec.ts`); il test «senza il campo workouts» porta `programs: []`.
  - **Ramo c — anagrafica del programma con etichette, poi associazione e creazione da giornata nella bozza (Fasi 4 e 8, in quest'ordine)**
    - **Informazioni iniziali:** worktree del branch `programma-ramo-c` in `c:\build\git\gym-tracker-appoggio\programma-allenamento\worktree-ramo-c`, base il commit dopo la Fase 3; `npm ci` con Node 22. Sulla base esistono i tipi del programma, le funzioni reali di `src/domain/programAssignment.ts` (`assignWorkoutToProgramDay`, `withoutProgramAssignment`, `createWorkoutFromProgramDay`) e le funzioni esistenti `reindexPositions`, `generateId`, `formatCount`. La Fase 8 usa solo funzioni di `workoutRepository.ts` già presenti sulla base (`findWorkoutById`, `saveWorkout`, `listAllWorkouts`), che il ramo a non cambia. Contratti consumati: C1, C2. Contratti prodotti: C3 (Fase 4: confronto dei nomi con `sensitivity: 'accent'`, «Gambà» e «Gamba» diversi; in rinomina il controllo dei duplicati esclude per `id` l'elemento rinominato, quindi «prova» → «Prova» è accettata) e C7 (Fase 8: `assignToProgramDay` propaga l'`Error` se il programma non contiene la giornata), esattamente come scritti in «Contratti». File che può toccare: `src/domain/trainingProgramStructure.ts` (nuovo), `src/domain/trainingProgramStructure.spec.ts` (nuovo), `src/presentation/programLabels.ts` (nuovo), `src/presentation/programLabels.spec.ts` (nuovo), `src/composables/useWorkoutDraft.ts`, `src/composables/useWorkoutDraft.spec.ts`.
    - **Risultato da consegnare:** i sei file; `npx vitest run src/domain/trainingProgramStructure.spec.ts src/presentation/programLabels.spec.ts src/composables/useWorkoutDraft.spec.ts` verde; typecheck pulito sui file del ramo; C3 e C7 rispettati; righe per il registro con il nome del ramo, una verifica per fase.
    - **Controllo di completezza:** tutte le voci delle Fasi 4 e 8 spuntabili; nessun file fuori elenco; gli spec coprono i criteri 1 e 2 (compresi il caso degli accenti e la rinomina con sole maiuscole, per programma e giornata), 4 e 10 (livello composable) e le etichette.
- **Elementi nuovi comuni:** nessuno. Le funzioni di dominio usate da più rami (`programAssignment.ts`, tipi del programma) sono già sulla linea principale dalle Fasi 2 e 3. I programmi di prova nei test restano oggetti letterali locali a ogni spec, come negli spec esistenti (`buildWorkout` è ripetuto per file).
- **Punti di unione:** `dopo ramo-a, ramo-b, ramo-c · ordine di unione: ramo-c, ramo-a, ramo-b · controlli: npm test intera, con rossi ammessi solo in src/backup/backupImportService.spec.ts e src/composables/useBackup.spec.ts (file della Fase 7, finestra rossa); typecheck e lint rossi ammessi solo su src/backup/backupImportService.ts, src/composables/useBackup.ts e i loro spec; nessun file di produzione fuori da src/persistence/ importa dexie o gymTrackerDatabase; nessun file nuovo nel repository fuori dai File toccati delle fasi (regola «niente file di appoggio nel repository»); Controllo all'unione di C3 (trainingProgramStructure.spec.ts, programLabels.spec.ts, caso degli accenti e rinomina con sole maiuscole), C4 (programRepository.spec.ts, workoutRepository.spec.ts, gymTrackerDatabase.spec.ts), C5 (backupValidation.spec.ts con l'andata e ritorno del 15b e i nomi duplicati del 16b, backupExport.spec.ts, backupImportPlan.spec.ts con i due «Prova» distinti del 16b), C7 (useWorkoutDraft.spec.ts)`. Dopo l'unione i worktree si rimuovono (`git worktree remove`) e i branch dei rami si cancellano, con il permesso dell'utente. Il gate completo verde resta l'ultima voce della Fase 7.
- **File condivisi:** nessuno.
- **Attese eliminate:**
  - Fase 6 dopo la Fase 5: la Fase 6 non usa nulla della Fase 5 (backup e archivio si incontrano solo in Fase 7).
  - Fase 8 dopo le Fasi 4–7: la Fase 8 usa solo la Fase 3 e funzioni d'archivio già esistenti.
  - Fase 4 dopo la Fase 3: l'anagrafica usa solo i tipi della Fase 2.
- **Interventi sul piano:**
  - Nessuna fase divisa, nessun test spostato, nessuna rinumerazione: la Fase 2 fa già da fase dei contratti (tipi C1, interfaccia C6).
  - `**Dipende da:**` delle Fasi 10, 11 e 12 corretti da «contratto» a «implementazione»: chiamano `useTrainingPrograms()`, che nasce in Fase 9 (di C6 la Fase 2 scrive solo l'interfaccia), e usano le funzioni reali delle Fasi 3, 4 e 8; la Fase 11 usa la rotta della Fase 10 e il comportamento di `addDay` della Fase 9; la Fase 12 usa le schermate della Fase 10 per la prova a mano.
  - «Finestra rossa del backup» nelle *Regole per l'agente*: inizio spostato dalla Fase 6 all'apertura dell'ondata, perché già la Fase 5 elimina `saveWorkouts` e `replaceAllWorkouts`, usate da `backupImportService.ts`; aggiunti i due spec della Fase 7 che possono essere rossi nella finestra.
  - Attesa umana anticipata: il permesso per branch, worktree e commit e il commit di partenza si chiedono all'utente alla chiusura della Fase 1, insieme alla conferma del grafo, così l'ondata parte appena chiusa la Fase 3. Il commit di partenza, fatto dopo la chiusura della Fase 3, comprende le modifiche delle Fasi 2 e 3 **e i due file oggi non tracciati di `spec/`** (`spec/spec-programma-allenamento.md`, `spec/implementation-programma-allenamento.md`): senza di loro il working tree non è pulito e i worktree non si aprono. Prima di aprirli, `git status` deve risultare pulito. Le copie di sicurezza della Fase 1 stanno fuori dal repository e non sporcano il working tree.
  - Worktree collocati nella cartella di appoggio della decisione 17 (`c:\build\git\gym-tracker-appoggio\programma-allenamento\`), coerenti con la regola «niente file di appoggio nel repository».
- **Opportunità non applicate:**
  - Fasi 10 e 12 in parallelo: servirebbe un altro modo di provare a mano «Parti da un programma» senza le schermate della Fase 10 (per esempio la Fase 13 anticipata prima della Fase 10). Cambia la sequenza delle verifiche manuali, non il codice: decide l'utente.
  - Fase 9 nel ramo a, dopo la Fase 5: richiederebbe la Fase 4 sulla linea principale prima dell'ondata, cioè una seconda divisione o la Fase 4 in sequenza. Scartata nel bilancio.
- **Informazioni mancanti:**
  - Da confermare in Fase 1: che un worktree nella cartella di appoggio, dopo `npm ci`, dia una suite verde con `fake-indexeddb` e l'alias `@/`.

**Regole dei rami** (valgono solo con esito `parallela`):
- Ogni fase di un ramo segue la pipeline ordinaria: scrittura, verifica, test pertinenti. I consumatori di un contratto si testano contro il suo finto.
- **Stessa cartella:** tutti i rami nella cartella principale, sul branch d'attività; nessun branch, worktree, commit o unione git. Ogni agente tocca solo i file del suo ramo, non usa comandi git di scrittura (`stash`, `checkout`, `reset`, `commit`…) né formattazioni o pulizie sull'intero repository. Nessun file condiviso fra rami. I test di un ramo li lancia il processo principale, uno alla volta, e solo sui file del ramo.
- **Worktree:** prima di aprire i rami working tree pulito, commit di partenza autorizzato dall'utente, un branch e un worktree per ramo; scrittura, verifica e test dentro il worktree del ramo.
- Un contratto della sezione «Contratti» non cambia da un lato solo dopo l'apertura dei rami.
- Questo file lo aggiorna solo il processo principale; ogni riga del registro scritta per un ramo porta il nome del ramo.
- Ogni ramo passa i suoi test rispetto alla sua base. La suite intera e i controlli di invarianza girano a ogni punto di unione, non per fase.
- Un conflitto su un file non dichiarato in «File condivisi», o un contratto da cambiare dopo l'apertura dei rami: fermare i rami che ne dipendono, annotare in *Misura del parallelismo*, chiedere all'utente.
- All'unione, oltre alla suite e ai controlli di invarianza, il «Controllo all'unione» di ogni contratto i cui rami si uniscono.
- Prima di unire un ramo, il processo principale applica il **controllo di completezza** della sua scheda di consegna. Un ramo incompleto non si unisce.
- **Ramo fallito**: non si unisce (nella stessa cartella: se ne annullano le modifiche file per file, solo sui file del ramo, dopo conferma dell'utente); si fermano i rami che consumano i suoi contratti; gli altri rami della stessa ondata si uniscono normalmente; l'utente decide se riprovare o rifare in sequenza.
- **Ramo non concluso** quando gli altri sono pronti: si uniscono subito solo i rami che non ne hanno bisogno; nessuna ondata successiva che ne dipende si apre finché non arriva.
- **Risultato mancante**: si segnala sempre, nel registro e all'utente.

## File coinvolti (effettivi)
Pre-compilati dall'analisi, **da confermare in Fase 1** — formato: `` `path/File.ts` — motivo``.

*Da creare* (una cartella nuova: `src/components/program/`):
- `src/domain/trainingProgram.ts` — tipi del programma e degli esiti; in `domain/` accanto a `workout.ts`, che ha lo stesso ruolo per l'allenamento; file proprio perché il programma è un aggregato distinto con un proprio ciclo di vita.
- `src/domain/programAssignment.ts` + `.spec.ts` — legame fra allenamento e giornata, scelta della base; file separato dall'anagrafica perché cambia per ragioni diverse (regola della base) e serve ad archivio e backup senza portarsi dietro le regole sui nomi.
- `src/domain/trainingProgramStructure.ts` + `.spec.ts` — operazioni sull'anagrafica; nome parallelo a `workoutStructure.ts`.
- `src/presentation/programLabels.ts` + `.spec.ts` — testi italiani del programma; accanto a `clusterLabels.ts`, stesso ruolo.
- `src/persistence/programRepository.ts` + `.spec.ts` — accesso alla tabella `programs`; in `persistence/`, unico punto che conosce Dexie, come `workoutRepository.ts`.
- `src/composables/useTrainingPrograms.ts` + `.spec.ts` — stato e orchestrazione dell'anagrafica, come `useWorkoutHistory.ts` per gli allenamenti.
- `src/views/ProgramListView.vue`, `src/views/ProgramDetailView.vue` — una vista per rotta.
- `src/components/program/ProgramAssignmentCard.vue` + `.spec.ts` — **cartella nuova**: i componenti sono organizzati per concetto (`workout/`, `backup/`, `shell/`) e il programma è un concetto nuovo; non sta in `workout/` perché non dipende dalla struttura dell'allenamento.

*Da trasformare* (gitignorato, in radice): `gym-tracker-backup-esempio.json`, dal formato 2 al formato 3 (Fase 13).

*Fuori dal repository*:
- Cartella di appoggio (decisione 17: `c:\build\git\gym-tracker-appoggio\programma-allenamento\`, creata in Fase 1): `backup-esempio-formato2.json` (copia di sicurezza, Fase 1), `dist-v1.0.009\` (build della versione attuale, Fase 1, usata in Fase 15), copia dello script di trasformazione (Fase 13).
- Scratchpad della sessione: lo script usa-e-getta della Fase 13 durante l'esecuzione.
- Nessuno di questi entra nel repository né in `package.json`.

*Da modificare*: `src/domain/workout.ts`, `src/domain/workoutCopy.spec.ts`; `src/persistence/gymTrackerDatabase.ts` (+ spec), `workoutRepository.ts` (+ spec); `src/backup/backupFormat.ts`, `backupExport.ts` (+ spec), `backupValidation.ts` (+ spec), `backupImportPlan.ts` (+ spec), `backupImportService.ts` (+ spec); `src/composables/useWorkoutDraft.ts` (+ spec), `useBackup.ts` (+ spec); `src/components/backup/ImportSummaryCard.vue` (+ spec); `src/router/index.ts`; `src/components/shell/AppTabBar.vue`; `src/components/icon/AppIcon.vue`; `src/views/WorkoutDetailView.vue`, `NewWorkoutView.vue`; `src/appVersion.ts`; `CLAUDE.md`, `README.md`, `spec/spec-gym-tracker.md`.

## Registro
Voci datate (`YYYY-MM-DD`), append-only.

- **Decisioni tecniche** (non cambiano il comportamento) — `Decisione · Motivazione · Impatto`
  - 2026-11-30 · Fase 1 · `spec/prompt-implementazione-programma-allenamento.md` resta non tracciato e fuori dal commit di partenza, per scelta dell'utente · `git worktree add` non richiede un working tree senza file non tracciati: il vincolo «git status pulito» del piano vale per le modifiche tracciate · nessuno.
  - 2026-11-30 · Fase 1 · I worktree si creano a mano con `git worktree add` nella cartella di appoggio e gli agenti lavorano con quel percorso come cartella di lavoro, senza `isolation: "worktree"` · l'isolamento automatico sceglierebbe una cartella diversa da quella della decisione 17 · nessuno.
  - 2026-11-30 · Fase 6 · ramo-b · Il typecheck rosso della finestra comprende anche `src/components/backup/ImportSummaryCard.spec.ts` (manca `programsInFile` nel riepilogo di prova) · è un file della Fase 7, che lo adatta; il punto di unione lo ammette insieme a backupImportService e useBackup · nessuno.
  - 2026-11-30 · dopo la Fase 7 · Messaggio d'errore di programmazione di `programAssignment.ts` portato in italiano («La giornata … non appartiene al programma …»), fatto direttamente sotto soglia di banalità · allineamento allo stile del dominio segnalato dalla verifica della Fase 4 · nessuno: nessun test controllava il testo.
  - 2026-11-30 · Fase 9 · Nel test `useTrainingPrograms.spec.ts` il programma di prova viene riportato a `updatedAt = OLD_INSTANT` dopo la creazione, fatto direttamente (solo test, due righe) · le asserzioni `updatedAt` not.toBe potevano fallire a caso con creazione e rinomina nello stesso millisecondo · test 22/22 verdi, lint e typecheck puliti.
  - 2026-11-30 · Fase 13 · `vite-node` ha rifiutato lo script fuori dalla radice (sia percorso breve sia lungo): eseguito da una copia temporanea `convertBackupExampleToFormat3.tmp.ts` nella radice, cancellata subito in un blocco `finally` e controllata con `git status` · ripiego previsto dal piano · script conservato in `c:\build\git\gym-tracker-appoggio\programma-allenamento\convertBackupExampleToFormat3.ts`; legge sempre dalla copia in formato 2, quindi è rieseguibile.
  - 2026-11-30 · Fase 14 · In `CLAUDE.md` corretto anche il percorso dei documenti di riferimento (`spec/spec-gym-tracker.md`; `implementation-gym-tracker.md` è in radice) e tolti i rimandi alla cartella `gym-tracker-lavoro` · i riferimenti vecchi non erano più veri · nessuno sul codice.
  - 2026-11-30 · Fase 15 · Rilevato a mano, non corretto: in DataView il testo della zona pericolosa dice «Azzera tutti gli allenamenti e la data dell'ultimo backup», ma ora l'azzeramento svuota anche i programmi · DataView non è fra i file del piano (criterio 20) · decisione all'utente.
  - 2026-11-30 · Fase 15 · revisione funzionale (`spec-adversarial-reviewer`, primo giro): R1 azzeramento che ignorava i programmi in DataView (pulsante disabilitato con soli programmi, testi senza i programmi) — corretto: conteggio dei programmi in `useStorageStatus`, pulsante attivo con allenamenti o programmi, paragrafo e `describeAllDataLoss` con il numero dei programmi; R2 iniziali maiuscole forzate sulle etichette di «Parti da un programma» — corretto con la classe `pick-label--as-saved`; R3 rinomina di una giornata appena eliminata con errore non gestito — corretto chiudendo il pannello; R4 nomi di soli spazi nel backup — decisione 18 dell'utente: rifiutati se vuoti dopo trim, spazi ai bordi accettati · DataView, italianFormat e useStorageStatus erano fuori dai file del piano, ma R1 applica un requisito della SPEC (criteri 16 e 18), non uno scostamento · nota per l'utente: unendo un backup precedente a un'eliminazione, il programma eliminato torna vuoto (coerente con la regola di unione, come per gli allenamenti).
- **Deviazioni dalla SPEC** (da motivare) — `Descrizione · Motivazione · Impatto · Aggiorna la SPEC? sì/no` — nessuna.
- **Problemi aperti** (bloccano l'avanzamento) — `Descrizione · Impatto · Opzioni · Decisione richiesta` — nessuno (le 17 decisioni della SPEC sono chiuse).
- **Test eseguiti** — `data · fase · comando · esito`
  - 2026-11-30 · Fase 1 · `npx vitest run` (Node 22.23.2) · verde, 328 test in 33 file.
  - 2026-11-30 · Fase 2 · `npm run typecheck`, `npm run lint` · verdi.
  - 2026-11-30 · Fase 3 · `npx vitest run src/domain/programAssignment.spec.ts src/domain/workoutCopy.spec.ts` · verde, 35 test (29 + 6); typecheck e lint verdi, anche dopo le correzioni della verifica.
  - 2026-11-30 · Fase 4 · ramo-c · `npx vitest run src/domain/trainingProgramStructure.spec.ts src/presentation/programLabels.spec.ts` · verde, 28 test (21 + 7); typecheck e lint verdi.
  - 2026-11-30 · Fase 5 · ramo-a · `npx vitest run src/persistence` · verde, 28 test in 3 file; eslint pulito; typecheck rosso solo su `backupImportService.ts` (atteso).
  - 2026-11-30 · Fase 6 · ramo-b · `npx vitest run src/backup/backupExport.spec.ts src/backup/backupValidation.spec.ts src/backup/backupImportPlan.spec.ts` · verde, 67 test (2 + 9 + 56), anche dopo la correzione della verifica; eslint pulito; typecheck rosso solo su file della Fase 7.
  - 2026-11-30 · Fase 8 · ramo-c · `npx vitest run src/composables/useWorkoutDraft.spec.ts` · verde, 24 test (17 + 7); typecheck e lint verdi.
  - 2026-11-30 · unione ondata 1 · `npx vitest run` · 432 verdi, 6 rossi solo in backupImportService.spec.ts e useBackup.spec.ts (finestra rossa); typecheck rosso solo su backupImportService.ts/.spec.ts, useBackup.ts, ImportSummaryCard.spec.ts; eslint pulito; nessun file fuori da persistence/ importa dexie.
  - 2026-11-30 · Fase 7 · primo gate: `npm run typecheck`, `npm run lint`, `npx vitest run` (445 test in 37 file), `npm run build` · tutti verdi.
  - 2026-11-30 · Fase 9 · `npx vitest run src/composables/useTrainingPrograms.spec.ts` · verde, 22 test, anche dopo le correzioni della verifica; typecheck e lint verdi.
  - 2026-11-30 · Fase 10 · `npm run typecheck`, `npm run lint` verdi; prova a vista su `npm run dev` (Playwright, 400×850): stato vuoto, creazione «Prova», rifiuto di « prova », dettaglio con due giornate e contatori a 0, conferma di eliminazione con «0 allenamenti perderanno l'associazione», eliminazione riuscita, nessun errore in console.
  - 2026-11-30 · Fase 11 · `npx vitest run src/components/program/ProgramAssignmentCard.spec.ts` · verde, 5 test; typecheck e lint verdi; prova a mano su `npm run dev`: allenamento completato del 24 ago associato a una giornata «Gambe» creata al volo → «Prova · Gambe», resta completato, nessun errore in console (criterio 17b, parte vista).
  - 2026-11-30 · Fase 12 · `npm run typecheck`, `npm run lint` verdi; prova a mano su `npm run dev` dello scenario del criterio 11: «Prova · Gambe» con base lun 24 ago (squat 64,5 kg) → bozza del 30 nov associata, 64,5 kg, spunte azzerate → portata a 70 kg e completata → bozza del 7 dic con base 30 nov parte da 70 kg; «Prova · Giorno A» senza base mostra «Nessun allenamento completato» e l'avviso «partirai da zero»; nessun errore in console.
  - 2026-11-30 · Fase 13 · script `convertBackupExampleToFormat3.ts` con `vite-node` · file scritto dopo `validateBackupFile` valido: 21 allenamenti, 1 programma «Esempio», 2 giornate; «Giorno A — Petto e bicipiti» 7 (6 completati + 1 bozza), «Giorno B — Gambe» 5, non associati 9; copia di sicurezza in formato 2 intatta; `git status` senza file estranei, file di esempio ignorato.
  - 2026-11-30 · Fase 14 · `npx vitest run` (suite completa per i numeri dei documenti) · verde, 472 test in 39 file.
  - 2026-11-30 · Fase 15 · gate: `npm run lint` pulito, `npm run build` (check-node + typecheck + build) riuscito, 49 voci in precache; `formatVersion: 2` in src/ solo nei tre test di versione ignota; nessun file fuori da persistence/ importa dexie; nessun colore letterale nelle viste e nei componenti toccati; package.json invariato rispetto a d7694fb.
  - 2026-11-30 · Fase 15 · migrazione reale in Playwright sulla stessa origine localhost:4173: build `dist-v1.0.009` con database a schema 2 (IndexedDB versione 20, 21 allenamenti, SHA-256 dei record d966ee33…df03) → build nuova con `vite preview`, barra «Nuova versione disponibile» → Aggiorna → IndexedDB versione 30, tabelle appMeta/programs/workouts, `programs` vuota, 21 allenamenti con SHA-256 identico, nessun errore in console.
  - 2026-11-30 · Fase 15 · a mano su `npm run dev`: export in formato 3, riepilogo «23 allenamenti, 1 programma nel file», «Sostituisci tutto» con lo stesso file → 23 allenamenti, programma «Prova [Giorno A, Gambe]», le stesse 3 associazioni (lette da IndexedDB prima e dopo). Scenario del criterio 11 e giornata al volo già provati nelle Fasi 11 e 12.
  - 2026-11-30 · Fase 15 · dopo le correzioni R1–R4: test dei file toccati verdi (italianFormat + useStorageStatus 10, backupValidation 59); gate finale `npx vitest run` 476 test in 39 file, lint e typecheck puliti; a mano: avviso di azzeramento «Perderai 23 allenamenti, 90 esercizi, 340 serie, 1 programma», etichette dei programmi come salvate; numeri di test aggiornati in CLAUDE.md e README.
  - 2026-11-30 · Fase 16 · `APP_VERSION` v1.0.010, `npm run build` riuscito (49 voci in precache), `npx wrangler pages deploy dist --project-name gym-tracker --branch production --commit-dirty=true` → deployment 45782ec8, Environment Production; bundle servito `assets/index-wEcZQCpn.js` identico a `dist/index.html`.
- **Verifiche** — `data · fase · verifica: marcatori oppure SALTATA · trovato da: verifica | processo principale | entrambi · dettaglio` — nessuna. Marcatori in `~/.claude/modelli/marcatori-verifica.md`.
  - 2026-11-30 · Fase 2 · verifica: NESSUNO · trovato da: verifica · tipi e interfaccia coincidono con C1 e C6.
  - 2026-11-30 · Fase 3 · verifica: STILE×2 · trovato da: entrambi · asserzione non nulla nel contatore tolta (vista dal processo principale), guardia `requireProgramDay` ripetuta in `createWorkoutFromProgramDay` tolta (vista dalla verifica); il `delete` su copia locale in `withoutProgramAssignment` giudicato accettabile.
  - 2026-11-30 · Fase 4 · ramo-c · verifica: NESSUNO · trovato da: verifica · segnalato fuori perimetro: l'errore di programmazione di `programAssignment.ts` è in inglese, il resto del dominio in italiano (da allineare sulla linea principale dopo l'unione).
  - 2026-11-30 · Fase 5 · ramo-a · verifica: NESSUNO · trovato da: verifica · osservazione minore non corretta: il test «non scrive gli allenamenti se fallisce la scrittura dei programmi» passerebbe anche senza transazione; il caso speculare prova l'atomicità.
  - 2026-11-30 · Fase 6 · ramo-b · verifica: TEST · trovato da: verifica · il test dei riferimenti pendenti dopo l'unione non controllava `updatedAt` invariato: aggiunte le asserzioni.
  - 2026-11-30 · Fase 8 · ramo-c · verifica: NESSUNO · trovato da: verifica · nota: nessun test controlla in modo esplicito che `rejectionReason` resti invariato in assegna e rimuovi.
  - 2026-11-30 · Fase 7 · verifica: NESSUNO · trovato da: verifica · transazioni, contenuto del file nella sostituzione e criteri 15 e 16 coperti dal JSON.
  - 2026-11-30 · Fase 9 · verifica: STILE×3 · trovato da: verifica · due valori estratti in variabile negli argomenti, condizione ridondante in `addDay` semplificata; lettura dall'archivio invece che da `programs.value` giudicata coerente con C6; annotato un possibile test instabile se due scritture cadono nello stesso millisecondo (`updatedAt` not.toBe).
  - 2026-11-30 · Fase 10 · verifica: NESSUNO · trovato da: verifica · osservazione non corretta: dopo l'eliminazione del programma compare per un istante «Programma non trovato» prima del ritorno all'elenco.
  - 2026-11-30 · Fase 11 · verifica: COMPORTAMENTO · trovato da: verifica · il banner di rifiuto della giornata al volo restava visibile dopo un'associazione o una rimozione riuscite: ora si azzera. Visto dal processo principale nella prova a mano e corretto direttamente: il titolo «Programma» della scheda era un h2 nudo fuori scala, ora usa la classe `sec` come gli altri titoli di sezione.
  - 2026-11-30 · Fase 12 · verifica: STILE×2 · trovato da: verifica · estratti in funzione l'oggetto letterale negli argomenti di `findLatestCompletedWorkoutOfDay` e il `Promise.all` negli argomenti di `track`.
  - 2026-11-30 · Fase 15 · correzioni R1–R4 · verifica: NESSUNO · trovato da: entrambi (R1 visto anche dal processo principale nella prova a mano) · secondo giro mirato di `spec-adversarial-reviewer`: nessun rilievo; segnalato come caso limite un nome di soli caratteri invisibili non tolti da trim (U+200B), coerente con la decisione 18.
  - 2026-11-30 · Fase 16 · verifica: SALTATA · valore di una costante di configurazione (APP_VERSION) · diff letto per intero.
- **Misura del parallelismo** (solo con esito `parallela`)
  - 2026-11-30 · Fase 1 · grafo e modalità `worktree` confermati sui contratti reali, nessuna dipendenza nuova · permesso dell'utente: commit di partenza (senza il file del prompt), branch, worktree, commit dei rami e unione.
  - 2026-11-30 · ondata 1 aperta alle 11:25 · commit di partenza `5397b72` su master · worktree `programma-ramo-a/b/c` creati, `npm ci` fatto, suite verde dentro il worktree a (358 test): informazione mancante del piano confermata · avviati ramo-a Fase 5, ramo-b Fase 6, ramo-c Fase 4.
  - 2026-11-30 · ondata 1 chiusa alle 11:34 · durata degli agenti, scrittura + verifica, dai riepiloghi dei subagent e non misurata con `date`: ramo-a ~4 min, ramo-b ~5 min, ramo-c ~6 min (Fase 4 + Fase 8 in sequenza); le ore di fine scritte in origine erano stime, tolte · unione c, a, b senza conflitti (dbf61b4, d633bdf, 91e0a20 → ed0742e) · contratti riaperti: nessuno · worktree e branch rimossi.

- **Fase 1 — esiti** (2026-11-30): punti del Contesto confermati (fixture `formatVersion` alle righe indicate, `backupExport.spec.ts` 7 e 13 compresi; `saveWorkouts`/`replaceAllWorkouts` usate solo da `backupImportService.ts` e dal loro spec; `parseWorkout` riga 58, `parseExerciseSet` 114–116); nessun «program» in `src/`; `copyWorkoutStructure` elenca i campi; Dexie 4.4.5: `Version.stores()` restituisce `Version` e `upgrade` è facoltativo; `createDraftWorkout`, `reindexPositions`, `generateId`, `formatCount`, `requireLoadedWorkout`, `commitWorkout` presenti. Copie: `c:\build\git\gym-tracker-appoggio\programma-allenamento\backup-esempio-formato2.json` e `c:\build\git\gym-tracker-appoggio\programma-allenamento\dist-v1.0.009\` (bundle con `v1.0.009`, `sw.js` presente).

## Esito finale
- **Stato:** `COMPLETED` il 2026-11-30, pubblicato in produzione come `v1.0.010` (deployment `45782ec8`, Environment `Production`, bundle servito `assets/index-wEcZQCpn.js` identico a `dist/index.html`).
- **Modifiche:** programma di allenamento con giornate (dominio, archivio Dexie schema 3, backup formato 3, composable, schermate Programmi, scheda di associazione, «Parti da un programma»); schermata Dati adattata ai programmi nell'azzeramento; file di esempio in formato 3; documentazione (`CLAUDE.md`, `README.md`, `spec/spec-gym-tracker.md`) e memoria della «strada A» aggiornate.
- **Esecuzione:** Fasi 1–3 in sequenza, ondata parallela su tre worktree (Fasi 5, 6, 4→8) unita senza conflitti né contratti riaperti, poi Fasi 7, 9–16 in sequenza.
- **Test:** suite finale 476 test in 39 file verdi su Node 22, lint e typecheck puliti, build riuscita; prove a mano in Playwright (schermate, giornata al volo, scenario 10 → 12 kg del criterio 11, andata e ritorno del backup) e migrazione reale da `v1.0.009` con allenamenti identici byte per byte.
- **Revisione funzionale:** due giri di `spec-adversarial-reviewer`; il primo ha trovato R1–R4 (corretti, R4 con la decisione 18 dell'utente), il secondo nessun rilievo.
- **Note residue:** unendo un backup precedente a un'eliminazione il programma eliminato torna vuoto (coerente con la regola di unione); un nome di soli caratteri invisibili non tolti da `trim` (es. U+200B) passa la validazione; la scheda di associazione si chiude anche se la giornata al volo è rifiutata (il nome digitato si perde, resta il motivo); per un istante, dopo l'eliminazione di un programma, compare «Programma non trovato»; i backup in formato 2 esportati dal telefono non sono più importabili.
- **Commit:** da fare a cura dell'utente (modifiche delle Fasi 7, 9–16 non ancora committate; le Fasi 2–6 e 8 sono nei commit `5397b72`..`ed0742e`).

## Esempio
```ts
// File previsti (nuovi):
//   src/domain/trainingProgram.ts             — TrainingProgram, TrainingProgramDay, esiti
//   src/domain/programAssignment.ts           — assign/without, resolve, count, findLatestCompletedWorkoutOfDay,
//                                               createWorkoutFromProgramDay, dropDanglingProgramAssignments
//   src/domain/trainingProgramStructure.ts    — create/rename programma, add/rename/remove giornata
//   src/presentation/programLabels.ts         — 'Prova · Giorno A', testi delle conferme
//   src/persistence/programRepository.ts      — tabella programs, eliminazioni con dissociazione in transazione
//   src/composables/useTrainingPrograms.ts    — anagrafica con rifiuti e salvataggio immediato
//   src/views/ProgramListView.vue, ProgramDetailView.vue
//   src/components/program/ProgramAssignmentCard.vue
// Trasformato (gitignorato): gym-tracker-backup-esempio.json — formatVersion 3, programma «Esempio»

// Test previsti: uno per criterio della DoD (18, 19, 20 verificati in revisione o a mano)
// trainingProgramStructure.spec.ts / useTrainingPrograms.spec.ts
it('crea un programma senza giornate e rifiuta nome vuoto o duplicato, rinomina con le stesse regole', ...);       // 1
it('ignora maiuscole e spazi ai bordi ma non gli accenti: «Gambà» accanto a «Gamba» è accettato', ...);            // 1, 2
it('la rinomina che cambia solo le maiuscole è accettata, per il programma e per la giornata', ...);              // 1, 2
it('aggiunge giornate in coda, rifiuta nome vuoto o già presente, ricompatta dopo l eliminazione', ...);           // 2
// programAssignment.spec.ts
it('associa bozza e completato senza toccare stato, data e struttura; giornata estranea è un errore', ...);        // 3
it('toglie l associazione eliminando la chiave; una nuova associazione sostituisce la precedente', ...);           // 3
// useWorkoutDraft.spec.ts
it.each(['assignToProgramDay', 'clearProgramAssignment'])
  ('%s aggiorna updatedAt e persiste via autosave, anche su un allenamento completato', ...);                       // 4
// programRepository.spec.ts / useTrainingPrograms.spec.ts
it('elimina il programma e dissocia i suoi allenamenti con updatedAt aggiornato, gli altri restano identici', ...); // 5
it('se la scrittura fallisce a metà programmi e allenamenti restano come prima', ...);                             // 5
it('elimina una giornata e dissocia solo gli allenamenti di quella giornata', ...);                                // 6
// programAssignment.spec.ts / useTrainingPrograms.spec.ts
it('dopo la rinomina la risoluzione restituisce i nomi nuovi e nessun allenamento è riscritto', ...);              // 7
it('conta bozze e completati per giornata, 0 per le giornate senza allenamenti', ...);                             // 8
it('la base è il completato con workoutDate più recente, ignora bozze e altre giornate, parità per createdAt', ...); // 9
it('nuovo allenamento da giornata: copia ripetizioni e pesi ed eredita l associazione; senza base bozza vuota', ...); // 10
it('scenario Prova: 10 kg, poi 12 kg completato, la volta dopo parte da 12 kg', ...);                               // 11
// workoutCopy.spec.ts
it('la copia da una giornata precedente non porta programAssignment', ...);                                        // 12
// gymTrackerDatabase.spec.ts
it('apre in versione 3 un database creato in versione 2 con allenamenti identici e programmi vuoti', ...);         // 13
// backupExport.spec.ts
it('produce formatVersion 3 con programmi e allenamenti, programAssignment solo sugli associati', ...);             // 14
// backupValidation.spec.ts / backupImportService.spec.ts
it('accetta un backup in versione 3 con programmi e associazioni coerenti', ...);                                  // 15
it.each([/* programs mancante, nome vuoto, posizioni, id duplicati, assegnazione malformata,
            programma assente, giornata assente o di un altro programma */])('rifiuta %s', ...);                  // 15
it('rifiuta formatVersion 2 con «attesa 3, trovata 2» e lascia il database identico', ...);                         // 15
it('senza workouts (con programs: []) il motivo riguarda workouts; senza programs riguarda programs', ...);       // 15
it('andata e ritorno: validateBackupFile(buildBackupFile(content)) conserva programAssignment, chiave assente sul non associato', ...); // 15b
// backupImportPlan.spec.ts / backupImportService.spec.ts / useBackup.spec.ts / workoutRepository.spec.ts
it('unisce i programmi per id con il documento più recente e toglie i riferimenti pendenti', ...);                 // 16
it('dopo Unisci e dopo Sostituisci tutto da un file v3 gli allenamenti in archivio hanno programAssignment identico', ...); // 16
it('sostituisce programmi e allenamenti in una transazione; azzera anche i programmi; riepilogo con i programmi', ...); // 16
it('un file con programmi o giornate omonimi è valido; l unione tiene distinti due «Prova» con id diversi', ...); // 16b
// ProgramAssignmentCard.spec.ts (jsdom)
it('mostra Prova · Giorno A, emette assign, create-day con il nome e clear', ...);                                 // 17
// useTrainingPrograms.spec.ts / programAssignment.spec.ts
it('alla risoluzione di addDay programs.value contiene già la giornata nuova', ...);                               // 17b
it('associare con il programma precedente alla creazione della giornata è un errore, con quello riletto riesce', ...); // 17b
```
