import { afterEach, describe, expect, it, vi } from 'vitest';

import { gymTrackerDatabase } from './gymTrackerDatabase';
import {
    deleteProgramKeepingWorkouts,
    findProgramById,
    listAllPrograms,
    removeProgramDayKeepingWorkouts,
    saveProgram
} from './programRepository';
import { listAllWorkouts, saveWorkout } from './workoutRepository';
import { assignWorkoutToProgramDay } from '@/domain/programAssignment';
import type { TrainingProgram } from '@/domain/trainingProgram';
import type { Workout } from '@/domain/workout';
import { createDraftWorkout } from '@/domain/workoutFactory';

const DETACHED_AT = '2026-03-01T09:00:00.000Z';
const FAILURE = new Error('errore simulato a metà scrittura');

function buildProgram(id: string, dayIds: readonly string[]): TrainingProgram {
    return {
        id,
        name: `Programma ${id}`,
        days: dayIds.map((dayId, position) => ({ id: dayId, name: `Giorno ${dayId}`, position })),
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-01T10:00:00.000Z'
    };
}

function buildAssignedWorkout(workoutDate: string, program: TrainingProgram, dayId: string): Workout {
    return assignWorkoutToProgramDay(createDraftWorkout(workoutDate), program, dayId);
}

afterEach(async () => {
    vi.restoreAllMocks();
    await gymTrackerDatabase.workouts.clear();
    await gymTrackerDatabase.programs.clear();
});

describe('saveProgram / findProgramById / listAllPrograms', () => {
    it('salva e rilegge un programma intero con le sue giornate', async () => {
        const program = buildProgram('p1', ['d1', 'd2']);

        await saveProgram(program);

        expect(await findProgramById('p1')).toEqual(program);
        expect(await listAllPrograms()).toEqual([program]);
    });

    it('restituisce undefined per un id inesistente e un elenco vuoto senza programmi', async () => {
        expect(await findProgramById('assente')).toBeUndefined();
        expect(await listAllPrograms()).toEqual([]);
    });

    it('sostituisce il programma con lo stesso id', async () => {
        await saveProgram(buildProgram('p1', ['d1']));
        const renamed = { ...buildProgram('p1', ['d1']), name: 'Rinominato' };

        await saveProgram(renamed);

        expect(await listAllPrograms()).toEqual([renamed]);
    });
});

describe('deleteProgramKeepingWorkouts', () => {
    it('elimina il programma e dissocia tutti i suoi allenamenti aggiornando updatedAt', async () => {
        const program = buildProgram('p1', ['d1', 'd2']);
        const firstDay = buildAssignedWorkout('2026-01-10', program, 'd1');
        const secondDay = buildAssignedWorkout('2026-01-12', program, 'd2');
        await saveProgram(program);
        await saveWorkout(firstDay);
        await saveWorkout(secondDay);

        await deleteProgramKeepingWorkouts('p1', DETACHED_AT);

        const workouts = await listAllWorkouts();
        expect(await findProgramById('p1')).toBeUndefined();
        expect(workouts).toHaveLength(2);
        workouts.forEach((workout) => {
            expect(workout).not.toHaveProperty('programAssignment');
            expect(workout.updatedAt).toBe(DETACHED_AT);
        });
        expect(workouts.map((workout) => workout.id).sort()).toEqual([firstDay.id, secondDay.id].sort());
    });

    it('non tocca gli allenamenti di altri programmi né quelli non associati', async () => {
        const target = buildProgram('p1', ['d1']);
        const other = buildProgram('p2', ['d9']);
        const ofOther = buildAssignedWorkout('2026-01-10', other, 'd9');
        const unassigned = createDraftWorkout('2026-01-11');
        await saveProgram(target);
        await saveProgram(other);
        await saveWorkout(ofOther);
        await saveWorkout(unassigned);

        await deleteProgramKeepingWorkouts('p1', DETACHED_AT);

        expect(await findProgramById('p2')).toEqual(other);
        expect(await gymTrackerDatabase.workouts.get(ofOther.id)).toEqual(ofOther);
        expect(await gymTrackerDatabase.workouts.get(unassigned.id)).toEqual(unassigned);
    });

    it('con un programma inesistente non ha effetto e non fallisce', async () => {
        const program = buildProgram('p1', ['d1']);
        const assigned = buildAssignedWorkout('2026-01-10', program, 'd1');
        await saveProgram(program);
        await saveWorkout(assigned);

        await expect(deleteProgramKeepingWorkouts('assente', DETACHED_AT)).resolves.toBeUndefined();

        expect(await listAllPrograms()).toEqual([program]);
        expect(await listAllWorkouts()).toEqual([assigned]);
    });

    it('lascia intatti programma e allenamenti se la riscrittura degli allenamenti fallisce', async () => {
        const program = buildProgram('p1', ['d1']);
        const assigned = buildAssignedWorkout('2026-01-10', program, 'd1');
        await saveProgram(program);
        await saveWorkout(assigned);
        vi.spyOn(gymTrackerDatabase.workouts, 'bulkPut').mockRejectedValueOnce(FAILURE);

        await expect(deleteProgramKeepingWorkouts('p1', DETACHED_AT)).rejects.toThrow();

        expect(await listAllPrograms()).toEqual([program]);
        expect(await listAllWorkouts()).toEqual([assigned]);
    });
});

describe('removeProgramDayKeepingWorkouts', () => {
    it('salva il programma senza la giornata e dissocia solo gli allenamenti di quella giornata', async () => {
        const program = buildProgram('p1', ['d1', 'd2']);
        const onRemovedDay = buildAssignedWorkout('2026-01-10', program, 'd1');
        const onKeptDay = buildAssignedWorkout('2026-01-11', program, 'd2');
        const unassigned = createDraftWorkout('2026-01-12');
        await saveProgram(program);
        await saveWorkout(onRemovedDay);
        await saveWorkout(onKeptDay);
        await saveWorkout(unassigned);
        const keptDay = { id: 'd2', name: 'Giorno d2', position: 0 };
        const programWithoutDay = { ...program, days: [keptDay], updatedAt: DETACHED_AT };

        await removeProgramDayKeepingWorkouts(programWithoutDay, 'd1', DETACHED_AT);

        expect(await findProgramById('p1')).toEqual(programWithoutDay);
        const detached = await gymTrackerDatabase.workouts.get(onRemovedDay.id);
        expect(detached).not.toHaveProperty('programAssignment');
        expect(detached?.updatedAt).toBe(DETACHED_AT);
        expect(await gymTrackerDatabase.workouts.get(onKeptDay.id)).toEqual(onKeptDay);
        expect(await gymTrackerDatabase.workouts.get(unassigned.id)).toEqual(unassigned);
    });

    it('non dissocia gli allenamenti con lo stesso id di giornata ma di un altro programma', async () => {
        const program = buildProgram('p1', ['d1']);
        const other = buildProgram('p2', ['d1']);
        const ofOther = buildAssignedWorkout('2026-01-10', other, 'd1');
        await saveProgram(program);
        await saveProgram(other);
        await saveWorkout(ofOther);

        await removeProgramDayKeepingWorkouts({ ...program, days: [] }, 'd1', DETACHED_AT);

        expect(await gymTrackerDatabase.workouts.get(ofOther.id)).toEqual(ofOther);
    });

    it('rifiuta con un errore prima di scrivere se la giornata è ancora nel programma', async () => {
        const program = buildProgram('p1', ['d1', 'd2']);
        const assigned = buildAssignedWorkout('2026-01-10', program, 'd1');
        await saveProgram(program);
        await saveWorkout(assigned);
        const changed = { ...program, name: 'Cambiato' };

        await expect(removeProgramDayKeepingWorkouts(changed, 'd1', DETACHED_AT)).rejects.toThrow(Error);

        expect(await listAllPrograms()).toEqual([program]);
        expect(await listAllWorkouts()).toEqual([assigned]);
    });

    it('lascia intatti programma e allenamenti se la dissociazione fallisce a metà', async () => {
        const program = buildProgram('p1', ['d1', 'd2']);
        const assigned = buildAssignedWorkout('2026-01-10', program, 'd1');
        await saveProgram(program);
        await saveWorkout(assigned);
        vi.spyOn(gymTrackerDatabase.workouts, 'bulkPut').mockRejectedValueOnce(FAILURE);
        const keptDay = { id: 'd2', name: 'Giorno d2', position: 0 };
        const programWithoutDay = { ...program, days: [keptDay] };

        await expect(removeProgramDayKeepingWorkouts(programWithoutDay, 'd1', DETACHED_AT)).rejects.toThrow();

        expect(await listAllPrograms()).toEqual([program]);
        expect(await listAllWorkouts()).toEqual([assigned]);
    });
});
