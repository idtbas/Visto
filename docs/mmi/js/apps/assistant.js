// Audi Assistent: vier grosse Balken, Vorschlaege, Antwort.
import { register } from '../registry.js';
import { get, set, fire, onEvent } from '../store.js';
import { h, ico, tap, cleanup, every, icoBtn, scroller, row, pill } from '../ui.js';
import { listCard } from '../shell.js';
import { interpret, listen, stopListen, startWake, canListen, TIPS } from '../assistant.js';
import { say, beep } from '../media.js';
import { editText } from './settings.js';
import { APPS } from '../registry.js';

register('assistant', { label: 'Audi Assistent', icon: 'mic', full(ctx, p) {
  const bars = h('button.abars', { type: 'button', 'aria-label': 'Zuhören' }, h('i'), h('i'), h('i'), h('i')), txt = h('div.atx'), tip = h('div.atip'); let k = Math.floor(Math.random() * TIPS.length), idleT, dead = false, state = '';
  const st = s => { state = s; bars.className = 'abars tap ' + s; if (s !== 'listen') fire('assistant', s); };
  every(6000, () => { k = (k + 1) % TIPS.length; tip.textContent = `„${TIPS[k]}“`; });
  const answer = async q => { if (dead) return; if (!q.trim()) { st(''); txt.textContent = 'Ich habe nichts gehört. Tippen Sie auf die Balken und sprechen Sie.'; return idle(); } txt.replaceChildren(h('em', `„${q}“`)); st('think'); let a; try { a = await interpret(q); } catch (e) { console.warn(e); a = 'Das hat gerade nicht geklappt.'; } if (get('ai.speak') && a) say(a); if (dead) return; st(''); if (a) txt.replaceChildren(h('em', `„${q}“`), a); if (/\?$/.test(a)) setTimeout(() => !dead && go(), 2600); else idle(); };
  const idle = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (!dead && ctx.app === 'assistant') ctx.back(); }, 9000); };
  const go = () => { clearTimeout(idleT); if (state === 'listen') { stopListen(); return st(''); } if (!canListen) { txt.textContent = 'Dieser Browser bietet keine Spracherkennung. Sie können Ihren Befehl tippen.'; return type(); } beep(1180, .07, .05); txt.textContent = 'Ich höre zu …'; st('listen'); listen({ onpart: s => { txt.textContent = s; }, onend: answer, onerr: e => { if (dead) return; st(''); txt.textContent = e === 'not-allowed' ? 'Bitte erlauben Sie den Zugriff auf das Mikrofon.' : 'Die Spracherkennung ist gerade nicht erreichbar. Tippen Sie Ihren Befehl ein.'; } }); };
  const type = () => { clearTimeout(idleT); editText(ctx, 'Befehl eingeben', '', answer); };
  cleanup(() => { dead = true; clearTimeout(idleT); stopListen(); fire('assistant', ''); setTimeout(startWake, 1200); });
  const off = onEvent('asst', () => help()); cleanup(off); const help = () => ctx.push('Das können Sie sagen', () => listCard(h('div.list', TIPS.map(t => row(`„${t}“`, { tap: () => { ctx.back(); setTimeout(() => fire('asst-say', t), 350); } })))));
  const off2 = onEvent('asst-say', answer); cleanup(off2);
  tap(bars, go); st(''); txt.textContent = 'Wie kann ich helfen?'; if (p?.help) setTimeout(help); else if (p?.say) setTimeout(() => answer(p.say), 200); else setTimeout(() => !dead && go(), 350);
  return h('div.asst', h('div.agr', icoBtn('gear', () => ctx.settings('Sprachassistent', () => APPS.settings.pages.voice.defs(ctx)), '', 'Einstellungen')), icoBtn('close', () => ctx.back(), 'acl', 'Schließen'), txt, bars, tap(tip, () => answer(TIPS[k])), h('div.abt', icoBtn('help', help, '', 'Hilfe'), icoBtn('edit', type, '', 'Tippen')));
} });
