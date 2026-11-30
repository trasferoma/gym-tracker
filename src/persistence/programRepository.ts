import { gymTrackerDatabase } from './gymTrackerDatabase';
import { isAssignedToProgram, isAssignedToProgramDay, withoutProgramAssignment } from '@/domain/programAssignment';
import type { TrainingProgram } from '@/domain/trainingProgram';
import type { Workout } from '@/domain/workout';

export async function listAllPrograms(): Promise<readonly TrainingProgram[]> {
    return gymTrackerDatabase.programs.toArray();
}

export async function findProgramById(id: string): Promise<TrainingProgram | undefined> {
    return gymTrackerDatabase.programs.get(id);
}

export async function saveProgram(program: TrainingProgram): Promise<void> {
    await gymTrackerDatabase.programs.put(program);
}

export async function deleteProgramKeepingWorkouts(programId: string, detachedAt: string): Promise<void> {
    await gymTrackerDatabase.transaction('rw', gymTrackerDatabase.programs, gymTrackerDatabase.workouts, async () => {
        const program = await gymTrackerDatabase.programs.get(programId);
        if (program === undefined) {
            return;
        }
        await gymTrackerDatabase.programs.delete(programId);
        await detachWorkouts((workout) => isAssignedToProgram(workout, programId), detachedAt);
    });
}

export async function removeProgramDayKeepingWorkouts(
        programWithoutDay: TrainingProgram,
        removedDayId: string,
        detachedAt: string): Promise<void> {
    requireDayRemoved(programWithoutDay, removedDayId);
    const removedAssignment = { programId: programWithoutDay.id, dayId: removedDayId };
    await gymTrackerDatabase.transaction('rw', gymTrackerDatabase.programs, gymTrackerDatabase.workouts, async () => {
        await gymTrackerDatabase.programs.put(programWithoutDay);
        await detachWorkouts((workout) => isAssignedToProgramDay(workout, removedAssignment), detachedAt);
    });
}

async function detachWorkouts(shouldDetach: (workout: Workout) => boolean, detachedAt: string): Promise<void> {
    const allWorkouts = await gymTrackerDatabase.workouts.toArray();
    const detachedWorkouts = allWorkouts
        .filter(shouldDetach)
        .map((workout) => ({ ...withoutProgramAssignment(workout), updatedAt: detachedAt }));
    await gymTrackerDatabase.workouts.bulkPut(detachedWorkouts);
}

function requireDayRemoved(program: TrainingProgram, dayId: string): void {
    const dayStillPresent = program.days.some((day) => day.id === dayId);
    if (dayStillPresent) {
        throw new Error(`Day ${dayId} is still part of program ${program.id}`);
    }
}
