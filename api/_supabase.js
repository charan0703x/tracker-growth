function getConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

async function sbFetch(path, options) {
  const cfg = getConfig();
  if (!cfg) {
    const err = new Error('SUPABASE_NOT_CONFIGURED');
    err.code = 'SUPABASE_NOT_CONFIGURED';
    throw err;
  }
  const opts = options || {};
  const baseHeaders = {
    'apikey': cfg.key,
    'Content-Type': 'application/json',
    'User-Agent': 'BizGrowthLabs-Tracker/2.0'
  };
  if (!cfg.key.startsWith('sb_secret_') && !cfg.key.startsWith('sb_publishable_')) {
    baseHeaders['Authorization'] = 'Bearer ' + cfg.key;
  }
  const headers = Object.assign(baseHeaders, opts.headers || {});

  const res = await fetch(cfg.url + '/rest/v1/' + path, {
    method: opts.method || 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }

  if (!res.ok) {
    const msg = (data && (data.message || data.error_description || data.hint)) || ('Supabase error ' + res.status);
    const err = new Error(msg);
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data;
}

function formatClientForFrontend(row, reels, snapshotsByReelId) {
  const token = row.ig_access_token || '';
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    handle: row.handle || '',
    industry: row.industry || '',
    status: row.status || 'active',
    monthlyTargetViews: Number(row.monthly_target_views) || 0,
    followersCount: Number(row.followers_count) || 0,
    previousFollowers: Number(row.previous_followers) || 0,
    campaignStart: row.campaign_start || '',
    campaignEnd: row.campaign_end || '',
    createdAt: row.created_at,
    instagramApi: {
      status: row.ig_api_status || 'disconnected',
      accountId: row.ig_account_id || '',
      hasToken: Boolean(token),
      lastSyncAt: row.ig_last_sync_at || null,
      lastError: row.ig_last_error || ''
    },
    reels: (reels || []).map(r => ({
      id: r.id,
      shortcode: r.shortcode,
      url: r.url,
      caption: r.caption || '',
      thumbnail: r.thumbnail_url || '',
      publishedAt: r.published_at || '',
      addedAt: r.added_at,
      lastUpdatedAt: r.last_updated_at,
      dataSource: r.data_source || 'manual',
      category: r.category || '',
      currentViews: Number(r.current_views) || 0,
      previousViews: Number(r.previous_views) || 0,
      likesCount: Number(r.likes_count) || 0,
      commentsCount: Number(r.comments_count) || 0,
      snapshots: (snapshotsByReelId[r.id] || []).map(s => ({
        date: s.snapshot_date,
        views: Number(s.views) || 0,
        source: s.source || 'manual'
      }))
    }))
  };
}

function extractShortcode(urlStr) {
  const m = String(urlStr || '').trim().match(/instagram\.com\/(?:reels?|p|tv)\/([A-Za-z0-9_-]+)/i);
  return m ? m[1] : null;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

module.exports = { getConfig, sbFetch, formatClientForFrontend, extractShortcode, todayISO };
