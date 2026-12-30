const GOOGLE_IDENTITY_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

let pendingLoad: Promise<boolean> | undefined;

export function loadGoogleIdentity(): Promise<boolean> {
    pendingLoad ??= appendScript();
    return pendingLoad;
}

function appendScript(): Promise<boolean> {
    return new Promise((resolve) => {
        const script = document.createElement('script');
        const giveUp = (): void => {
            script.remove();
            pendingLoad = undefined;
            resolve(false);
        };
        const checkLibrary = (): void => {
            if (window.google === undefined) {
                giveUp();
                return;
            }
            resolve(true);
        };
        script.src = GOOGLE_IDENTITY_SCRIPT_URL;
        script.addEventListener('load', checkLibrary);
        script.addEventListener('error', giveUp);
        document.head.append(script);
    });
}
