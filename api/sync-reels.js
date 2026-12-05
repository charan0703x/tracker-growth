// Automatic Public Reel Sync via Apify (zero client login!) + daily Vercel Cron
const { sbFetch, extractShortcode, todayISO } = require('./_supabase');
const { hasApifyToken, fetchPublicReelsViaApify } = require('./_apify');

async function syncClientsWithApify(clients) {
  if (!hasApifyToken()) {
    return { ok: false, error: 'APIFY_API_TOKEN is not set in Vercel Environment Variables.' };
  }

  const allReels = [];
  const clientById = {};
  for (const c of clients) {
    clientById[c.id] = c;
    const reels = await sbFetch('reels?client_id=eq.' + encodeURIComponent(c.id) + '&select=*');
    for (const r of reels) allReels.push(r);
  }

  if (!allReels.length) {
    return { ok: true, updatedReels: 0, message: 'No reels to sync yet.' };
  }

  const urls = allReels.map(r => r.url);
  const { items } = await fetchPublicReelsViaApify(urls);

  const byCode = {};
  for (const item of items) {
    const code = (item.shortcode || extractShortcode(item.url) || '').toLowerCase();
    if (code) byCode[code] = item;
  }

  const nowIso = new Date().toISOString();
  const today = todayISO();
  let updatedReels = 0;
  const touchedClients = new Set();

  for (const reel of allReels) {
    const match = byCode[(reel.shortcode || '').toLowerCase()];
    if (!match) continue;

    const newViews = match.views > 0 ? match.views : Number(reel.current_views) || 0;
    const prevViews = newViews !== Number(reel.current_views) ? Number(reel.current_views) : Number(reel.previous_views);

    await sbFetch('reels?id=eq.' + encodeURIComponent(reel.id), {
      method: 'PATCH',
      body: {
        caption: match.caption || reel.caption,
        thumbnail_url: match.thumbnail || reel.thumbnail_url,
        published_at: match.publishedAt || reel.published_at,
        previous_views: prevViews,
        current_views: newViews,
        data_source: 'api',
        last_updated_at: nowIso
      }
    });

    await sbFetch('reel_snapshots?on_conflict=reel_id,snapshot_date', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates' },
      body: {
        reel_id: reel.id,
        snapshot_date: today,
        views: newViews,
        source: 'api'
      }
    });

    touchedClients.add(reel.client_id);
    updatedReels++;
  }

  for (const cid of touchedClients) {
    await sbFetch('clients?id=eq.' + encodeURIComponent(cid), {
      method: 'PATCH',
      body: {
        ig_api_status: 'connected',
        ig_last_sync_at: nowIso,
        ig_last_error: ''
      }
    });
  }

  return { ok: true, updatedReels, syncedAt: nowIso };
}

module.exports = async function handler(req, res) {
  try {
    const slug = (req.query && req.query.slug) || (req.body && req.body.slug) || null;
    const isCron = Boolean(req.headers['x-vercel-cron']);
    const adminPass = process.env.ADMIN_PASSCODE || '07052006';
    const providedPass = req.headers['x-admin-passcode'] || '';

    if (!isCron && !slug && providedPass !== adminPass) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const query = slug
      ? 'clients?slug=eq.' + encodeURIComponent(slug) + '&status=eq.active&select=*'
      : 'clients?status=eq.active&select=*';

    const clients = await sbFetch(query);
    const result = await syncClientsWithApify(clients);

    if (!result.ok) {
      return res.status(503).json(result);
    }
    return res.status(200).json(result);
  } catch (err) {
    if (err.code === 'SUPABASE_NOT_CONFIGURED') {
      return res.status(503).json({ error: 'Supabase environment variables are not configured in Vercel.' });
    }
    return res.status(500).json({ error: err.message || 'Sync failed' });
  }
};
