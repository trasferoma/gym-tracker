import { describe, expect, it } from 'vitest';

import type { TrainingProgram } from '@/domain/trainingProgram';
import { describeProgramDayDeletion, describeProgramDeletion, formatProgramDayLabel } from './programLabels';

const PROGRAM: TrainingProgram = {
    id: 'p1',
    name: 'Prova',
    days: [{ id: 'd1', name: 'Giorno A', position: 0 }],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
};

describe('formatProgramDayLabel', () => {
    it('unisce programma e giornata', () => {
        expect(formatProgramDayLabel(PROGRAM, PROGRAM.days[0]!)).toBe('Prova · Giorno A');
    });
});

describe.each([
    ['describeProgramDeletion', describeProgramDeletion],
    ['describeProgramDayDeletion', describeProgramDayDeletion]
])('%s', (_name, describeDeletion) => {
    it('usa il plurale con più allenamenti', () => {
        expect(describeDeletion(3)).toBe("3 allenamenti perderanno l'associazione. Gli allenamenti non vengono eliminati.");
    });

    it('usa il singolare con un allenamento', () => {
        expect(describeDeletion(1)).toBe("1 allenamento perderà l'associazione. Gli allenamenti non vengono eliminati.");
    });

    it('dice zero anche senza allenamenti associati', () => {
        expect(describeDeletion(0)).toBe("0 allenamenti perderanno l'associazione. Gli allenamenti non vengono eliminati.");
    });
});
