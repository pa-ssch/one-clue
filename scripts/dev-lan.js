#!/usr/bin/env node
// Startet den lokalen Server so, dass ein Handy im selben WLAN die Seite öffnen kann.
// Zeigt die Adresse und einen QR-Code zum Scannen. Beenden mit Strg+C.
//
//   npm run dev:lan            Port 8766
//   npm run dev:lan -- 9000    anderer Port
//
// Sicherheit: Das Skript ändert nichts am Rechner, auch nicht an der Firewall. Der Server
// lauscht nur auf der WLAN-Adresse, liefert nur die Dateien aus public/ (die ohnehin öffentlich
// im Netz stehen) und läuft nur, solange das Skript läuft. In dieser Zeit kann jedes Gerät im
// selben Netz die Seite abrufen. Den Zustand der macOS-Firewall liest das Skript nur aus, um
// einen Hinweis zu geben; freigeben muss man dort selbst.
//
// Über http im WLAN ist die Seite für den Browser kein „sicherer Kontext“. Teilen-Menü,
// Zwischenablage, Offline-Betrieb und Bildschirm-wach-halten gibt es dort nicht, nur über
// https oder localhost. Alles andere (Ansichten, Drehung, Schrift) lässt sich so testen.
const { spawn, execFileSync } = require("child_process");
const os = require("os");
const path = require("path");
const QRCode = require("qrcode");

const port = Number(process.argv[2]) || 8766; // nicht 8765: dort laufen npm run dev und die Tests

// Private IPv4-Adressen dieses Rechners, ohne VPN-Tunnel und virtuelle Netze
const isPrivate = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
const candidates = Object.entries(os.networkInterfaces())
  .filter(([name]) => !/^(utun|tun|tap|bridge|vmnet|vbox|docker|veth|awdl|llw)/i.test(name))
  .flatMap(([name, addrs]) =>
    (addrs || []).filter((a) => a.family === "IPv4" && !a.internal && isPrivate(a.address)).map((a) => ({ name, address: a.address })),
  );

if (candidates.length === 0) {
  console.error("Keine WLAN- oder LAN-Adresse gefunden. Ist der Rechner mit dem WLAN verbunden?");
  process.exit(1);
}
const { name, address } = candidates[0];
const url = `http://${address}:${port}`;

// macOS: Zustand der Firewall nur lesen. Ist sie an, entscheidet der Dialog von macOS.
function firewallHint() {
  if (process.platform !== "darwin") return "";
  try {
    const fw = "/usr/libexec/ApplicationFirewall/socketfilterfw";
    const read = (flag) => execFileSync(fw, [flag], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    if (/State = 0/.test(read("--getglobalstate"))) return "";
    if (/enabled/i.test(read("--getblockall")))
      return "Die macOS-Firewall blockiert alle eingehenden Verbindungen. So kommt das Handy nicht durch.";
    return "Die macOS-Firewall ist an. Fragt macOS, ob „node“ eingehende Verbindungen annehmen darf, entscheidest du das im Dialog. Ohne „Erlauben“ kommt das Handy nicht durch.";
  } catch {
    return ""; // nicht lesbar: kein Hinweis
  }
}

QRCode.toString(url, { type: "terminal", small: true }).then((qr) => {
  console.log(`\nOne Clue im WLAN (${name}):\n\n  ${url}\n\n${qr}`);
  if (candidates.length > 1)
    console.log(`Weitere Adressen dieses Rechners, hier nicht bedient: ${candidates.slice(1).map((c) => `${c.address} (${c.name})`).join(", ")}\n`);
  const hint = firewallHint();
  if (hint) console.log(hint + "\n");
  console.log("Handy muss im selben WLAN sein (kein Gastnetz). Über http gibt es kein Teilen-Menü,");
  console.log("keine Zwischenablage und keinen Offline-Betrieb. Beenden mit Strg+C.\n");

  // -d false: keine Verzeichnislisten, --no-dotfiles: keine Punkt-Dateien, -c-1: kein Cache
  const server = spawn(
    process.execPath,
    [require.resolve("http-server/bin/http-server"), path.join(__dirname, "..", "public"), "-a", address, "-p", String(port), "-c-1", "-d", "false", "--no-dotfiles"],
    { stdio: "inherit" },
  );
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
  server.on("exit", (code) => process.exit(code ?? 0));
});
