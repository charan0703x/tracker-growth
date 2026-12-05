// Fetches public Instagram Reel views, thumbnail, caption & publish date via Apify (zero client login needed!)

function hasApifyToken() {
  return Boolean((process.env.APIFY_API_TOKEN || '').trim());
}

function normalizeViews(item) {
  const candidates = [
    item.videoPlayCount,
    item.playCount,
    item.videoViewCount,
    item.viewCount,
    item.views
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (!isNaN(n) && n > 0) return Math.round(n);
  }
  return 0;
}

async function fetchPublicReelsViaApify(reelUrls) {
  const token = (process.env.APIFY_API_TOKEN || '').trim();
  if (!token) {
    return { configured: false, items: [] };
  }
  const uniqueUrls = Array.from(new Set((reelUrls || []).map(u => String(u || '').trim()).filter(Boolean)));
  if (!uniqueUrls.length) {
    return { configured: true, items: [] };
  }

  const endpoint = 'https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=' +
    encodeURIComponent(token);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      directUrls: uniqueUrls,
      resultsType: 'posts',
      resultsLimit: uniqueUrls.length
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error('Apify request failed (' + res.status + '): ' + errText.slice(0, 180));
  }

  const data = await res.json();
  const rows = Array.isArray(data) ? data : [];

  const parsed = rows.map(item => {
    const code = item.shortCode || item.code || '';
    const views = normalizeViews(item);
    return {
      shortcode: String(code),
      url: item.url || '',
      caption: item.caption ? String(item.caption).slice(0, 300) : '',
      thumbnail: item.displayUrl || item.thumbnailUrl || '',
      publishedAt: item.timestamp ? String(item.timestamp).slice(0, 10) : '',
      views
    };
  });

  return { configured: true, items: parsed };
}

module.exports = {
  hasApifyToken,
  fetchPublicReelsViaApify
};
