import { afterEach, describe, expect, it, vi } from 'vitest';

import { gymTrackerDatabase } from './gymTrackerDatabase';
import { readLastBackupDate, writeLastBackupDate } from './appMetaStore';
import { listAllPrograms, saveProgram } from './programRepository';
import {
    deleteWorkout,
    findWorkoutById,
    listAllWorkouts,
    replaceAllTrainingData,
    resetAllLocalData,
    saveTrainingData,
    saveWorkout
} from './workoutRepository';
import { wrapExercisesInSingleClusters } from '@/domain/exerciseClusters';
import { toLocalDate } from '@/domain/localDate';
import { assignWorkoutToProgramDay } from '@/domain/programAssignment';
import type { TrainingProgram } from '@/domain/trainingProgram';
import { createDraftWorkout, createExercise, createExerciseSet, createMuscleGroupWorkout } from '@/domain/workoutFactory';
import type { Workout } from '@/domain/workout';

const PROGRAM: TrainingProgram = {
    id: 'program-1',
    name: 'Prova',
    days: [{ id: 'day-1', name: 'Giorno A', position: 0 }],
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z'
};

const FAILURE = new Error('errore simulato a metà scrittura');

function buildNestedWorkout(workoutDate: string): Workout {
    const draft = createDraftWorkout(workoutDate);
    const exercise = { ...createExercise('Panca piana', 0), sets: [createExerciseSet(0, 6, 20), createExerciseSet(1, 6, 22)] };
    const group = {
        ...createMuscleGroupWorkout('Petto', 0),
        clusters: wrapExercisesInSingleClusters([exercise])
    };
    return { ...draft, muscleGroups: [group] };
}

function buildAssignedWorkout(workoutDate: string): Workout {
    return assignWorkoutToProgramDay(buildNestedWorkout(workoutDate), PROGRAM, 'day-1');
}

afterEach(async () => {
    vi.restoreAllMocks();
    await gymTrackerDatabase.workouts.clear();
    await gymTrackerDatabase.programs.clear();
    await gymTrackerDatabase.appMeta.clear();
});

describe('findWorkoutById / saveWorkout', () => {
    it('mantiene le serie sotto l esercizio con le position contigue dopo un giro di salvataggio e rilettura', async () => {
        const workout = buildNestedWorkout('2026-01-15');

        await saveWorkout(workout);
        const reloaded = await findWorkoutById(workout.id);

        expect(reloaded).toEqual(workout);
        expect(reloaded?.muscleGroups[0]?.clusters[0]?.exercises[0]?.sets.map((set) => set.position)).toEqual([0, 1]);
        expect(reloaded?.muscleGroups[0]).not.toHaveProperty('sets');
    });

    it('restituisce undefined per un id inesistente', async () => {
        expect(await findWorkoutById('id-inesistente')).toBeUndefined();
    });
});

describe('deleteWorkout', () => {
    it('rimuove il workout dalla tabella', async () => {
        const workout = buildNestedWorkout('2026-01-15');
        await saveWorkout(workout);

        await deleteWorkout(workout.id);

        expect(await findWorkoutById(workout.id)).toBeUndefined();
    });
});

describe('saveTrainingData', () => {
    it('scrive programmi e allenamenti così come arrivano, associazioni comprese', async () => {
        const assigned = buildAssignedWorkout('2026-01-15');
        const unassigned = buildNestedWorkout('2026-01-16');

        await saveTrainingData([PROGRAM], [assigned, unassigned]);

        const reloadedAssigned = await findWorkoutById(assigned.id);
        const reloadedUnassigned = await findWorkoutById(unassigned.id);
        expect(await listAllPrograms()).toEqual([PROGRAM]);
        expect(reloadedAssigned).toEqual(assigned);
        expect(reloadedAssigned?.programAssignment).toEqual({ programId: 'program-1', dayId: 'day-1' });
        expect(reloadedUnassigned).not.toHaveProperty('programAssignment');
    });

    it('non scrive i programmi se la scrittura degli allenamenti fallisce', async () => {
        vi.spyOn(gymTrackerDatabase.workouts, 'bulkPut').mockRejectedValueOnce(FAILURE);

        await expect(saveTrainingData([PROGRAM], [buildAssignedWorkout('2026-01-15')])).rejects.toThrow();

        expect(await listAllPrograms()).toEqual([]);
        expect(await listAllWorkouts()).toEqual([]);
    });

    it('non scrive gli allenamenti se la scrittura dei programmi fallisce', async () => {
        vi.spyOn(gymTrackerDatabase.programs, 'bulkPut').mockRejectedValueOnce(FAILURE);

        await expect(saveTrainingData([PROGRAM], [buildAssignedWorkout('2026-01-15')])).rejects.toThrow();

        expect(await listAllPrograms()).toEqual([]);
        expect(await listAllWorkouts()).toEqual([]);
    });
});

describe('replaceAllTrainingData', () => {
    it('sostituisce programmi e allenamenti in una sola transazione conservando le associazioni', async () => {
        await saveProgram({ ...PROGRAM, id: 'program-old' });
        await saveWorkout(buildNestedWorkout('2026-01-01'));

        const replacement = buildAssignedWorkout('2026-02-01');
        await replaceAllTrainingData([PROGRAM], [replacement]);

        const stored = await listAllWorkouts();
        expect(await listAllPrograms()).toEqual([PROGRAM]);
        expect(stored).toEqual([replacement]);
        expect(stored[0]?.programAssignment).toEqual({ programId: 'program-1', dayId: 'day-1' });
    });

    it('lascia intatti programmi e allenamenti preesistenti se la sostituzione fallisce a metà', async () => {
        const existing = buildAssignedWorkout('2026-01-01');
        await saveProgram(PROGRAM);
        await saveWorkout(existing);
        vi.spyOn(gymTrackerDatabase.workouts, 'bulkPut').mockRejectedValueOnce(FAILURE);

        await expect(replaceAllTrainingData([], [buildNestedWorkout('2026-03-01')])).rejects.toThrow();

        expect(await listAllPrograms()).toEqual([PROGRAM]);
        expect(await listAllWorkouts()).toEqual([existing]);
    });

    it('lascia intatti i dati preesistenti se a fallire è la scrittura dei programmi', async () => {
        const existing = buildAssignedWorkout('2026-01-01');
        await saveProgram(PROGRAM);
        await saveWorkout(existing);
        vi.spyOn(gymTrackerDatabase.programs, 'bulkPut').mockRejectedValueOnce(FAILURE);

        await expect(replaceAllTrainingData([], [])).rejects.toThrow();

        expect(await listAllPrograms()).toEqual([PROGRAM]);
        expect(await listAllWorkouts()).toEqual([existing]);
    });
});

describe('resetAllLocalData', () => {
    it('svuota allenamenti, programmi e data dell ultimo backup in una sola transazione', async () => {
        await saveWorkout(buildAssignedWorkout('2026-01-01'));
        await saveProgram(PROGRAM);
        await writeLastBackupDate('2026-01-10');

        await resetAllLocalData();

        expect(await listAllWorkouts()).toEqual([]);
        expect(await listAllPrograms()).toEqual([]);
        expect(await readLastBackupDate()).toBeUndefined();
    });

    it('lascia intatti allenamenti, programmi e data di backup se il reset fallisce a metà', async () => {
        const workout = buildAssignedWorkout('2026-01-01');
        await saveProgram(PROGRAM);
        await saveWorkout(workout);
        await writeLastBackupDate('2026-01-10');
        vi.spyOn(gymTrackerDatabase.appMeta, 'delete').mockRejectedValueOnce(FAILURE);

        await expect(resetAllLocalData()).rejects.toThrow();

        expect(await listAllWorkouts()).toEqual([workout]);
        expect(await listAllPrograms()).toEqual([PROGRAM]);
        expect(await readLastBackupDate()).toBe('2026-01-10');
    });
});

describe('data locale attraverso salvataggio e rilettura', () => {
    it('non sposta workoutDate quando viene salvato e riletto a un ora limite in un fuso diverso da UTC', async () => {
        vi.stubEnv('TZ', 'Pacific/Honolulu');
        const lateEveningLocal = new Date(2026, 0, 15, 23, 30);
        const workoutDate = toLocalDate(lateEveningLocal);
        const workout = buildNestedWorkout(workoutDate);

        await saveWorkout(workout);
        const reloaded = await findWorkoutById(workout.id);

        expect(reloaded?.workoutDate).toBe('2026-01-15');
        vi.unstubAllEnvs();
    });
});
