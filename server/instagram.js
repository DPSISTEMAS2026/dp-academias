const GRAPH_BASE = 'https://graph.facebook.com/v22.0';
const CACHE_TTL_MS = 4 * 60 * 60 * 1000; // 4 horas

function normalizePosts(rawList = []) {
  return (Array.isArray(rawList) ? rawList : [])
    .map((item) => {
      const mediaType = String(item.media_type || 'IMAGE').toUpperCase();
      const imageUrl = mediaType === 'VIDEO'
        ? (item.thumbnail_url || item.media_url || '')
        : (item.media_url || item.thumbnail_url || '');
      if (!imageUrl) return null;
      return {
        id: String(item.id || ''),
        caption: typeof item.caption === 'string' ? item.caption : '',
        mediaType,
        imageUrl,
        mediaUrl: item.media_url || imageUrl,
        permalink: item.permalink || '',
        timestamp: item.timestamp || null,
      };
    })
    .filter(Boolean);
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const msg = data?.error?.message || `Instagram Graph API HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function fetchInstagramFromGraph(igUserId, accessToken, limit = 12) {
  const safeId = encodeURIComponent(String(igUserId).trim());
  const safeToken = encodeURIComponent(String(accessToken).trim());
  const safeLimit = Math.min(Math.max(Number(limit) || 12, 1), 24);

  const [profile, media] = await Promise.all([
    fetchJson(`${GRAPH_BASE}/${safeId}?fields=id,username,name,followers_count,media_count&access_token=${safeToken}`),
    fetchJson(`${GRAPH_BASE}/${safeId}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=${safeLimit}&access_token=${safeToken}`),
  ]);

  return {
    igUserId: String(profile.id || igUserId),
    username: profile.username || null,
    accountName: profile.name || null,
    followersCount: typeof profile.followers_count === 'number' ? profile.followers_count : null,
    posts: normalizePosts(media.data),
  };
}

async function getAcademyInstagramFeed(supabase, academiaId, options = {}) {
  const { forceRefresh = false, limit = 12 } = options;
  const { data: row, error } = await supabase
    .from('instagram_integrations')
    .select('academia_id, ig_user_id, username, account_name, followers_count, access_token, cached_posts, last_synced_at')
    .eq('academia_id', academiaId)
    .maybeSingle();

  if (error) throw error;
  if (!row || !row.access_token || !row.ig_user_id) {
    return {
      connected: false,
      username: null,
      accountName: null,
      followersCount: null,
      posts: [],
      lastSyncedAt: null,
    };
  }

  const cachedPosts = Array.isArray(row.cached_posts) ? row.cached_posts : [];
  const lastSyncedMs = row.last_synced_at ? new Date(row.last_synced_at).getTime() : 0;
  const isFresh = lastSyncedMs > 0 && (Date.now() - lastSyncedMs) < CACHE_TTL_MS && cachedPosts.length > 0;

  if (!forceRefresh && isFresh) {
    return {
      connected: true,
      igUserId: row.ig_user_id,
      username: row.username,
      accountName: row.account_name,
      followersCount: row.followers_count,
      posts: cachedPosts.slice(0, limit),
      lastSyncedAt: row.last_synced_at,
    };
  }

  try {
    const fresh = await fetchInstagramFromGraph(row.ig_user_id, row.access_token, Math.max(limit, 12));
    const syncedAt = new Date().toISOString();
    await supabase
      .from('instagram_integrations')
      .update({
        username: fresh.username,
        account_name: fresh.accountName,
        followers_count: fresh.followersCount,
        cached_posts: fresh.posts,
        last_synced_at: syncedAt,
        updated_at: syncedAt,
      })
      .eq('academia_id', academiaId);

    return {
      connected: true,
      igUserId: fresh.igUserId,
      username: fresh.username,
      accountName: fresh.accountName,
      followersCount: fresh.followersCount,
      posts: fresh.posts.slice(0, limit),
      lastSyncedAt: syncedAt,
    };
  } catch (err) {
    if (cachedPosts.length > 0 && !forceRefresh) {
      return {
        connected: true,
        igUserId: row.ig_user_id,
        username: row.username,
        accountName: row.account_name,
        followersCount: row.followers_count,
        posts: cachedPosts.slice(0, limit),
        lastSyncedAt: row.last_synced_at,
        stale: true,
      };
    }
    throw err;
  }
}

async function connectAcademyInstagram(supabase, academiaId, { igUserId, accessToken }) {
  const cleanId = String(igUserId || '').trim();
  const cleanToken = String(accessToken || '').trim();
  if (!cleanId || !cleanToken) {
    throw new Error('Debes indicar el ID de cuenta de Instagram y el token de acceso.');
  }
  const fresh = await fetchInstagramFromGraph(cleanId, cleanToken, 12);
  const now = new Date().toISOString();
  const { error } = await supabase
    .from('instagram_integrations')
    .upsert({
      academia_id: academiaId,
      ig_user_id: fresh.igUserId,
      username: fresh.username,
      account_name: fresh.accountName,
      followers_count: fresh.followersCount,
      access_token: cleanToken,
      cached_posts: fresh.posts,
      last_synced_at: now,
      updated_at: now,
    }, { onConflict: 'academia_id' });

  if (error) throw error;
  return {
    connected: true,
    igUserId: fresh.igUserId,
    username: fresh.username,
    accountName: fresh.accountName,
    followersCount: fresh.followersCount,
    postsCount: fresh.posts.length,
    posts: fresh.posts,
    lastSyncedAt: now,
  };
}

function buildInstagramOAuthUrl({ appId, configId, redirectUri, state }) {
  const params = new URLSearchParams({
    client_id: String(appId),
    config_id: String(configId),
    redirect_uri: String(redirectUri),
    response_type: 'code',
    override_default_response_type: 'true',
    display: 'popup',
    state: String(state),
  });
  return `https://www.facebook.com/v22.0/dialog/oauth?${params.toString()}`;
}

async function discoverInstagramAccountId(accessToken, appId, appSecret) {
  const safeToken = encodeURIComponent(accessToken);

  // 1) En Unified Login (SUAT), debug_token entrega los target_ids autorizados en granular_scopes
  if (appId && appSecret) {
    try {
      const appToken = encodeURIComponent(`${appId}|${appSecret}`);
      const dbg = await fetchJson(`${GRAPH_BASE}/debug_token?input_token=${safeToken}&access_token=${appToken}`);
      const scopes = Array.isArray(dbg?.data?.granular_scopes) ? dbg.data.granular_scopes : [];
      for (const sc of scopes) {
        if (String(sc?.scope || '').includes('instagram') && Array.isArray(sc?.target_ids) && sc.target_ids.length > 0) {
          return String(sc.target_ids[0]);
        }
      }
    } catch {
      // continuar con fallback
    }
  }

  // 2) Fallback: cuentas de Instagram vinculadas a páginas de Facebook
  try {
    const pages = await fetchJson(`${GRAPH_BASE}/me/accounts?fields=instagram_business_account{id}&access_token=${safeToken}`);
    for (const p of pages?.data || []) {
      if (p?.instagram_business_account?.id) return String(p.instagram_business_account.id);
    }
  } catch {
    // continuar con fallback
  }

  // 3) Fallback: /me directo si es Instagram User Token
  const me = await fetchJson(`${GRAPH_BASE}/me?fields=id&access_token=${safeToken}`);
  if (me?.id) return String(me.id);

  throw new Error('No se encontró ninguna cuenta profesional de Instagram autorizada.');
}

async function exchangeInstagramOAuthCode({ appId, appSecret, redirectUri, code }) {
  const params = new URLSearchParams({
    client_id: String(appId),
    client_secret: String(appSecret),
    redirect_uri: String(redirectUri),
    code: String(code),
  });
  const tokenData = await fetchJson(`${GRAPH_BASE}/oauth/access_token?${params.toString()}`);
  const accessToken = tokenData?.access_token;
  if (!accessToken) throw new Error('Meta no devolvió un token de acceso válido.');
  const igUserId = await discoverInstagramAccountId(accessToken, appId, appSecret);
  return { igUserId, accessToken };
}

export {
  fetchInstagramFromGraph,
  getAcademyInstagramFeed,
  connectAcademyInstagram,
  buildInstagramOAuthUrl,
  exchangeInstagramOAuthCode,
};
