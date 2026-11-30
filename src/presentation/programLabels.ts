import type { TrainingProgram, TrainingProgramDay } from '@/domain/trainingProgram';
import { formatCount } from './italianFormat';

export function formatProgramDayLabel(program: TrainingProgram, day: TrainingProgramDay): string {
    return `${program.name} · ${day.name}`;
}

export function describeProgramDeletion(associatedWorkouts: number): string {
    return describeLostAssociations(associatedWorkouts);
}

export function describeProgramDayDeletion(associatedWorkouts: number): string {
    return describeLostAssociations(associatedWorkouts);
}

function describeLostAssociations(associatedWorkouts: number): string {
    const verb = associatedWorkouts === 1 ? 'perderà' : 'perderanno';
    const workoutsLabel = formatCount(associatedWorkouts, 'allenamento', 'allenamenti');
    return `${workoutsLabel} ${verb} l'associazione. Gli allenamenti non vengono eliminati.`;
}
