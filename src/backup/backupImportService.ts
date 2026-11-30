import type { BackupImportPlan } from './backupImportPlan';
import type { BackupContent } from './backupFormat';
import { replaceAllTrainingData, saveTrainingData } from '@/persistence/workoutRepository';

export async function applyMergeImport(plan: BackupImportPlan): Promise<void> {
    await saveTrainingData(plan.mergedPrograms, plan.mergedWorkouts);
}

export async function applyReplaceImport(content: BackupContent): Promise<void> {
    await replaceAllTrainingData(content.programs, content.workouts);
}
