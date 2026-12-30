/* A call inside the panel: camera, voice, screen and chat. Sound and picture go straight between the browsers. */
import { h, $, app, api, say, guard, modal, ago, PANEL } from '/panel/shared.js';
export const TAB = [...crypto.getRandomValues(new Uint8Array(12))].map((n) => n.toString(16).padStart(2, '0')).join('');
const ICONS = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', cam: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 11 6-4v10l-6-4"/>', screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 13V8m-2.5 2L12 7.500l2.500 2.500"/>',
  chat: '<path d="M4 5h16v11H9l-5 4Z"/>', small: '<path d="M4 14h6v6M20 10h-6V4"/><path d="m10 14-7 7M14 10l7-7"/>', leave: '<path d="M3 15c0-6 18-6 18 0l-4 1.500-1-3.500c-2.500-.8-5.500-.8-8 0l-1 3.500Z"/>',
};
export const icon = (k) => { const s = h('span', { class: 'ico', 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`; return s; };
const canShare = Boolean(navigator.mediaDevices?.getDisplayMedia), clock = (n) => `${n >= 3600 ? `${Math.floor(n / 3600)}:` : ''}${String(Math.floor(n / 60) % 60).padStart(2, '0')}:${String(Math.floor(n) % 60).padStart(2, '0')}`;
let c = null;
export const inCall = () => c?.room || '';

/* ---- One line to each other person: always four lanes, voice, camera, screen, sound of the screen. Lanes are filled and emptied without a new agreement. ---- */
let line = Promise.resolve();
/* what gathers while the last note is on its way goes together in the next one */
const bag = new Map();
const signal = (to, data) => { if (bag.has(to)) { bag.get(to).push(data); return; } bag.set(to, [data]); line = line.then(() => new Promise((ok) => { setTimeout(ok, 30); })).then(() => { const list = bag.get(to); bag.delete(to); return api('POST', '/api/calls/signal', { tab: TAB, to, data: { list } }); }).catch(() => {}); };
const mine = () => [c.audio, c.video, c.screen, c.sound];
const tune = () => {
  const n = c.peers.size, cam = n < 2 ? [1500000, 1] : n < 4 ? [600000, 1.5] : [250000, 2.5];
  for (const p of c.peers.values()) if (p.lanes) for (const [i, [rate, scale, fps]] of [[1, [...cam, 30]], [2, [n < 4 ? 2000000 : 1000000, 1, 15]]]) { const s = p.lanes[i].sender, q = s.getParameters(); if (!q.encodings?.length) continue; Object.assign(q.encodings[0], { maxBitrate: rate, scaleResolutionDownBy: scale, maxFramerate: fps }); s.setParameters(q).catch(() => {}); }
};
const fill = (p) => { p.lanes = p.pc.getTransceivers(); p.lanes.forEach((l, i) => { l.direction = 'sendrecv'; l.sender.replaceTrack(mine()[i]).catch(() => {}); }); const t = p.lanes.map((l) => l.receiver.track); p.voice.srcObject = new MediaStream([t[0]]); p.tile.film.srcObject = new MediaStream([t[1]]); p.shown = new MediaStream([t[2]]); p.extra.srcObject = new MediaStream([t[3]]); for (const x of [p.voice, p.extra, p.tile.film]) x.play().catch(() => {}); draw(); };
const dial = async (p) => { fresh(p, true); for (const k of ['audio', 'video', 'video', 'audio']) p.pc.addTransceiver(k, { direction: 'sendrecv' }); fill(p); await p.pc.setLocalDescription(); signal(p.id, { sdp: p.pc.localDescription }); };
const fresh = (p, caller) => {
  p.pc?.close(); const pc = new RTCPeerConnection({ iceServers: c.ice }); Object.assign(p, { pc, caller, wait: [] });
  pc.onicecandidate = (e) => { if (e.candidate && p.pc === pc) signal(p.id, { ice: e.candidate }); };
  pc.onconnectionstatechange = () => { if (p.pc !== pc || !c) return; const s = pc.connectionState; p.tile.note(s === 'connected' ? '' : s === 'failed' ? 'No connection. Trying again…' : 'Connecting…'); if (s === 'connected') tune(); if (s === 'failed' && caller) setTimeout(() => { if (c?.peers.get(p.id) === p && p.pc === pc) dial(p).catch(console.error); }, 1500); };
};
const heard = async (p, { sdp, ice }) => {
  if (sdp?.type === 'offer') { fresh(p, false); await p.pc.setRemoteDescription(sdp); fill(p); await p.pc.setLocalDescription(); signal(p.id, { sdp: p.pc.localDescription }); } else if (sdp) await p.pc.setRemoteDescription(sdp); else if (ice) { if (!p.pc?.remoteDescription) { p.wait?.push(ice); return; } await p.pc.addIceCandidate(ice).catch(() => {}); return; }
  for (const x of p.wait.splice(0)) await p.pc.addIceCandidate(x).catch(() => {});
};

/* ---- The window ---- */
const tileOf = (name, own) => { const film = h('video', { autoplay: true, playsInline: true, muted: true }), note = h('small', { class: 'call__note' }), off = h('span', { class: 'call__off' }, 'Muted'), el = h('li', { class: `call__tile${own ? ' is-own' : ''}` }, film, h('span', { class: 'call__face', 'aria-hidden': 'true' }, name.slice(0, 1).toUpperCase()), h('p', {}, h('strong', {}, own ? 'You' : name), off), note); film.muted = true; return { el, film, note: (s) => { note.textContent = s; }, set: (s) => { el.classList.toggle('has-film', s.cam); off.hidden = s.mic; } }; };
const addPeer = (i) => { const p = { id: i.id, name: i.name, state: i, tile: tileOf(i.name), voice: h('audio', { autoplay: true }), extra: h('audio', { autoplay: true }) }; p.tile.set(i); p.tile.note('Connecting…'); c.peers.set(i.id, p); c.ui.grid.append(p.tile.el); c.ui.root.append(p.voice, p.extra); draw(); return p; };
const dropPeer = (id) => { const p = c.peers.get(id); if (!p) return; c.peers.delete(id); p.pc?.close(); p.tile.el.remove(); p.voice.remove(); p.extra.remove(); draw(); tune(); };
const state = () => ({ mic: Boolean(c.audio?.enabled), cam: Boolean(c.video), screen: Boolean(c.screen) });
const draw = () => {
  if (!c?.ui) return; const { root, stage, film, words, wait, grid, bar } = c.ui, s = state(), from = [...c.peers.values()].filter((p) => p.state.screen).at(-1);
  c.own.set(s); stage.hidden = !from && !c.screen; film.hidden = !from; words.textContent = from ? `Screen of ${from.name}` : 'Everybody sees your screen now.'; const src = from?.shown || null; if (film.srcObject !== src) { film.srcObject = src; if (src) film.play().catch(() => {}); }
  wait.hidden = c.peers.size > 0; root.classList.toggle('has-stage', !stage.hidden); grid.dataset.n = Math.min(9, c.peers.size + 1);
  for (const [k, on, l] of [['mic', s.mic, s.mic ? 'Mute' : 'Unmute'], ['cam', s.cam, s.cam ? 'Camera off' : 'Camera on'], ['screen', s.screen, s.screen ? 'Stop sharing' : 'Share screen']]) if (bar[k]) { bar[k].classList.toggle('is-off', !on && k !== 'screen'); bar[k].classList.toggle('is-on', on && k === 'screen'); $('b', bar[k]).textContent = l; }
};
const tell = () => { draw(); api('POST', '/api/calls/state', { tab: TAB, ...state() }).catch(() => {}); };
const lane = (i, track) => { for (const p of c.peers.values()) p.lanes?.[i].sender.replaceTrack(track).catch(() => {}); };
const why = (e, what) => (e.name === 'NotAllowedError' ? `The browser did not allow the ${what}. Allow it next to the address and try again.` : e.name === 'NotFoundError' ? `No ${what} was found on this device.` : `The ${what} could not be started. Another program may be using it.`);
const pickMic = async () => { const me = c; if (me.audio) { me.audio.enabled = !me.audio.enabled; tell(); return; } try { const t = (await navigator.mediaDevices.getUserMedia({ audio: true })).getAudioTracks()[0]; if (c !== me) { t.stop(); return; } me.audio = t; lane(0, t); tell(); } catch (e) { say(why(e, 'microphone'), true); } };
const CAM = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
const showOwn = () => { c.own.film.srcObject = c.video ? new MediaStream([c.video]) : null; };
const pickCam = async () => { const me = c; if (me.video) { me.video.stop(); me.video = null; } else { try { const t = (await navigator.mediaDevices.getUserMedia({ video: CAM })).getVideoTracks()[0]; if (c !== me) { t.stop(); return; } me.video = t; } catch (e) { say(why(e, 'camera'), true); return; } } lane(1, me.video); showOwn(); tell(); };
const stopScreen = () => { c.screen?.stop(); c.sound?.stop(); c.screen = null; c.sound = null; lane(2, null); lane(3, null); tell(); };
const pickScreen = async () => {
  if (c.screen) { stopScreen(); return; } const me = c; let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } }, audio: true }); } catch (e) { if (e.name !== 'NotAllowedError') say(why(e, 'screen'), true); return; }
  if (c !== me) { s.getTracks().forEach((t) => t.stop()); return; } me.screen = s.getVideoTracks()[0]; me.sound = s.getAudioTracks()[0] || null; me.screen.contentHint = 'detail'; me.screen.onended = () => { if (c === me && me.screen) stopScreen(); }; lane(2, me.screen); lane(3, me.sound); tune(); tell();
};
const size = (small) => { c.small = small; c.ui.root.classList.toggle('call--small', small); document.body.classList.toggle('in-call', !small); app.inert = !small; };
const readChat = async () => { const me = c, l = await api('GET', `/api/chat/${me.room}`); if (c !== me) return; me.ui.list.replaceChildren(...l.slice(-100).map((m) => h('li', { class: m.kind !== 'text' ? 'is-alert' : m.mine ? 'is-ours' : 'is-theirs' }, h('small', {}, [m.mine ? '' : m.who, ago(m.at)].filter(Boolean).join(', ')), h('p', { class: 'words', dir: 'auto' }, m.text)))); me.ui.list.scrollTop = me.ui.list.scrollHeight; };
const build = () => {
  const btn = (k, label, fn, cls = '') => h('button', { type: 'button', class: `call__btn ${cls}`, onclick: (e) => guard(async () => fn(), e.currentTarget) }, icon(k), h('b', {}, label));
  const film = h('video', { autoplay: true, playsInline: true, title: 'Tap for the full screen', onclick: () => { if (document.fullscreenElement) document.exitFullscreen(); else film.requestFullscreen?.().catch(() => {}); } }); film.muted = true;
  const words = h('p'), stage = h('div', { class: 'call__stage', hidden: true }, film, words), grid = h('ul', { class: 'call__grid' }), wait = h('p', { class: 'call__wait' }, 'Waiting for the others to join…'), time = h('span', { class: 'call__time' }), list = h('ul', { class: 'talk' }), text = h('textarea', { rows: 1, maxLength: 4000, dir: 'auto', 'aria-label': 'Message', placeholder: 'Write a message' });
  const form = h('form', { onsubmit: (e) => { e.preventDefault(); const v = text.value.trim(); if (!v) return; text.value = ''; guard(async () => { try { await api('POST', `/api/chat/${c.room}`, { text: v }); } catch (x) { text.value = v; throw x; } await readChat(); }); } }, text, h('button', { class: 'btn btn--small' }, 'Send')), side = h('aside', { class: 'call__chat', hidden: true, 'aria-label': 'Chat' }, list, form);
  text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  const bar = { mic: btn('mic', 'Mute', pickMic), cam: btn('cam', 'Camera on', pickCam), ...(canShare ? { screen: btn('screen', 'Share screen', pickScreen) } : {}), chat: btn('chat', 'Chat', async () => { side.hidden = !side.hidden; bar.chat.classList.toggle('is-on', !side.hidden); $('i', bar.chat)?.remove(); if (!side.hidden) { await readChat(); text.focus(); } }, 'call__btn--full'), small: btn('small', 'Make small', () => { size(!c.small); $('b', bar.small).textContent = c.small ? 'Make big' : 'Make small'; }), leave: btn('leave', 'Leave', () => hangUp(), 'call__btn--leave') };
  c.own = tileOf('You', true); grid.append(c.own.el);
  const root = h('section', { class: 'call', role: 'region', 'aria-label': `Call, ${c.name}` }, h('header', { class: 'call__top' }, h('h2', {}, c.name), time), h('div', { class: 'call__main' }, h('div', { class: 'call__people' }, stage, grid, wait), side), h('div', { class: 'call__bar' }, Object.values(bar)));
  c.ui = { root, stage, film, words, wait, grid, bar, side, list }; document.body.append(root); size(false); bar.mic.focus();
  const t0 = Date.now() - c.age * 1000; c.timer = setInterval(() => { time.textContent = clock((Date.now() - t0) / 1000); }, 500);
  /* a frame around the one who speaks */
  c.ears = setInterval(() => { for (const p of c.peers.values()) p.tile.el.classList.toggle('is-talking', p.state.mic && (p.lanes?.[0].receiver.getSynchronizationSources?.()[0]?.audioLevel || 0) > 0.02); }, 300);
  showOwn(); draw();
};
export const hangUp = (silent) => {
  const me = c; if (!me) return; c = null; clearInterval(me.timer); clearInterval(me.ears); for (const t of [me.audio, me.video, me.screen, me.sound]) t?.stop(); for (const p of me.peers.values()) p.pc?.close(); me.ui?.root.remove(); app.inert = false; document.body.classList.remove('in-call');
  if (!silent) api('POST', '/api/calls/leave', { tab: TAB }).catch(() => {});
};
const enter = async (r) => { Object.assign(c, { id: r.id, me: r.me, ice: r.ice, name: r.name, age: r.age }); if (!c.ui) build(); c.ready = true; for (const i of r.peers) dial(addPeer(i)).catch(console.error); for (const m of c.queue.splice(0)) hear(m); };
export const startCall = async (room, kind) => {
  if (c) { if (c.room !== room) say('Leave the call you are in first.', true); else if (c.small) c.ui.bar.small.click(); return; }
  if (!navigator.mediaDevices || !window.RTCPeerConnection) { say('Calls work only over a secure address (https) or on this computer itself (localhost).', true); return; }
  const me = { room, peers: new Map(), queue: [], audio: null, video: null, screen: null, sound: null }; c = me; const quiet = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  /* what the device has and the person allows; without either they can still listen */
  let s = null, trouble = null; for (const ask of kind === 'video' ? [{ audio: quiet, video: CAM }, { audio: quiet }, { video: CAM }] : [{ audio: quiet }]) { try { s = await navigator.mediaDevices.getUserMedia(ask); break; } catch (e) { trouble ||= e; } }
  const drop = () => s?.getTracks().forEach((t) => t.stop()); if (c !== me) { drop(); return; }
  me.audio = s?.getAudioTracks()[0] || null; me.video = s?.getVideoTracks()[0] || null; const join = () => api('POST', '/api/calls', { tab: TAB, room, kind, ...state() });
  try { let r; try { r = await join(); } catch (e) { if (e.status !== 409 || /full/.test(e.message)) throw e; await new Promise((ok) => { setTimeout(ok, 1500); }); r = await join(); } if (c !== me) { drop(); api('POST', '/api/calls/leave', { tab: TAB }).catch(() => {}); return; } await enter(r); } catch (e) { drop(); if (c === me) hangUp(true); throw e; }
  if (trouble) say(why(trouble, me.audio ? 'camera' : 'microphone'), true);
};
/* every ten seconds of a call: "still here". The answer also shows when the server lost this call. */
let beaten = 0;
export const beatCall = async () => { const me = c; if (!me?.ready || Date.now() - beaten < 9500) return; beaten = Date.now(); try { const r = await api('POST', '/api/calls/beat', { tab: TAB }); if (c === me && me.ready) hear({ t: 'hello', call: r.call }); } catch (e) { if ([401, 403].includes(e.status) && c === me) { hangUp(true); say('The call has ended.'); } } };
/* notes from the server */
export const hear = (m) => {
  if (!c) return;
  if (m.t === 'hello') { if (c.ready && m.call !== c.id) { c.ready = false; for (const id of [...c.peers.keys()]) dropPeer(id); const me = c; api('POST', '/api/calls', { tab: TAB, room: me.room, kind: me.video ? 'video' : 'audio', ...state() }).then((r) => (c === me ? enter(r) : null)).catch((e) => { if (c === me) { hangUp(true); say(e.message, true); } }); } return; }
  if (m.t === 'end') { if (c.ready) { hangUp(true); say(m.why || 'The call has ended.'); } return; }
  if (!c.ready) { c.queue.push(m); return; }
  const p = c.peers.get(m.from || m.id || m.peer?.id);
  if (m.t === 'join') { if (p) dropPeer(p.id); addPeer(m.peer); } else if (m.t === 'left') { if (p) { say(`${p.name} left the call.`); dropPeer(p.id); } } else if (m.t === 'state' && p) { p.state = m.peer; p.tile.set(m.peer); draw(); } else if (m.t === 'signal' && p) { for (const d of m.data.list || [m.data]) p.line = (p.line || Promise.resolve()).then(() => heard(p, d)).catch(console.error); }
};
window.addEventListener('pagehide', () => { if (c) fetch('/api/calls/leave', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', 'x-panel': PANEL }, body: JSON.stringify({ tab: TAB }) }).catch(() => {}); });

/* ---- Somebody calls ---- */
const told = new Set(); let bell = null;
const stopBell = () => { if (!bell) return; const b = bell; bell = null; clearInterval(b.run); b.box.close(); };
export const callNews = (news, { ring, outside }) => {
  const l = news.calls || [];
  if (c?.ui) { const n = news.unread[c.room]; if (n && !c.ui.side.hidden && !c.small) readChat().catch(() => {}); else if (n && !$('i', c.ui.bar.chat)) c.ui.bar.chat.append(h('i')); }
  if (bell && (!l.some((x) => x.id === bell.id && !x.in) || !bell.box.isConnected)) stopBell();
  for (const x of l) if (!told.has(x.id)) {
    told.add(x.id); if (x.mine || x.in || x.age > 60) continue; const words = x.room.startsWith('dm-') ? `${x.by} is calling` : `${x.by} is calling ${x.name}`; outside(words, x.kind === 'video' ? 'Video call' : 'Voice call'); if (c || bell) { say(words); ring(); continue; }
    const go = (kind) => () => { stopBell(); guard(() => startCall(x.room, kind)); };
    const box = modal(words, h('div', { class: 'stack' }, h('p', {}, x.kind === 'video' ? 'Video call' : 'Voice call'), h('div', { class: 'row end' }, h('button', { class: 'link', type: 'button', onclick: stopBell }, 'Not now'), h('button', { class: 'btn btn--ghost', type: 'button', onclick: go('audio') }, 'Join with Voice'), h('button', { class: 'btn', type: 'button', onclick: go('video') }, 'Join with Video'))), 'modal--small modal--alert');
    let n = 0; ring(2); bell = { id: x.id, box, run: setInterval(() => { n += 1; if (n < 10 && box.isConnected) ring(2); }, 3000) }; box.addEventListener('close', () => { if (bell?.box === box) stopBell(); });
  }
};
