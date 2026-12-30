interface GoogleTokenResponse {
    readonly access_token: string;
    readonly error?: string;
    readonly error_description?: string;
}

interface GoogleWindowError {
    readonly type: string;
    readonly message?: string;
}

interface GoogleTokenClientConfig {
    readonly client_id: string;
    readonly scope: string;
    readonly callback: (response: GoogleTokenResponse) => void;
    readonly error_callback: (error: GoogleWindowError) => void;
}

interface GoogleTokenClient {
    readonly requestAccessToken: (overrides: { readonly prompt: string }) => void;
}

interface GoogleOAuth2 {
    readonly initTokenClient: (config: GoogleTokenClientConfig) => GoogleTokenClient;
    readonly hasGrantedAllScopes: (response: GoogleTokenResponse, scope: string) => boolean;
}

interface Window {
    readonly google?: { readonly accounts: { readonly oauth2: GoogleOAuth2 } };
}
