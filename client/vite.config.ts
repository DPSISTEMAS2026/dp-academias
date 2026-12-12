import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'dev-instagram-preview',
      configureServer(server) {
        server.middlewares.use('/__dev-instagram', async (_req, res) => {
          const igUserId = process.env.DEV_IG_USER_ID || '';
          const accessToken = process.env.DEV_IG_TOKEN || '';
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          if (!igUserId || !accessToken) {
            res.end(JSON.stringify({ connected: false, username: null, posts: [] }));
            return;
          }
          try {
            const base = 'https://graph.facebook.com/v22.0';
            const [pRes, mRes] = await Promise.all([
              fetch(`${base}/${encodeURIComponent(igUserId)}?fields=id,username,name,followers_count&access_token=${encodeURIComponent(accessToken)}`),
              fetch(`${base}/${encodeURIComponent(igUserId)}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=12&access_token=${encodeURIComponent(accessToken)}`),
            ]);
            const profile: any = await pRes.json();
            const media: any = await mRes.json();
            const posts = (Array.isArray(media?.data) ? media.data : [])
              .map((item: any) => {
                const mediaType = String(item.media_type || 'IMAGE').toUpperCase();
                const imageUrl = mediaType === 'VIDEO' ? (item.thumbnail_url || item.media_url || '') : (item.media_url || item.thumbnail_url || '');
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
            res.end(JSON.stringify({
              connected: true,
              username: profile?.username || null,
              accountName: profile?.name || null,
              followersCount: profile?.followers_count ?? null,
              posts,
              lastSyncedAt: new Date().toISOString(),
            }));
          } catch (err: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ connected: false, error: err?.message || 'Error' }));
          }
        });
      },
    },
  ],
  envDir: '../',
  base: process.env.VITE_BASE || '/',
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
  },
  build: {
    sourcemap: false,
  },
})
