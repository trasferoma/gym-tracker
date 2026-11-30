import { describe, expect, it } from 'vitest';

import { planImport } from './backupImportPlan';
import { createDraftWorkout } from '@/domain/workoutFactory';
import { assignWorkoutToProgramDay } from '@/domain/programAssignment';
import type { TrainingProgram } from '@/domain/trainingProgram';
import type { Workout } from '@/domain/workout';
import type { BackupContent } from './backupFormat';

const EARLY = '2026-01-01T00:00:00.000Z';

function contentOf(workouts: readonly Workout[], programs: readonly TrainingProgram[] = []): BackupContent {
    return { programs, workouts };
}

function buildProgram(id: string, name: string, dayId: string, updatedAt = EARLY): TrainingProgram {
    const days = [{ id: dayId, name: 'Giorno A', position: 0 }];
    return { id, name, days, createdAt: EARLY, updatedAt };
}

function withUpdatedAt(workout: Workout, updatedAt: string): Workout {
    return { ...workout, updatedAt };
}

describe('planImport', () => {
    it('conta totale, nuovi, già presenti e più recenti del locale, senza scrivere nel database', () => {
        const localOnly = createDraftWorkout('2026-01-01');
        const sharedOlderInFile = withUpdatedAt(createDraftWorkout('2026-01-02'), '2026-01-02T00:00:00.000Z');
        const sharedNewerInFile = withUpdatedAt(createDraftWorkout('2026-01-03'), '2026-01-05T00:00:00.000Z');
        const localWorkouts = [
            localOnly,
            withUpdatedAt({ ...sharedOlderInFile }, '2026-01-02T00:00:00.000Z'),
            withUpdatedAt({ ...sharedNewerInFile }, '2026-01-03T00:00:00.000Z')
        ];
        const newFromFile = createDraftWorkout('2026-01-10');
        const fileWorkouts = [sharedOlderInFile, sharedNewerInFile, newFromFile];

        const plan = planImport(contentOf(fileWorkouts), contentOf(localWorkouts));

        expect(plan.summary).toEqual({
            totalInFile: 3,
            programsInFile: 0,
            newCount: 1,
            alreadyPresentCount: 2,
            newerThanLocalCount: 1
        });
    });

    it('unisce per id conservando il workout con updatedAt più recente, sostituendo il record intero', () => {
        const staleLocal: Workout = {
            ...createDraftWorkout('2026-01-01'),
            notes: 'nota locale superata',
            updatedAt: '2026-01-01T00:00:00.000Z'
        };
        const freshFromFile: Workout = {
            ...staleLocal,
            notes: 'nota più recente dal file',
            updatedAt: '2026-01-05T00:00:00.000Z'
        };
        const localOnly = createDraftWorkout('2026-02-01');

        const plan = planImport(contentOf([freshFromFile]), contentOf([staleLocal, localOnly]));

        const merged = plan.mergedWorkouts.find((workout) => workout.id === staleLocal.id);
        expect(merged).toEqual(freshFromFile);
        expect(plan.mergedWorkouts).toHaveLength(2);
    });

    it('conserva il workout locale quando è più recente di quello nel file', () => {
        const freshLocal: Workout = {
            ...createDraftWorkout('2026-01-01'),
            notes: 'nota locale più recente',
            updatedAt: '2026-01-10T00:00:00.000Z'
        };
        const staleFromFile: Workout = {
            ...freshLocal,
            notes: 'nota superata dal file',
            updatedAt: '2026-01-01T00:00:00.000Z'
        };

        const plan = planImport(contentOf([staleFromFile]), contentOf([freshLocal]));

        expect(plan.mergedWorkouts).toEqual([freshLocal]);
    });
});

describe('planImport: programmi', () => {
    it('conta i programmi del file nel riepilogo', () => {
        const programs = [buildProgram('p1', 'Uno', 'd1'), buildProgram('p2', 'Due', 'd2')];

        const plan = planImport(contentOf([], programs), contentOf([]));

        expect(plan.summary.programsInFile).toBe(2);
        expect(plan.mergedPrograms).toEqual(programs);
    });

    it('unisce i programmi per id: vince l updatedAt più recente', () => {
        const localOlder = buildProgram('p1', 'Locale', 'd1', '2026-01-01T00:00:00.000Z');
        const fileNewer = buildProgram('p1', 'Dal file', 'd1', '2026-01-05T00:00:00.000Z');
        const localNewer = buildProgram('p2', 'Locale nuovo', 'd2', '2026-01-09T00:00:00.000Z');
        const fileOlder = buildProgram('p2', 'File vecchio', 'd2', '2026-01-02T00:00:00.000Z');

        const plan = planImport(contentOf([], [fileNewer, fileOlder]), contentOf([], [localOlder, localNewer]));

        expect(plan.mergedPrograms).toEqual([fileNewer, localNewer]);
    });

    it('a parità di updatedAt vince il programma locale', () => {
        const local = buildProgram('p1', 'Locale', 'd1');
        const fromFile = buildProgram('p1', 'Dal file', 'd1');

        const plan = planImport(contentOf([], [fromFile]), contentOf([], [local]));

        expect(plan.mergedPrograms[0]).toBe(local);
        expect(plan.mergedPrograms).toHaveLength(1);
    });

    it('non fonde per nome: due programmi Prova con id diversi restano distinti con le loro associazioni', () => {
        const localProgram = buildProgram('p-local', 'Prova', 'd-local');
        const fileProgram = buildProgram('p-file', 'Prova', 'd-file');
        const localWorkout = assignWorkoutToProgramDay(createDraftWorkout('2026-01-01'), localProgram, 'd-local');
        const fileWorkout = assignWorkoutToProgramDay(createDraftWorkout('2026-01-02'), fileProgram, 'd-file');

        const plan = planImport(contentOf([fileWorkout], [fileProgram]), contentOf([localWorkout], [localProgram]));

        expect(plan.mergedPrograms).toEqual([localProgram, fileProgram]);
        expect(plan.mergedWorkouts).toEqual([localWorkout, fileWorkout]);
    });

    it('toglie l associazione degli allenamenti il cui programma o giornata mancano dopo l unione', () => {
        const program = buildProgram('p1', 'Prova', 'd1');
        const assigned = assignWorkoutToProgramDay(createDraftWorkout('2026-01-01'), program, 'd1');
        const danglingProgram = {
            ...createDraftWorkout('2026-01-02'),
            programAssignment: { programId: 'assente', dayId: 'd1' }
        };
        const danglingDay = {
            ...createDraftWorkout('2026-01-03'),
            programAssignment: { programId: 'p1', dayId: 'assente' }
        };

        const plan = planImport(contentOf([assigned, danglingProgram, danglingDay], [program]), contentOf([]));

        expect(plan.mergedWorkouts[0]).toBe(assigned);
        expect(plan.mergedWorkouts[1]).not.toHaveProperty('programAssignment');
        expect(plan.mergedWorkouts[2]).not.toHaveProperty('programAssignment');
        expect(plan.mergedWorkouts[1]!.updatedAt).toBe(danglingProgram.updatedAt);
        expect(plan.mergedWorkouts[2]!.updatedAt).toBe(danglingDay.updatedAt);
    });

    it('conserva l associazione dell allenamento locale che il file non tocca', () => {
        const program = buildProgram('p1', 'Prova', 'd1');
        const localAssigned = assignWorkoutToProgramDay(createDraftWorkout('2026-01-01'), program, 'd1');

        const plan = planImport(contentOf([]), contentOf([localAssigned], [program]));

        expect(plan.mergedWorkouts).toEqual([localAssigned]);
    });
});
