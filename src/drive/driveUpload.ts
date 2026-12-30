import { BACKUP_FOLDER_NAME } from './driveConfig';

export interface DriveJsonFile {
    readonly name: string;
    readonly content: string;
}

export type DriveUpload =
    | { readonly outcome: 'saved' }
    | { readonly outcome: 'rejected'; readonly reason: string };

const FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const JSON_MIME_TYPE = 'application/json';
const JSON_CONTENT_TYPE = `${JSON_MIME_TYPE}; charset=UTF-8`;
const UPLOAD_FAILURE_REASON = 'Non riesco a salvare su Drive: controlla la connessione e riprova.';

export async function uploadToBackupFolder(accessToken: string, file: DriveJsonFile): Promise<DriveUpload> {
    try {
        const existingFolderId = await findBackupFolderId(accessToken);
        const folderId = existingFolderId ?? await createBackupFolder(accessToken);
        await uploadJsonFile(accessToken, folderId, file);
        return { outcome: 'saved' };
    } catch (error) {
        console.warn('Copia non salvata su Drive', error);
        return { outcome: 'rejected', reason: UPLOAD_FAILURE_REASON };
    }
}

async function findBackupFolderId(accessToken: string): Promise<string | undefined> {
    const search = new URLSearchParams({
        q: `name = '${BACKUP_FOLDER_NAME}' and mimeType = '${FOLDER_MIME_TYPE}' and trashed = false`,
        fields: 'files(id)'
    });
    const query = search.toString();
    const response = await sendToDrive(accessToken, `${FILES_URL}?${query}`);
    const { files } = await response.json() as { readonly files: readonly { readonly id: string }[] };
    return files[0]?.id;
}

async function createBackupFolder(accessToken: string): Promise<string> {
    const metadata = { name: BACKUP_FOLDER_NAME, mimeType: FOLDER_MIME_TYPE };
    const body = JSON.stringify(metadata);
    const headers = { 'Content-Type': JSON_CONTENT_TYPE };
    const request: RequestInit = { method: 'POST', headers, body };
    const response = await sendToDrive(accessToken, `${FILES_URL}?fields=id`, request);
    const folder = await response.json() as { readonly id: string };
    return folder.id;
}

async function uploadJsonFile(accessToken: string, folderId: string, file: DriveJsonFile): Promise<void> {
    const boundary = `backup-${crypto.randomUUID()}`;
    const body = toMultipartBody(boundary, folderId, file);
    const headers = { 'Content-Type': `multipart/related; boundary=${boundary}` };
    const request: RequestInit = { method: 'POST', headers, body };
    await sendToDrive(accessToken, UPLOAD_URL, request);
}

function toMultipartBody(boundary: string, folderId: string, file: DriveJsonFile): string {
    const metadata = { name: file.name, mimeType: JSON_MIME_TYPE, parents: [folderId] };
    const serializedMetadata = JSON.stringify(metadata);
    const lines = [
        `--${boundary}`,
        `Content-Type: ${JSON_CONTENT_TYPE}`,
        '',
        serializedMetadata,
        `--${boundary}`,
        `Content-Type: ${JSON_CONTENT_TYPE}`,
        '',
        file.content,
        `--${boundary}--`
    ];
    return lines.join('\r\n');
}

async function sendToDrive(accessToken: string, url: string, request: RequestInit = {}): Promise<Response> {
    const headers = new Headers(request.headers);
    headers.set('Authorization', `Bearer ${accessToken}`);
    const authorizedRequest: RequestInit = { ...request, headers };
    const response = await fetch(url, authorizedRequest);
    if (!response.ok) {
        const detail = await response.text();
        throw new Error(`Drive ha risposto ${response.status}: ${detail}`);
    }
    return response;
}
