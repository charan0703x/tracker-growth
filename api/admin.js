const { sbFetch, formatClientForFrontend, extractShortcode, todayISO } = require('./_supabase');
const { hasApifyToken, fetchPublicReelsViaApify } = require('./_apify');

function checkAuth(req) {
  const expected = process.env.ADMIN_PASSCODE || '07052006';
  return (req.headers['x-admin-passcode'] || '') === expected;
}

module.exports = async function handler(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Invalid admin passcode' });

  try {
    if (req.method === 'GET') {
      const clients = await sbFetch('clients?select=*&order=created_at.desc');
      const reels = await sbFetch('reels?select=*&order=added_at.desc');
      const snapshots = await sbFetch('reel_snapshots?select=*&order=snapshot_date.asc');

      const snapMap = {};
      for (const s of snapshots) { (snapMap[s.reel_id] = snapMap[s.reel_id] || []).push(s); }
      const reelMap = {};
      for (const r of reels) { (reelMap[r.client_id] = reelMap[r.client_id] || []).push(r); }

      return res.status(200).json({
        mode: 'cloud',
        clients: clients.map(c => formatClientForFrontend(c, reelMap[c.id] || [], snapMap))
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const action = body.action;

      if (action === 'create_client') {
        const followers = Math.max(0, Math.round(Number(body.followersCount) || 0));
        const created = await sbFetch('clients', {
          method: 'POST',
          headers: { 'Prefer': 'return=representation' },
          body: {
            name: body.name,
            slug: body.slug,
            handle: body.handle || '',
            industry: body.industry || '',
            status: body.status || 'active',
            monthly_target_views: Math.max(0, Number(body.monthlyTargetViews) || 0),
            followers_count: followers,
            previous_followers: followers,
            campaign_start: body.campaignStart || null,
            campaign_end: body.campaignEnd || null
          }
        });
        return res.status(201).json({ ok: true, client: created[0] });
      }

      if (action === 'update_client') {
        const existing = await sbFetch('clients?id=eq.' + encodeURIComponent(body.id) + '&select=followers_count,previous_followers');
        const curFol = existing && existing[0] ? Number(existing[0].followers_count) || 0 : 0;
        const prevFol = existing && existing[0] ? Number(existing[0].previous_followers) || 0 : 0;
        const newFol = Math.max(0, Math.round(Number(body.followersCount) || 0));

        await sbFetch('clients?id=eq.' + encodeURIComponent(body.id), {
          method: 'PATCH',
          body: {
            name: body.name,
            slug: body.slug,
            handle: body.handle || '',
            industry: body.industry || '',
            status: body.status || 'active',
            monthly_target_views: Math.max(0, Number(body.monthlyTargetViews) || 0),
            followers_count: newFol,
            previous_followers: newFol !== curFol ? curFol : prevFol,
            campaign_start: body.campaignStart || null,
            campaign_end: body.campaignEnd || null
          }
        });
        return res.status(200).json({ ok: true });
      }

      if (action === 'delete_client') {
        await sbFetch('clients?id=eq.' + encodeURIComponent(body.id), { method: 'DELETE' });
        return res.status(200).json({ ok: true });
      }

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
            client_id: body.clientId,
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
        if (dataSource === 'api') {
          await sbFetch('clients?id=eq.' + encodeURIComponent(body.clientId), {
            method: 'PATCH',
            body: { ig_api_status: 'connected', ig_last_sync_at: new Date().toISOString(), ig_last_error: '' }
          });
        }
        return res.status(201).json({ ok: true, reel, autoFetched: dataSource === 'api' });
      }

      if (action === 'update_reel_views') {
        const existing = await sbFetch('reels?id=eq.' + encodeURIComponent(body.reelId) + '&select=*');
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
        await sbFetch('reels?id=eq.' + encodeURIComponent(body.reelId), { method: 'DELETE' });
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
