import { ref, type Ref } from 'vue';

import {
    backupFileName,
    buildBackupFile,
    downloadBackupFile,
    serializeBackup,
    timestampedBackupFileName
} from '@/backup/backupExport';
import type { BackupContent } from '@/backup/backupFormat';
import { applyMergeImport, applyReplaceImport } from '@/backup/backupImportService';
import { planImport, type BackupImportPlan, type BackupImportSummary } from '@/backup/backupImportPlan';
import { validateBackupFile } from '@/backup/backupValidation';
import { toLocalDate, todayLocalDate } from '@/domain/localDate';
import { requestDriveAccess } from '@/drive/driveAccess';
import { uploadToBackupFolder, type DriveJsonFile } from '@/drive/driveUpload';
import { readLastBackupDate, writeLastBackupDate } from '@/persistence/appMetaStore';
import { listAllPrograms } from '@/persistence/programRepository';
import { listAllWorkouts, resetAllLocalData } from '@/persistence/workoutRepository';

export type ImportReadiness =
    | { readonly state: 'idle' }
    | { readonly state: 'invalid'; readonly reason: string }
    | { readonly state: 'ready'; readonly formatVersion: number; readonly summary: BackupImportSummary };

export type DriveBackupResult =
    | { readonly outcome: 'saved' }
    | { readonly outcome: 'cancelled' }
    | { readonly outcome: 'rejected'; readonly reason: string };

export interface UseBackup {
    readonly lastBackupDate: Ref<string | undefined>;
    readonly importReadiness: Ref<ImportReadiness>;
    loadLastBackupDate(): Promise<void>;
    exportBackup(): Promise<void>;
    readonly isSavingToDrive: Ref<boolean>;
    saveBackupToDrive(): Promise<DriveBackupResult>;
    prepareImport(fileContent: string): Promise<void>;
    confirmMerge(): Promise<void>;
    confirmReplace(): Promise<void>;
    resetAllData(): Promise<void>;
}

interface PendingImport {
    readonly fileContent: BackupContent;
    readonly plan: BackupImportPlan;
}

const COPY_FAILURE_REASON = 'Non riesco a creare la copia: riprova.';
const BACKUP_DATE_FAILURE_REASON = 'La copia è su Drive, ma non riesco a ricordare la data.';

const isSavingToDrive = ref(false);

export function useBackup(): UseBackup {
    const lastBackupDate = ref<string>();
    const importReadiness = ref<ImportReadiness>({ state: 'idle' });
    let pendingImport: PendingImport | undefined;

    async function loadLastBackupDate(): Promise<void> {
        lastBackupDate.value = await readLastBackupDate();
    }

    async function exportBackup(): Promise<void> {
        const localContent = await readLocalContent();
        const now = new Date();
        const backup = buildBackupFile(localContent, now);
        const fileName = backupFileName(now);
        downloadBackupFile(backup, fileName);
        const backupDate = todayLocalDate();
        await rememberBackupDate(backupDate);
    }

    async function saveBackupToDrive(): Promise<DriveBackupResult> {
        isSavingToDrive.value = true;
        try {
            return await authorizeAndUploadBackup();
        } finally {
            isSavingToDrive.value = false;
        }
    }

    async function authorizeAndUploadBackup(): Promise<DriveBackupResult> {
        const access = await requestDriveAccess();
        if (access.outcome !== 'granted') {
            return access;
        }
        return uploadBackup(access.accessToken);
    }

    async function uploadBackup(accessToken: string): Promise<DriveBackupResult> {
        const copiedAt = new Date();
        const file = await readDriveFile(copiedAt);
        if (file === undefined) {
            return { outcome: 'rejected', reason: COPY_FAILURE_REASON };
        }
        const upload = await uploadToBackupFolder(accessToken, file);
        if (upload.outcome === 'rejected') {
            return upload;
        }
        return rememberDriveBackup(copiedAt);
    }

    async function rememberDriveBackup(copiedAt: Date): Promise<DriveBackupResult> {
        const backupDate = toLocalDate(copiedAt);
        try {
            await rememberBackupDate(backupDate);
        } catch (error) {
            console.warn('Data della copia non salvata', error);
            return { outcome: 'rejected', reason: BACKUP_DATE_FAILURE_REASON };
        }
        return { outcome: 'saved' };
    }

    async function rememberBackupDate(backupDate: string): Promise<void> {
        await writeLastBackupDate(backupDate);
        lastBackupDate.value = backupDate;
    }

    async function prepareImport(fileContent: string): Promise<void> {
        const parsedJson = parseJson(fileContent);
        if (parsedJson === undefined) {
            importReadiness.value = { state: 'invalid', reason: 'Il file non contiene un JSON valido.' };
            return;
        }
        const validation = validateBackupFile(parsedJson);
        if (!validation.valid) {
            importReadiness.value = { state: 'invalid', reason: validation.reason };
            return;
        }
        const contentOfFile = validation.backup;
        const localContent = await readLocalContent();
        const plan = planImport(contentOfFile, localContent);
        pendingImport = { fileContent: contentOfFile, plan };
        const formatVersion = validation.backup.formatVersion;
        importReadiness.value = { state: 'ready', formatVersion, summary: plan.summary };
    }

    async function confirmMerge(): Promise<void> {
        if (!pendingImport) {
            return;
        }
        await applyMergeImport(pendingImport.plan);
        resetImportState();
    }

    async function confirmReplace(): Promise<void> {
        if (!pendingImport) {
            return;
        }
        await applyReplaceImport(pendingImport.fileContent);
        resetImportState();
    }

    function resetImportState(): void {
        pendingImport = undefined;
        importReadiness.value = { state: 'idle' };
    }

    async function resetAllData(): Promise<void> {
        await resetAllLocalData();
        lastBackupDate.value = undefined;
    }

    return {
        lastBackupDate,
        importReadiness,
        loadLastBackupDate,
        exportBackup,
        isSavingToDrive,
        saveBackupToDrive,
        prepareImport,
        confirmMerge,
        confirmReplace,
        resetAllData
    };
}

async function readLocalContent(): Promise<BackupContent> {
    const programs = await listAllPrograms();
    const workouts = await listAllWorkouts();
    return { programs, workouts };
}

async function readDriveFile(exportedAt: Date): Promise<DriveJsonFile | undefined> {
    try {
        const localContent = await readLocalContent();
        const backup = buildBackupFile(localContent, exportedAt);
        const name = timestampedBackupFileName(exportedAt);
        const content = serializeBackup(backup);
        return { name, content };
    } catch (error) {
        console.warn('Copia non creata', error);
        return undefined;
    }
}

function parseJson(fileContent: string): unknown {
    try {
        return JSON.parse(fileContent) as unknown;
    } catch {
        return undefined;
    }
}
