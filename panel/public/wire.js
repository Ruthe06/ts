/* Live messages over Supabase Realtime: one line, two channels (news for everybody, and the notes for this window alone). Ends when the line breaks. */
export const wire = ({ url, key, topics }, { up, hear, signal }) => new Promise((ok) => {
  const ws = new WebSocket(`${url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=1.0.0`), joined = new Set(); let n = 0, answered = true, ended = false, beat = 0;
  const end = () => { if (ended) return; ended = true; clearInterval(beat); clearTimeout(slow); signal.removeEventListener('abort', end); try { ws.close(); } catch { /* gone */ } ok(); };
  const send = (topic, event, payload) => { n += 1; ws.send(JSON.stringify({ topic, event, payload, ref: String(n), join_ref: topic === 'phoenix' ? null : topic })); };
  const slow = setTimeout(() => { if (joined.size < topics.length) end(); }, 12000);
  ws.onopen = () => { for (const t of topics) send(`realtime:${t}`, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: false } }); beat = setInterval(() => { if (!answered) { end(); return; } answered = false; send('phoenix', 'heartbeat', {}); }, 25000); };
  ws.onmessage = (e) => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.topic === 'phoenix') { answered = true; return; }
    if (m.event === 'phx_reply') { if (m.payload?.status !== 'ok') { end(); return; } if (!joined.has(m.topic)) { joined.add(m.topic); if (joined.size === topics.length) up(); } return; }
    if (m.event === 'phx_error' || m.event === 'phx_close') { end(); return; }
    if (m.event === 'broadcast' && m.payload?.event === 'm') hear(m.payload.payload);
  };
  ws.onerror = end; ws.onclose = end; signal.addEventListener('abort', end); if (signal.aborted) end();
});
