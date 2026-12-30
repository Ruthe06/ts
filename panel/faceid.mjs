// Matching a face from the camera with the one that was saved at the first sign-in.
// The browser turns the picture into 128 numbers (panel/public/face, face-api, MIT); here two sets of numbers are compared.
// It tells people apart, but a good photo held to the camera can pass, so a small picture of every check-in is kept for a day for the admin to see.
const LIMIT = 0.5;
const numbers = (v) => Array.isArray(v) && v.length === 128 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 2);
const apart = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
/* three or more looks at the same person, or nothing */
export const enrol = (faces) => (Array.isArray(faces) && faces.length >= 3 && faces.length <= 6 && faces.every(numbers) && faces.every((f) => apart(f, faces[0]) < LIMIT) ? JSON.stringify(faces.map((f) => f.map((n) => Number(n.toFixed(5))))) : '');
export const matches = (face, saved) => { if (!numbers(face)) return false; try { return Math.min(...JSON.parse(saved).map((f) => apart(face, f))) < LIMIT; } catch { return false; } };
/* a small JPEG from the camera, sent as base64 */
export const snapshot = (v) => { if (typeof v !== 'string' || v.length > 200000) return null; const b = Buffer.from(v.replace(/^data:image\/jpeg;base64,/, ''), 'base64'); return b.length > 200 && b.readUInt16BE(0) === 0xffd8 ? b : null; };
