import { generateId } from './identity';
import { reindexPositions } from './positions';
import type {
    ProgramDayCreationOutcome,
    TrainingProgram,
    TrainingProgramDay,
    TrainingProgramOperationOutcome
} from './trainingProgram';

type NameCheck =
    | { readonly valid: true; readonly name: string }
    | { readonly valid: false; readonly reason: string };

const NAME_COLLATION_LOCALE = 'it';

export function createTrainingProgram(
        name: string, existingPrograms: readonly TrainingProgram[]): TrainingProgramOperationOutcome {
    const check = checkProgramName(name, existingPrograms);
    if (!check.valid) {
        return { outcome: 'rejected', reason: check.reason };
    }
    const now = new Date().toISOString();
    const program: TrainingProgram = {
        id: generateId(),
        name: check.name,
        days: [],
        createdAt: now,
        updatedAt: now
    };
    return { outcome: 'applied', program };
}

export function renameTrainingProgram(
        program: TrainingProgram, name: string,
        existingPrograms: readonly TrainingProgram[]): TrainingProgramOperationOutcome {
    const otherPrograms = existingPrograms.filter((candidate) => candidate.id !== program.id);
    const check = checkProgramName(name, otherPrograms);
    if (!check.valid) {
        return { outcome: 'rejected', reason: check.reason };
    }
    return { outcome: 'applied', program: { ...program, name: check.name } };
}

export function addProgramDay(program: TrainingProgram, name: string): ProgramDayCreationOutcome {
    const check = checkDayName(name, program.days);
    if (!check.valid) {
        return { outcome: 'rejected', reason: check.reason };
    }
    const day: TrainingProgramDay = { id: generateId(), name: check.name, position: program.days.length };
    const days = [...program.days, day];
    return { outcome: 'applied', program: { ...program, days }, day };
}

export function renameProgramDay(
        program: TrainingProgram, dayId: string, name: string): TrainingProgramOperationOutcome {
    requireDay(program, dayId);
    const otherDays = program.days.filter((day) => day.id !== dayId);
    const check = checkDayName(name, otherDays);
    if (!check.valid) {
        return { outcome: 'rejected', reason: check.reason };
    }
    const days = program.days.map((day) => (day.id === dayId ? { ...day, name: check.name } : day));
    return { outcome: 'applied', program: { ...program, days } };
}

export function removeProgramDay(program: TrainingProgram, dayId: string): TrainingProgram {
    requireDay(program, dayId);
    const remainingDays = program.days.filter((day) => day.id !== dayId);
    return { ...program, days: reindexPositions(remainingDays) };
}

export function sortProgramsByName(programs: readonly TrainingProgram[]): readonly TrainingProgram[] {
    return [...programs].sort((first, second) => (
        first.name.localeCompare(second.name, NAME_COLLATION_LOCALE)
    ));
}

function checkProgramName(name: string, otherPrograms: readonly TrainingProgram[]): NameCheck {
    const trimmedName = name.trim();
    if (trimmedName === '') {
        return { valid: false, reason: 'Il nome del programma non può essere vuoto.' };
    }
    if (isNameInUse(trimmedName, otherPrograms)) {
        return { valid: false, reason: `Esiste già un programma chiamato "${trimmedName}".` };
    }
    return { valid: true, name: trimmedName };
}

function checkDayName(name: string, otherDays: readonly TrainingProgramDay[]): NameCheck {
    const trimmedName = name.trim();
    if (trimmedName === '') {
        return { valid: false, reason: 'Il nome della giornata non può essere vuoto.' };
    }
    if (isNameInUse(trimmedName, otherDays)) {
        return { valid: false, reason: `Il programma ha già una giornata chiamata "${trimmedName}".` };
    }
    return { valid: true, name: trimmedName };
}

function isNameInUse(name: string, namedItems: readonly { readonly name: string }[]): boolean {
    return namedItems.some((item) => (
        item.name.localeCompare(name, NAME_COLLATION_LOCALE, { sensitivity: 'accent' }) === 0
    ));
}

function requireDay(program: TrainingProgram, dayId: string): void {
    const exists = program.days.some((day) => day.id === dayId);
    if (!exists) {
        throw new Error(`Giornata non trovata: ${dayId}`);
    }
}
