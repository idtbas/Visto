// Alles, was man am Kopfkino einstellen kann: Rezept, Mischpult, Ohren, eigene Stimme, Weitergeben, Nachwort.
import { WELTEN } from './regie.js'; import { LAUT } from './raum.js';
const $ = (i) => document.getElementById(i), WAS = {
  friseur: 'Dein Friseur ist neu in diesem Beruf und hat Wein dabei. Schere, Maschine und Messer gehen dicht an deinen Ohren vorbei.', haus: 'Jemand zeigt dir die Zimmer, macht das Licht aus und geht. Danach bist du nicht allein. Stillhalten hilft.',
  tiefe: 'Ein Tauchboot, echte Walgesänge und etwas, das du besser nicht anschaust. Du steuerst mit dem Kopf.', licht: 'Nachts im Wald. Was du anschaust, wacht auf. Am Ende spielt ein Orchester, und du dirigierst.', nacht: 'Vom Friseurstuhl bis zum Sonnenaufgang, alles in einem Stück.' };
const DAUER = { friseur: [3, 4], haus: [4, 5], tiefe: [3, 4], licht: [3, 4], nacht: [12, 16] }, OHNE = ['schreck', 'klingen', 'enge', 'fluestern', 'worte'], KURZ = 'skefw';
export class Erleben {
  /** o: { merk, R, K, St, melde, los(rezept), an() } */
  constructor(o) {
    Object.assign(this, o); const { merk, R } = this; this.meine = {}; this.r = { welt: 'friseur', stark: 1, lang: 1, ohne: [], ...merk.get('rezept', {}) }; this.ausLink(); const neu = () => { this.r = { ...this.r, welt: $('wWelt').value, stark: +$('wStark').value, lang: +$('wLang').value, ohne: [...$('ohne').querySelectorAll(':checked')].map((x) => x.value) }; merk.set('rezept', this.r); this.zeig(); };
    for (const i of ['wWelt', 'wStark', 'wLang', 'ohne']) $(i).onchange = neu; $('los').onclick = () => this.los(this.fertig()); $('teilrez').onclick = () => this.teile({ ...this.r, same: this.r.same || 1 + Math.floor(Math.random() * 99999) }); $('teilrez2').onclick = () => this.teile(this.zuletzt); $('nochmal').onclick = () => { this.r.same = 0; $('nach').close(); this.los(this.fertig()); };
    // Mischpult und Ohren gelten sofort, auch mitten im Stück
    Object.assign(R.laut, LAUT, merk.get('pult', {})); for (const e of $('pult').querySelectorAll('[data-g]')) { e.value = R.laut[e.dataset.g]; e.oninput = () => { R.laut[e.dataset.g] = +e.value; merk.set('pult', R.laut); if (e.dataset.g === 'geraeusch') R.nachregeln(); }; } const lage = $('lage'), wort = () => lage.setAttribute('aria-valuetext', +lage.value < .97 ? 'tiefer' : +lage.value > 1.03 ? 'höher' : 'normal'); R.lage = merk.get('lage', 1); lage.value = R.lage; wort(); lage.oninput = () => { R.lage = +lage.value; merk.set('lage', R.lage); wort(); };
    const [cm, form] = merk.get('ohren', [57.5, 0]); $('umf').value = cm; $('form').querySelector(`[value="${form}"]`).checked = true; const ohr = (merke = true) => { const c = +$('umf').value, f = +$('form').querySelector(':checked').value; $('umfT').textContent = String(c).replace('.', ',') + ' cm'; clearTimeout(this.ot); this.ot = setTimeout(() => R.ohren(c, f), 60); if (merke) merk.set('ohren', [c, f]); }; $('umf').oninput = $('form').onchange = () => ohr(); ohr(false);
    $('ohrtest').onclick = () => this.ohrtest(!this.test); $('regler').addEventListener('close', () => this.ohrtest(false)); $('klangauf').onclick = $('mix').onclick = () => { $('hoeren').close(); $('ohrtest').hidden = this.St.an; $('regler').showModal(); };
    for (const b of document.querySelectorAll('.auf')) { b.dataset.t = b.textContent; b.onclick = () => this.nimmAuf(b); } this.zeig();
  }
  zeig() { const r = this.r; $('wWelt').value = r.welt; $('wStark').value = r.stark; $('wLang').value = +r.lang; for (const x of $('ohne').querySelectorAll('input')) x.checked = r.ohne.includes(x.value); $('was').textContent = `${WAS[r.welt]} Etwa ${DAUER[r.welt][+r.lang]} Minuten.`; }
  /** Jede Runde bekommt einen Samen: gleicher Same, gleiche Runde. Darum lässt sich genau diese Runde verschicken */
  fertig() { const r = this.r; r.same ||= 1 + Math.floor(Math.random() * 99999); const q = { ...r, lang: !!r.lang, worte: !r.ohne.includes('worte') }; this.zuletzt = { ...r }; r.same = 0; return q; }

  // ---------- Weitergeben: Das Rezept steckt im Link hinter dem #, es wird nichts hochgeladen
  link(r) { return `${location.origin}${location.pathname}#r=${r.welt}.${r.stark}.${+r.lang}.${OHNE.map((o, i) => (r.ohne.includes(o) ? KURZ[i] : '')).join('') || '0'}.${r.same}`; }
  ausLink() { const m = /^#r=([a-z]+)\.([012])\.([01])\.([a-z0]*)\.(\d{1,6})$/.exec(location.hash); if (!m || !DAUER[m[1]]) return; this.r = { welt: m[1], stark: +m[2], lang: +m[3], ohne: OHNE.filter((_, i) => m[4].includes(KURZ[i])), same: +m[5] }; this.geschickt = true; for (const [i, t] of [['post', 'Jemand hat dir dieses Kopfkino gemixt. Ändere es oder nimm es, wie es ist.'], ['post2', 'Jemand hat dir ein Kopfkino gemixt. Verbinde deine AirPods, dann geht es los.']]) { $(i).hidden = false; $(i).textContent = t; } history.replaceState(null, '', location.pathname + location.search); }
  async teile(r) { const url = this.link(r); try { if (navigator.share) await navigator.share({ title: 'Kopfkino', text: 'Ich habe dir ein Kopfkino gemixt. Kopfhörer auf, Augen zu.', url }); else { await navigator.clipboard.writeText(url); this.melde('Link kopiert.', 2000); } } catch (e) { if (e?.name !== 'AbortError') this.melde(url, 9000); } }

  // ---------- Ohren: eine Schere fliegt senkrecht über den Kopf und dann waagerecht herum
  async ohrtest(an) {
    if (an === !!this.test) return; const R = this.R, b = $('ohrtest'); b.setAttribute('aria-pressed', an); if (!an) { clearInterval(this.test); this.test = null; b.textContent = 'Schere kreisen lassen'; if (R.k && !this.St.an) R.still(.05); return; } this.test = 1; b.textContent = 'Anhalten'; try { await this.K.vor(); await R.lade('gemein'); } catch { this.melde('Der Klang konnte nicht geladen werden.', 4000); this.test = 1; return this.ohrtest(false); } if (this.test !== 1) return; this.K.stop(); this.K.weiche(false);
    const k = [], L = 11; for (let i = 0; i <= 20; i++) { const w = -35 + i * 12.5; k.push([i * .25, w > 90 ? 180 : 0, w > 90 ? 180 - w : w, .8]); } for (let i = 0; i <= 24; i++) k.push([5.4 + i * .22, 180 - i * 15 - (i ? 0 : 0), 4, .8]); let naechst = R.jetzt + .15, t0 = naechst, n = 0; R.quelle(14, { hall: .12 }); const weg = (t) => { for (let i = 1; i < k.length; i++) if (k[i][0] >= t) { const a = k[i - 1], c = k[i], u = (t - a[0]) / Math.max(.01, c[0] - a[0]); return Math.abs(a[1] - c[1]) > 90 ? c : [0, a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u, .8]; } return k[k.length - 1]; };
    this.test = setInterval(() => { while (naechst < R.jetzt + .5) { const [, az, el, r] = weg((naechst - t0) % L); R.quelle(20 + n % 4, { hall: .12 }, naechst - .002); R.ort(20 + n % 4, az, el, r, naechst - .001); R.spiel(20 + n % 4, 'schere' + n % 6, { g: .6, t: naechst }); n++; naechst += .24; } }, 120);
  }

  // ---------- eigene Stimme: zweieinhalb Sekunden, bleibt im Arbeitsspeicher
  async nimmAuf(b) {
    const n = b.dataset.n; if (this.nimmt) return; if (this.meine[n]) { delete this.meine[n]; this.R.vergiss('ich-' + n); b.textContent = b.dataset.t; return; } this.nimmt = true; let st; const S = navigator.audioSession;
    try {
      if (S) try { S.type = 'play-and-record'; } catch {} st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); b.classList.add('laeuft'); b.textContent = 'Jetzt sprechen …'; await new Promise((r) => setTimeout(r, 250)); const m = new MediaRecorder(st), T = []; m.ondataavailable = (e) => T.push(e.data); const zu = new Promise((r) => (m.onstop = r)); m.start(); await new Promise((r) => setTimeout(r, 2500)); m.stop(); await zu; const x = (await this.R.dek(await new Blob(T, { type: m.mimeType }).arrayBuffer())).getChannelData(0);
      // Stille vorn und hinten abschneiden
      const h = 480, E = []; for (let i = 0; i + h < x.length; i += h) { let e = 0; for (let j = i; j < i + h; j++) e += x[j] * x[j]; E.push(Math.sqrt(e / h)); } const mx = Math.max(...E), a = E.findIndex((e) => e > mx * .12), z = E.findLastIndex((e) => e > mx * .08); if (!(mx > .004) || z - a < 12) throw new Error('leise'); const y = x.slice(Math.max(0, a - 6) * h, Math.min(E.length, z + 14) * h), f = 700; for (let i = 0; i < f; i++) { y[i] *= i / f; y[y.length - 1 - i] *= i / f; } this.meine[n] = y; b.textContent = b.dataset.t + ' ✓ (löschen)'; this.melde('Hab ich. Lass dich überraschen.', 2500);
    } catch (e) { b.textContent = b.dataset.t; this.melde(e.message === 'leise' ? 'Das war zu leise. Versuche es noch mal näher am Mikrofon.' : 'Ohne Mikrofon geht es nicht. Erlaube es in den Einstellungen und versuche es noch mal.', 5000); }
    b.classList.remove('laeuft'); st?.getTracks().forEach((t) => t.stop()); if (S) try { S.type = 'playback'; } catch {} this.nimmt = false;
  }
  stimmen() { for (const n in this.meine) this.R.eigen(n, this.meine[n]); }

  // ---------- Nachwort: was wirklich passiert ist, in höchstens drei Sätzen
  nachwort() {
    const St = this.St, N = St.notiz, K = St.kette, s = [], hat = (w) => K.includes(w); if (hat('friseur')) { s.push([N.zapp ? 'Beim Schneiden hast du gezuckt. Er hat es gemerkt.' : 'Beim Schneiden hast du stillgehalten. Mutig.', 1]); if (N.nein) s.push(['Du hast Nein gesagt. Er hat trotzdem geschnitten.', 3]); if (N.folgt < .5) s.push(['Links und rechts üben wir noch.', 2]); if (N.geweckt === false) s.push(['Du hast ihn auf deiner Schulter schlafen lassen.', 2]); }
    if (hat('haus')) { if (N.still !== undefined) s.push([N.still ? 'Du hast stillgehalten, als es an dir geschnuppert hat.' : 'Du hast gezuckt, als es an dir geschnuppert hat.', 3]); if (N.gesehen === 0) s.push(['Umgedreht hast du dich nicht ein einziges Mal.', 2]); if (N.geholt) s.push(['Auf dem Weg zur Tür hat es dich erwischt.', 3]); if (N.schuettelt) s.push(['Abschütteln ließ er sich nicht.', 2]); }
    if (hat('tiefe')) { if (N.unten !== undefined) s.push([N.unten ? 'Du hast nach unten geschaut, obwohl er dich gewarnt hat.' : 'Du hast nicht nach unten geschaut. Klug.', 3]); if (N.lecks) s.push([N.dicht === N.lecks ? 'Alle Lecks sind dicht.' : 'Nicht jedes Leck war dicht.', 1]); }
    if (hat('licht')) { if (N.scheu) s.push(['Ein scheuer Vogel hat sich auf deine Schulter getraut.', 3]); else if (N.scheu === false) s.push(['Der Vogel hat sich nicht getraut. Du warst zu unruhig.', 2]); const I = ['der Harfe', 'dem Bass', 'der Flöte', 'der Klarinette', 'dem Cello', 'der Pauke', 'der Geige', 'den Glocken'][N.solo]; if (I) s.push([`Am längsten hast du bei ${I} zugehört.`, 2]); if (N.gesungen > 1.5) s.push(['Du hast mitgesungen.', 1]); }
    const z = St.gezuckt?.filter((x) => x[2] > .3).sort((a, b) => b[2] - a[2])[0]; if (z) s.push([`Am meisten erschreckt hat dich, was von ${z[1]} kam. Das merkt sich die Seite.`, 4]); else if (St.gezuckt?.length > 1) s.push(['Erschreckt hast du dich kein einziges Mal. Zumindest dein Kopf.', 3]); if (N.puls || St.puls) s.push(['Das Herz, das du gehört hast, schlug in deinem Takt.', 3]);
    return s.sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
  }
  zeigNachwort() { const s = this.nachwort(); if (!s.length) return; $('nachtext').replaceChildren(...s.map((t) => Object.assign(document.createElement('p'), { textContent: t }))); $('nach').showModal(); }
}
export { WELTEN };
