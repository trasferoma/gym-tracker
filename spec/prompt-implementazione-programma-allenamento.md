# Prompt — implementazione di programma-allenamento

## 1. Obiettivo

Introdurre nel gym-tracker il **programma di allenamento**: un'etichetta con un nome libero e un elenco di **giornate** (es. «Giorno A»), che si applica agli allenamenti già registrati, passati o presenti, bozze o completati. Il programma non contiene esercizi: si popola solo associando allenamenti.

Lo scopo è in palestra. Creando l'allenamento di oggi, si sceglie programma e giornata, e la nuova scheda parte dall'**ultimo allenamento completato** di quella giornata, con ripetizioni e pesi aggiornati. Esempio: 10 kg la prima volta, 12 kg la seconda, quindi la terza parte da 12 kg. Il nuovo allenamento eredita programma e giornata, così diventa la base della volta dopo. Nel dettaglio del programma si vedono le giornate con un contatore, non l'elenco delle schede.

## 2. Documenti di riferimento

- SPEC: `c:\build\git\gym-tracker\spec\spec-programma-allenamento.md`
- Piano: `c:\build\git\gym-tracker\spec\implementation-programma-allenamento.md`

La SPEC è la fonte del comportamento (sezione «Decisioni prese» compresa: 17 decisioni chiuse dall'utente). Il piano è la fonte delle fasi, dei contratti C1–C7 e dell'esecuzione parallela. Se questo prompt e i file divergono, valgono i file.

## 3. Progetto

- Repository: `c:\build\git\gym-tracker`, branch `master`. I commit li fa l'utente; quelli dell'esecuzione parallela solo con il permesso chiesto a fine Fase 1.
- PWA Vue 3.5 (`<script setup lang="ts">`), TypeScript 5.7 strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Vite 6, Vue Router 4, Dexie 4 su IndexedDB, Vitest 3 con `fake-indexeddb`, `jsdom`, `@vue/test-utils`. Nessun backend. **Non** è un progetto Liferay né Java: valgono `clean-code` e `package-placement`, non le skill `java-*`.
- Regole di progetto in `c:\build\git\gym-tracker\CLAUDE.md`: architettura per livello, Dexie solo in `persistence/`, tipi readonly, esito `applied | rejected` con `reason` italiana, colori solo dai token, nessuna dipendenza nuova, 4 spazi, alias `@/`, test `*.spec.ts` accanto al codice.
- Node 22 obbligatorio. In una shell PowerShell nuova:
  ```powershell
  $env:PATH = "$env:LOCALAPPDATA\fnm;$env:PATH"
  fnm env --use-on-cd --shell power-shell | Out-String | Invoke-Expression
  fnm use 22
  ```
- Comandi: `npm test`, `npx vitest run <file>`, `npm run lint`, `npm run typecheck`, `npm run build`. Deploy (Fase 16) come da `CLAUDE.md`, con `--branch production` obbligatorio e controllo `Environment = Production`.

## 4. Analisi già fatte

- `src/domain/workoutCopy.ts`: `copyWorkoutStructure` costruisce l'allenamento campo per campo e riporta ripetizioni e peso di ogni serie. Non propaga campi nuovi: l'eredità di `programAssignment` va aggiunta esplicitamente, solo per la copia da giornata.
- `src/backup/backupValidation.ts:58`: `parseWorkout` restituisce solo i campi elencati. Senza intervento `programAssignment` sparirebbe all'import: è stato il rilievo bloccante della verifica. Il modello per il campo facoltativo (chiave omessa, mai `undefined`) è `parseExerciseSet`, righe 114–116.
- `src/backup/backupValidation.spec.ts:89-97`: il test «senza il campo workouts» va adattato con `programs: []`.
- `src/persistence/gymTrackerDatabase.ts`: `version(1)` e `version(2).upgrade`. La versione 3 aggiunge `programs: 'id'` senza trasformare i dati; la tenuta di Dexie senza `upgrade` va confermata in Fase 1. `src/persistence/workoutRepository.ts`: `saveWorkouts` e `replaceAllWorkouts` sono usati solo da `backupImportService.ts`.
- `src/composables/useWorkoutDraft.ts` (`commitWorkout`, `applyOutcome`, `createDraft`), `src/composables/useWorkoutHistory.ts` (`copyCandidates`, `allWorkouts`), `src/views/NewWorkoutView.vue` (`copyFromId`, `createDraft`) sono i punti di aggancio della copia.
- `src/router/index.ts` (`PrimaryRouteName` a 3 voci) e `AppTabBar.vue` (griglia a 3 colonne) ricevono la quarta voce «Programmi». Modelli di interfaccia: `ExercisePicker.vue` (campo nome), `ConfirmDialog`, `EmptyState`, `InfoBanner`. Modello di etichette italiane: `src/presentation/clusterLabels.ts`.
- `gym-tracker-backup-esempio.json` in radice è gitignorato e in formato 2. **Non esistono** né la cartella `c:\build\git\gym-tracker-lavoro`, citata in `CLAUDE.md`, né lo script di rigenerazione. La Fase 13 usa uno script usa e getta nella scratchpad, eseguito con `vite-node`, e la Fase 14 corregge `CLAUDE.md`.
- Nessun file di `src/` contiene oggi «program». `APP_VERSION` è `v1.0.009`.

## 5. Esito della verifica della SPEC

Due verifiche.
- **Prima verifica:** un BLOCCANTE (la validazione del backup perdeva `programAssignment`) e due MIGLIORABILE (confronto dei nomi e accenti; giornata creata al volo associata con il programma non aggiornato). Tutti corretti: criteri 15b e 17b nuovi, `sensitivity: 'accent'`, rilettura del programma da `programs.value` dopo `addDay`.
- **Seconda verifica, mirata:** nessun BLOCCANTE. Un DA_CHIARIRE (nomi duplicati portati da un import), deciso dall'utente: i duplicati sono ammessi, senza rifiuto né fusione (criterio 16b). Quattro MIGLIORABILE corretti: rinomina con sole maiuscole, test «senza workouts», segnaposto della cartella di appoggio, file di `spec/` nel commit di partenza dei worktree.
- Rilievi respinti: nessuno. Il criterio 16b, aggiunto dopo la seconda verifica, non è stato riverificato per scelta dell'utente.

## 6. Rischi e attenzioni

- Associazioni perse all'import: va rispettato il criterio 15b (andata e ritorno). I test di `planImport` su oggetti già costruiti non bastano.
- La base della copia è il **completato** più recente per `workoutDate`, non l'ultima bozza e non l'ultima modifica. È facile sbagliare usando `copyCandidates`, che contiene anche le bozze.
- Finestra rossa del typecheck dall'apertura dell'ondata alla fine della Fase 7: è attesa. Il primo gate verde è l'ultima voce della Fase 7.
- Giornata creata al volo: dopo `addDay` la vista deve rileggere il programma da `programs.value`. Il controllo avviene in revisione e a mano.
- Dopo l'aggiornamento, un backup in formato 2 esportato dal telefono viene rifiutato. La Fase 16 prevede il promemoria all'utente.
- Niente file di appoggio nel repository: copie, build vecchie e script vanno in `c:\build\git\gym-tracker-appoggio\programma-allenamento\` o nella scratchpad.
- Le due spec in `spec/` non sono tracciate da git: vanno nel commit di partenza dei worktree.

## 7. Esecuzione

Esito `parallela · worktree`, in una sola ondata. La stessa cartella non regge: il progetto è un solo modulo con typecheck globale, e la Fase 8 importa file che la Fase 5 modifica.
- Linea principale: Fasi 1 → 2 → 3, poi commit di partenza, con il permesso dell'utente.
- Ondata 1: ramo-a Fase 5 · ramo-b Fase 6 · ramo-c Fasi 4 → 8. I worktree vanno in `c:\build\git\gym-tracker-appoggio\programma-allenamento\worktree-ramo-<lettera>`.
- Unione nell'ordine ramo-c, ramo-a, ramo-b. Poi in sequenza le Fasi 7 → 16.

Dettagli in «Esecuzione parallela» del piano (schede di consegna, controlli all'unione) e in «Esecuzione dei rami» della skill `pipeline-subagent`.

## 8. Come partire

1. Leggi per intero i due file di riferimento e `c:\build\git\gym-tracker\CLAUDE.md`.
2. Carica la skill `pipeline-subagent`.
3. Segui il piano dalla prima fase non spuntata: annuncio di fase, delega a `clean-code-implementer`, verifica secondo la riga **Verifica:**, test pertinenti e aggiornamento del registro, come da pipeline.
4. A fine Fase 1 chiedi con `AskUserQuestion` il permesso per il commit di partenza (incluse le due spec), i branch e i worktree dei rami, i commit e l'unione. Apri i rami solo dopo la Fase 3 e la conferma del grafo. Senza permesso, esecuzione sequenziale.
5. La SPEC è già confermata: non serve una nuova conferma per partire. Ogni scostamento dalla SPEC va chiesto prima.
