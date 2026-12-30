import { h } from '/panel/shared.js';
/* The camera of the attendance page. The picture is worked out on this device (panel/public/face); 128 numbers and one small picture go to the server. */
let ready = null;
const load = () => { ready ||= (async () => { const f = await import('/panel/face/face-api.esm.js');
  /* WebAssembly is ready in a second or two; the graphics card would need up to a minute the first time */
  f.tf.setWasmPaths('/panel/face/'); if (!await f.tf.setBackend('wasm').catch(() => false)) await f.tf.setBackend('webgl'); await f.tf.ready();
  await Promise.all(['tinyFaceDetector', 'faceLandmark68Net', 'faceRecognitionNet'].map((n) => f.nets[n].loadFromUri('/panel/face'))); return f; })().catch((e) => { ready = null; throw e; }); return ready; };
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const why = (e) => ({ NotAllowedError: 'The camera is blocked. Allow the camera for this site in the browser settings, then try again.', NotFoundError: 'No camera was found on this device.', NotReadableError: 'Another program is using the camera. Close it and try again.' }[e.name] || 'The camera could not be opened. Please try again.');

/* looks: how many good looks at the face are needed. onLook(face, photo) says true when it is finished, or a line to show and go on. */
export const camera = ({ hint, onLook, onFail }) => {
  const video = h('video', { class: 'cam__video', autoplay: true, muted: true, playsInline: true, 'aria-label': 'Your camera' }), words = h('p', { class: 'cam__words', role: 'status' }, 'Opening the camera…'), box = h('div', { class: 'cam' }, h('div', { class: 'cam__frame' }, video), words);
  let stream = null, on = true;
  const stop = () => { on = false; stream?.getTracks().forEach((t) => t.stop()); stream = null; };
  const tell = (t, mood = '') => { words.textContent = t; box.className = `cam${mood ? ` cam--${mood}` : ''}`; };
  const shot = () => { const c = h('canvas', { width: 320, height: Math.round((320 * video.videoHeight) / video.videoWidth) }); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8); };
  const run = async () => {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot open the camera here. Open the panel on its https address.');
    const [f, s] = await Promise.all([load().catch(() => { throw new Error('The face check could not be loaded. Check your connection and try again.'); }), navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }).catch((e) => { throw new Error(why(e)); })]);
    stream = s; if (!on) { stop(); return; }
    video.srcObject = s; await video.play().catch(() => {}); tell(hint);
    const eye = new f.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }), until = Date.now() + 45000;
    while (on && box.isConnected) {
      if (Date.now() > until) throw new Error('No match so far. Stand in good light, look straight at the camera and try again.');
      if (!video.videoWidth) { await wait(200); continue; }
      const seen = await f.detectAllFaces(video, eye).withFaceLandmarks().withFaceDescriptors();
      if (!on) break;
      if (!seen.length) tell('Look at the camera, with your whole face in the picture.');
      else if (seen.length > 1) tell('Only one person in front of the camera, please.');
      else if (seen[0].detection.box.width < video.videoWidth * 0.16) tell('Come a little closer.');
      else { const r = await onLook([...seen[0].descriptor], shot()); if (r === true) { tell('That is you!', 'yes'); stop(); return; } if (r) tell(r); }
      await wait(350);
    }
    stop();
  };
  /* begins once it is on the page */
  setTimeout(() => run().catch((e) => { stop(); tell(e.message, 'no'); onFail?.(e); }));
  return Object.assign(box, { stop });
};
