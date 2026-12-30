import { toLocalDate, toLocalTime } from '@/domain/localDate';
import { BACKUP_FORMAT_VERSION, type BackupContent, type BackupFile } from './backupFormat';

export function buildBackupFile(content: BackupContent, exportedAt: Date): BackupFile {
    return {
        formatVersion: BACKUP_FORMAT_VERSION,
        exportedAt: exportedAt.toISOString(),
        programs: content.programs,
        workouts: content.workouts
    };
}

export function backupFileName(exportedAt: Date): string {
    return `gym-tracker-backup-${toLocalDate(exportedAt)}.json`;
}

export function timestampedBackupFileName(exportedAt: Date): string {
    const day = toLocalDate(exportedAt);
    const time = toLocalTime(exportedAt).replaceAll(':', '-');
    return `gym-tracker-backup-${day}_${time}.json`;
}

export function serializeBackup(backup: BackupFile): string {
    return JSON.stringify(backup, null, 2);
}

export function downloadBackupFile(backup: BackupFile, fileName: string): void {
    const json = serializeBackup(backup);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
}
