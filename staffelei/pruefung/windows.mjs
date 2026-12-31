// Prüft die fertige exe auf einem echten Windows: Fenster, Malen mit einem
// falschen Claude, Entwurf, eigener Pinsel, Export, Video, zweiter Start,
// Brücke für Claude Desktop, Schließen und Selbststart.
import { chromium } from "playwright-core";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const exe = path.resolve(process.argv[2]), bilder = process.argv[3], modus = process.argv[4] ?? "alles";
const daten = path.join(process.env.LOCALAPPDATA, "Staffelei");
fs.mkdirSync(bilder, { recursive: true });
const warte = ms => new Promise(r => setTimeout(r, ms));
const pruefe = (was, ok, mehr = "") => { console.log((ok ? "ok      " : "FEHLER  ") + was + (mehr ? "  " + mehr : "")); if (!ok) process.exitCode = 1; };
// Kleine Vorschau ins Protokoll, damit man das Fenster auch dort ansehen kann.
const bildschirm = name => execFileSync("powershell", ["-NoProfile", "-Command", `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${path.resolve(bilder, name)}.png'); $k=New-Object System.Drawing.Bitmap $i,768,([int](768*$b.Height/$b.Width)); $m=New-Object System.IO.MemoryStream; $k.Save($m,[System.Drawing.Imaging.ImageFormat]::Jpeg); 'VORSCHAU ${name} '+[Convert]::ToBase64String($m.ToArray())`], { stdio: ["ignore", "inherit", "inherit"] });

function starte() {
  const p = spawn(exe, [], { env: { ...process.env, STAFFELEI_WEBVIEW: "--remote-debugging-port=9333" }, stdio: "ignore" });
  p.ende = new Promise(r => p.on("exit", r));
  return p;
}
async function verbinde() {
  for (let i = 0; i < 80; i++) {
    try {
      const b = await chromium.connectOverCDP("http://127.0.0.1:9333");
      const s = b.contexts()[0]?.pages().find(p => p.url().startsWith("http://127.0.0.1"));
      if (s) { await s.waitForSelector("#text"); return [b, s]; }
      await b.close();
    } catch {}
    await warte(500);
  }
  throw new Error("Das Fenster zeigt nichts: " + fs.readFileSync(path.join(daten, "protokoll.txt"), "utf8"));
}
function bruecke(zeilen) {
  return new Promise(r => {
    const p = spawn(exe, ["mcp"], { stdio: ["pipe", "pipe", "inherit"] });
    let aus = "";
    p.stdout.on("data", d => (aus += d));
    p.on("exit", () => r(aus));
    p.stdin.end(zeilen.map(z => JSON.stringify(z) + "\n").join(""));
  });
}
const text = (s, id) => s.$eval(id, e => e.innerText);

const t0 = Date.now();
let app = starte();
let [b, s] = await verbinde();
console.log("Fenster offen nach", Date.now() - t0, "ms");
if (modus === "echt") {
  // mit dem echten Claude Code, das nicht angemeldet ist
  await s.waitForSelector("#verbindung.karte", { timeout: 60000 });
  pruefe("echtes Claude Code erkannt, bittet um Anmeldung", (await text(s, "#verbindung")).includes("Bei Claude anmelden"), (await text(s, "#verbindung")).split("\n")[0]);
  await warte(500);
  bildschirm("anmelden");
  await b.close();
  execFileSync("taskkill", ["/PID", app.pid]);
  await app.ende;
  process.exit();
}
await s.waitForFunction(() => document.querySelector("#verbindung").innerText.includes("verbunden (Max)"), null, { timeout: 60000 });
pruefe("Claude gefunden und angemeldet", true);
const eintrag = JSON.parse(fs.readFileSync(path.join(process.env.APPDATA, "Claude", "claude_desktop_config.json"), "utf8"));
pruefe("in Claude Desktop eingetragen", eintrag.mcpServers.staffelei.command.toLowerCase() === exe.toLowerCase(), eintrag.mcpServers.staffelei.command);
bildschirm("start");

const png = await s.evaluate(async () => {
  const c = new OffscreenCanvas(1000, 1000), k = c.getContext("2d");
  const g = k.createLinearGradient(0, 0, 0, 1000);
  g.addColorStop(0, "#5f8396"); g.addColorStop(1, "#d9b38c"); k.fillStyle = g; k.fillRect(0, 0, 1000, 1000);
  k.fillStyle = "#4a2c22"; k.beginPath(); k.ellipse(500, 420, 250, 300, 0, 0, 7); k.fill();
  k.fillStyle = "#34566b"; k.beginPath(); k.ellipse(500, 1010, 380, 270, 0, 0, 7); k.fill();
  const h = k.createRadialGradient(440, 380, 20, 500, 460, 300); h.addColorStop(0, "#f7d3b5"); h.addColorStop(1, "#b87a5c");
  k.fillStyle = h; k.beginPath(); k.ellipse(500, 480, 185, 240, 0, 0, 7); k.fill();
  for (const x of [430, 570]) { k.fillStyle = "#fff"; k.beginPath(); k.ellipse(x, 440, 34, 17, 0, 0, 7); k.fill(); k.fillStyle = "#3b5d3a"; k.beginPath(); k.arc(x, 440, 14, 0, 7); k.fill(); }
  k.strokeStyle = "#a03c40"; k.lineWidth = 15; k.lineCap = "round"; k.beginPath(); k.arc(500, 540, 70, 0.6, 2.5); k.stroke();
  const f = new Uint8Array(await (await c.convertToBlob()).arrayBuffer());
  return Array.from(f);
});
await s.setInputFiles("#datei", { name: "Porträt.png", mimeType: "image/png", buffer: Buffer.from(png) });
await s.waitForFunction(() => document.querySelector("#los").textContent === "Nachmalen" && !document.querySelector("#los").disabled);
await s.click("#los");
await s.waitForSelector("#team .malt");
let viele = 0;
for (let i = 0; i < 300; i++) {
  const n = await s.$$eval("#team .malt", l => l.length);
  if (n > viele) { viele = n; if (n >= 11) bildschirm("malt"); }
  if (await s.$eval("#stopp", e => e.hidden)) break;
  await warte(80);
}
pruefe("über 10 Maler gleichzeitig", viele > 10, String(viele));
await warte(5000);
bildschirm("fertig");
pruefe("Gespräch vollständig", (await text(s, "#verlauf")).includes("Fertig gemalt."));

await s.fill("#text", "HUT");
await s.click("#los");
await s.waitForFunction(() => document.querySelector("#liste").textContent.includes("Hut"));
await s.waitForFunction(() => document.querySelector("#stopp").hidden);
pruefe("Entwurf gerastert und gemalt", true);

await s.click("#werkzeuge button[value=pinsel]");
const f = await (await s.$("#halter")).boundingBox();
await s.mouse.move(f.x + f.width * 0.3, f.y + f.height * 0.8);
await s.mouse.down();
for (let i = 1; i < 20; i++) await s.mouse.move(f.x + f.width * (0.3 + i * 0.02), f.y + f.height * (0.8 + Math.sin(i / 3) * 0.03));
await s.mouse.up();
await s.waitForFunction(() => document.querySelector("#liste").textContent.includes("Meine Striche"));
pruefe("eigener Pinsel malt", true);
await warte(800);
await s.keyboard.press("Control+z");
await s.waitForFunction(() => !document.querySelector("#liste").textContent.includes("Meine Striche"));
pruefe("Strg+Z nimmt es zurück", true);

await s.click("#sichern");
await s.waitForSelector("#meldungen div");
const ordner = path.join(execFileSync("powershell", ["-NoProfile", "-Command", "[Environment]::GetFolderPath('MyPictures')"]).toString().trim(), "Staffelei");
pruefe("PNG im Bilderordner", fs.existsSync(path.join(ordner, "Porträt gemalt.png")), ordner);
await s.click("#raffer");
await s.$eval("#dialog input[type=range]", e => { e.value = 4; e.dispatchEvent(new Event("input")); });
await s.click("text=Als Video sichern");
for (let i = 0; i < 60 && !fs.readdirSync(ordner).some(n => n.includes("Zeitraffer")); i++) await warte(500);
const video = fs.readdirSync(ordner).find(n => n.includes("Zeitraffer"));
await warte(500);
pruefe("Zeitraffer als Video", !!video && fs.statSync(path.join(ordner, video)).size > 50000, video && `${video} ${fs.statSync(path.join(ordner, video)).size} Bytes`);
if (video) fs.copyFileSync(path.join(ordner, video), path.join(bilder, "zeitraffer" + path.extname(video)));
fs.copyFileSync(path.join(ordner, "Porträt gemalt.png"), path.join(bilder, "gemalt.png"));

const zwei = starte();
pruefe("zweiter Start holt nur das Fenster", (await Promise.race([zwei.ende, warte(8000).then(() => "läuft noch")])) === 0 && app.exitCode === null);

const anfrage = [{ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", clientInfo: { name: "claude-ai" } } }, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "status", arguments: {} } }];
let a = await bruecke(anfrage);
pruefe("Brücke für Claude Desktop", a.includes("serverInfo") && a.includes("Leinwand 1000×1000"));

await b.close();
execFileSync("taskkill", ["/PID", app.pid]); // schließt das Fenster ganz normal
pruefe("Fenster schließt sauber", (await Promise.race([app.ende, warte(15000).then(() => "hängt")])) === 0);
pruefe("Bild liegt in der Galerie", fs.readdirSync(path.join(daten, "Bilder")).some(n => n.endsWith(".staffelei")));
a = await bruecke(anfrage);
pruefe("Brücke startet die App selbst", a.includes("noch kein Bild"), a.split("\n")[1]?.slice(0, 160));
await warte(4000);
bildschirm("neustart");
const l = JSON.parse(fs.readFileSync(path.join(daten, "laufzeit.json"), "utf8"));
execFileSync("taskkill", ["/PID", l.pid]);
await warte(2500);
console.log(fs.readFileSync(path.join(daten, "protokoll.txt"), "utf8"));
process.exit();
