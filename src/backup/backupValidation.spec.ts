import { describe, expect, it } from 'vitest';

import { buildBackupFile } from './backupExport';
import { validateBackupFile } from './backupValidation';
import { wrapExercisesInSingleClusters } from '@/domain/exerciseClusters';
import { createDraftWorkout, createExercise, createExerciseSet, createMuscleGroupWorkout } from '@/domain/workoutFactory';
import { assignWorkoutToProgramDay } from '@/domain/programAssignment';
import type { TrainingProgram } from '@/domain/trainingProgram';
import type { Exercise, ExerciseCluster, Workout } from '@/domain/workout';

function buildProgram(id: string, name: string, dayIds: readonly string[]): TrainingProgram {
    const days = dayIds.map((dayId, position) => ({ id: dayId, name: `Giorno ${position}`, position }));
    return { id, name, days, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
}

function buildValidWorkout(): Workout {
    const exercise = { ...createExercise('Panca piana', 0), sets: [createExerciseSet(0, 6, 20)] };
    const group = { ...createMuscleGroupWorkout('Petto', 0), clusters: wrapExercisesInSingleClusters([exercise]) };
    return { ...createDraftWorkout('2026-01-15'), muscleGroups: [group] };
}

function buildBackupFilePayload(
        workouts: readonly unknown[] = [buildValidWorkout()],
        programs: readonly unknown[] = []): Record<string, unknown> {
    return { formatVersion: 3, exportedAt: '2026-01-20T10:00:00.000Z', programs, workouts };
}

function expectPayloadRejection(payload: unknown, expectedReason: string): void {
    const outcome = validateBackupFile(payload);

    expect(outcome.valid).toBe(false);
    if (!outcome.valid) {
        expect(outcome.reason).toContain(expectedReason);
    }
}

function firstCluster(workout: Workout): ExerciseCluster {
    return workout.muscleGroups[0]!.clusters[0]!;
}

function firstExercise(workout: Workout): Exercise {
    return firstCluster(workout).exercises[0]!;
}

function workoutWithClusters(workout: Workout, clusters: readonly unknown[]): unknown {
    const group = { ...workout.muscleGroups[0]!, clusters };
    return { ...workout, muscleGroups: [group] };
}

function workoutWithFirstCluster(workout: Workout, changes: Record<string, unknown>): unknown {
    return workoutWithClusters(workout, [{ ...firstCluster(workout), ...changes }]);
}

function workoutWithFirstExercise(workout: Workout, changes: Record<string, unknown>): unknown {
    const exercise = { ...firstExercise(workout), ...changes };
    return workoutWithFirstCluster(workout, { exercises: [exercise] });
}

function workoutWithFirstSet(workout: Workout, changes: Record<string, unknown>): unknown {
    const set = { ...firstExercise(workout).sets[0]!, ...changes };
    return workoutWithFirstExercise(workout, { sets: [set] });
}

function buildMultipleCluster(kind: string, exerciseCount: number): Record<string, unknown> {
    const exercises = Array.from({ length: exerciseCount }, (_, index) => createExercise(`Esercizio ${index}`, index));
    return { ...firstCluster(buildValidWorkout()), kind, exercises };
}

function expectRejection(invalidWorkout: unknown, expectedReason: string): void {
    const outcome = validateBackupFile(buildBackupFilePayload([invalidWorkout]));

    expect(outcome.valid).toBe(false);
    if (!outcome.valid) {
        expect(outcome.reason).toContain(expectedReason);
    }
}

describe('validateBackupFile', () => {
    it('accetta un file corretto e restituisce il contenuto tipizzato', () => {
        const workout = buildValidWorkout();

        const result = validateBackupFile(buildBackupFilePayload([workout]));

        expect(result.valid).toBe(true);
        if (result.valid) {
            expect(result.backup.formatVersion).toBe(3);
            expect(result.backup.programs).toEqual([]);
            expect(result.backup.workouts).toEqual([workout]);
        }
    });

    it('rifiuta un input che non è un oggetto', () => {
        const result = validateBackupFile('non un oggetto');

        expect(result.valid).toBe(false);
    });

    it('rifiuta una versione del formato ignota', () => {
        const invalidFile = { ...buildBackupFilePayload(), formatVersion: 2 };

        const outcome = validateBackupFile(invalidFile);

        expect(outcome.valid).toBe(false);
        if (!outcome.valid) {
            expect(outcome.reason).toContain('Versione del formato non supportata: attesa 3, trovata 2.');
        }
    });

    it('rifiuta un file senza il campo workouts', () => {
        const invalidFile = { formatVersion: 3, exportedAt: '2026-01-20T10:00:00.000Z', programs: [] };

        const outcome = validateBackupFile(invalidFile);

        expect(outcome.valid).toBe(false);
        if (!outcome.valid) {
            expect(outcome.reason).toContain('workouts');
        }
    });

    it('rifiuta la gerarchia violata: le serie non possono stare direttamente sotto il gruppo', () => {
        const workout = buildValidWorkout();
        const originalGroup = workout.muscleGroups[0]!;
        const groupWithSetsInsteadOfClusters = {
            id: originalGroup.id,
            name: originalGroup.name,
            position: originalGroup.position,
            sets: firstExercise(workout).sets
        };
        const invalidWorkout = { ...workout, muscleGroups: [groupWithSetsInsteadOfClusters] };

        expectRejection(invalidWorkout, 'clusters');
    });

    it('rifiuta gli esercizi direttamente sotto il gruppo, senza raggruppamenti', () => {
        const workout = buildValidWorkout();
        const groupWithExercises = { ...workout.muscleGroups[0]!, clusters: undefined, exercises: [firstExercise(workout)] };

        expectRejection({ ...workout, muscleGroups: [groupWithExercises] }, 'clusters');
    });

    it('rifiuta un workoutDate che non è una data locale valida', () => {
        const invalidWorkout = { ...buildValidWorkout(), workoutDate: '2026-02-30' };

        expectRejection(invalidWorkout, 'workoutDate');
    });

    it('rifiuta position non contigue', () => {
        const workout = buildValidWorkout();
        const shiftedGroup = { ...workout.muscleGroups[0]!, position: 3 };

        expectRejection({ ...workout, muscleGroups: [shiftedGroup] }, 'contigue');
    });

    it('rifiuta ripetizioni non intere o non positive', () => {
        expectRejection(workoutWithFirstSet(buildValidWorkout(), { repetitions: 0 }), 'repetitions');
    });

    it('rifiuta un peso negativo', () => {
        expectRejection(workoutWithFirstSet(buildValidWorkout(), { weight: -5 }), 'weight');
    });

    it('accetta un peso zero', () => {
        const workout = workoutWithFirstSet(buildValidWorkout(), { weight: 0 });

        const outcome = validateBackupFile(buildBackupFilePayload([workout]));

        expect(outcome.valid).toBe(true);
    });

    it('accetta una serie senza il campo issue, come nei backup precedenti alla funzionalità', () => {
        const workout = buildValidWorkout();

        const outcome = validateBackupFile(buildBackupFilePayload([workout]));

        expect(outcome.valid).toBe(true);
        if (outcome.valid) {
            expect(firstExercise(outcome.backup.workouts[0]!).sets[0]).not.toHaveProperty('issue');
        }
    });

    it.each(['warning', 'critical', 'progress'] as const)('accetta una serie con issue "%s"', (issue) => {
        const workoutWithIssue = workoutWithFirstSet(buildValidWorkout(), { issue });

        const outcome = validateBackupFile(buildBackupFilePayload([workoutWithIssue]));

        expect(outcome.valid).toBe(true);
        if (outcome.valid) {
            expect(firstExercise(outcome.backup.workouts[0]!).sets[0]!.issue).toBe(issue);
        }
    });

    it.each([
        ['una stringa non ammessa', 'grave'],
        ['null', null],
        ['una stringa vuota', ''],
        ['un numero', 1],
        ['un oggetto', { livello: 'warning' }]
    ])('rifiuta una serie con un valore di issue non ammesso: %s', (_description, issue) => {
        expectRejection(workoutWithFirstSet(buildValidWorkout(), { issue }), 'issue');
    });
});

describe('validateBackupFile: raggruppamenti', () => {
    it.each([['superset', 2], ['circuit', 3]])('accetta un %s con almeno due esercizi e tempi validi', (kind, count) => {
        const cluster = { ...buildMultipleCluster(kind, count), restAfterRoundSeconds: 90, restBetweenExercisesSeconds: 30 };
        const workout = workoutWithClusters(buildValidWorkout(), [cluster]);

        const outcome = validateBackupFile(buildBackupFilePayload([workout]));

        expect(outcome.valid).toBe(true);
        if (outcome.valid) {
            expect(outcome.backup.workouts[0]!.muscleGroups[0]!.clusters).toEqual([cluster]);
        }
    });

    it('rifiuta un tipo di raggruppamento sconosciuto', () => {
        expectRejection(workoutWithFirstCluster(buildValidWorkout(), { kind: 'triset' }), 'kind');
    });

    it('rifiuta un singolo con due esercizi', () => {
        const workout = workoutWithClusters(buildValidWorkout(), [buildMultipleCluster('single', 2)]);

        expectRejection(workout, 'singolo');
    });

    it.each(['superset', 'circuit'])('rifiuta un %s con un solo esercizio', (kind) => {
        const workout = workoutWithClusters(buildValidWorkout(), [buildMultipleCluster(kind, 1)]);

        expectRejection(workout, 'almeno due');
    });

    it('rifiuta un raggruppamento vuoto', () => {
        expectRejection(workoutWithFirstCluster(buildValidWorkout(), { exercises: [] }), 'non contiene esercizi');
    });

    it.each([
        ['negativo', -1],
        ['decimale', 1.5],
        ['testuale', '30']
    ])('rifiuta un recupero a fine giro %s', (_description, seconds) => {
        expectRejection(workoutWithFirstCluster(buildValidWorkout(), { restAfterRoundSeconds: seconds }), 'restAfterRoundSeconds');
    });

    it.each([
        ['negativo', -1],
        ['decimale', 0.5]
    ])('rifiuta un recupero fra esercizi %s', (_description, seconds) => {
        const changes = { restBetweenExercisesSeconds: seconds };

        expectRejection(workoutWithFirstCluster(buildValidWorkout(), changes), 'restBetweenExercisesSeconds');
    });

    it('rifiuta posizioni dei raggruppamenti non contigue dentro il gruppo', () => {
        const workout = buildValidWorkout();
        const shiftedCluster = { ...firstCluster(workout), position: 2 };

        expectRejection(workoutWithClusters(workout, [shiftedCluster]), 'contigue');
    });

    it('rifiuta posizioni degli esercizi non contigue dentro il raggruppamento', () => {
        const cluster = buildMultipleCluster('superset', 2);
        const exercises = (cluster.exercises as readonly Exercise[]).map((exercise, index) => ({
            ...exercise,
            position: index * 2
        }));
        const workout = workoutWithClusters(buildValidWorkout(), [{ ...cluster, exercises }]);

        expectRejection(workout, 'contigue');
    });

    it('rifiuta un esercizio che conserva la posizione che aveva nel gruppo', () => {
        expectRejection(workoutWithFirstExercise(buildValidWorkout(), { position: 3 }), 'contigue');
    });
});

describe('validateBackupFile: programmi', () => {
    it('rifiuta un file senza il campo programs', () => {
        const invalidFile = { formatVersion: 3, exportedAt: '2026-01-20T10:00:00.000Z', workouts: [] };

        expectPayloadRejection(invalidFile, 'programs');
    });

    it('accetta programmi con giornate e li restituisce tipizzati', () => {
        const program = buildProgram('program-1', 'Prova', ['day-a', 'day-b']);

        const outcome = validateBackupFile(buildBackupFilePayload([], [program]));

        expect(outcome.valid).toBe(true);
        if (outcome.valid) {
            expect(outcome.backup.programs).toEqual([program]);
        }
    });

    it('accetta un programma con spazi ai bordi del nome e lo conserva identico', () => {
        const program = buildProgram('program-1', ' Prova', ['day-a']);

        const outcome = validateBackupFile(buildBackupFilePayload([], [program]));

        expect(outcome.valid).toBe(true);
        if (outcome.valid) {
            expect(outcome.backup.programs[0]!.name).toBe(' Prova');
        }
    });

    it('accetta due programmi con lo stesso nome e due giornate con lo stesso nome', () => {
        const first = buildProgram('program-1', 'Prova', ['day-a', 'day-b']);
        const second = buildProgram('program-2', 'Prova', ['day-c']);
        const sameDayName = first.days.map((day) => ({ ...day, name: 'Giorno A' }));

        const outcome = validateBackupFile(buildBackupFilePayload([], [{ ...first, days: sameDayName }, second]));

        expect(outcome.valid).toBe(true);
    });

    it.each([
        ['id vuoto', { id: '' }, 'id'],
        ['nome vuoto', { name: '' }, 'name'],
        ['nome di soli spazi', { name: '   ' }, 'name'],
        ['createdAt vuoto', { createdAt: '' }, 'createdAt'],
        ['updatedAt mancante', { updatedAt: undefined }, 'updatedAt'],
        ['days non elenco', { days: 'giorni' }, 'days'],
        ['giornata con id vuoto', { days: [{ id: '', name: 'A', position: 0 }] }, 'id'],
        ['giornata con nome vuoto', { days: [{ id: 'd', name: '', position: 0 }] }, 'name'],
        ['giornata con nome di soli spazi', { days: [{ id: 'd', name: '  ', position: 0 }] }, 'name'],
        ['posizioni non contigue', { days: [{ id: 'd', name: 'A', position: 1 }] }, 'contigue']
    ])('rifiuta un programma con %s', (_description, changes, expectedReason) => {
        const program = { ...buildProgram('program-1', 'Prova', ['day-a']), ...changes };

        expectPayloadRejection(buildBackupFilePayload([], [program]), expectedReason);
    });

    it('rifiuta id di programma ripetuti', () => {
        const programs = [buildProgram('program-1', 'Uno', ['day-a']), buildProgram('program-1', 'Due', ['day-b'])];

        expectPayloadRejection(buildBackupFilePayload([], programs), 'id distinti');
    });

    it('rifiuta id di giornata ripetuti fra programmi diversi', () => {
        const programs = [buildProgram('program-1', 'Uno', ['day-a']), buildProgram('program-2', 'Due', ['day-a'])];

        expectPayloadRejection(buildBackupFilePayload([], programs), 'id distinti');
    });
});

describe('validateBackupFile: associazione al programma', () => {
    const program = buildProgram('program-1', 'Prova', ['day-a', 'day-b']);

    it('accetta l associazione a una giornata del programma e la restituisce come nuovo oggetto', () => {
        const assignedWorkout = assignWorkoutToProgramDay(buildValidWorkout(), program, 'day-b');
        const rawAssignment = { ...assignedWorkout.programAssignment, extra: 'ignorato' };
        const rawWorkout = { ...assignedWorkout, programAssignment: rawAssignment };

        const outcome = validateBackupFile(buildBackupFilePayload([rawWorkout], [program]));

        expect(outcome.valid).toBe(true);
        if (outcome.valid) {
            const restored = outcome.backup.workouts[0]!.programAssignment;
            expect(restored).toStrictEqual({ programId: 'program-1', dayId: 'day-b' });
            expect(restored).not.toBe(rawAssignment);
        }
    });

    it('non aggiunge la chiave programAssignment a un allenamento non associato', () => {
        const outcome = validateBackupFile(buildBackupFilePayload([buildValidWorkout()], [program]));

        expect(outcome.valid).toBe(true);
        if (outcome.valid) {
            expect(outcome.backup.workouts[0]).not.toHaveProperty('programAssignment');
        }
    });

    it('rifiuta un associazione che punta a un programma assente dal file', () => {
        const orphan = { ...buildValidWorkout(), programAssignment: { programId: 'altro', dayId: 'day-a' } };

        expectPayloadRejection(
            buildBackupFilePayload([orphan], [program]),
            'L\'allenamento in posizione 0: programAssignment punta a un programma che non è nel file.');
    });

    it('rifiuta un associazione che punta a una giornata di un altro programma', () => {
        const other = buildProgram('program-2', 'Altro', ['day-z']);
        const crossed = { ...buildValidWorkout(), programAssignment: { programId: 'program-1', dayId: 'day-z' } };

        expectPayloadRejection(
            buildBackupFilePayload([buildValidWorkout(), crossed], [program, other]),
            'L\'allenamento in posizione 1: programAssignment punta a una giornata che non appartiene al programma.');
    });

    it.each([
        ['null', null],
        ['una stringa', 'program-1'],
        ['senza dayId', { programId: 'program-1' }],
        ['con programId vuoto', { programId: '', dayId: 'day-a' }]
    ])('rifiuta un associazione malformata: %s', (_description, programAssignment) => {
        const workout = { ...buildValidWorkout(), programAssignment };

        expectPayloadRejection(buildBackupFilePayload([workout], [program]), 'programAssignment');
    });

    it('conserva le associazioni nell andata e ritorno di export e validazione', () => {
        const associated = assignWorkoutToProgramDay(buildValidWorkout(), program, 'day-a');
        const notAssociated = { ...buildValidWorkout(), id: 'not-associated' };
        const content = { programs: [program], workouts: [associated, notAssociated] };
        const exported = JSON.parse(JSON.stringify(buildBackupFile(content, new Date())));

        const outcome = validateBackupFile(exported);

        expect(outcome.valid).toBe(true);
        if (outcome.valid) {
            expect(outcome.backup.workouts[0]!.programAssignment).toStrictEqual(associated.programAssignment);
            expect(outcome.backup.workouts[1]).not.toHaveProperty('programAssignment');
            expect(outcome.backup.programs).toEqual([program]);
        }
    });
});
