// The panel on Vercel: every /api/… address comes here (see vercel.json) and is answered by panel/server.mjs. The data stands in Supabase.
process.env.VERCEL ||= '1';
let app, trouble;
try {
  app = await import('../panel/server.mjs');
  const { waitUntil } = await import('@vercel/functions');
  app.waitUntil(waitUntil);
} catch (e) { console.error(e); trouble = e; }

export default async function handler(req, res) {
  if (trouble) {
    /* the next request gets a fresh start */
    const known = /not connected to Supabase|not prepared yet/.test(trouble.message);
    res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: known ? trouble.message : 'The server is starting. Please try again in a moment.' }), () => { setTimeout(() => process.exit(1), 50); }); return;
  }
  /* the address as the visitor asked for it */
  const u = new URL(req.url, 'http://x'), path = u.searchParams.get('_path');
  if (path !== null) { u.searchParams.delete('_path'); if (u.pathname.replace(/\.mjs$/, '') === '/api/index' || u.pathname === '/api') u.pathname = path; }
  req.url = u.pathname + u.search;
  await app.handle(req, res);
}
