import { describe, expect, it } from 'vitest';

import { backupFileName, buildBackupFile } from './backupExport';
import type { TrainingProgram } from '@/domain/trainingProgram';
import { createDraftWorkout } from '@/domain/workoutFactory';

describe('buildBackupFile', () => {
    it('produce formatVersion 3, l istante di esportazione, i programmi e l elenco completo degli allenamenti', () => {
        const workouts = [createDraftWorkout('2026-01-10'), createDraftWorkout('2026-01-15')];
        const program: TrainingProgram = {
            id: 'program-1',
            name: 'Prova',
            days: [{ id: 'day-1', name: 'Giorno A', position: 0 }],
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z'
        };
        const exportedAt = new Date(2026, 0, 20, 10, 30);

        const backup = buildBackupFile({ programs: [program], workouts }, exportedAt);

        expect(backup.formatVersion).toBe(3);
        expect(backup.exportedAt).toBe(exportedAt.toISOString());
        expect(backup.programs).toEqual([program]);
        expect(backup.workouts).toEqual(workouts);
    });
});

describe('backupFileName', () => {
    it('usa la data locale del giorno di esportazione', () => {
        const exportedAt = new Date(2026, 0, 20, 23, 45);

        expect(backupFileName(exportedAt)).toBe('gym-tracker-backup-2026-01-20.json');
    });
});
