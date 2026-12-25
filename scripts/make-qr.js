#!/usr/bin/env node
// Erzeugt public/qr.svg, den QR-Code hinter „Spieler einladen“. Er führt zur Adresse aus
// public/CNAME. Die Adresse ist fest, deshalb reicht ein fertiges Bild und die Seite selbst
// braucht keine QR-Bibliothek. Nur nach einem Domainwechsel nötig:
//
//   npm run make:qr
const fs = require("fs");
const path = require("path");
const QRCode = require("qrcode");

const pub = path.join(__dirname, "..", "public");
const url = "https://" + fs.readFileSync(path.join(pub, "CNAME"), "utf8").trim();

// Fehlerkorrektur Q: Bei dieser Länge bleibt es bei der kleinsten Größe (25 × 25 Module), der
// Code verträgt aber mehr Spiegelungen und Kratzer als mit M. margin 4 ist die vorgeschriebene
// Ruhezone, so bleibt der Code auch ohne weißen Rand drumherum lesbar.
QRCode.toString(url, { type: "svg", errorCorrectionLevel: "Q", margin: 4 }).then((svg) => {
  fs.writeFileSync(path.join(pub, "qr.svg"), svg.trim() + "\n");
  console.log(`public/qr.svg erzeugt für ${url}`);
});
