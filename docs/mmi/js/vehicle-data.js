import { get } from './store.js';
export const DRIVE_MODES = ['balanced', 'dynamic', 'comfort', 'efficiency', 'individual'];
export const ALL_MODES = [...DRIVE_MODES, 'offroad', 'dynamic+'];
export const driveLabel = m => (m === 'dynamic+' ? 'dynamic +' : m);
// Werte je Fahrprofil fuer Simulation und Anzeige
export const MODE = {
  balanced: { thr: 1, shift: 2300, antrieb: 'balanced', fahrwerk: 'balanced', lenkung: 'balanced', quattro: 'balanced', sound: 'balanced', tag: 'BALANCED' },
  dynamic: { thr: 1.35, shift: 4200, antrieb: 'dynamic', fahrwerk: 'dynamic', lenkung: 'dynamic', quattro: 'dynamic', sound: 'dynamic', tag: 'DYNAMIC' },
  comfort: { thr: .85, shift: 2000, antrieb: 'balanced', fahrwerk: 'comfort', lenkung: 'comfort', quattro: 'balanced', sound: 'comfort', tag: 'COMFORT' },
  efficiency: { thr: .65, shift: 1700, antrieb: 'efficiency', fahrwerk: 'balanced', lenkung: 'balanced', quattro: 'efficiency', sound: 'balanced', tag: 'EFFICIENCY' },
  individual: { thr: 1, shift: 2300, tag: 'INDIVIDUAL' },
  offroad: { thr: .8, shift: 2600, antrieb: 'offroad', fahrwerk: 'offroad', lenkung: 'balanced', quattro: 'offroad', sound: 'balanced', tag: 'OFFROAD' },
  'dynamic+': { thr: 1.5, shift: 5400, antrieb: 'dynamic', fahrwerk: 'dynamic', lenkung: 'dynamic', quattro: 'dynamic +', sound: 'dynamic', tag: 'DYNAMIC +' },
};
export const modeInfo = () => { const m = get('car.mode'); const b = { ...(MODE[m] || MODE.balanced) }; if (m === 'individual') for (const k of ['antrieb', 'fahrwerk', 'lenkung', 'quattro', 'sound']) b[k] = get('car.ind.' + k); return b; };
export const COLORS = {
  ascariblau: ['Ascariblau Metallic', '#0b2b70'], gletscherweiss: ['Gletscherweiß Metallic', '#e9ebee'], mythosschwarz: ['Mythosschwarz Metallic', '#0c0d10'], daytonagrau: ['Daytonagrau Perleffekt', '#3b3e44'],
  progressivrot: ['Progressivrot Metallic', '#a80c1a'], floretsilber: ['Floretsilber Metallic', '#a9adb3'], distriktgruen: ['Distriktgrün Metallic', '#1f3a2e'], madeirabraun: ['Madeirabraun Metallic', '#3a2a24'], arkonaweiss: ['Arkonaweiß', '#f3f3f1'], kemoragrau: ['Kemoragrau', '#7d8186'],
};
