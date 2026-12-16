/**
 * Mercado Pago Chile OAuth 1-clic por sede/academia.
 * Permite que cada administrador conecte su propia cuenta de Mercado Pago
 * sin copiar/pegar access tokens manualmente y mantiene el token vigente con refresh_token.
 */

export function getMpOAuthConfig(fallbackBaseUrl = 'https://dp-academias.onrender.com') {
    const clientId = String(process.env.MP_CLIENT_ID || process.env.MP_APP_ID || '').trim();
    const clientSecret = String(process.env.MP_CLIENT_SECRET || '').trim();
    const redirectUri = String(
        process.env.MP_REDIRECT_URI || `${String(fallbackBaseUrl).replace(/\/+$/, '')}/api/mercadopago/callback`
    ).trim();
    return {
        configured: Boolean(clientId && clientSecret),
        clientId,
        clientSecret,
        redirectUri,
    };
}

export function buildMpOAuthUrl({ clientId, redirectUri, state }) {
    const params = new URLSearchParams({
        client_id: clientId,
        response_type: 'code',
        platform_id: 'mp',
        state,
        redirect_uri: redirectUri,
    });
    return `https://auth.mercadopago.cl/authorization?${params.toString()}`;
}

export async function exchangeMpOAuthCode({ clientId, clientSecret, redirectUri, code }) {
    const res = await fetch('https://api.mercadopago.com/oauth/token', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
        body: JSON.stringify({
            client_id: clientId,
            client_secret: clientSecret,
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
        }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.access_token) {
        const msg = data?.message || data?.error_description || data?.error || `HTTP ${res.status}`;
        throw new Error(`No se pudo completar la autorización de Mercado Pago: ${msg}`);
    }
    const expiresInSec = Number(data.expires_in) || 15552000; // 180 días por defecto
    const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();
    return {
        accessToken: String(data.access_token),
        refreshToken: data.refresh_token ? String(data.refresh_token) : null,
        publicKey: data.public_key ? String(data.public_key) : null,
        userId: data.user_id != null ? String(data.user_id) : null,
        expiresAt,
    };
}

export async function refreshMpOAuthToken({ clientId, clientSecret, refreshToken }) {
    const res = await fetch('https://api.mercadopago.com/oauth/token', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        },
        body: JSON.stringify({
            client_id: clientId,
            client_secret: clientSecret,
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
        }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.access_token) {
        const msg = data?.message || data?.error_description || data?.error || `HTTP ${res.status}`;
        throw new Error(`No se pudo renovar el token de Mercado Pago: ${msg}`);
    }
    const expiresInSec = Number(data.expires_in) || 15552000;
    const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();
    return {
        accessToken: String(data.access_token),
        refreshToken: data.refresh_token ? String(data.refresh_token) : refreshToken,
        publicKey: data.public_key ? String(data.public_key) : null,
        userId: data.user_id != null ? String(data.user_id) : null,
        expiresAt,
    };
}

export async function fetchMpUserProfile(accessToken) {
    try {
        const res = await fetch('https://api.mercadopago.com/users/me', {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: 'application/json',
            },
        });
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (!data) return null;
        return {
            userId: data.id != null ? String(data.id) : null,
            email: data.email ? String(data.email).trim().toLowerCase() : null,
            nickname: data.nickname ? String(data.nickname) : null,
            firstName: data.first_name ? String(data.first_name) : '',
            lastName: data.last_name ? String(data.last_name) : '',
            siteId: data.site_id ? String(data.site_id) : null,
        };
    } catch {
        return null;
    }
}
