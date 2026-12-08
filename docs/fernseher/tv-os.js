/* tv-os.js · Λ OS, the operating surface of Televisor Λ.
   It is drawn into two transparent layers. The set shows them like any other picture: written
   point by point by the scanning beam, per pupil. The back layer floats a little in front of
   the programme, the front layer (whatever has the focus) a little further out, so the menu
   has real depth and moves against the picture when the head moves. Because every pupil gets
   its own picture, a menu can be sent to the eyes of the person who operates it alone. */
(function () {
'use strict';
const UW = 1280, UH = 712, F = 'Barlow, system-ui, sans-serif', MINT = '#8dffb8', INK = '#06281a';
const APPS = [
 { id: 'media', n: 'Mediathek', d: 'Dein eigenes Video, mit echter Tiefe', i: 'play' },
 { id: 'studio', n: 'Studio', d: 'Live aus dem Studio: der Kopf, der mitspricht', i: 'face' },
 { id: 'room', n: 'Raum 3D', d: 'Ein Wohnzimmer hinter dem Glas, der Ballon schwebt davor', i: 'cube' },
 { id: 'window', n: 'Fenster', d: 'Der Schirm wird zum Fenster in die Berge', i: 'mount' },
 { id: 'test', n: 'Testbild', d: 'Drei Ebenen in der Tiefe, zum Einstellen', i: 'test' },
 { id: 'music', n: 'Musik', d: 'Eigene Musik laden und dazu laufen lassen', i: 'note' },
 { id: 'set', n: 'Einstellungen', d: 'Bild, Strahl, Privatsphäre, 3D, Ton, System', i: 'gear' }
];
const CATS = [
 { n: 'Bild', rows: [['npic', 'c', 'Bildmodus'], ['bri', 's', 'Helligkeit'], ['con', 's', 'Kontrast'], ['sat', 's', 'Farbe'], ['nlines', 'c', 'Zeilen'], ['nspk', 't', 'Entspeckeln']] },
 { n: 'Strahl', rows: [['nmode', 'c', 'Lichtverteilung'], ['nbox', 's', 'Strahlbreite'], ['ntrk', 's', 'Nachführung'], ['nviews', 'c', 'Richtungen im Rundstrahl'], ['nach', 't', 'Farbabgleich']] },
 { n: 'Privat', rows: [['npriv', 't', 'Kamera-Sperre'], ['nsplit', 't', 'Eigenes Programm je Person'], ['nuiown', 't', 'Menü nur für mich'], ['nblink', 't', 'Zweimal zwinkern = OK']] },
 { n: '3D', rows: [['nstereo', 'c', '3D auf deinem Bildschirm'], ['nuiz', 's', 'Menü schwebt'], ['nrel', 's', 'Tiefe im Video']] },
 { n: 'Ton', rows: [['vol', 's', 'Lautstärke'], ['klang', 's', 'Klang']] },
 { n: 'System', rows: [['nrpm', 's', 'Drehzahl'], ['nsync', 't', 'Phasenregelung'], ['nbw', 's', 'Modulator'], ['*info', 'i', 'Zustand'], ['*takt', 'i', 'Takt']] },
 { n: 'Über Λ', rows: [
  ['*1', 'x', 'Eine Scheibe schreibt das Bild', 'Glas im Vakuum, 180 Metalinsen am Rand. Jede zieht ein Bündel aus bis zu 24 Zeilen.'],
  ['*2', 'x', 'Die Wellenlänge lenkt', 'In der Linse läuft das Licht 100-mal hin und her. Schon 0,05 nm lenken es ein Auge weiter.'],
  ['*3', 'x', 'Pupillen antworten', 'Sie werfen Licht zurück. Eine Photodiode hört dieses Echo. Keine Kamera.'],
  ['*4', 'x', 'Licht nur für Augen', '*'],
  ['*5', 'x', 'Was noch fehlt', 'Linsen, die kaum Licht verlieren. Und Dutzende sehr schnelle Lichtschalter auf einem Chip.'],
  ['*6', 'x', 'Ein Konzept', 'Λ kann man nicht kaufen. Die Physik dahinter ist echt, der Weg dorthin ist weit.']] }
];
const HELP = {
 npic: 'Setzt Helligkeit, Kontrast und Farbe gemeinsam.', bri: 'Mittlere Laserleistung.', con: 'Wie weit Hell und Dunkel auseinanderliegen.', sat: 'Die drei Laser liefern sehr reine Farben. Hier nimmst du sie zurück.', nlines: 'Die Scheibe trägt 180 Linsen. Durch jede laufen 1, 6, 12 oder 24 Strahlen nebeneinander.',
 nspk: 'Laserlicht körnt. Ein winziges Zittern der Wellenlänge mittelt das weg.',
 nmode: 'Pupillen: Licht nur in erkannte Augen. Rundstrahl: in alle Richtungen.',
 nbox: 'Schmal spart Licht. Breit verzeiht schnelle Bewegungen, mischt aber die Augen.',
 ntrk: 'Wie schnell der Strahl dem Kopf folgt.', nviews: 'Jede Richtung braucht eine eigene Umdrehung. Bei 25 bleiben 10 Bilder je Sekunde.',
 nach: 'Rot, Grün und Blau werden verschieden stark gelenkt. Der Abgleich gleicht das aus.',
 npriv: 'Eine Linse blitzt heller zurück als ein Auge. Sie bekommt kein Bild.',
 nsplit: 'Jede Person wählt selbst. Tippe unten in der Draufsicht auf den Gast.',
 nuiown: 'Menüs gehen nur an die Pupillen dessen, der bedient.',
 nblink: 'Das Echo setzt zweimal kurz aus: Das Gerät nimmt es als Tastendruck.',
 nstereo: 'Dein echter Bildschirm ist flach. So zeigt er dir beide Augenbilder.',
 nuiz: 'Abstand des Menüs vor dem Glas. Bewege den Kopf, dann siehst du es.', vol: 'Auch der Drehknopf am Sockel stellt die Lautstärke.', klang: 'Dumpf bis hell.', nrel: 'Helles nach vorn, Dunkles nach hinten.',
 nrpm: 'Eine Umdrehung schreibt ein ganzes Bild für ein Auge. Schneller heißt: ruhiger.', nsync: 'Hält die Scheibe im Takt des Bildsignals.',
 nbw: 'Wie schnell jeder Strahl hell und dunkel schaltet. Zu langsam, und das Bild verwischt.',
 '*info': 'Was die Scheibe gerade tut.', '*takt': 'Jede Umdrehung gehört einem Auge. Die Farbe wechselt nur zwischen zwei Linsen.'
};
function LOS(api) {
 const A = document.createElement('canvas'), B = document.createElement('canvas'); A.width = B.width = UW; A.height = B.height = UH;
 const a = A.getContext('2d'), b = B.getContext('2d');
 const S = { screen: 'off', alpha: 0, fx: 1, fy: 0, qx: 0, cat: 0, row: 0, col: 0, toast: null, toastT: 0, bootT: 0, dirty: true, ver: 0, hits: [], min: -1, info: '', infoT: 0, drag: null };
 const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
 const tx = (c, s, x, y, size, wt, col, al) => { c.font = `${wt || 600} ${size}px ${F}`; c.textAlign = al || 'left'; c.textBaseline = 'middle'; c.fillStyle = col || '#fff'; c.fillText(s, x, y); };
 const hit = (x, y, w, h, fn, o) => S.hits.push(Object.assign({ x, y, w, h, fn }, o || {}));
 function icon(c, k, cx, cy, s, col) {
  c.save(); c.translate(cx, cy); c.scale(s / 64, s / 64); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 4.5; c.lineCap = 'round'; c.lineJoin = 'round';
  if (k === 'play') { rr(c, -28, -20, 56, 40, 9); c.stroke(); c.beginPath(); c.moveTo(-8, -10); c.lineTo(11, 0); c.lineTo(-8, 10); c.closePath(); c.fill(); }
  else if (k === 'face') { c.beginPath(); c.arc(0, -2, 22, 0, 7); c.stroke(); c.beginPath(); c.arc(-8, -7, 3, 0, 7); c.arc(8, -7, 3, 0, 7); c.fill(); c.beginPath(); c.arc(0, 0, 11, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); c.beginPath(); c.moveTo(-9, 26); c.lineTo(9, 26); c.stroke(); }
  else if (k === 'cube') { c.beginPath(); c.moveTo(0, -26); c.lineTo(23, -13); c.lineTo(23, 13); c.lineTo(0, 26); c.lineTo(-23, 13); c.lineTo(-23, -13); c.closePath(); c.moveTo(-23, -13); c.lineTo(0, 0); c.lineTo(23, -13); c.moveTo(0, 0); c.lineTo(0, 26); c.stroke(); }
  else if (k === 'mount') { rr(c, -28, -24, 56, 48, 6); c.stroke(); c.beginPath(); c.moveTo(-26, 20); c.lineTo(-8, -4); c.lineTo(2, 8); c.lineTo(11, -2); c.lineTo(26, 20); c.stroke(); c.beginPath(); c.arc(14, -13, 4.5, 0, 7); c.fill(); }
  else if (k === 'test') { c.beginPath(); c.arc(0, 0, 24, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-24, 0); c.lineTo(24, 0); c.moveTo(0, -24); c.lineTo(0, 24); c.stroke(); rr(c, -9, -9, 18, 18, 2); c.fill(); }
  else if (k === 'note') { c.beginPath(); c.moveTo(-8, 16); c.lineTo(-8, -20); c.lineTo(18, -26); c.lineTo(18, 10); c.stroke(); c.beginPath(); c.ellipse(-15, 17, 8, 6, -0.3, 0, 7); c.ellipse(11, 11, 8, 6, -0.3, 0, 7); c.fill(); }
  else if (k === 'gear') { c.beginPath(); for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; c.moveTo(Math.cos(t) * 17, Math.sin(t) * 17); c.lineTo(Math.cos(t) * 26, Math.sin(t) * 26); } c.stroke(); c.beginPath(); c.arc(0, 0, 17, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); }
  c.restore();
 }
 function shade(c, top, mid, bot) { const g = c.createLinearGradient(0, 0, 0, UH); g.addColorStop(0, `rgba(4,8,14,${top})`); g.addColorStop(0.45, `rgba(4,8,14,${mid})`); g.addColorStop(1, `rgba(4,8,14,${bot})`); c.fillStyle = g; c.fillRect(0, 0, UW, UH); }
 function status(c) {
  const I = api.info(), d = new Date(), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  tx(c, hm, 56, 70, 68, 700, '#fff');
  tx(c, d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }), 58, 122, 24, 500, 'rgba(255,255,255,.72)');
  // what the set knows about the room, and who holds the remote
  c.font = `600 24px ${F}`; const w = c.measureText(I.short).width + 62;
  rr(c, UW - 56 - w, 46, w, 48, 24); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
  c.fillStyle = I.ok ? MINT : '#ffb347'; c.beginPath(); c.arc(UW - 56 - w + 26, 70, 7, 0, 7); c.fill();
  tx(c, I.short, UW - 56 - w + 44, 71, 24, 600, '#fff');
  tx(c, I.who, UW - 58, 122, 24, 500, 'rgba(255,255,255,.72)', 'right');
  S.min = d.getMinutes(); S.info = I.short + I.who;
 }
 const TW = 150, TG = 18, TX0 = (UW - (APPS.length * TW + (APPS.length - 1) * TG)) / 2, TY = 232, TH = 176;
 function tile(c, i, foc) {
  const ap = APPS[i], x = TX0 + i * (TW + TG), s = foc ? 1.13 : 1, w = TW * s, h = TH * s, cx = x + TW / 2, cy = TY + TH / 2;
  c.save();
  if (foc) { c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 30; c.shadowOffsetY = 12; }
  rr(c, cx - w / 2, cy - h / 2, w, h, 24 * s);
  if (foc) { const g = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); g.addColorStop(0, '#b6ffd3'); g.addColorStop(1, '#63e3a2'); c.fillStyle = g; } else c.fillStyle = 'rgba(255,255,255,.11)';
  c.fill(); c.restore();
  if (!foc) { rr(c, cx - w / 2, cy - h / 2, w, h, 24); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1.5; c.stroke(); }
  icon(c, ap.i, cx, cy - 18 * s, 70 * s, foc ? INK : '#fff');
  tx(c, ap.n, cx, cy + 56 * s, (ap.n.length > 10 ? 20 : 23) * s, 700, foc ? INK : 'rgba(255,255,255,.92)', 'center');
  const st = api.appState(ap.id); if (st) { c.fillStyle = foc ? INK : MINT; c.beginPath(); c.arc(cx + w / 2 - 18 * s, cy - h / 2 + 18 * s, 5.5 * s, 0, 7); c.fill(); }
 }
 // quick settings on the home screen: one tap changes what the beam does
 const QS = [['nmode', 'Licht'], ['nstereo', '3D'], ['npic', 'Bild'], ['npriv', 'Kamera-Sperre']];
 const qval = id => { const o = api.opts(id); return o ? o[api.get(id)] : api.get(id) ? 'an' : 'aus'; };
 const qnext = i => { const id = QS[i][0], o = api.opts(id); api.set(id, o ? (api.get(id) + 1) % o.length : api.get(id) ? 0 : 1); S.dirty = true; };
 const rowName = id => { for (const C of CATS) for (const r of C.rows) if (r[0] === id) return r[2]; return ''; };
 function drawQuick() {
  const y = 606, G = 14, ws = QS.map(q => { a.font = `500 22px ${F}`; const lw = a.measureText(q[1] + '  ').width; a.font = `700 22px ${F}`; return [lw, lw + a.measureText(qval(q[0])).width + 44]; });
  let x = (UW - ws.reduce((t, w) => t + w[1], 0) - G * (QS.length - 1)) / 2;
  QS.forEach((q, i) => {
   const f = S.fy === 1 && S.qx === i, c = f ? b : a, w = ws[i][1], x0 = x;
   c.save(); if (f) { c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 22; c.shadowOffsetY = 8; }
   rr(c, x0, y - 24, w, 48, 24); c.fillStyle = f ? MINT : 'rgba(255,255,255,.1)'; c.fill(); c.restore();
   if (!f) { rr(c, x0, y - 24, w, 48, 24); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1.5; c.stroke(); }
   tx(c, q[1], x0 + 22, y + 1, 22, 500, f ? 'rgba(6,40,26,.75)' : 'rgba(255,255,255,.62)');
   tx(c, qval(q[0]), x0 + 22 + ws[i][0], y + 1, 22, 700, f ? INK : '#fff');
   hit(x0, y - 24, w, 48, () => { S.fy = 1; S.qx = i; qnext(i); }, { front: f, foc: () => { if (S.fy !== 1 || S.qx !== i) { S.fy = 1; S.qx = i; S.dirty = true; } } });
   x += w + G;
  });
 }
 function drawHome() {
  shade(a, 0.78, 0.3, 0.84); status(a);
  const tf = S.fy ? -1 : S.fx;
  for (let i = 0; i < APPS.length; i++) { if (i !== tf) tile(a, i, false); const x = TX0 + i * (TW + TG); hit(x, TY, TW, TH, () => { S.fx = i; S.fy = 0; launch(i); }, { front: i === tf, foc: () => { if (S.fx !== i || S.fy) { S.fx = i; S.fy = 0; S.dirty = true; } } }); }
  if (tf >= 0) tile(b, tf, true);
  drawQuick();
  const ap = APPS[S.fx], q = S.fy ? QS[S.qx][0] : null;
  tx(a, q ? rowName(q) : ap.n, UW / 2, 496, 46, 700, '#fff', 'center');
  tx(a, q ? HELP[q] || '' : ap.id === 'media' && !api.appState('media') ? 'Antippen und ein Video auswählen' : ap.d, UW / 2, 548, 27, 500, 'rgba(255,255,255,.78)', 'center');
  tx(a, 'Antippen wählt  ·  Wischen bewegt deinen Kopf  ·  daneben tippen schließt', UW / 2, 668, 22, 500, 'rgba(255,255,255,.5)', 'center');
 }
 const CX = 52, CW = 250, RX = 340, RW = UW - RX - 52, RY0 = 112, RH = 74;
 function ctl(c, row, y, foc) {
  const [id, kind, label, sub] = row, fg = foc ? INK : '#fff', dim = foc ? 'rgba(6,40,26,.35)' : 'rgba(255,255,255,.2)', acc = foc ? INK : MINT, xr = RX + RW - 24;
  if (kind === 'x') { tx(c, label, RX + 24, y - 13, 25, 700, fg); tx(c, sub === '*' ? 'Jetzt: ' + api.info().short + '. Ein Fernseher von heute strahlt rund 5 W in den Raum.' : sub, RX + 24, y + 15, 20.5, 500, foc ? 'rgba(6,40,26,.8)' : 'rgba(255,255,255,.7)'); return; }
  tx(c, label, RX + 24, y, 26, 600, fg);
  if (kind === 's') {
   const v = api.get(id), x0 = xr - 372, x1 = xr - 152;
   c.lineCap = 'round'; c.lineWidth = 8; c.strokeStyle = dim; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
   c.strokeStyle = acc; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + (x1 - x0) * v, y); c.stroke();
   c.fillStyle = foc ? INK : '#fff'; c.beginPath(); c.arc(x0 + (x1 - x0) * v, y, 12, 0, 7); c.fill();
   tx(c, api.fmt(id), xr, y, 22, 600, fg, 'right');
  } else if (kind === 't') {
   const v = api.get(id); rr(c, xr - 74, y - 19, 74, 38, 19); c.fillStyle = v ? acc : dim; c.fill();
   c.fillStyle = v ? (foc ? MINT : INK) : (foc ? INK : '#fff'); c.beginPath(); c.arc(v ? xr - 19 : xr - 55, y, 13, 0, 7); c.fill();
  } else if (kind === 'c') {
   const o = api.opts(id), v = api.get(id); c.font = `600 21px ${F}`; let x = xr;
   for (let i = o.length - 1; i >= 0; i--) { const w = c.measureText(o[i]).width + 30; x -= w; rr(c, x, y - 19, w - 6, 38, 19); if (i === v) { c.fillStyle = acc; c.fill(); } else { c.strokeStyle = dim; c.lineWidth = 2; c.stroke(); } tx(c, o[i], x + (w - 6) / 2, y + 1, 21, 600, i === v ? (foc ? MINT : INK) : fg, 'center'); }
  } else tx(c, api.info()[id === '*takt' ? 'takt' : 'long'], xr, y, 20, 500, fg, 'right');
 }
 function rowHit(row, y) {
  const [id, kind] = row, xr = RX + RW - 24, r = CATS[S.cat].rows.indexOf(row), foc = { front: S.col === 1 && S.row === r, foc: () => { if (S.col !== 1 || S.row !== r) { S.col = 1; S.row = r; S.dirty = true; } } };
  if (kind === 's') { const x0 = xr - 372, x1 = xr - 152, setX = X => { api.set(id, Math.max(0, Math.min(1, (X - x0) / (x1 - x0)))); S.dirty = true; }; hit(RX, y - RH / 2, RW, RH, X => { S.col = 1; S.row = r; if (X > x0 - 30) setX(X); S.dirty = true; }, Object.assign({ drag: setX, dx0: x0 - 30 }, foc)); }
  else if (kind === 't') hit(RX, y - RH / 2, RW, RH, () => { S.col = 1; S.row = r; api.set(id, api.get(id) ? 0 : 1); S.dirty = true; }, foc);
  else if (kind === 'c') {
   const o = api.opts(id); a.font = `600 21px ${F}`; let x = xr; const xs = [];
   for (let i = o.length - 1; i >= 0; i--) { const w = a.measureText(o[i]).width + 30; x -= w; xs[i] = [x, w]; }
   hit(RX, y - RH / 2, RW, RH, X => { S.col = 1; S.row = r; let k = -1; for (let i = 0; i < o.length; i++) if (X >= xs[i][0] && X < xs[i][0] + xs[i][1]) k = i; api.set(id, k >= 0 ? k : (api.get(id) + 1) % o.length); S.dirty = true; }, foc);
  } else hit(RX, y - RH / 2, RW, RH, () => { S.col = 1; S.row = r; S.dirty = true; }, foc);
 }
 function drawSet() {
  shade(a, 0.86, 0.8, 0.88);
  tx(a, 'Einstellungen', CX + 6, 58, 40, 700, '#fff');
  rr(a, UW - 52 - 150, 36, 150, 44, 22); a.fillStyle = 'rgba(255,255,255,.12)'; a.fill(); tx(a, '‹  Start', UW - 52 - 75, 59, 23, 600, '#fff', 'center'); hit(UW - 52 - 170, 22, 200, 72, () => home());
  CATS.forEach((ct, i) => {
   const y = RY0 - 6 + i * 64, foc = i === S.cat;
   if (foc) { const c2 = S.col === 0 ? b : a; rr(c2, CX, y, CW, 56, 28); c2.fillStyle = S.col === 0 ? MINT : 'rgba(141,255,184,.22)'; c2.fill(); tx(c2, ct.n, CX + 26, y + 29, 27, 700, S.col === 0 ? INK : '#fff'); }
   else tx(a, ct.n, CX + 26, y + 29, 27, 600, 'rgba(255,255,255,.75)');
   hit(CX, y - 4, CW, 64, () => { S.cat = i; S.row = 0; S.col = 0; S.dirty = true; }, { front: foc && S.col === 0, foc: () => { } });
  });
  rr(a, RX, RY0 - 10, RW, UH - RY0 - 76, 26); a.fillStyle = 'rgba(255,255,255,.07)'; a.fill();
  const rows = CATS[S.cat].rows;
  rows.forEach((row, r) => {
   const y = RY0 + 36 + r * RH, foc = S.col === 1 && r === S.row;
   if (foc) { b.save(); b.shadowColor = 'rgba(0,0,0,.55)'; b.shadowBlur = 24; b.shadowOffsetY = 8; rr(b, RX + 8, y - RH / 2 + 5, RW - 16, RH - 10, 22); b.fillStyle = MINT; b.fill(); b.restore(); ctl(b, row, y, true); } else ctl(a, row, y, false);
   rowHit(row, y);
  });
  const hr = rows[Math.min(S.row, rows.length - 1)], help = S.col === 1 ? HELP[hr[0]] : null;
  tx(a, help || 'Tippen stellt um  ·  auf dem Regler ziehen  ·  ‹ Start führt zurück', RX + 24, UH - 38, 22, 500, 'rgba(255,255,255,.66)');
 }
 function drawBoot() {
  shade(a, 0.9, 0.9, 0.9);
  const t = S.bootT, cx = UW / 2, cy = UH / 2 - 30;
  b.strokeStyle = MINT; b.lineWidth = 7; b.lineCap = 'round'; b.beginPath(); b.arc(cx, cy, 92, -Math.PI / 2, -Math.PI / 2 + Math.min(1, t / 1.5) * Math.PI * 2); b.stroke();
  tx(b, 'Λ', cx, cy + 4, 120, 700, '#fff', 'center');
  tx(a, api.info().short, cx, cy + 150, 28, 600, 'rgba(255,255,255,.85)', 'center');
  tx(a, 'Licht nur für deine Augen', cx, cy + 192, 23, 500, 'rgba(255,255,255,.55)', 'center');
 }
 function drawToast() {
  const T = S.toast; if (!T) return;
  b.font = `700 28px ${F}`; let tw = b.measureText(T.t).width; if (T.sub) { b.font = `500 21px ${F}`; tw = Math.max(tw, b.measureText(T.sub).width); }
  const w = T.bar !== undefined ? 420 : Math.max(240, tw + 84), x = (UW - w) / 2, y = S.screen === 'home' ? 34 : UH - 150, k = Math.min(1, S.toastT / 0.25);
  b.save(); b.globalAlpha = k; b.shadowColor = 'rgba(0,0,0,.5)'; b.shadowBlur = 22; b.shadowOffsetY = 8; rr(b, x, y, w, T.sub || T.bar !== undefined ? 92 : 64, 26); b.fillStyle = 'rgba(8,13,20,.9)'; b.fill(); b.restore();
  b.save(); b.globalAlpha = k;
  tx(b, T.t, UW / 2, y + 32, 28, 700, '#fff', 'center');
  if (T.bar !== undefined) { b.lineCap = 'round'; b.lineWidth = 8; b.strokeStyle = 'rgba(255,255,255,.2)'; b.beginPath(); b.moveTo(x + 40, y + 66); b.lineTo(x + w - 40, y + 66); b.stroke(); b.strokeStyle = MINT; b.beginPath(); b.moveTo(x + 40, y + 66); b.lineTo(x + 40 + (w - 80) * T.bar, y + 66); b.stroke(); }
  else if (T.sub) tx(b, T.sub, UW / 2, y + 66, 21, 500, 'rgba(255,255,255,.7)', 'center');
  b.restore();
 }
 function draw() {
  a.clearRect(0, 0, UW, UH); b.clearRect(0, 0, UW, UH); S.hits = [];
  if (S.screen === 'home') drawHome(); else if (S.screen === 'set') drawSet(); else if (S.screen === 'boot') drawBoot();
  drawToast(); S.dirty = false; S.ver++;
 }
 function launch(i) { const ap = APPS[i]; if (ap.id === 'set') { S.screen = 'set'; S.col = 0; S.dirty = true; } else if (api.launch(ap.id) !== false) close(); else S.dirty = true; }
 function home() { if (S.screen !== 'home') { if (S.screen === 'off') S.alpha = 0; S.screen = 'home'; S.fy = 0; const i = APPS.findIndex(x => x.id === api.app()); if (i >= 0) S.fx = i; S.dirty = true; } }
 function close() { if (S.screen !== 'off') { S.screen = 'off'; S.alpha = 0; S.dirty = true; } }
 const O = {
  A, B, UW, UH,
  get open() { return S.screen !== 'off'; }, get screen() { return S.screen; }, get ver() { return S.ver; },
  // how visible the layers are, and how much the programme behind steps back
  get alpha() { return S.screen !== 'off' ? S.alpha : S.toast ? 1 : 0; }, get dim() { return S.screen === 'off' ? 0 : (S.screen === 'home' ? 0.5 : 0.72) * S.alpha; },
  home, close,
  reset() { S.screen = 'off'; S.alpha = 0; S.toast = null; S.dirty = true; },
  boot() { S.screen = 'boot'; S.bootT = 0; S.alpha = 0; S.dirty = true; },
  settings(cat) { S.screen = 'set'; S.col = 0; if (cat !== undefined) { S.cat = cat; S.row = 0; } S.dirty = true; },
  toast(t, sub, bar, dur) { S.toast = { t, sub, bar, dur }; S.toastT = 0; S.dirty = true; },
  touch() { S.dirty = true; },
  dbg() { return { toast: S.toast, toastT: S.toastT, screen: S.screen, ver: S.ver, alpha: S.alpha }; },
  key(k) {
   if (S.screen === 'boot') return;
   if (S.screen === 'off') { if (k === 'home' || k === 'ok') home(); return; }
   if (k === 'home') { if (S.screen === 'home') close(); else home(); return; }
   if (S.screen === 'home') {
    if (k === 'back') { close(); return; }
    if (k === 'down') S.fy = 1; else if (k === 'up') S.fy = 0;
    else if (S.fy) { if (k === 'left') S.qx = (S.qx + QS.length - 1) % QS.length; else if (k === 'right') S.qx = (S.qx + 1) % QS.length; else if (k === 'ok') qnext(S.qx); }
    else if (k === 'left') S.fx = (S.fx + APPS.length - 1) % APPS.length; else if (k === 'right') S.fx = (S.fx + 1) % APPS.length;
    else if (k === 'ok') { launch(S.fx); return; }
   } else {
    const rows = CATS[S.cat].rows;
    if (S.col === 0) {
     if (k === 'up') { S.cat = (S.cat + CATS.length - 1) % CATS.length; S.row = 0; } else if (k === 'down') { S.cat = (S.cat + 1) % CATS.length; S.row = 0; }
     else if (k === 'right' || k === 'ok') S.col = 1; else if (k === 'back' || k === 'left') { home(); return; }
    } else {
     const [id, kind] = rows[S.row];
     if (k === 'up') S.row = (S.row + rows.length - 1) % rows.length; else if (k === 'down') S.row = (S.row + 1) % rows.length;
     else if (k === 'back') S.col = 0;
     else if (kind === 's' && (k === 'left' || k === 'right')) api.set(id, Math.max(0, Math.min(1, api.get(id) + (k === 'left' ? -0.05 : 0.05))));
     else if (kind === 't' && (k === 'left' || k === 'right' || k === 'ok')) api.set(id, api.get(id) ? 0 : 1);
     else if (kind === 'c') { const n = api.opts(id).length, v = api.get(id); if (k === 'left') api.set(id, Math.max(0, v - 1)); else if (k === 'right') api.set(id, Math.min(n - 1, v + 1)); else if (k === 'ok') api.set(id, (v + 1) % n); }
    }
   }
   S.dirty = true;
  },
  find(u) { for (const fr of [true, false]) for (let i = S.hits.length - 1; i >= 0; i--) { const h = S.hits[i]; if (!h.front !== !fr) continue; const X = fr ? u[2] : u[0], Y = fr ? u[3] : u[1]; if (X >= h.x && X < h.x + h.w && Y >= h.y && Y < h.y + h.h) { h.X = X; h.Y = Y; return h; } } return null; },
  // a finger went down: true if a slider took it (then drag() follows)
  down(u) { if (S.screen !== 'set') return false; const h = O.find(u); if (h && h.drag && h.X > h.dx0) { S.drag = h; if (h.foc) h.foc(); h.drag(h.X); return true; } return false; },
  drag(u) { if (S.drag) S.drag.drag(u[2]); }, up() { S.drag = null; },
  tap(u) {
   if (S.screen === 'boot') return;
   if (S.screen === 'off') { home(); return; }
   const h = O.find(u); if (h) h.fn(h.X, h.Y); else if (S.screen === 'home') close();
  },
  hover(u) { if (S.screen === 'off' || S.screen === 'boot' || S.drag) return; const h = O.find(u); if (h && h.foc) h.foc(); },
  tick(dt) {
   if (S.screen !== 'off' && S.alpha < 1) S.alpha = Math.min(1, S.alpha + dt * 7);
   if (S.screen === 'boot') { S.bootT += dt; S.dirty = true; if (S.bootT > 2.1) { S.screen = 'off'; home(); S.alpha = 1; } }
   if (S.toast) { S.toastT += dt; if (S.toastT < 0.3) S.dirty = true; if (S.toastT > (S.toast.dur || 1.7)) { S.toast = null; S.dirty = true; } }
   S.infoT += dt;
   if (S.screen !== 'off' && S.infoT > 0.4) { S.infoT = 0; const I = api.info(); if (new Date().getMinutes() !== S.min || I.short + I.who !== S.info || (S.screen === 'set' && I.long + I.takt !== S.long)) { S.long = I.long + I.takt; S.dirty = true; } }
   if (S.dirty) { draw(); return true; }
   return false;
  }
 };
 return O;
}
LOS.APPS = APPS;
window.LOS = LOS;
})();
