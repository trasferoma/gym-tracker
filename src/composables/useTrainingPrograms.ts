import type { Ref } from 'vue';

import type { TrainingProgram, TrainingProgramDay } from '@/domain/trainingProgram';

export interface UseTrainingPrograms {
    readonly programs: Ref<readonly TrainingProgram[]>;
    readonly rejectionReason: Ref<string | undefined>;
    reload(): Promise<void>;
    createProgram(name: string): Promise<TrainingProgram | undefined>;
    renameProgram(programId: string, name: string): Promise<void>;
    deleteProgram(programId: string): Promise<void>;
    addDay(programId: string, name: string): Promise<TrainingProgramDay | undefined>;
    renameDay(programId: string, dayId: string, name: string): Promise<void>;
    deleteDay(programId: string, dayId: string): Promise<void>;
}
