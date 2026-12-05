const { sbFetch, formatClientForFrontend, extractShortcode, todayISO } = require('./_supabase');
const { hasApifyToken, fetchPublicReelsViaApify } = require('./_apify');

module.exports = async function handler(req, res) {
  const slug = String((req.query && req.query.slug) || '').trim().toLowerCase();
  if (!slug) return res.status(400).json({ error: 'Missing client slug' });

  try {
    const found = await sbFetch('clients?slug=eq.' + encodeURIComponent(slug) + '&select=*');
    if (!found || !found.length) return res.status(404).json({ error: 'Client portal not found' });
    const clientRow = found[0];
    if (clientRow.status !== 'active') return res.status(403).json({ error: 'inactive', clientName: clientRow.name });

    if (req.method === 'GET') {
      const reels = await sbFetch('reels?client_id=eq.' + encodeURIComponent(clientRow.id) + '&select=*&order=added_at.desc');
      const snapMap = {};
      if (reels.length > 0) {
        const ids = reels.map(r => r.id).join(',');
        const snaps = await sbFetch('reel_snapshots?reel_id=in.(' + ids + ')&select=*&order=snapshot_date.asc');
        for (const s of snaps) { (snapMap[s.reel_id] = snapMap[s.reel_id] || []).push(s); }
      }
      return res.status(200).json({ mode: 'cloud', client: formatClientForFrontend(clientRow, reels, snapMap) });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const action = body.action;

      if (action === 'add_reel') {
        const code = extractShortcode(body.url);
        if (!code) return res.status(400).json({ error: 'Invalid Instagram Reel URL' });
        const today = todayISO();
        let views = Math.max(0, Math.round(Number(body.currentViews) || 0));
        let likes = Math.max(0, Math.round(Number(body.likesCount) || 0));
        let comments = Math.max(0, Math.round(Number(body.commentsCount) || 0));
        let caption = (body.caption || '').trim();
        let thumbnail = (body.thumbnail || '').trim();
        let publishedAt = body.publishedAt || today;
        let dataSource = 'manual';

        if (hasApifyToken()) {
          try {
            const { items } = await fetchPublicReelsViaApify([body.url]);
            const match = items && items[0];
            if (match) {
              if (match.views > 0) views = match.views;
              if (match.likes > 0) likes = match.likes;
              if (match.comments > 0) comments = match.comments;
              if (match.caption && !caption) caption = match.caption;
              if (match.thumbnail && !thumbnail) thumbnail = match.thumbnail;
              if (match.publishedAt) publishedAt = match.publishedAt;
              dataSource = 'api';
            }
          } catch (e) {}
        }

        const created = await sbFetch('reels', {
          method: 'POST',
          headers: { 'Prefer': 'return=representation' },
          body: {
            client_id: clientRow.id,
            shortcode: code,
            url: body.url,
            caption: caption || ('Instagram Reel ' + code),
            thumbnail_url: thumbnail,
            published_at: publishedAt,
            category: (body.category || '').trim(),
            data_source: dataSource,
            current_views: views,
            previous_views: views,
            likes_count: likes,
            comments_count: comments
          }
        });
        const reel = created[0];
        await sbFetch('reel_snapshots?on_conflict=reel_id,snapshot_date', {
          method: 'POST',
          headers: { 'Prefer': 'resolution=merge-duplicates' },
          body: { reel_id: reel.id, snapshot_date: today, views, source: dataSource }
        });
        return res.status(201).json({ ok: true, reel, autoFetched: dataSource === 'api' });
      }

      if (action === 'update_reel_views') {
        const existing = await sbFetch('reels?id=eq.' + encodeURIComponent(body.reelId) + '&client_id=eq.' + encodeURIComponent(clientRow.id) + '&select=*');
        if (!existing || !existing.length) return res.status(404).json({ error: 'Reel not found' });
        const r = existing[0];
        const newViews = Math.max(0, Math.round(Number(body.views) || 0));
        const snapDate = body.date || todayISO();
        const prevViews = newViews !== Number(r.current_views) ? Number(r.current_views) : Number(r.previous_views);
        const patch = {
          previous_views: prevViews,
          current_views: newViews,
          data_source: 'manual',
          last_updated_at: new Date().toISOString()
        };
        if (typeof body.category === 'string') patch.category = body.category.trim();
        if (body.likesCount !== undefined) patch.likes_count = Math.max(0, Math.round(Number(body.likesCount) || 0));
        if (body.commentsCount !== undefined) patch.comments_count = Math.max(0, Math.round(Number(body.commentsCount) || 0));

        await sbFetch('reels?id=eq.' + encodeURIComponent(body.reelId), { method: 'PATCH', body: patch });
        await sbFetch('reel_snapshots?on_conflict=reel_id,snapshot_date', {
          method: 'POST',
          headers: { 'Prefer': 'resolution=merge-duplicates' },
          body: { reel_id: body.reelId, snapshot_date: snapDate, views: newViews, source: 'manual' }
        });
        return res.status(200).json({ ok: true });
      }

      if (action === 'delete_reel') {
        await sbFetch('reels?id=eq.' + encodeURIComponent(body.reelId) + '&client_id=eq.' + encodeURIComponent(clientRow.id), { method: 'DELETE' });
        return res.status(200).json({ ok: true });
      }

      return res.status(400).json({ error: 'Unknown action' });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    if (err.code === 'SUPABASE_NOT_CONFIGURED') return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    return res.status(500).json({ error: err.message || 'Server error' });
  }
};
