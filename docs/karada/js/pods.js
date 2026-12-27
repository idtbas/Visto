// AirPods-Steuerung: Safari gibt die Kopfsensoren nicht an Webseiten. Die App „Scripting“ darf sie lesen und kann ein Browserfenster oeffnen.
// Hier steht das Skript dafuer. Es oeffnet Karada in diesem Fenster und reicht die Sensorwerte live hinein.
export const APP = 'https://apps.apple.com/app/scripting/id6479691128';
const SEITE = 'https://raw.githubusercontent.com/idtbas/Visto/0acffcaa83446a43cfdb14e1aec25cec08ec946c/docs/karada-airpods/karada.html';
export const skript = (figur) => `// @ts-nocheck
// Karada: Die Sensoren deiner AirPods bewegen den Kopf deiner Figur.
// Einfach auf Start tippen, AirPods tragen und den Kopf bewegen.
// Die Sensor-Funktion ist in der Doku der App als PRO gekennzeichnet.
import * as S from "scripting"

const FIGUR = "${figur}"
const SEITE = "${SEITE}"

const Pods = typeof HeadphoneMotionManager !== "undefined" ? HeadphoneMotionManager : S.HeadphoneMotionManager
const Web = typeof WebViewController !== "undefined" ? WebViewController : S.WebViewController
const Skript = typeof Script !== "undefined" ? Script : S.Script

const START = \`<!DOCTYPE html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<body style="margin:0;height:100vh;display:grid;place-items:center;background:#5cc3e6;color:#17161c;font:700 18px system-ui;text-align:center"><p id="t" style="padding:24px">Karada wird geladen</p><script>
window.KARADA = { host: "scripting", fig: "\${FIGUR}" }
setTimeout(function () {
  fetch("\${SEITE}").then(function (r) { if (!r.ok) throw 0; return r.text() }).then(function (t) { document.open(); document.write(t); document.close() })
    .catch(function () { document.getElementById("t").textContent = "Karada konnte nicht geladen werden. Pr\\u00fcf deine Verbindung und starte das Skript neu." })
}, 50)
<\\/script></body></html>\`

async function los() {
  const web = new Web()
  await web.loadHTML(START, "https://karada.local/")

  let offen = true, laeuft = false, stand = { s: "warten" }, neu = null, frei = true
  const sag = (name, daten) => web.evaluateJavaScript('window.dispatchEvent(new CustomEvent("karada:' + name + '", { detail: ' + JSON.stringify(daten) + ' })); true')

  // Immer nur den neuesten Messwert schicken, damit nichts nachhinkt
  const schick = async () => {
    if (!frei) return
    frei = false
    while (neu && offen) { const d = neu; neu = null; try { await sag("head", d) } catch {} }
    frei = true
  }
  const messwert = (m) => {
    const a = m.attitude, b = m.userAcceleration, r = m.rotationRate
    stand = { s: "an" }
    neu = { yaw: a.yaw, pitch: a.pitch, roll: a.roll, a: b && [b.x, b.y, b.z], r: r && [r.x, r.y, r.z] }
    schick()
  }
  const starten = async () => {
    if (!offen || laeuft || stand.s === "fehler") return
    if (!Pods) { stand = { s: "alt" }; return }
    try { if (!Pods.isAvailable) { stand = { s: "warten" }; return } } catch (e) { stand = { s: "fehler" }; return }
    laeuft = true
    try { await Pods.startDeviceMotionUpdates({ onUpdate: messwert, onError: () => { laeuft = false; stand = { s: "warten" } } }) }
    catch (e) { laeuft = false; stand = { s: "fehler", t: String((e && e.message) || e) } }
  }
  try { Pods.addListener("disconnect", () => { stand = { s: "warten" } }) } catch {}
  const takt = setInterval(() => { starten(); sag("pods", stand).catch(() => {}) }, 1000)
  starten()

  await web.present({ fullscreen: true, navigationTitle: "Karada" })
  offen = false
  clearInterval(takt)
  try { Pods.stopDeviceMotionUpdates() } catch {}
  web.dispose()
  Skript.exit()
}
los()
`;
