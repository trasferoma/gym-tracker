import { ref, shallowRef, type Ref } from 'vue';

import type {
    TrainingProgram,
    TrainingProgramDay,
    TrainingProgramOperationOutcome
} from '@/domain/trainingProgram';
import {
    addProgramDay,
    createTrainingProgram,
    removeProgramDay,
    renameProgramDay,
    renameTrainingProgram,
    sortProgramsByName
} from '@/domain/trainingProgramStructure';
import {
    deleteProgramKeepingWorkouts,
    findProgramById,
    listAllPrograms,
    removeProgramDayKeepingWorkouts,
    saveProgram
} from '@/persistence/programRepository';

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

export function useTrainingPrograms(): UseTrainingPrograms {
    const programs = shallowRef<readonly TrainingProgram[]>([]);
    const rejectionReason = ref<string>();

    async function reload(): Promise<void> {
        const storedPrograms = await listAllPrograms();
        programs.value = sortProgramsByName(storedPrograms);
    }

    async function createProgram(name: string): Promise<TrainingProgram | undefined> {
        const existingPrograms = await listAllPrograms();
        const outcome = createTrainingProgram(name, existingPrograms);
        return settle(outcome);
    }

    async function renameProgram(programId: string, name: string): Promise<void> {
        const program = await requireProgram(programId);
        const existingPrograms = await listAllPrograms();
        const outcome = renameTrainingProgram(program, name, existingPrograms);
        await settle(outcome);
    }

    async function deleteProgram(programId: string): Promise<void> {
        await requireProgram(programId);
        const now = currentInstant();
        await deleteProgramKeepingWorkouts(programId, now);
        await reload();
    }

    async function addDay(programId: string, name: string): Promise<TrainingProgramDay | undefined> {
        const program = await requireProgram(programId);
        const outcome = addProgramDay(program, name);
        await settle(outcome);
        return outcome.outcome === 'rejected' ? undefined : outcome.day;
    }

    async function renameDay(programId: string, dayId: string, name: string): Promise<void> {
        const program = await requireProgram(programId);
        const outcome = renameProgramDay(program, dayId, name);
        await settle(outcome);
    }

    async function deleteDay(programId: string, dayId: string): Promise<void> {
        const program = await requireProgram(programId);
        const programWithoutDay = removeProgramDay(program, dayId);
        const now = currentInstant();
        const updatedProgram = { ...programWithoutDay, updatedAt: now };
        await removeProgramDayKeepingWorkouts(updatedProgram, dayId, now);
        await reload();
    }

    async function settle(outcome: TrainingProgramOperationOutcome): Promise<TrainingProgram | undefined> {
        if (outcome.outcome === 'rejected') {
            rejectionReason.value = outcome.reason;
            return undefined;
        }
        rejectionReason.value = undefined;
        const programToSave = { ...outcome.program, updatedAt: currentInstant() };
        await saveProgram(programToSave);
        await reload();
        return programToSave;
    }

    return {
        programs,
        rejectionReason,
        reload,
        createProgram,
        renameProgram,
        deleteProgram,
        addDay,
        renameDay,
        deleteDay
    };
}

async function requireProgram(programId: string): Promise<TrainingProgram> {
    const program = await findProgramById(programId);
    if (program === undefined) {
        throw new Error(`Programma non trovato: ${programId}`);
    }
    return program;
}

function currentInstant(): string {
    return new Date().toISOString();
}
