import { ref, type Ref } from 'vue';

import { loadGoogleIdentity } from '@/drive/googleIdentityScript';

export type GoogleIdentityStatus = 'loading' | 'ready' | 'unavailable';

export function useGoogleIdentity(): Ref<GoogleIdentityStatus> {
    const status = ref<GoogleIdentityStatus>('loading');

    async function load(): Promise<void> {
        const isLoaded = await loadGoogleIdentity();
        status.value = isLoaded ? 'ready' : 'unavailable';
    }

    void load();
    return status;
}
