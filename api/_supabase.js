// Shared Supabase REST helper (zero external npm dependencies; uses native Node 18+ fetch)

function getConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) {
    return null;
  }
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
  const keyTrimmed = cfg.key.trim();
  const baseHeaders = {
    'apikey': keyTrimmed,
    'Content-Type': 'application/json',
    'User-Agent': 'BizGrowthLabs-Tracker/1.0'
  };
  // Only legacy JWT service_role keys (eyJ...) should be sent as Bearer tokens; new sb_secret_ keys use apikey only
  if (!keyTrimmed.startsWith('sb_secret_') && !keyTrimmed.startsWith('sb_publishable_')) {
    baseHeaders['Authorization'] = 'Bearer ' + keyTrimmed;
  }
  const headers = Object.assign(baseHeaders, opts.headers || {});

  const res = await fetch(cfg.url + '/rest/v1/' + path, {
    method: opts.method || 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (e) {
    data = text;
  }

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
  const tokenPreview = token
    ? (token.length > 10 ? token.slice(0, 6) + '...' + token.slice(-4) : 'Configured')
    : '';

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    handle: row.handle || '',
    industry: row.industry || '',
    status: row.status || 'active',
    monthlyTargetViews: Number(row.monthly_target_views) || 0,
    campaignStart: row.campaign_start || '',
    campaignEnd: row.campaign_end || '',
    createdAt: row.created_at,
    instagramApi: {
      status: row.ig_api_status || 'disconnected',
      accountId: row.ig_account_id || '',
      tokenPreview,
      hasToken: Boolean(token),
      refreshIntervalHours: Number(row.ig_refresh_interval_hours) || 24,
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
      currentViews: Number(r.current_views) || 0,
      previousViews: Number(r.previous_views) || 0,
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

module.exports = {
  getConfig,
  sbFetch,
  formatClientForFrontend,
  extractShortcode,
  todayISO
};
