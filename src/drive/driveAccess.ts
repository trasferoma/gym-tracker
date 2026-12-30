import { DRIVE_FILE_SCOPE, GOOGLE_CLIENT_ID } from './driveConfig';

export type DriveAccess =
    | { readonly outcome: 'granted'; readonly accessToken: string }
    | { readonly outcome: 'cancelled' }
    | { readonly outcome: 'rejected'; readonly reason: string };

type FinishAccess = (access: DriveAccess) => void;

const AUTH_TIMEOUT_MS = 180_000;
const TIMEOUT_REASON = 'Google non ha risposto in tempo: riprova.';
const BLOCKED_WINDOW_REASON = 'La finestra di Google non si è aperta: consenti le finestre a comparsa e riprova.';
const REFUSED_REASON = 'Google non ha concesso l\'accesso a Drive: riprova.';
const MISSING_SCOPE_REASON = 'Per salvare su Drive serve il permesso richiesto da Google: riprova e consentilo.';

export function requestDriveAccess(): Promise<DriveAccess> {
    return new Promise((resolve) => {
        const timedOut = rejectAccess(TIMEOUT_REASON);
        const giveUpTimer = setTimeout(resolve, AUTH_TIMEOUT_MS, timedOut);
        const finish: FinishAccess = (access) => {
            clearTimeout(giveUpTimer);
            resolve(access);
        };
        openConsentWindow(finish);
    });
}

function openConsentWindow(finish: FinishAccess): void {
    try {
        const oauth2 = window.google!.accounts.oauth2;
        const answer = (response: GoogleTokenResponse): void => {
            const access = readTokenResponse(oauth2, response);
            finish(access);
        };
        const fail = (error: GoogleWindowError): void => {
            const access = readWindowError(error);
            finish(access);
        };
        const config: GoogleTokenClientConfig = {
            client_id: GOOGLE_CLIENT_ID,
            scope: DRIVE_FILE_SCOPE,
            callback: answer,
            error_callback: fail
        };
        const tokenClient = oauth2.initTokenClient(config);
        tokenClient.requestAccessToken({ prompt: '' });
    } catch (error) {
        console.warn('Accesso a Drive non richiesto', error);
        const refused = rejectAccess(REFUSED_REASON);
        finish(refused);
    }
}

function readTokenResponse(oauth2: GoogleOAuth2, response: GoogleTokenResponse): DriveAccess {
    if (response.error === 'access_denied') {
        return { outcome: 'cancelled' };
    }
    if (response.error !== undefined) {
        console.warn('Accesso a Drive rifiutato', response.error, response.error_description);
        return rejectAccess(REFUSED_REASON);
    }
    const isScopeGranted = oauth2.hasGrantedAllScopes(response, DRIVE_FILE_SCOPE);
    if (!isScopeGranted) {
        return rejectAccess(MISSING_SCOPE_REASON);
    }
    return { outcome: 'granted', accessToken: response.access_token };
}

function readWindowError(error: GoogleWindowError): DriveAccess {
    if (error.type === 'popup_closed') {
        return { outcome: 'cancelled' };
    }
    console.warn('Finestra di Google non riuscita', error.type, error.message);
    const reason = error.type === 'popup_failed_to_open' ? BLOCKED_WINDOW_REASON : REFUSED_REASON;
    return rejectAccess(reason);
}

function rejectAccess(reason: string): DriveAccess {
    return { outcome: 'rejected', reason };
}
