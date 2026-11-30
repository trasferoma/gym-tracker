import { afterEach, describe, expect, it } from 'vitest';

import { useTrainingPrograms } from './useTrainingPrograms';
import { gymTrackerDatabase } from '@/persistence/gymTrackerDatabase';
import { findProgramById, listAllPrograms, saveProgram } from '@/persistence/programRepository';
import { listAllWorkouts, saveWorkout } from '@/persistence/workoutRepository';
import { createDraftWorkout } from '@/domain/workoutFactory';
import type { TrainingProgram } from '@/domain/trainingProgram';
import type { Workout } from '@/domain/workout';

afterEach(async () => {
    await gymTrackerDatabase.programs.clear();
    await gymTrackerDatabase.workouts.clear();
});

const OLD_INSTANT = '2026-01-01T00:00:00.000Z';

function workoutAssignedTo(program: TrainingProgram, dayId: string): Workout {
    return {
        ...createDraftWorkout('2026-02-01'),
        updatedAt: OLD_INSTANT,
        programAssignment: { programId: program.id, dayId }
    };
}

function workoutWithoutAssignment(): Workout {
    return { ...createDraftWorkout('2026-02-02'), updatedAt: OLD_INSTANT };
}

async function createProgramWithDays(dayNames: readonly string[]): Promise<TrainingProgram> {
    const programs = useTrainingPrograms();
    const created = await programs.createProgram('Forza');
    if (created === undefined) {
        throw new Error('Programma di prova non creato');
    }
    for (const dayName of dayNames) {
        await programs.addDay(created.id, dayName);
    }
    const stored = await findProgramById(created.id);
    if (stored === undefined) {
        throw new Error('Programma di prova non salvato');
    }
    const storedLongAgo = { ...stored, updatedAt: OLD_INSTANT };
    await saveProgram(storedLongAgo);
    return storedLongAgo;
}

function dayIdByName(program: TrainingProgram, dayName: string): string {
    const day = program.days.find((candidate) => candidate.name === dayName);
    if (day === undefined) {
        throw new Error(`Giornata di prova non trovata: ${dayName}`);
    }
    return day.id;
}

describe('elenco', () => {
    it('è vuoto prima del primo reload', async () => {
        await createProgramWithDays([]);
        const programs = useTrainingPrograms();

        expect(programs.programs.value).toEqual([]);
    });

    it('dopo il reload è ordinato alfabeticamente', async () => {
        const programs = useTrainingPrograms();
        await programs.createProgram('Zeta');
        await programs.createProgram('alfa');
        await programs.createProgram('Beta');
        const freshInstance = useTrainingPrograms();

        await freshInstance.reload();

        expect(freshInstance.programs.value.map((program) => program.name)).toEqual(['alfa', 'Beta', 'Zeta']);
    });

    it('non condivide lo stato fra istanze', async () => {
        const first = useTrainingPrograms();
        const second = useTrainingPrograms();

        await first.createProgram('Forza');

        expect(first.programs.value).toHaveLength(1);
        expect(second.programs.value).toEqual([]);
    });
});

describe('createProgram', () => {
    it('salva il programma, lo restituisce e lo trova già in elenco', async () => {
        const programs = useTrainingPrograms();

        const created = await programs.createProgram('  Forza  ');

        expect(created?.name).toBe('Forza');
        expect(programs.programs.value).toEqual([created]);
        expect(await listAllPrograms()).toEqual([created]);
        expect(programs.rejectionReason.value).toBeUndefined();
    });

    it('rifiuta un nome vuoto senza scrivere e ne espone il motivo', async () => {
        const programs = useTrainingPrograms();

        const created = await programs.createProgram('   ');

        expect(created).toBeUndefined();
        expect(programs.rejectionReason.value).toBe('Il nome del programma non può essere vuoto.');
        expect(await listAllPrograms()).toEqual([]);
    });

    it('rifiuta un nome già usato senza toccare il programma esistente', async () => {
        const programs = useTrainingPrograms();
        const existing = await programs.createProgram('Forza');

        const duplicate = await programs.createProgram('forza');

        expect(duplicate).toBeUndefined();
        expect(programs.rejectionReason.value).toBe('Esiste già un programma chiamato "forza".');
        expect(await listAllPrograms()).toEqual([existing]);
    });

    it('azzera il motivo di rifiuto alla prima operazione accettata', async () => {
        const programs = useTrainingPrograms();
        await programs.createProgram('');

        await programs.createProgram('Forza');

        expect(programs.rejectionReason.value).toBeUndefined();
    });
});

describe('renameProgram', () => {
    it('salva il nuovo nome, aggiorna updatedAt e non modifica gli allenamenti', async () => {
        const program = await createProgramWithDays(['Petto']);
        const workout = workoutAssignedTo(program, dayIdByName(program, 'Petto'));
        await saveWorkout(workout);
        const programs = useTrainingPrograms();

        await programs.renameProgram(program.id, 'Ipertrofia');

        const renamed = await findProgramById(program.id);
        expect(renamed?.name).toBe('Ipertrofia');
        expect(renamed?.updatedAt).not.toBe(program.updatedAt);
        expect(programs.programs.value).toEqual([renamed]);
        expect(await listAllWorkouts()).toEqual([workout]);
    });

    it('rifiuta un nome già usato da un altro programma senza scrivere', async () => {
        const programs = useTrainingPrograms();
        await programs.createProgram('Forza');
        const other = await programs.createProgram('Massa');
        if (other === undefined) {
            throw new Error('Programma di prova non creato');
        }
        const before = await listAllPrograms();

        await programs.renameProgram(other.id, 'FORZA');

        expect(programs.rejectionReason.value).toBe('Esiste già un programma chiamato "FORZA".');
        expect(await listAllPrograms()).toEqual(before);
    });

    it('rifiuta la promessa con Error se il programma non esiste', async () => {
        const programs = useTrainingPrograms();

        await expect(programs.renameProgram('inesistente', 'Nuovo')).rejects.toThrow(Error);
    });
});

describe('addDay', () => {
    it('a promessa risolta programs.value contiene il programma con la giornata restituita', async () => {
        const program = await createProgramWithDays([]);
        const programs = useTrainingPrograms();

        const day = await programs.addDay(program.id, 'Petto');

        const listedProgram = programs.programs.value.find((candidate) => candidate.id === program.id);
        expect(day).toBeDefined();
        expect(listedProgram?.days).toEqual([day]);
        expect(programs.rejectionReason.value).toBeUndefined();
    });

    it('rifiuta un nome già usato nel programma senza scrivere', async () => {
        const program = await createProgramWithDays(['Petto']);
        const programs = useTrainingPrograms();

        const day = await programs.addDay(program.id, 'petto');

        expect(day).toBeUndefined();
        expect(programs.rejectionReason.value).toBe('Il programma ha già una giornata chiamata "petto".');
        expect(await findProgramById(program.id)).toEqual(program);
    });

    it('rifiuta la promessa con Error se il programma non esiste', async () => {
        const programs = useTrainingPrograms();

        await expect(programs.addDay('inesistente', 'Petto')).rejects.toThrow(Error);
    });
});

describe('renameDay', () => {
    it('salva il nuovo nome della giornata senza modificare gli allenamenti', async () => {
        const program = await createProgramWithDays(['Petto', 'Gambe']);
        const chestDayId = dayIdByName(program, 'Petto');
        const workout = workoutAssignedTo(program, chestDayId);
        await saveWorkout(workout);
        const programs = useTrainingPrograms();

        await programs.renameDay(program.id, chestDayId, 'Spinta');

        const renamed = await findProgramById(program.id);
        expect(renamed?.days.map((day) => day.name)).toEqual(['Spinta', 'Gambe']);
        expect(renamed?.updatedAt).not.toBe(program.updatedAt);
        expect(await listAllWorkouts()).toEqual([workout]);
    });

    it('rifiuta un nome già usato da un\'altra giornata senza scrivere', async () => {
        const program = await createProgramWithDays(['Petto', 'Gambe']);
        const programs = useTrainingPrograms();

        await programs.renameDay(program.id, dayIdByName(program, 'Gambe'), 'Petto');

        expect(programs.rejectionReason.value).toBe('Il programma ha già una giornata chiamata "Petto".');
        expect(await findProgramById(program.id)).toEqual(program);
    });

    it('rifiuta la promessa con Error se il programma o la giornata non esistono', async () => {
        const program = await createProgramWithDays(['Petto']);
        const programs = useTrainingPrograms();

        await expect(programs.renameDay('inesistente', 'day', 'Nuovo')).rejects.toThrow(Error);
        await expect(programs.renameDay(program.id, 'inesistente', 'Nuovo')).rejects.toThrow(Error);
    });
});

describe('deleteProgram', () => {
    it('elimina il programma e dissocia solo i suoi allenamenti, aggiornandone updatedAt', async () => {
        const program = await createProgramWithDays(['Petto']);
        const otherProgram = await useTrainingPrograms().createProgram('Massa');
        if (otherProgram === undefined) {
            throw new Error('Programma di prova non creato');
        }
        const assigned = workoutAssignedTo(program, dayIdByName(program, 'Petto'));
        const assignedToOther = workoutAssignedTo(otherProgram, 'day-altro');
        const unassigned = workoutWithoutAssignment();
        await saveWorkout(assigned);
        await saveWorkout(assignedToOther);
        await saveWorkout(unassigned);
        const programs = useTrainingPrograms();

        await programs.deleteProgram(program.id);

        const storedWorkouts = await listAllWorkouts();
        const detached = storedWorkouts.find((workout) => workout.id === assigned.id);
        expect(await findProgramById(program.id)).toBeUndefined();
        expect(programs.programs.value.map((candidate) => candidate.id)).toEqual([otherProgram.id]);
        expect(storedWorkouts).toHaveLength(3);
        expect(detached?.programAssignment).toBeUndefined();
        expect(detached?.updatedAt).not.toBe(OLD_INSTANT);
        expect(storedWorkouts.find((workout) => workout.id === assignedToOther.id)).toEqual(assignedToOther);
        expect(storedWorkouts.find((workout) => workout.id === unassigned.id)).toEqual(unassigned);
    });

    it('non tocca il motivo di rifiuto', async () => {
        const program = await createProgramWithDays([]);
        const programs = useTrainingPrograms();
        await programs.createProgram('');

        await programs.deleteProgram(program.id);

        expect(programs.rejectionReason.value).toBe('Il nome del programma non può essere vuoto.');
    });

    it('rifiuta la promessa con Error se il programma non esiste', async () => {
        const programs = useTrainingPrograms();

        await expect(programs.deleteProgram('inesistente')).rejects.toThrow(Error);
    });
});

describe('deleteDay', () => {
    it('toglie la giornata, dissocia i suoi allenamenti e lascia identici gli altri', async () => {
        const program = await createProgramWithDays(['Petto', 'Gambe']);
        const chestDayId = dayIdByName(program, 'Petto');
        const legsDayId = dayIdByName(program, 'Gambe');
        const onChestDay = workoutAssignedTo(program, chestDayId);
        const onLegsDay = workoutAssignedTo(program, legsDayId);
        const unassigned = workoutWithoutAssignment();
        await saveWorkout(onChestDay);
        await saveWorkout(onLegsDay);
        await saveWorkout(unassigned);
        const programs = useTrainingPrograms();

        await programs.deleteDay(program.id, chestDayId);

        const storedProgram = await findProgramById(program.id);
        const storedWorkouts = await listAllWorkouts();
        const detached = storedWorkouts.find((workout) => workout.id === onChestDay.id);
        expect(storedProgram?.days).toEqual([{ id: legsDayId, name: 'Gambe', position: 0 }]);
        expect(storedProgram?.updatedAt).not.toBe(program.updatedAt);
        expect(programs.programs.value).toEqual([storedProgram]);
        expect(detached?.programAssignment).toBeUndefined();
        expect(detached?.updatedAt).not.toBe(OLD_INSTANT);
        expect(storedWorkouts.find((workout) => workout.id === onLegsDay.id)).toEqual(onLegsDay);
        expect(storedWorkouts.find((workout) => workout.id === unassigned.id)).toEqual(unassigned);
    });

    it('non tocca il motivo di rifiuto', async () => {
        const program = await createProgramWithDays(['Petto']);
        const programs = useTrainingPrograms();
        await programs.createProgram('');

        await programs.deleteDay(program.id, dayIdByName(program, 'Petto'));

        expect(programs.rejectionReason.value).toBe('Il nome del programma non può essere vuoto.');
    });

    it('rifiuta la promessa con Error se il programma o la giornata non esistono', async () => {
        const program = await createProgramWithDays(['Petto']);
        const programs = useTrainingPrograms();

        await expect(programs.deleteDay('inesistente', 'day')).rejects.toThrow(Error);
        await expect(programs.deleteDay(program.id, 'inesistente')).rejects.toThrow(Error);
    });
});
