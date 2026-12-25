// „Spieler einladen“: Button auf der Startseite, QR-Code zur Seite, Teilen des Links.
// QR-Code, angezeigte Adresse und geteilter Link müssen alle zur Adresse aus public/CNAME führen.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const jsQR = require("jsqr");
const { watchErrors } = require("./helpers");

const HOST = fs.readFileSync(path.join(__dirname, "..", "public", "CNAME"), "utf8").trim();
const LINK = "https://" + HOST;

async function openInvite(page) {
  await page.goto("/index.html");
  await page.click('[data-go="invite"]');
  await expect(page.locator("#invite.active")).toBeVisible();
}

// Liest den QR-Code so, wie er auf dem Bildschirm steht (mit Rahmen): Bildschirmfoto des
// Elements, im Browser in Pixel zerlegt (spart einen PNG-Dekoder), mit jsQR dekodiert.
async function scanQr(page) {
  const png = await page.locator("#invite .qr").screenshot({ scale: "css" });
  const px = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    return { data: Array.from(data), width, height };
  }, png.toString("base64"));
  const hit = jsQR(Uint8ClampedArray.from(px.data), px.width, px.height);
  return hit ? hit.data : null;
}

// Teilen-Menü des Systems nachstellen: merkt sich, was geteilt würde. Mit einem Fehlernamen
// (z. B. "AbortError", wenn man das Menü schließt) schlägt das Teilen damit fehl.
async function mockShare(page, failWith) {
  await page.addInitScript((failWith) => {
    window.__shared = [];
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: (data) => {
        window.__shared.push(data);
        return failWith ? Promise.reject(new DOMException("Test", failWith)) : Promise.resolve();
      },
    });
  }, failWith);
}

// Browser ohne Teilen-Menü (viele Desktop-Browser)
async function withoutShare(page) {
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { configurable: true, value: undefined }));
}

// Zwischenablage nachstellen: "ok" merkt sich den Text, "denied" lehnt ab, "missing" gibt es nicht
async function mockClipboard(page, mode = "ok") {
  await page.addInitScript((mode) => {
    window.__copied = [];
    const clipboard = {
      writeText: (text) => {
        if (mode === "denied") return Promise.reject(new DOMException("Test", "NotAllowedError"));
        window.__copied.push(text);
        return Promise.resolve();
      },
    };
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: mode === "missing" ? undefined : clipboard });
  }, mode);
}

const shared = (page) => page.evaluate(() => window.__shared);
const copied = (page) => page.evaluate(() => window.__copied);

test.describe("Ansicht", () => {
  test("Button auf der Startseite öffnet sie, der Eck-Button führt zurück", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("/index.html");
    await expect(page.locator('#home [data-go="invite"]')).toHaveText("Spieler einladen");
    await page.click('[data-go="invite"]');
    await expect(page.locator("#invite.active")).toBeVisible();
    await expect(page.locator("#invite .qr")).toBeVisible();
    await expect(page.locator("#shareStatus")).toBeEmpty();
    await page.click('#invite [data-go="home"]');
    await expect(page.locator("#home.active")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("QR-Code führt zur Adresse aus CNAME, dieselbe Adresse steht darunter", async ({ page }) => {
    await openInvite(page);
    expect(await scanQr(page)).toBe(LINK);
    await expect(page.locator("#invite .invite-url")).toHaveText(HOST);
  });

  test("QR-Code ist groß genug zum Scannen, alles liegt im sichtbaren Bereich", async ({ page }) => {
    await openInvite(page);
    const m = await page.evaluate(() => {
      const rect = (sel) => document.querySelector(sel).getBoundingClientRect();
      const inside = (r) => r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
      return {
        qr: rect("#invite .qr").width,
        ok: ["#invite .hint", "#invite .qr", "#invite .invite-url", "#shareBtn", "#shareStatus"].filter((s) => !inside(rect(s))),
        button: rect("#shareBtn").height,
      };
    });
    expect(m.ok, "außerhalb des Bildschirms").toEqual([]);
    expect(m.qr).toBeGreaterThanOrEqual(200);
    expect(m.button).toBeGreaterThanOrEqual(44); // Touch-Ziel
  });
});

test.describe("Kleines Handy", () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test("der Eck-Button verdeckt nichts, alles passt ohne Scrollen", async ({ page }) => {
    await openInvite(page);
    expect(await scanQr(page)).toBe(LINK);
    const m = await page.evaluate(() => {
      const rect = (sel) => document.querySelector(sel).getBoundingClientRect();
      const corner = rect("#invite .corner");
      const overlaps = (r) => r.left < corner.right && r.right > corner.left && r.top < corner.bottom && r.bottom > corner.top;
      const view = document.getElementById("invite");
      return {
        covered: ["#invite .hint", "#invite .qr"].filter((s) => overlaps(rect(s))),
        scrolls: view.scrollHeight > view.clientHeight,
      };
    });
    expect(m.covered, "vom Eck-Button verdeckt").toEqual([]);
    expect(m.scrolls).toBe(false);
  });
});

test.describe("Querformat", () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test("QR-Code neben dem Text: lesbar, alles ohne Scrollen sichtbar", async ({ page }) => {
    await openInvite(page);
    expect(await scanQr(page)).toBe(LINK);
    const m = await page.evaluate(() => {
      const rect = (sel) => document.querySelector(sel).getBoundingClientRect();
      const inside = (r) => r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
      return {
        qr: rect("#invite .qr"),
        text: rect("#invite .hint"),
        ok: ["#invite .hint", "#invite .qr", "#invite .invite-url", "#shareBtn", "#shareStatus"].filter((s) => !inside(rect(s))),
      };
    });
    expect(m.ok, "außerhalb des Bildschirms").toEqual([]);
    expect(m.qr.width).toBeGreaterThanOrEqual(200);
    expect(m.text.left).toBeGreaterThanOrEqual(m.qr.right);
  });
});

test.describe("Teilen", () => {
  test("übergibt Titel, kurze Beschreibung und Link an das Teilen-Menü", async ({ page }) => {
    await mockShare(page);
    await mockClipboard(page);
    await openInvite(page);
    await expect(page.locator("#shareBtn")).toHaveText("Teilen");
    await page.click("#shareBtn");
    const [data, ...more] = await shared(page);
    expect(more).toEqual([]);
    expect(Object.keys(data).sort()).toEqual(["text", "title", "url"]);
    expect(data.title).toBe("One Clue");
    expect(data.url).toBe(LINK);
    expect(data.text).toContain("One Clue");
    expect(data.text.length).toBeLessThanOrEqual(160); // kurz, damit es in jede Nachricht passt
    expect(data.text).not.toContain("http"); // den Link hängt das System selbst an
    expect(await copied(page)).toEqual([]);
    await expect(page.locator("#shareStatus")).toBeEmpty();
  });

  test("Teilen-Menü geschlossen: nichts wird kopiert, keine Meldung", async ({ page }) => {
    const errors = watchErrors(page);
    await mockShare(page, "AbortError");
    await mockClipboard(page);
    await openInvite(page);
    await page.click("#shareBtn");
    expect(await shared(page)).toHaveLength(1);
    await page.waitForTimeout(100);
    expect(await copied(page)).toEqual([]);
    await expect(page.locator("#shareStatus")).toBeEmpty();
    expect(errors).toEqual([]);
  });

  test("Teilen schlägt fehl: der Link wird stattdessen kopiert", async ({ page }) => {
    await mockShare(page, "NotAllowedError");
    await mockClipboard(page);
    await openInvite(page);
    await page.click("#shareBtn");
    await expect(page.locator("#shareStatus")).toHaveText("Link kopiert");
    expect(await copied(page)).toEqual([LINK]);
  });
});

test.describe("Ohne Teilen-Menü", () => {
  test("der Button heißt „Link kopieren“, kopiert den Link und meldet das kurz", async ({ page }) => {
    await withoutShare(page);
    await mockClipboard(page);
    await page.clock.install();
    await openInvite(page);
    await expect(page.locator("#shareBtn")).toHaveText("Link kopieren");
    await page.click("#shareBtn");
    await expect(page.locator("#shareStatus")).toHaveText("Link kopiert");
    expect(await copied(page)).toEqual([LINK]);
    await page.clock.runFor(4000);
    await expect(page.locator("#shareStatus")).toBeEmpty();
  });

  for (const mode of ["denied", "missing"]) {
    test(`Zwischenablage ${mode === "denied" ? "verweigert" : "fehlt"}: Hinweis auf die Adresse, kein Absturz`, async ({ page }) => {
      const errors = watchErrors(page);
      await withoutShare(page);
      await mockClipboard(page, mode);
      await openInvite(page);
      await page.click("#shareBtn");
      await expect(page.locator("#shareStatus")).toContainText("Die Adresse steht über dem Button");
      expect(errors).toEqual([]);
    });
  }
});
