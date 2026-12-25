# One Clue

Partyspiel für das Handy: Eine Person rät, alle anderen geben je ein einziges
Wort als Tipp. Läuft direkt im Browser, ohne App, ohne Anmeldung, auch offline.

**Spielen:** [1clue.9xb.de](https://1clue.9xb.de)

## So geht's

1. Eine Person **rät**, alle anderen **geben Tipps**.
2. Der Rater tippt auf **Raten**, wählt die Kategorien, tippt auf **Start** und
   hält das Handy vor die Stirn. Nach 3 Sekunden erscheint der Begriff groß auf
   dem Bildschirm, sodass alle außer dem Rater ihn sehen.
3. Jeder Tippgeber tippt auf **Tipp geben**, schreibt heimlich ein Wort und
   drückt Enter. Der Tipp wird groß angezeigt.
4. Alle Tippgeber zeigen sich ihre Handys. Gleiche oder zu ähnliche Tipps werden
   weggelegt.
5. Der Rater sieht die übrigen Tipps und hat einen Versuch.

Der runde Pfeil oben rechts führt zurück bzw. lädt die Seite für die nächste
Runde neu.

Jedes Handy merkt sich nur die Begriffe, die es selbst gezeigt hat. Wenn
Begriffe doppelt kommen, am besten immer dasselbe Handy zum Raten weiterreichen.

Jeder spielt auf dem eigenen Handy. **Spieler einladen** auf der Startseite
zeigt einen QR-Code, der zur Seite führt; **Teilen** darunter verschickt den
Link mit einer kurzen Beschreibung, zum Beispiel per Messenger.

## Aufbau

Statische Seite ohne Build-Schritt und ohne Bibliotheken. Alles, was
veröffentlicht wird, liegt in `public/`:

```
public/
├── index.html            die Seite (Aufbau der Ansichten)
├── style.css             Gestaltung
├── app.js                Spiellogik
├── categories.js         die Kategorien und Begriffe
├── impressum.html        Impressum, Haftungsausschluss, Datenschutzerklärung
├── sw.js                 Offline-Betrieb (Service Worker)
├── manifest.webmanifest  Web-App-Manifest für den Home-Screen
├── qr.svg                QR-Code zur Seite für „Spieler einladen“
├── icons/                Favicon und Home-Screen-Icons
├── fonts/                Handschrift „Patrick Hand“ (OFL) für Geräte ohne passende Systemschrift
└── CNAME                 die Domain für GitHub Pages
```

Alles außerhalb von `public/` (`test/`, `scripts/`, `.github/`, `package.json`,
`playwright.config.js`, `playwright.live.config.js`) ist Test- und
Deploy-Werkzeug. Die App selbst braucht davon nichts.

## Kategorie ergänzen

Alle Begriffe stehen in `public/categories.js` im Objekt `CATEGORIES`:

```js
var CATEGORIES = {
  "Standard":    ["Apfel", "Auto", ...],
  "NSFW":        [...],
  "Weihnachten": [...],
  "Halloween":   [...],
  // Neue Kategorie einfach anhängen:
  "Tiere":       ["Elefant", "Giraffe", "Pinguin"]
};
```

Mehr ist nicht nötig. Die Checkbox auf der Raten-Seite wird automatisch aus den
Schlüsseln erzeugt, die Reihenfolge im Objekt ist die Anzeige-Reihenfolge.

Hinweise:

- Mindestens eine Kategorie muss ausgewählt sein. Beim ersten Öffnen sind nur
  die Kategorien aus der Liste `DEFAULT_ON` am Anfang von `public/categories.js`
  aktiv (aktuell nur „Standard“). Jede andere, auch eine neu ergänzte, muss
  bewusst dazugeschaltet werden.
- Die Auswahl wird im `localStorage` des Handys gespeichert. Eine entfernte oder
  umbenannte Kategorie wird dabei automatisch ignoriert.
- Bereits gezeigte Begriffe merkt sich jedes Handy ebenfalls im `localStorage`.
  Erst wenn alle Begriffe der gewählten Kategorien durch sind, fängt es von vorn an.
  Unter den Kategorien steht, wie viele Begriffe die aktuelle Auswahl enthält
  und wie viele davon auf diesem Handy noch nicht gezeigt wurden.
- Auf der Startseite erscheint ein Hinweis „App hinzufügen“, damit das Spiel
  offline läuft. Auf Android/Chrome öffnet der Button den echten Install-Dialog
  des Browsers (`beforeinstallprompt`). iOS bietet dafür keine Schnittstelle,
  dort steht nur die Anleitung „Teilen → Zum Home-Bildschirm“. Der Hinweis
  kommt nicht in der installierten App (Standalone-Modus), nicht nach „Nein,
  danke“ (dritter `localStorage`-Eintrag) und nicht im flachen Querformat.
- „Spieler einladen“ kennt keine Spielrunden, es gibt ja keinen Server:
  Eingeladen wird zur Seite selbst. Weil die Adresse fest ist, ist der QR-Code
  ein fertiges Bild (`public/qr.svg`) und die Seite braucht keine
  QR-Bibliothek. Der Button darunter öffnet das Teilen-Menü des Handys
  (`navigator.share`) mit Titel, kurzer Beschreibung und Link. Browser ohne
  Teilen-Menü zeigen stattdessen „Link kopieren“.
- Bei einem Domainwechsel die Adresse an vier Stellen ändern: `public/CNAME`,
  `INVITE.url` in `public/app.js`, den Text unter dem QR-Code in
  `public/index.html`, und mit `npm run make:qr` den QR-Code neu erzeugen
  (liest `public/CNAME`). Die Tests schlagen fehl, solange die vier nicht
  zusammenpassen.
- Nach jeder Änderung an einer Datei in `public/` die `VERSION` in
  `public/sw.js` hochzählen, damit Handys mit zwischengespeicherter Version die
  neue Fassung beim nächsten Aufruf übernehmen. Die CI lehnt Änderungen ohne
  hochgezählte `VERSION` ab; `npm run check:sw` prüft das lokal gegen
  `origin/main`.

## Entwickeln und testen

Node wird nur für die Tests gebraucht, die App selbst läuft ohne.

```sh
npm install                              # einmalig: Test-Werkzeuge
npx playwright install chromium webkit   # einmalig: Test-Browser (Chrome- und Safari-Engine)

npm run dev           # lokaler Server auf http://127.0.0.1:8765, öffnet den Browser
npm test              # alle Browser-Tests (Handy-Chrome, Handy-Safari, Desktop)
npm run test:ui       # Tests interaktiv im Playwright-Fenster
npm run test:report   # letzten HTML-Report öffnen
npm run test:live     # veröffentlichte Seite prüfen (braucht Internet, siehe unten)
npm run check:sw      # wurde VERSION in sw.js nach Änderungen in public/ hochgezählt?
npm run make:qr       # public/qr.svg aus public/CNAME neu erzeugen (nur bei Domainwechsel)
```

Die Tests in `test/` prüfen Laden, Kategorien, Countdown, Begriffsauswahl ohne
Wiederholung, Tipp-Eingabe, Schriftanpassung bei langen Begriffen, Querformat,
Barrierefreiheit (axe-core), Offline-Betrieb, interne Verweise, Impressum,
Datenqualität und Fehlerfälle. `test/install.test.js` prüft den Hinweis „App
hinzufügen“: Android-Variante mit simuliertem `beforeinstallprompt`, iOS-Anleitung
auf Safari, nichts im Standalone-Modus, nichts mehr nach „Nein, danke“.
`test/invite.test.js` prüft „Spieler einladen“: Der QR-Code wird vom Bildschirm
abfotografiert, dekodiert und muss zur Adresse aus `public/CNAME` führen, im
Hoch- und im Querformat. Geteilt wird genau dieser Link; schließt man das
Teilen-Menü, passiert nichts, und ohne Teilen-Menü wird der Link kopiert.

`test/security.test.js` prüft, dass die Datenschutzerklärung stimmt und die
Seite robust ist: Während eines kompletten Spieldurchlaufs verlässt kein Request
die eigene Adresse, es entstehen keine Cookies, und im Browser liegen genau die
zwei genannten Local-Storage-Einträge; nach „Nein, danke“ beim Install-Hinweis
genau der dritte dazu. Kaputte oder manipulierte Einträge im
Local Storage dürfen das Spiel nicht zum Absturz bringen. Im Quelltext sind
`innerHTML`, `eval` und ähnliche Sinks, Inline-Skripte und externe Adressen
(außer dem Link in der Datenschutzerklärung) verboten. Die eigene Adresse darf
nur in `app.js` stehen, als Link zum Teilen.

## Live-Prüfung

`npm run test:live` prüft die veröffentlichte Seite unter
[1clue.9xb.de](https://1clue.9xb.de) (andere Adresse: `LIVE_URL=https://...`):

- HTTP leitet dauerhaft auf HTTPS um, das Zertifikat ist vertrauenswürdig und
  noch mindestens 14 Tage gültig, es werden keine Cookies gesetzt.
- Jede Datei aus `public/` wird live byte-identisch ausgeliefert. Nach einem
  Deploy wird bis zu `LIVE_WAIT_MS` Millisekunden (Standard 30 Sekunden) auf den
  neuen Stand gewartet, weil der CDN-Cache kurz nachhängen kann. Lokal schlägt
  die Prüfung erwartungsgemäß fehl, solange eigene Änderungen noch nicht
  veröffentlicht sind.
- Das Spiel lädt live ohne Fehler, kein Request verlässt die Adresse, ein Tipp
  wird angezeigt.

Die Prüfung läuft automatisch nach jedem Deploy, jede Nacht und auf Knopfdruck
über den Workflow `.github/workflows/live-check.yml` (Actions, „Live-Check“,
„Run workflow“).

## Veröffentlichung

Der Workflow in `.github/workflows/ci.yml` läuft bei jedem Push und Pull
Request. Bei einem Push auf `main` wird nach bestandenen Tests der Ordner
`public/` automatisch auf GitHub Pages veröffentlicht. Schlägt ein Test fehl
oder wurde `VERSION` in `public/sw.js` nicht hochgezählt, wird nicht deployt.
Nach dem Deploy läuft die Live-Prüfung gegen die veröffentlichte Seite.

Die verwendeten GitHub Actions sind auf Commit-SHAs festgenagelt, damit ein
kompromittiertes Action-Release nicht unbemerkt etwas anderes veröffentlichen
kann. Dependabot (`.github/dependabot.yml`) hält die SHAs und die
Test-Werkzeuge wöchentlich aktuell.

## Lizenz

[MIT](LICENSE)
