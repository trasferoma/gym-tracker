import type { TrainingProgram } from '@/domain/trainingProgram';
import type { Workout } from '@/domain/workout';

export const BACKUP_FORMAT_VERSION = 3 as const;

export interface BackupContent {
    readonly programs: readonly TrainingProgram[];
    readonly workouts: readonly Workout[];
}

export interface BackupFile extends BackupContent {
    readonly formatVersion: typeof BACKUP_FORMAT_VERSION;
    readonly exportedAt: string;
}
