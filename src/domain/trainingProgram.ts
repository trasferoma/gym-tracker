export interface TrainingProgramDay {
    readonly id: string;
    readonly name: string;
    readonly position: number;
}

export interface TrainingProgram {
    readonly id: string;
    readonly name: string;
    readonly days: readonly TrainingProgramDay[];
    readonly createdAt: string;
    readonly updatedAt: string;
}

export type TrainingProgramOperationOutcome =
    | { readonly outcome: 'applied'; readonly program: TrainingProgram }
    | { readonly outcome: 'rejected'; readonly reason: string };

export type ProgramDayCreationOutcome =
    | { readonly outcome: 'applied'; readonly program: TrainingProgram; readonly day: TrainingProgramDay }
    | { readonly outcome: 'rejected'; readonly reason: string };

export interface ResolvedProgramAssignment {
    readonly program: TrainingProgram;
    readonly day: TrainingProgramDay;
}
