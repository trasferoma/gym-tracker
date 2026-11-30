import type { ResolvedProgramAssignment, TrainingProgram } from './trainingProgram';
import type { Workout, WorkoutProgramAssignment } from './workout';
import { copyWorkoutStructure } from './workoutCopy';
import { createDraftWorkout } from './workoutFactory';

export function assignWorkoutToProgramDay(workout: Workout, program: TrainingProgram, dayId: string): Workout {
    requireProgramDay(program, dayId);
    return { ...workout, programAssignment: { programId: program.id, dayId } };
}

export function withoutProgramAssignment(workout: Workout): Workout {
    const workoutWithoutAssignment = { ...workout };
    delete workoutWithoutAssignment.programAssignment;
    return workoutWithoutAssignment;
}

export function isAssignedToProgram(workout: Workout, programId: string): boolean {
    return workout.programAssignment?.programId === programId;
}

export function isAssignedToProgramDay(workout: Workout, assignment: WorkoutProgramAssignment): boolean {
    const workoutAssignment = workout.programAssignment;
    return workoutAssignment?.programId === assignment.programId && workoutAssignment.dayId === assignment.dayId;
}

export function resolveProgramAssignment(
        workout: Workout,
        programs: readonly TrainingProgram[]): ResolvedProgramAssignment | undefined {
    const assignment = workout.programAssignment;
    if (assignment === undefined) {
        return undefined;
    }
    const program = programs.find((candidate) => candidate.id === assignment.programId);
    const day = program?.days.find((candidate) => candidate.id === assignment.dayId);
    if (program === undefined || day === undefined) {
        return undefined;
    }
    return { program, day };
}

export function countWorkoutsByProgramDay(
        workouts: readonly Workout[],
        program: TrainingProgram): ReadonlyMap<string, number> {
    const counts = new Map<string, number>(program.days.map((day) => [day.id, 0]));
    const assignedDayIds = workouts.flatMap((workout) =>
        workout.programAssignment?.programId === program.id ? [workout.programAssignment.dayId] : []);
    assignedDayIds.forEach((dayId) => {
        const currentCount = counts.get(dayId);
        if (currentCount !== undefined) {
            counts.set(dayId, currentCount + 1);
        }
    });
    return counts;
}

export function findLatestCompletedWorkoutOfDay(
        workouts: readonly Workout[],
        assignment: WorkoutProgramAssignment): Workout | undefined {
    const completedOfDay = workouts.filter((workout) =>
        workout.status === 'completed' && isAssignedToProgramDay(workout, assignment));
    return completedOfDay.reduce<Workout | undefined>(
        (latest, candidate) => (latest === undefined || isRecordedAfter(candidate, latest)) ? candidate : latest,
        undefined);
}

export function createWorkoutFromProgramDay(
        workouts: readonly Workout[],
        program: TrainingProgram,
        dayId: string,
        workoutDate: string): Workout {
    const base = findLatestCompletedWorkoutOfDay(workouts, { programId: program.id, dayId });
    const draft = base === undefined ? createDraftWorkout(workoutDate) : copyWorkoutStructure(base, workoutDate);
    return assignWorkoutToProgramDay(draft, program, dayId);
}

export function dropDanglingProgramAssignments(
        workouts: readonly Workout[],
        programs: readonly TrainingProgram[]): readonly Workout[] {
    return workouts.map((workout) => hasDanglingAssignment(workout, programs) ? withoutProgramAssignment(workout) : workout);
}

function hasDanglingAssignment(workout: Workout, programs: readonly TrainingProgram[]): boolean {
    const isAssigned = workout.programAssignment !== undefined;
    return isAssigned && resolveProgramAssignment(workout, programs) === undefined;
}

function isRecordedAfter(candidate: Workout, reference: Workout): boolean {
    if (candidate.workoutDate !== reference.workoutDate) {
        return candidate.workoutDate > reference.workoutDate;
    }
    return candidate.createdAt > reference.createdAt;
}

function requireProgramDay(program: TrainingProgram, dayId: string): void {
    const dayExists = program.days.some((candidate) => candidate.id === dayId);
    if (!dayExists) {
        throw new Error(`La giornata ${dayId} non appartiene al programma ${program.id}`);
    }
}
