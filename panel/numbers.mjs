// Where a work is posted (Instagram, Facebook, YouTube) and its numbers, fetched from the link.
//   YouTube     YouTube Data API key.
//   Instagram   one Meta token of the studio. Pages and accounts it manages give everything; any other professional account gives views, likes and comments ("business discovery").
//   Facebook    the same token, only for Pages it has access to.
export const PLATFORMS = ['instagram', 'facebook', 'youtube', 'other'];
export const KEYS = ['views', 'likes', 'comments', 'shares', 'saves'];
const NAMES = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', other: 'Other' };
const META = process.env.META_API || 'https://graph.facebook.com/v27.0', YT = process.env.YOUTUBE_API || 'https://www.googleapis.com/youtube/v3';

const parts = (u) => { try { const x = new URL(u); return { host: x.hostname.toLowerCase().replace(/^(www|m|web|mbasic)\./, ''), path: x.pathname, q: x.searchParams }; } catch { return { host: '', path: '', q: new URLSearchParams() }; } };
export const platformOf = (u) => { const { host } = parts(u); return /(^|\.)instagram\.com$/.test(host) ? 'instagram' : /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/.test(host) ? 'facebook' : /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/.test(host) ? 'youtube' : 'other'; };
export const youtubeId = (u) => { const { host, path, q } = parts(u); if (platformOf(u) !== 'youtube') return ''; const v = host === 'youtu.be' ? path.slice(1) : path.startsWith('/watch') ? q.get('v') : /^\/(?:shorts|live|embed)\/([\w-]+)/.exec(path)?.[1]; return /^[\w-]{11}$/.exec((v || '').split('/')[0])?.[0] || ''; };
export const instagramCode = (u) => (platformOf(u) === 'instagram' ? /\/(?:reels?|p|tv)\/([\w-]+)/.exec(parts(u).path)?.[1] || '' : '');
export const instagramName = (u) => (platformOf(u) === 'instagram' ? (/^\/([\w.]{1,30})\/?$/.exec(parts(u).path)?.[1] || '').toLowerCase() : '');
export const facebookVideo = (u) => { const { path, q } = parts(u); return platformOf(u) !== 'facebook' ? '' : /\/(?:reel|videos)\/(?:[^/]+\/)?(\d{6,})/.exec(path)?.[1] || (/^\/watch\/?/.test(path) && /^\d{6,}$/.exec(q.get('v') || '')?.[0]) || ''; };
const facebookKey = (u) => { const { path, q } = parts(u); const id = /\/profile\.php$/.test(path) ? q.get('id') : /^\/(?:p\/|pages\/[^/]+\/)?([^/]+)/.exec(path)?.[1]; return (id || '').toLowerCase(); };

export const numbers = ({ all, one, run, need, link, text, count, setting, today, zone, turn }) => {
  /* 2026-12-30T14:05 in the studio's time */
  const local = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(d).replace(' ', 'T'); };
  const int = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Math.max(0, Math.round(Number(v))));
  const postsOf = (ids) => { const m = new Map(); for (const p of ids == null ? all('SELECT * FROM posts ORDER BY id') : all('SELECT posts.* FROM posts JOIN items ON items.id = item_id WHERE client_id = ? ORDER BY posts.id', ids)) { if (!m.has(p.item_id)) m.set(p.item_id, []); m.get(p.item_id).push(p); } for (const l of m.values()) l.sort((a, b) => PLATFORMS.indexOf(a.platform) - PLATFORMS.indexOf(b.platform)); return m; };
  /* the work itself carries the sum of its posts, for lists, tiles and the report */
  const recount = (itemId) => {
    const l = all('SELECT * FROM posts WHERE item_id = ?', itemId).sort((a, b) => PLATFORMS.indexOf(a.platform) - PLATFORMS.indexOf(b.platform)), i = one('SELECT * FROM items WHERE id = ?', itemId), total = (k) => (l.some((p) => p[k] != null) ? l.reduce((n, p) => n + (p[k] || 0), 0) : null), first = l.map((p) => p.at).filter(Boolean).sort()[0];
    for (const p of l) if (p.checked === today()) keep(p, p.checked);
    const step = l.length ? 7 : i.step === 7 ? 6 : i.step;
    run('UPDATE items SET link = ?, views = ?, likes = ?, comments = ?, shares = ?, saves = ?, stats_date = ?, step = ?, stage = ?, post_date = ? WHERE id = ?', l[0]?.link || '', ...KEYS.map(total), l.map((p) => p.checked).filter(Boolean).sort().at(-1) || '', step, step === 7 ? 5 : step === 6 ? 4 : i.stage, l.length ? first?.slice(0, 10) || (i.post_date && i.post_date <= today() ? i.post_date : today()) : i.post_date, itemId);
  };
  /* what each post stood at, once for every day it was really looked up */
  const keep = (p, on) => { if (on && KEYS.some((k) => p[k] != null)) run(`INSERT INTO daily (post_id, date, ${KEYS.join()}) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET ${KEYS.map((k) => `${k} = excluded.${k}`).join()}`, p.id, on, ...KEYS.map((k) => p[k])); };
  for (const p of all("SELECT * FROM posts WHERE checked != '' AND id NOT IN (SELECT post_id FROM daily)")) keep(p, p.checked);
  /* what every day brought, by platform. The first look at an older post only sets the start; a new post counts from zero. */
  const days = (clientId) => {
    const m = new Map(), last = new Map();
    for (const r of all('SELECT daily.*, platform, posts.at FROM daily JOIN posts ON posts.id = post_id JOIN items ON items.id = item_id WHERE client_id = ? ORDER BY daily.date', clientId)) {
      const old = last.get(r.post_id), eve = new Date(Date.parse(r.date) - 864e5).toISOString().slice(0, 10), born = !old && r.at.slice(0, 10) >= eve; last.set(r.post_id, { ...old, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v != null)) });
      if (!old && !born) continue;
      const key = `${r.date} ${r.platform}`, d = m.get(key) || { date: r.date, platform: r.platform, since: old?.date || eve }; if (old && old.date < d.since) d.since = old.date;
      for (const k of KEYS) if (r[k] != null && (born || old[k] != null)) d[k] = (d[k] || 0) + Math.max(0, r[k] - (born ? 0 : old[k])); m.set(key, d);
    }
    return [...m.values()];
  };
  /* the totals of one work on each day; a post that was not looked up that day keeps its last known number */
  const daysOf = (itemId) => { const at = new Map(), out = new Map(); for (const r of all('SELECT daily.* FROM daily JOIN posts ON posts.id = post_id WHERE item_id = ? ORDER BY daily.date', itemId)) { at.set(r.post_id, { ...at.get(r.post_id), ...Object.fromEntries(KEYS.filter((k) => r[k] != null).map((k) => [k, r[k]])) }); const l = [...at.values()]; out.set(r.date, { date: r.date, ...Object.fromEntries(KEYS.map((k) => [k, l.some((x) => x[k] != null) ? l.reduce((n, x) => n + (x[k] || 0), 0) : null])) }); } return [...out.values()]; };
  /* links and hand-typed numbers from the panel: { instagram: { link, at, views… } } ; an empty link takes that post away */
  const save = (item, given) => {
    need(given && typeof given === 'object', 'Not valid.'); const list = [];
    for (const p of PLATFORMS) if (Object.hasOwn(given, p)) {
      const g = given[p] || {}, u = link(g.link, `${NAMES[p]} link`), at = text(g.at, 16, 'Time'); need(!at || (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at) && !Number.isNaN(Date.parse(at))), 'The posting time is not valid.');
      need(!u || p === 'other' || platformOf(u) === p, `This is not ${p === 'instagram' ? 'an' : 'a'} ${NAMES[p]} link: ${u.slice(0, 80)}`);
      list.push({ p, u, at, n: Object.fromEntries(KEYS.map((k) => [k, count(g[k], k[0].toUpperCase() + k.slice(1))])) });
    }
    for (const { p, u, at, n } of list) {
      const old = one('SELECT * FROM posts WHERE item_id = ? AND platform = ?', item.id, p);
      if (!u) { if (old) run('DELETE FROM posts WHERE id = ?', old.id); continue; }
      const same = old?.link === u, typed = KEYS.some((k) => n[k] !== (same ? old[k] : null));
      if (old && !same) run('DELETE FROM daily WHERE post_id = ?', old.id);
      /* another link starts with fresh numbers */
      if (old && !same && !KEYS.some((k) => n[k] !== old[k])) for (const k of KEYS) n[k] = null;
      run(`INSERT INTO posts (item_id, platform, link, at, ${KEYS.join()}, checked, trouble) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '') ON CONFLICT (item_id, platform) DO UPDATE SET link = excluded.link, at = excluded.at, ${KEYS.map((k) => `${k} = excluded.${k}`).join()}, checked = excluded.checked, trouble = ''`, item.id, p, u, at, ...KEYS.map((k) => n[k]), KEYS.some((k) => n[k] !== null) ? (typed ? today() : old?.checked || today()) : '');
    }
    recount(item.id);
  };

  /* ---- Fetching ---- */
  const get = async (url, headers = {}) => { let r, d; try { r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) }); d = await r.json(); } catch { throw new Error('It cannot be reached right now.'); } if (!r.ok || d.error) throw Object.assign(new Error(String(d?.error?.message || r.status).slice(0, 200)), { code: d?.error?.code }); return d; };
  const meta = (path, token, params = {}) => get(`${META}/${path}?${new URLSearchParams({ ...params, access_token: token })}`);
  /* what was found waits in a list, so that nothing else has to wait for Meta or YouTube; at the end it is saved in one go */
  let found = [];
  const got = (p, n, iso) => found.push(() => run(`UPDATE posts SET ${KEYS.map((k) => `${k} = COALESCE(?, ${k})`).join()}, at = CASE WHEN at = '' THEN ? ELSE at END, checked = ?, trouble = '' WHERE id = ? AND link = ?`, ...KEYS.map((k) => int(n[k])), iso ? local(iso) : '', today(), p.id, p.link));
  const lost = (p, why) => found.push(() => run('UPDATE posts SET trouble = ? WHERE id = ? AND link = ?', why.slice(0, 240), p.id, p.link));

  const youtube = async (posts, key) => {
    const l = posts.map((p) => ({ p, v: youtubeId(p.link) }));
    if (!key) { l.forEach(({ p }) => lost(p, 'Add the YouTube key in Settings to fetch these numbers.')); return; }
    l.filter((x) => !x.v).forEach(({ p }) => lost(p, 'This link is not a YouTube video.'));
    const good = l.filter((x) => x.v);
    for (let n = 0; n < good.length; n += 50) {
      const part = good.slice(n, n + 50);
      try {
        const d = await get(`${YT}/videos?part=snippet,statistics&maxResults=50&id=${[...new Set(part.map((x) => x.v))].join()}`, { 'x-goog-api-key': key }), at = new Map((d.items || []).map((i) => [i.id, i]));
        for (const { p, v } of part) { const i = at.get(v), s = i?.statistics || {}; if (i) got(p, { views: s.viewCount, likes: s.likeCount, comments: s.commentCount }, i.snippet?.publishedAt); else lost(p, 'YouTube does not show this video. It may be private or deleted.'); }
      } catch (e) { part.forEach(({ p }) => lost(p, `YouTube: ${e.message}`)); }
    }
  };
  /* the Pages and Instagram accounts the token may use */
  const accounts = async (token) => { const l = []; let after = ''; for (let n = 0; n < 10; n++) { const d = await meta('me/accounts', token, { fields: 'id,name,username,link,access_token,instagram_business_account{id,username}', limit: '100', ...(after ? { after } : {}) }); l.push(...(d.data || [])); after = d.paging?.next && d.paging.cursors?.after; if (!after) break; } return l; };
  const instagram = async (name, posts, pages, token) => {
    const want = new Map(); for (const p of posts) { const c = instagramCode(p.link); if (c) want.set(c, p); else lost(p, 'This link is not an Instagram post or reel.'); }
    if (!want.size) return;
    if (!name) { for (const p of want.values()) lost(p, 'Add the Instagram page of this client to the profile first.'); return; }
    const ig = pages.filter((x) => x.instagram_business_account), own = ig.find((x) => x.instagram_business_account.username?.toLowerCase() === name), by = own || ig[0];
    if (!by) { for (const p of want.values()) lost(p, 'The Meta token has no Instagram professional account.'); return; }
    const id = by.instagram_business_account.id, base = 'permalink,timestamp,like_count,comments_count,view_count'; let after = '';
    /* up to 1,000 posts back */
    for (let n = 0; n < 20 && want.size; n++) {
      const d = own ? await meta(`${id}/media`, token, { fields: `${base},saved_count,shares_count`, limit: '50', ...(after ? { after } : {}) }) : (await meta(id, token, { fields: `business_discovery.username(${name}){media.limit(50)${after ? `.after(${after})` : ''}{${base}}}` })).business_discovery?.media;
      for (const m of d?.data || []) { const c = instagramCode(m.permalink), p = want.get(c); if (p) { got(p, { views: m.view_count, likes: m.like_count, comments: m.comments_count, shares: m.shares_count, saves: m.saved_count }, m.timestamp); want.delete(c); } }
      after = d?.paging?.cursors?.after; if (!after || !d.data?.length) break;
    }
    for (const p of want.values()) lost(p, `This post was not found on @${name}.`);
  };
  const facebook = async (home, posts, pages) => {
    const key = facebookKey(home), page = key && pages.find((x) => [x.id, x.username, facebookKey(x.link || '')].filter(Boolean).some((v) => String(v).toLowerCase() === key || key.endsWith(`-${x.id}`)));
    if (!page) { posts.forEach((p) => lost(p, key ? 'The Meta token has no access to this Facebook Page.' : 'Add the Facebook Page of this client to the profile first.')); return; }
    const T = page.access_token, sums = 'created_time,likes.summary(true).limit(0),comments.summary(true).limit(0)', rest = [];
    for (const p of posts) {
      const v = facebookVideo(p.link); if (!v) { rest.push(p); continue; }
      try {
        const d = await meta(v, T, { fields: sums }), n = { likes: d.likes?.summary?.total_count, comments: d.comments?.summary?.total_count };
        /* views have their own metric, which Meta renames now and then: the rest is kept when it is missing */
        for (const m of ['blue_reels_play_count', 'total_video_views']) { try { const x = (await meta(`${v}/video_insights`, T, { metric: m })).data?.[0]?.values?.[0]?.value; if (Number.isFinite(x)) { n.views = x; break; } } catch { /* the next name */ } }
        got(p, n, d.created_time);
      } catch (e) { lost(p, `Facebook: ${e.message}`); }
    }
    const tidy = (u) => { const { path, q } = parts(u); return (/(pfbid\w+|\d{6,})\/?$/.exec(path)?.[1] || q.get('story_fbid') || path).toLowerCase(); }, want = new Map(rest.map((p) => [tidy(p.link), p])); let after = '';
    for (let n = 0; n < 10 && want.size; n++) {
      const d = await meta(`${page.id}/published_posts`, T, { fields: `id,permalink_url,shares,${sums}`, limit: '50', ...(after ? { after } : {}) });
      for (const m of d.data || []) for (const k of [tidy(m.permalink_url || ''), String(m.id).split('_').pop()]) { const p = want.get(k); if (p) { got(p, { likes: m.likes?.summary?.total_count, comments: m.comments?.summary?.total_count, shares: m.shares?.count ?? 0 }, m.created_time); want.delete(k); } }
      after = d.paging?.next && d.paging.cursors?.after; if (!after) break;
    }
    for (const p of want.values()) lost(p, 'This post was not found on the Page. Use the link from the address bar, not a "share" link.');
  };

  /* all clients, or one; answers how many were fetched and what went wrong. Never two at once. */
  let busy = Promise.resolve();
  const fetchAll = (clientId, itemId) => { const next = busy.then(() => work(clientId, itemId)); busy = next.catch(() => {}); return next; };
  const work = async (clientId, itemId) => {
    found = []; const [list, homes, token, yt] = await turn(() => [all(`SELECT posts.*, client_id FROM posts JOIN items ON items.id = item_id WHERE platform != 'other'${clientId ? ' AND client_id = ?' : ''}${itemId ? ' AND item_id = ?' : ''}`, ...[clientId, itemId].filter(Boolean)), new Map(all('SELECT id, instagram, facebook FROM clients').map((c) => [c.id, c])), setting('meta_token'), setting('youtube_key')]), of = (k, l = list) => l.filter((p) => p.platform === k);
    if (of('youtube').length) await youtube(of('youtube'), yt);
    const m = [...of('instagram'), ...of('facebook')];
    if (m.length && !token) m.forEach((p) => lost(p, 'Connect Meta in Settings to fetch these numbers, or type them here.'));
    else if (m.length) {
      let pages = null; try { pages = await accounts(token); } catch (e) { m.forEach((p) => lost(p, `Meta: ${e.message}`)); }
      if (pages) for (const id of new Set(m.map((p) => p.client_id))) {
        const c = homes.get(id), mine = m.filter((p) => p.client_id === id), ig = of('instagram', mine), fb = of('facebook', mine);
        if (ig.length) try { await instagram(instagramName(c.instagram), ig, pages, token); } catch (e) { ig.forEach((p) => lost(p, `Instagram: ${e.message}`)); }
        if (fb.length) try { await facebook(c.facebook, fb, pages); } catch (e) { fb.forEach((p) => lost(p, `Facebook: ${e.message}`)); }
      }
    }
    return turn(() => {
      for (const f of found) f();
      for (const id of new Set(list.map((p) => p.item_id))) if (one('SELECT 1 FROM posts WHERE item_id = ?', id)) recount(id);
      const now = list.map((p) => one('SELECT trouble FROM posts WHERE id = ?', p.id)).filter(Boolean);
      return { n: now.filter((p) => !p.trouble).length, trouble: [...new Set(now.map((p) => p.trouble).filter(Boolean))].slice(0, 5) };
    });
  };
  return { days, daysOf, postsOf, save, recount, fetchAll, accounts };
};
