import { afterEach, describe, expect, it, vi } from 'vitest';

import * as backupExport from '@/backup/backupExport';
import * as driveUpload from '@/drive/driveUpload';
import { useAsyncAction } from './useAsyncAction';
import { useBackup } from './useBackup';
import { readLastBackupDate, writeLastBackupDate } from '@/persistence/appMetaStore';
import { gymTrackerDatabase } from '@/persistence/gymTrackerDatabase';
import { listAllPrograms, saveProgram } from '@/persistence/programRepository';
import { listAllWorkouts, saveWorkout } from '@/persistence/workoutRepository';
import { createDraftWorkout } from '@/domain/workoutFactory';
import { todayLocalDate } from '@/domain/localDate';
import type { TrainingProgram } from '@/domain/trainingProgram';
import type { Workout } from '@/domain/workout';

afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    await gymTrackerDatabase.workouts.clear();
    await gymTrackerDatabase.programs.clear();
    await gymTrackerDatabase.appMeta.clear();
});

const TRIAL_PROGRAM: TrainingProgram = {
    id: 'program-prova',
    name: 'Prova',
    days: [
        { id: 'day-a', name: 'Giorno A', position: 0 },
        { id: 'day-b', name: 'Giorno B', position: 1 }
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
};

function workoutAssignedTo(workoutDate: string, dayId: string): Workout {
    return { ...createDraftWorkout(workoutDate), programAssignment: { programId: TRIAL_PROGRAM.id, dayId } };
}

function fileWithTrialProgram(workouts: readonly Workout[]): string {
    return JSON.stringify({
        formatVersion: 3,
        exportedAt: '2026-05-01T00:00:00.000Z',
        programs: [TRIAL_PROGRAM],
        workouts
    });
}

describe('loadLastBackupDate', () => {
    it('legge undefined quando non è mai stato esportato un backup', async () => {
        const backup = useBackup();

        await backup.loadLastBackupDate();

        expect(backup.lastBackupDate.value).toBeUndefined();
    });
});

describe('exportBackup', () => {
    it('scarica il file del giorno e registra la data dell ultimo backup', async () => {
        const downloadSpy = vi.spyOn(backupExport, 'downloadBackupFile').mockImplementation(() => {});
        await saveWorkout(createDraftWorkout('2026-01-10'));
        const backup = useBackup();

        await backup.exportBackup();

        const today = todayLocalDate();
        expect(downloadSpy).toHaveBeenCalledExactlyOnceWith(
                expect.objectContaining({ formatVersion: 3 }), `gym-tracker-backup-${today}.json`);
        expect(backup.lastBackupDate.value).toBe(today);
        const secondBackup = useBackup();
        await secondBackup.loadLastBackupDate();
        expect(secondBackup.lastBackupDate.value).toBe(today);
    });

    it('include i programmi e le assegnazioni degli allenamenti', async () => {
        const downloadSpy = vi.spyOn(backupExport, 'downloadBackupFile').mockImplementation(() => {});
        await saveProgram(TRIAL_PROGRAM);
        const assigned = workoutAssignedTo('2026-01-10', 'day-a');
        await saveWorkout(assigned);
        const backup = useBackup();

        await backup.exportBackup();

        expect(downloadSpy).toHaveBeenCalledExactlyOnceWith(
                expect.objectContaining({ programs: [TRIAL_PROGRAM], workouts: [assigned] }), expect.any(String));
    });
});

function stubGoogle(windowError?: string) {
    const requestAccessToken = vi.fn();
    const oauth2: GoogleOAuth2 = {
        initTokenClient: (config) => ({
            requestAccessToken: () => {
                requestAccessToken();
                if (windowError !== undefined) {
                    config.error_callback({ type: windowError });
                    return;
                }
                config.callback({ access_token: 'token' });
            }
        }),
        hasGrantedAllScopes: () => true
    };
    vi.stubGlobal('window', { google: { accounts: { oauth2 } } });
    return requestAccessToken;
}

function stubDrive(status: number): void {
    vi.stubGlobal('fetch', () => {
        const body = JSON.stringify({ files: [{ id: 'folder' }] });
        const response = new Response(body, { status });
        return Promise.resolve(response);
    });
}

describe('saveBackupToDrive', () => {
    it('confermata da Drive, registra la data locale dell ultimo backup', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 0, 20, 23, 45, 7));
        stubGoogle();
        stubDrive(200);
        const backup = useBackup();

        const result = await backup.saveBackupToDrive();

        expect(result).toEqual({ outcome: 'saved' });
        expect(backup.lastBackupDate.value).toBe('2026-01-20');
        expect(await readLastBackupDate()).toBe('2026-01-20');
    });

    it.each([
        { rule: 'con la finestra chiusa', windowError: 'popup_closed', status: 200, outcome: 'cancelled' },
        { rule: 'con il file rifiutato da Drive', windowError: undefined, status: 403, outcome: 'rejected' }
    ])('$rule non cambia la data dell ultimo backup', async ({ windowError, status, outcome }) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        await writeLastBackupDate('2026-01-01');
        stubGoogle(windowError);
        stubDrive(status);

        const result = await useBackup().saveBackupToDrive();

        expect(result.outcome).toBe(outcome);
        expect(await readLastBackupDate()).toBe('2026-01-01');
    });

    it('chiede il token nello stesso istante del tocco, anche dentro un azione asincrona', async () => {
        const requestAccessToken = stubGoogle();
        stubDrive(200);
        const readWorkouts = vi.spyOn(gymTrackerDatabase.workouts, 'toArray');
        const backup = useBackup();
        const driveAction = useAsyncAction(async () => {
            await backup.saveBackupToDrive();
        });

        const saving = driveAction.run();

        expect(requestAccessToken).toHaveBeenCalledOnce();
        expect(readWorkouts).not.toHaveBeenCalled();
        await saving;
    });
});

describe('backup su Drive e file scaricato', () => {
    it('hanno lo stesso contenuto, e il nome su Drive porta data e ora locali', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2026, 0, 20, 9, 5, 7));
        const downloadSpy = vi.spyOn(backupExport, 'downloadBackupFile').mockImplementation(() => {});
        const uploadSpy = vi.spyOn(driveUpload, 'uploadToBackupFolder').mockResolvedValue({ outcome: 'saved' });
        stubGoogle();
        await saveWorkout(createDraftWorkout('2026-01-10'));
        const backup = useBackup();

        await backup.exportBackup();
        await backup.saveBackupToDrive();

        const downloaded = downloadSpy.mock.lastCall![0];
        const content = backupExport.serializeBackup(downloaded);
        const name = 'gym-tracker-backup-2026-01-20_09-05-07.json';
        expect(uploadSpy).toHaveBeenCalledExactlyOnceWith('token', { name, content });
    });
});

describe('prepareImport', () => {
    it('rifiuta un testo che non è JSON valido', async () => {
        const backup = useBackup();

        await backup.prepareImport('non è json');

        expect(backup.importReadiness.value).toEqual({
            state: 'invalid',
            reason: 'Il file non contiene un JSON valido.'
        });
    });

    it('rifiuta un file strutturalmente non valido', async () => {
        const backup = useBackup();

        await backup.prepareImport(JSON.stringify({ formatVersion: 2, exportedAt: '2026-01-01', workouts: [] }));

        expect(backup.importReadiness.value.state).toBe('invalid');
    });

    it('produce il riepilogo di un file valido senza scrivere nel database', async () => {
        const local = createDraftWorkout('2026-01-01');
        await saveWorkout(local);
        const fromFile = createDraftWorkout('2026-02-01');
        const fileContent = JSON.stringify({
            formatVersion: 3,
            exportedAt: '2026-02-01T00:00:00.000Z',
            programs: [],
            workouts: [local, fromFile]
        });
        const backup = useBackup();

        await backup.prepareImport(fileContent);

        expect(backup.importReadiness.value).toEqual({
            state: 'ready',
            formatVersion: 3,
            summary: { totalInFile: 2, programsInFile: 0, newCount: 1, alreadyPresentCount: 1, newerThanLocalCount: 0 }
        });
        expect(await listAllWorkouts()).toEqual([local]);
    });

    it('riporta nel riepilogo i programmi del file senza scrivere nel database', async () => {
        const backup = useBackup();

        await backup.prepareImport(fileWithTrialProgram([workoutAssignedTo('2026-02-01', 'day-a')]));

        expect(backup.importReadiness.value).toEqual({
            state: 'ready',
            formatVersion: 3,
            summary: { totalInFile: 1, programsInFile: 1, newCount: 1, alreadyPresentCount: 0, newerThanLocalCount: 0 }
        });
        expect(await listAllPrograms()).toEqual([]);
        expect(await listAllWorkouts()).toEqual([]);
    });

    it('un file rifiutato lascia identici programmi e allenamenti del database', async () => {
        await saveProgram(TRIAL_PROGRAM);
        const local = workoutAssignedTo('2026-01-01', 'day-b');
        await saveWorkout(local);
        const danglingAssignment = {
            ...createDraftWorkout('2026-02-01'),
            programAssignment: { programId: 'program-assente', dayId: 'day-a' }
        };
        const backup = useBackup();

        await backup.prepareImport(JSON.stringify({
            formatVersion: 3,
            exportedAt: '2026-02-01T00:00:00.000Z',
            programs: [],
            workouts: [danglingAssignment]
        }));
        await backup.confirmMerge();
        await backup.confirmReplace();

        expect(backup.importReadiness.value.state).toBe('invalid');
        expect(await listAllPrograms()).toEqual([TRIAL_PROGRAM]);
        expect(await listAllWorkouts()).toEqual([local]);
    });
});

describe('confirmMerge', () => {
    it('unisce il piano preparato e torna allo stato inattivo', async () => {
        const local = createDraftWorkout('2026-01-01');
        await saveWorkout(local);
        const fromFile = createDraftWorkout('2026-03-01');
        const backup = useBackup();
        await backup.prepareImport(JSON.stringify({
            formatVersion: 3,
            exportedAt: '2026-03-01T00:00:00.000Z',
            programs: [],
            workouts: [fromFile]
        }));

        await backup.confirmMerge();

        expect(backup.importReadiness.value).toEqual({ state: 'idle' });
        const all = await listAllWorkouts();
        expect(all.map((workout) => workout.id).sort()).toEqual([local.id, fromFile.id].sort());
    });

    it('conserva programma e assegnazioni del file così come sono scritti', async () => {
        await saveWorkout(createDraftWorkout('2026-01-01'));
        const assignedA = workoutAssignedTo('2026-03-01', 'day-a');
        const assignedB = workoutAssignedTo('2026-03-02', 'day-b');
        const backup = useBackup();
        await backup.prepareImport(fileWithTrialProgram([assignedA, assignedB]));

        await backup.confirmMerge();

        expect(await listAllPrograms()).toEqual([TRIAL_PROGRAM]);
        const all = await listAllWorkouts();
        expect(all.find((workout) => workout.id === assignedA.id)?.programAssignment)
                .toEqual(assignedA.programAssignment);
        expect(all.find((workout) => workout.id === assignedB.id)?.programAssignment)
                .toEqual(assignedB.programAssignment);
    });
});

describe('confirmReplace', () => {
    it('sostituisce tutto con i workout del file e torna allo stato inattivo', async () => {
        await saveWorkout(createDraftWorkout('2026-01-01'));
        const fromFile = createDraftWorkout('2026-04-01');
        const backup = useBackup();
        await backup.prepareImport(JSON.stringify({
            formatVersion: 3,
            exportedAt: '2026-04-01T00:00:00.000Z',
            programs: [],
            workouts: [fromFile]
        }));

        await backup.confirmReplace();

        expect(backup.importReadiness.value).toEqual({ state: 'idle' });
        expect(await listAllWorkouts()).toEqual([fromFile]);
    });

    it('sostituisce anche i programmi e conserva le assegnazioni del file', async () => {
        await saveProgram({ ...TRIAL_PROGRAM, id: 'program-locale', name: 'Locale', days: [] });
        await saveWorkout(createDraftWorkout('2026-01-01'));
        const assigned = workoutAssignedTo('2026-04-01', 'day-a');
        const backup = useBackup();
        await backup.prepareImport(fileWithTrialProgram([assigned]));

        await backup.confirmReplace();

        expect(await listAllPrograms()).toEqual([TRIAL_PROGRAM]);
        expect(await listAllWorkouts()).toEqual([assigned]);
    });
});

describe('resetAllData', () => {
    it('svuota i workout e dimentica la data dell ultimo backup in memoria', async () => {
        vi.spyOn(backupExport, 'downloadBackupFile').mockImplementation(() => {});
        await saveWorkout(createDraftWorkout('2026-01-10'));
        const backup = useBackup();
        await backup.exportBackup();
        expect(backup.lastBackupDate.value).toBe(todayLocalDate());

        await backup.resetAllData();

        expect(backup.lastBackupDate.value).toBeUndefined();
        expect(await listAllWorkouts()).toEqual([]);
    });

    it('svuota anche i programmi', async () => {
        await saveProgram(TRIAL_PROGRAM);
        await saveWorkout(workoutAssignedTo('2026-01-10', 'day-a'));
        const backup = useBackup();

        await backup.resetAllData();

        expect(await listAllPrograms()).toEqual([]);
        expect(await listAllWorkouts()).toEqual([]);
    });
});
