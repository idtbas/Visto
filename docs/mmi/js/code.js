// Kopplungscode zwischen PC und Displays: acht Buchstaben ohne leicht verwechselbare
const AZ = 'ABCDEFGHJKMNPRSTUVWXYZ';
export const norm = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
export const pretty = c => (c.length > 4 ? c.slice(0, 4) + '-' + c.slice(4) : c);
export const peerId = c => 'mmi26-' + norm(c).toLowerCase();
export function newCode() { let s = ''; while (s.length < 8) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 242) s += AZ[b % 22]; } return s; }
