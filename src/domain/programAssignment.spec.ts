import { describe, expect, it } from 'vitest';

import {
    assignWorkoutToProgramDay,
    countWorkoutsByProgramDay,
    createWorkoutFromProgramDay,
    dropDanglingProgramAssignments,
    findLatestCompletedWorkoutOfDay,
    isAssignedToProgram,
    isAssignedToProgramDay,
    resolveProgramAssignment,
    withoutProgramAssignment
} from './programAssignment';
import type { TrainingProgram } from './trainingProgram';
import type { Workout } from './workout';
import { wrapExercisesInSingleClusters } from './exerciseClusters';
import { createDraftWorkout, createExercise, createExerciseSet, createMuscleGroupWorkout } from './workoutFactory';

const PROGRAM_ID = 'program-1';
const DAY_A_ID = 'day-a';
const DAY_B_ID = 'day-b';

function buildProgram(overrides: Partial<TrainingProgram> = {}): TrainingProgram {
    return {
        id: PROGRAM_ID,
        name: 'Prova',
        days: [
            { id: DAY_A_ID, name: 'Giorno A', position: 0 },
            { id: DAY_B_ID, name: 'Giorno B', position: 1 }
        ],
        createdAt: '2026-01-01T08:00:00.000Z',
        updatedAt: '2026-01-01T08:00:00.000Z',
        ...overrides
    };
}

function buildWorkout(overrides: Partial<Workout> = {}): Workout {
    return {
        id: 'workout-1',
        workoutDate: '2026-02-01',
        status: 'completed',
        notes: '',
        muscleGroups: [],
        createdAt: '2026-02-01T10:00:00.000Z',
        updatedAt: '2026-02-01T11:00:00.000Z',
        ...overrides
    };
}

function buildAssignedWorkout(id: string, overrides: Partial<Workout> = {}, dayId: string = DAY_A_ID): Workout {
    return buildWorkout({ id, programAssignment: { programId: PROGRAM_ID, dayId }, ...overrides });
}

function buildBenchPressWorkout(weight: number): Workout {
    const sets = [0, 1, 2, 3].map((position) => createExerciseSet(position, 8, weight));
    const exercise = { ...createExercise('Panca piana', 0), sets };
    const group = { ...createMuscleGroupWorkout('Petto', 0), clusters: wrapExercisesInSingleClusters([exercise]) };
    return {
        ...createDraftWorkout('2026-03-01'),
        status: 'completed',
        muscleGroups: [group],
        programAssignment: { programId: PROGRAM_ID, dayId: DAY_A_ID }
    };
}

function firstExerciseWeights(workout: Workout): number[] {
    return workout.muscleGroups[0]!.clusters[0]!.exercises[0]!.sets.map((set) => set.weight);
}

describe('assignWorkoutToProgramDay', () => {
    it('associa una bozza senza cambiare altri campi', () => {
        const draft = buildWorkout({ status: 'draft', notes: 'Note' });

        const assigned = assignWorkoutToProgramDay(draft, buildProgram(), DAY_A_ID);

        expect(assigned).toEqual({ ...draft, programAssignment: { programId: PROGRAM_ID, dayId: DAY_A_ID } });
        expect(assigned.updatedAt).toBe(draft.updatedAt);
    });

    it('associa un completato lasciandolo completato', () => {
        const completed = buildWorkout({ status: 'completed' });

        const assigned = assignWorkoutToProgramDay(completed, buildProgram(), DAY_B_ID);

        expect(assigned.status).toBe('completed');
        expect(assigned.programAssignment).toEqual({ programId: PROGRAM_ID, dayId: DAY_B_ID });
    });

    it('sostituisce un\'associazione precedente', () => {
        const assigned = buildAssignedWorkout('w', {}, DAY_A_ID);

        const reassigned = assignWorkoutToProgramDay(assigned, buildProgram(), DAY_B_ID);

        expect(reassigned.programAssignment).toEqual({ programId: PROGRAM_ID, dayId: DAY_B_ID });
    });

    it('lancia un errore se la giornata non appartiene al programma', () => {
        expect(() => assignWorkoutToProgramDay(buildWorkout(), buildProgram(), 'day-estranea')).toThrow(Error);
    });

    it('lancia un errore con il programma precedente alla creazione della giornata e riesce con quello che la contiene', () => {
        const programBefore = buildProgram({ days: [{ id: DAY_A_ID, name: 'Giorno A', position: 0 }] });
        const programAfter = buildProgram();

        expect(() => assignWorkoutToProgramDay(buildWorkout(), programBefore, DAY_B_ID)).toThrow(Error);
        expect(assignWorkoutToProgramDay(buildWorkout(), programAfter, DAY_B_ID).programAssignment)
            .toEqual({ programId: PROGRAM_ID, dayId: DAY_B_ID });
    });
});

describe('withoutProgramAssignment', () => {
    it('toglie la chiave programAssignment', () => {
        const result = withoutProgramAssignment(buildAssignedWorkout('w'));

        expect(result).not.toHaveProperty('programAssignment');
    });

    it('su un allenamento non associato restituisce un oggetto equivalente', () => {
        const workout = buildWorkout();

        expect(withoutProgramAssignment(workout)).toEqual(workout);
    });
});

describe('isAssignedToProgram e isAssignedToProgramDay', () => {
    it('riconoscono programma e coppia esatta', () => {
        const workout = buildAssignedWorkout('w', {}, DAY_A_ID);

        expect(isAssignedToProgram(workout, PROGRAM_ID)).toBe(true);
        expect(isAssignedToProgram(workout, 'altro')).toBe(false);
        expect(isAssignedToProgramDay(workout, { programId: PROGRAM_ID, dayId: DAY_A_ID })).toBe(true);
        expect(isAssignedToProgramDay(workout, { programId: PROGRAM_ID, dayId: DAY_B_ID })).toBe(false);
        expect(isAssignedToProgramDay(workout, { programId: 'altro', dayId: DAY_A_ID })).toBe(false);
    });

    it('non riconoscono un allenamento non associato', () => {
        const workout = buildWorkout();

        expect(isAssignedToProgram(workout, PROGRAM_ID)).toBe(false);
        expect(isAssignedToProgramDay(workout, { programId: PROGRAM_ID, dayId: DAY_A_ID })).toBe(false);
    });
});

describe('resolveProgramAssignment', () => {
    it('restituisce undefined per un allenamento non associato', () => {
        expect(resolveProgramAssignment(buildWorkout(), [buildProgram()])).toBeUndefined();
    });

    it('restituisce undefined se il programma non esiste', () => {
        expect(resolveProgramAssignment(buildAssignedWorkout('w'), [])).toBeUndefined();
    });

    it('restituisce undefined se la giornata non esiste nel programma', () => {
        const program = buildProgram({ days: [{ id: DAY_B_ID, name: 'Giorno B', position: 0 }] });

        expect(resolveProgramAssignment(buildAssignedWorkout('w', {}, DAY_A_ID), [program])).toBeUndefined();
    });

    it('rinominando programma e giornata restituisce i nomi nuovi senza toccare l\'allenamento', () => {
        const workout = buildAssignedWorkout('w', {}, DAY_A_ID);
        const renamed = buildProgram({
            name: 'Forza',
            days: [{ id: DAY_A_ID, name: 'Spinta', position: 0 }, { id: DAY_B_ID, name: 'Giorno B', position: 1 }]
        });

        const resolved = resolveProgramAssignment(workout, [renamed]);

        expect(resolved?.program.name).toBe('Forza');
        expect(resolved?.day.name).toBe('Spinta');
        expect(workout.programAssignment).toEqual({ programId: PROGRAM_ID, dayId: DAY_A_ID });
    });
});

describe('countWorkoutsByProgramDay', () => {
    it('ha una chiave per ogni giornata, anche a zero', () => {
        const counts = countWorkoutsByProgramDay([], buildProgram());

        expect([...counts.entries()]).toEqual([[DAY_A_ID, 0], [DAY_B_ID, 0]]);
    });

    it('conta bozze e completati della giornata e nessun altro', () => {
        const workouts = [
            buildAssignedWorkout('w1', { status: 'draft' }, DAY_A_ID),
            buildAssignedWorkout('w2', { status: 'completed' }, DAY_A_ID),
            buildAssignedWorkout('w3', {}, DAY_B_ID),
            buildWorkout({ id: 'w4', programAssignment: { programId: 'altro', dayId: DAY_A_ID } }),
            buildWorkout({ id: 'w5' })
        ];

        const counts = countWorkoutsByProgramDay(workouts, buildProgram());

        expect(counts.get(DAY_A_ID)).toBe(2);
        expect(counts.get(DAY_B_ID)).toBe(1);
        expect(counts.size).toBe(2);
    });
});

describe('findLatestCompletedWorkoutOfDay', () => {
    const assignment = { programId: PROGRAM_ID, dayId: DAY_A_ID };

    it('con lista vuota restituisce undefined', () => {
        expect(findLatestCompletedWorkoutOfDay([], assignment)).toBeUndefined();
    });

    it('sceglie il completato con workoutDate più recente', () => {
        const older = buildAssignedWorkout('old', { workoutDate: '2026-02-01' });
        const newer = buildAssignedWorkout('new', { workoutDate: '2026-02-08' });

        expect(findLatestCompletedWorkoutOfDay([newer, older], assignment)?.id).toBe('new');
    });

    it('ignora una bozza più recente', () => {
        const completed = buildAssignedWorkout('completed', { workoutDate: '2026-02-01' });
        const draft = buildAssignedWorkout('draft', { workoutDate: '2026-03-01', status: 'draft' });

        expect(findLatestCompletedWorkoutOfDay([completed, draft], assignment)?.id).toBe('completed');
    });

    it('a parità di data vince il createdAt più recente', () => {
        const first = buildAssignedWorkout('first', { createdAt: '2026-02-01T08:00:00.000Z' });
        const second = buildAssignedWorkout('second', { createdAt: '2026-02-01T18:00:00.000Z' });

        expect(findLatestCompletedWorkoutOfDay([second, first], assignment)?.id).toBe('second');
        expect(findLatestCompletedWorkoutOfDay([first, second], assignment)?.id).toBe('second');
    });

    it('ignora altre giornate, altri programmi e allenamenti non associati', () => {
        const otherDay = buildAssignedWorkout('otherDay', { workoutDate: '2026-05-01' }, DAY_B_ID);
        const otherProgram = buildWorkout({
            id: 'otherProgram',
            workoutDate: '2026-05-01',
            programAssignment: { programId: 'altro', dayId: DAY_A_ID }
        });
        const unassigned = buildWorkout({ id: 'unassigned', workoutDate: '2026-05-01' });
        const target = buildAssignedWorkout('target', { workoutDate: '2026-01-01' });

        expect(findLatestCompletedWorkoutOfDay([otherDay, otherProgram, unassigned, target], assignment)?.id)
            .toBe('target');
    });

    it('non considera updatedAt', () => {
        const staleButUpdated = buildAssignedWorkout('a', { workoutDate: '2026-02-01', updatedAt: '2026-09-01T00:00:00.000Z' });
        const recent = buildAssignedWorkout('b', { workoutDate: '2026-02-08', updatedAt: '2026-02-08T00:00:00.000Z' });

        expect(findLatestCompletedWorkoutOfDay([staleButUpdated, recent], assignment)?.id).toBe('b');
    });

    it('senza completati restituisce undefined', () => {
        const draft = buildAssignedWorkout('draft', { status: 'draft' });

        expect(findLatestCompletedWorkoutOfDay([draft], assignment)).toBeUndefined();
    });
});

describe('createWorkoutFromProgramDay', () => {
    it('senza base crea una bozza vuota associata', () => {
        const created = createWorkoutFromProgramDay([], buildProgram(), DAY_A_ID, '2026-04-01');

        expect(created.status).toBe('draft');
        expect(created.workoutDate).toBe('2026-04-01');
        expect(created.muscleGroups).toEqual([]);
        expect(created.programAssignment).toEqual({ programId: PROGRAM_ID, dayId: DAY_A_ID });
    });

    it('con base copia la struttura con id nuovi, stato draft, data scelta e associazione ereditata', () => {
        const base = buildBenchPressWorkout(10);

        const created = createWorkoutFromProgramDay([base], buildProgram(), DAY_A_ID, '2026-04-01');

        expect(created.id).not.toBe(base.id);
        expect(created.status).toBe('draft');
        expect(created.workoutDate).toBe('2026-04-01');
        expect(created.muscleGroups[0]!.id).not.toBe(base.muscleGroups[0]!.id);
        expect(firstExerciseWeights(created)).toEqual([10, 10, 10, 10]);
        expect(created.programAssignment).toEqual({ programId: PROGRAM_ID, dayId: DAY_A_ID });
    });

    it('con base riporta i marcatori delle serie e lascia assente la chiave dove non ci sono', () => {
        const base = buildBenchPressWorkout(10);
        const baseExercise = base.muscleGroups[0]!.clusters[0]!.exercises[0]!;
        const issues = ['warning', 'critical', 'progress'] as const;
        const setsWithIssues = baseExercise.sets.map((set, index) => {
            const issue = issues[index];
            return issue === undefined ? set : { ...set, issue };
        });
        const baseWithIssues: Workout = {
            ...base,
            muscleGroups: [{
                ...base.muscleGroups[0]!,
                clusters: wrapExercisesInSingleClusters([{ ...baseExercise, sets: setsWithIssues }])
            }]
        };

        const created = createWorkoutFromProgramDay([baseWithIssues], buildProgram(), DAY_A_ID, '2026-04-01');

        const copiedSets = created.muscleGroups[0]!.clusters[0]!.exercises[0]!.sets;
        expect(copiedSets.map((set) => set.issue)).toEqual(['warning', 'critical', 'progress', undefined]);
        expect('issue' in copiedSets[3]!).toBe(false);
    });

    it('lancia un errore se la giornata non appartiene al programma', () => {
        expect(() => createWorkoutFromProgramDay([], buildProgram(), 'day-estranea', '2026-04-01')).toThrow(Error);
    });

    it('scenario Panca piana 4x8: 10 kg, poi 12 kg, la volta dopo parte da 12 kg', () => {
        const program = buildProgram();
        const firstCompleted = buildBenchPressWorkout(10);

        const secondDraft = createWorkoutFromProgramDay([firstCompleted], program, DAY_A_ID, '2026-03-08');
        expect(firstExerciseWeights(secondDraft)).toEqual([10, 10, 10, 10]);

        const secondCompleted: Workout = {
            ...secondDraft,
            status: 'completed',
            muscleGroups: buildBenchPressWorkout(12).muscleGroups
        };
        const thirdDraft = createWorkoutFromProgramDay([firstCompleted, secondCompleted], program, DAY_A_ID, '2026-03-15');

        expect(firstExerciseWeights(thirdDraft)).toEqual([12, 12, 12, 12]);
    });
});

describe('dropDanglingProgramAssignments', () => {
    it('toglie l\'associazione dove il programma manca, senza toccare updatedAt', () => {
        const dangling = buildWorkout({ id: 'd', programAssignment: { programId: 'sparito', dayId: DAY_A_ID } });

        const [result] = dropDanglingProgramAssignments([dangling], [buildProgram()]);

        expect(result).not.toHaveProperty('programAssignment');
        expect(result!.updatedAt).toBe(dangling.updatedAt);
    });

    it('toglie l\'associazione dove la giornata manca dal programma', () => {
        const program = buildProgram({ days: [{ id: DAY_B_ID, name: 'Giorno B', position: 0 }] });
        const dangling = buildAssignedWorkout('d', {}, DAY_A_ID);

        const [result] = dropDanglingProgramAssignments([dangling], [program]);

        expect(result).not.toHaveProperty('programAssignment');
        expect(result!.updatedAt).toBe(dangling.updatedAt);
    });

    it('conserva ordine e lunghezza e restituisce con la stessa referenza gli allenamenti non toccati', () => {
        const valid = buildAssignedWorkout('valid', {}, DAY_A_ID);
        const unassigned = buildWorkout({ id: 'unassigned' });
        const dangling = buildWorkout({ id: 'dangling', programAssignment: { programId: 'sparito', dayId: DAY_A_ID } });

        const result = dropDanglingProgramAssignments([valid, dangling, unassigned], [buildProgram()]);

        expect(result.map((workout) => workout.id)).toEqual(['valid', 'dangling', 'unassigned']);
        expect(result[0]).toBe(valid);
        expect(result[2]).toBe(unassigned);
    });
});
