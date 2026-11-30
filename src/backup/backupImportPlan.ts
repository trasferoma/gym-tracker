import { dropDanglingProgramAssignments } from '@/domain/programAssignment';
import type { TrainingProgram } from '@/domain/trainingProgram';
import type { Workout } from '@/domain/workout';
import type { BackupContent } from './backupFormat';

export interface BackupImportSummary {
    readonly totalInFile: number;
    readonly programsInFile: number;
    readonly newCount: number;
    readonly alreadyPresentCount: number;
    readonly newerThanLocalCount: number;
}

export interface BackupImportPlan {
    readonly summary: BackupImportSummary;
    readonly mergedPrograms: readonly TrainingProgram[];
    readonly mergedWorkouts: readonly Workout[];
}

interface Versioned {
    readonly id: string;
    readonly updatedAt: string;
}

export function planImport(fileContent: BackupContent, localContent: BackupContent): BackupImportPlan {
    const localById = indexById(localContent.workouts);
    const summary = summarizeImport(fileContent, localById);
    const mergedPrograms = mergeById(fileContent.programs, localContent.programs);
    const unitedWorkouts = mergeById(fileContent.workouts, localContent.workouts);
    const mergedWorkouts = dropDanglingProgramAssignments(unitedWorkouts, mergedPrograms);
    return { summary, mergedPrograms, mergedWorkouts };
}

function summarizeImport(fileContent: BackupContent, localById: ReadonlyMap<string, Workout>): BackupImportSummary {
    const fileWorkouts = fileContent.workouts;
    const alreadyPresentWorkouts = fileWorkouts.filter((workout) => localById.has(workout.id));
    const newerThanLocalCount = alreadyPresentWorkouts.filter((workout) => isNewerThanLocal(workout, localById)).length;
    return {
        totalInFile: fileWorkouts.length,
        programsInFile: fileContent.programs.length,
        newCount: fileWorkouts.length - alreadyPresentWorkouts.length,
        alreadyPresentCount: alreadyPresentWorkouts.length,
        newerThanLocalCount
    };
}

function isNewerThanLocal(fileWorkout: Workout, localById: ReadonlyMap<string, Workout>): boolean {
    const localWorkout = localById.get(fileWorkout.id);
    return localWorkout !== undefined && fileWorkout.updatedAt > localWorkout.updatedAt;
}

function indexById<T extends Versioned>(items: readonly T[]): ReadonlyMap<string, T> {
    const entries: (readonly [string, T])[] = items.map((item) => [item.id, item]);
    return new Map(entries);
}

function mergeById<T extends Versioned>(fileItems: readonly T[], localItems: readonly T[]): readonly T[] {
    const localById = indexById(localItems);
    const mergedById = new Map(localById);
    for (const fileItem of fileItems) {
        const winner = pickMoreRecent(fileItem, mergedById.get(fileItem.id));
        mergedById.set(fileItem.id, winner);
    }
    return Array.from(mergedById.values());
}

function pickMoreRecent<T extends Versioned>(fileItem: T, localItem: T | undefined): T {
    if (localItem === undefined) {
        return fileItem;
    }
    return fileItem.updatedAt > localItem.updatedAt ? fileItem : localItem;
}
