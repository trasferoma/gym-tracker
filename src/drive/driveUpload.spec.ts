import { afterEach, describe, expect, it, vi } from 'vitest';

import { uploadToBackupFolder } from './driveUpload';

afterEach(() => {
    vi.unstubAllGlobals();
});

function stubDrive(existingFolders: readonly { id: string }[]) {
    const fetchStub = vi.fn((_url: string, request: RequestInit) => {
        const isSearch = request.method === undefined;
        const payload = isSearch ? { files: existingFolders } : { id: 'new-folder' };
        const body = JSON.stringify(payload);
        const response = new Response(body);
        return Promise.resolve(response);
    });
    vi.stubGlobal('fetch', fetchStub);
    return fetchStub;
}

describe('cartella delle copie su Drive', () => {
    it.each([
        { rule: 'esistente viene riusata', folders: [{ id: 'old-folder' }], folderId: 'old-folder', calls: 2 },
        { rule: 'mancante viene creata', folders: [], folderId: 'new-folder', calls: 3 }
    ])('$rule', async ({ folders, folderId, calls }) => {
        const fetchStub = stubDrive(folders);

        const upload = await uploadToBackupFolder('token', { name: 'copia.json', content: '{}' });

        expect(upload).toEqual({ outcome: 'saved' });
        expect(fetchStub).toHaveBeenCalledTimes(calls);
        expect(fetchStub.mock.lastCall?.[1].body).toContain(`"parents":["${folderId}"]`);
    });
});
