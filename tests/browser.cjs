const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  http = require("node:http"),
  fs = require("node:fs");
const server = http.createServer((req, res) => {
  const file = req.url.replace(/^\/player\//, "") || "index.html";
  if (!/^[\w.-]+$/.test(file) || !fs.existsSync("web/" + file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    {
      js: "text/javascript",
      mjs: "text/javascript",
      html: "text/html",
      css: "text/css",
      svg: "image/svg+xml",
      webmanifest: "application/manifest+json",
      png: "image/png",
    }[file.split(".").pop()],
  );
  res.end(fs.readFileSync("web/" + file));
});
server.listen(0, "127.0.0.1", async () => {
  let browser;
  try {
    fs.mkdirSync("build", { recursive: true });
    browser = await chromium.launch({
      channel: process.env.BROWSER || "chrome",
      args: ["--mute-audio"],
    });
    const context = await browser.newContext();
    const p = await context.newPage(),
      errors = [],
      url = "http://127.0.0.1:" + server.address().port + "/player/";
    p.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    p.on("request", (r) => {
      if (!r.url().startsWith(url) || /[?#]/.test(r.url()))
        errors.push("unexpected request " + r.url());
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    p.setDefaultTimeout(6000);
    const checkWidths = async () => {
      const mismatches = await p.evaluate(() => {
        const bad = [];
        for (const group of document.querySelectorAll(
          ".row:not(.transport), .soundRow, nav, #player .title:first-of-type",
        )) {
          const buttons = Array.from(group.querySelectorAll("button")).filter(
            (b) => b.getClientRects().length,
          );
          for (const [i, b] of buttons.entries()) {
            const a = b.getBoundingClientRect();
            for (const other of buttons.slice(i + 1)) {
              const r = other.getBoundingClientRect();
              if (
                Math.min(a.bottom, r.bottom) > Math.max(a.top, r.top) &&
                Math.abs(a.width - r.width) > 1
              )
                bad.push([
                  b.id || b.innerText,
                  other.id || other.innerText,
                  a.width,
                  r.width,
                ]);
            }
          }
        }
        return bad;
      });
      assert.deepEqual(mismatches, []);
    };
    const visit = async (page) => {
      await p.click('nav [data-page="' + page + '"]');
      await p.waitForSelector("#" + page);
      assert.equal(await p.locator("main > section:visible").count(), 1);
      assert.ok(await p.locator("#" + page).isVisible());
      await checkWidths();
    };
    // Capture payloads without invoking the system share sheet or clipboard.
    await p.addInitScript(() => {
      Object.defineProperty(navigator, "share", {
        value: async (data) => {
          if (window.rejectShare) throw new Error("Unavailable");
          window.sent = data;
        },
      });
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      });
    });
    const checkInfo = async (name, explanation) => {
      const control = p.getByRole("button", {
        name: "About " + name,
        exact: true,
      });
      const before = await p.textContent("#currentCode");
      await control.click();
      assert.equal(await p.textContent("#heading"), name);
      assert.match(await p.textContent("#body"), explanation);
      await p.keyboard.press("Escape");
      assert.ok(await control.evaluate((el) => document.activeElement === el));
      assert.equal(await p.textContent("#currentCode"), before);
    };
    const checkShare = async (opener, code) => {
      const current = await p.textContent("#name");
      await opener.click();
      await p.waitForSelector("#soundShare");
      await checkWidths();
      assert.equal(await p.textContent("#targetCode"), code);
      assert.match(await p.textContent("#targetLimit"), /cannot be revoked/);
      await p.click("#targetCopy");
      assert.equal(await p.evaluate(() => window.copied), code);
      const link = url + "#s=" + code;
      assert.equal(await p.textContent("#targetLink"), link);
      assert.ok(await p.locator("#localLink").isVisible());
      await p.click("#linkCopy");
      assert.equal(await p.evaluate(() => window.copied), link);
      assert.equal(p.url(), url);
      assert.equal(
        await p.getAttribute("#targetSend", "aria-label"),
        "Share web player link",
      );
      await p.click("#targetSend");
      assert.deepEqual(await p.evaluate(() => window.sent), { url: link });
      await p.click("#targetShow");
      assert.ok(await p.locator("#targetQR").isVisible());
      await p.click("#closeShare");
      assert.ok(await opener.evaluate((el) => document.activeElement === el));
      assert.equal(await p.textContent("#name"), current);
    };
    await p.goto(url + "#s=55G1_PWQW");
    assert.equal(p.url(), url);
    assert.equal(await p.locator("#body details code").isVisible(), false);
    await p.click("#previewCopy");
    assert.equal(await p.evaluate(() => window.copied), "55G1_PWQW");
    await checkShare(p.locator("#body .shareSound"), "55G1_PWQW");
    await p.click("#body summary");
    assert.ok(await p.locator("#body details code").isVisible());
    await p.click("#actions button");
    await p.click("#playerCopy");
    assert.equal(await p.textContent("#currentCode"), "55G1_PWQW");
    assert.equal(await p.evaluate(() => window.copied), "55G1_PWQW");
    await checkShare(p.locator("#openShare"), "55G1_PWQW");
    assert.equal(await p.textContent("#state"), "Ready");
    assert.equal(await p.locator("main details[open]").count(), 0);
    assert.equal(await p.locator("#entry").isVisible(), false);
    assert.deepEqual(await p.locator("#quick button").allTextContents(), [
      "White",
      "Pink",
      "Brown",
    ]);
    await visit("sounds");
    await checkShare(
      p.getByRole("button", { name: "Share White", exact: true }),
      "4680_0077",
    );
    await p.goBack();
    await p.waitForSelector("#player");
    await p.click("#timer");
    await checkInfo("One timer at a time", /extends the timer/);
    await checkWidths();
    await p.click('[data-min="30"]');
    await p.click("#extend");
    await p.waitForFunction(() =>
      document.querySelector("#timer").textContent.includes("45 min left"),
    );
    await p.click('[data-min="15"]');
    await p.waitForFunction(() =>
      document.querySelector("#timer").textContent.includes("15 min left"),
    );
    assert.match(await p.textContent("#timer"), /15 min left/);
    await p.click("#timer");
    await p.click("#play");
    await p.waitForSelector("text=Playing");
    await p.click("#customize");
    await checkInfo("Layer 1", /Layers play together/);
    await checkInfo("Equalizer", /Both types/);
    await checkInfo("Slow pulse · Off", /one cycle/);
    await p.locator("#edit input").first().press("ArrowLeft");
    await p.click("#compare");
    await p.keyboard.press("Escape");
    assert.ok(
      await p
        .locator("#compare")
        .evaluate((el) => el === document.activeElement),
    );
    assert.match(await p.textContent("#description"), /Closest to/);
    await p.click("#editShare");
    const edited = await p.textContent("#targetCode");
    await p.keyboard.press("Escape");
    assert.ok(edited.startsWith("8"));
    await checkShare(p.locator("#editShare"), edited);
    assert.equal(await p.textContent("#state"), "Playing");
    await visit("sounds");
    await checkShare(
      p.getByRole("button", { name: "Share Pink", exact: true }),
      "4P80_007Q",
    );
    assert.equal(await p.textContent("#state"), "Playing");
    await visit("player");
    await p.click("#customize");
    await p.click("#scope summary");
    await p.waitForFunction(() =>
      document
        .querySelector("#graph")
        .getContext("2d")
        .getImageData(0, 0, 500, 120)
        .data.some(Boolean),
    );
    await visit("player");
    assert.match(await p.textContent("#timer"), /15 min left/);
    await p.click("#stop");
    await p.click("#playerCopy");
    assert.equal(await p.evaluate(() => window.copied), edited);
    await p.click("#openShare");
    assert.equal(await p.textContent("#targetCode"), edited);
    await p.click("#quickOptions summary");
    await p.locator("#quickShare button").last().click();
    assert.equal(await p.textContent("#targetCode"), "5680_0076");
    assert.equal(await p.textContent("#targetLink"), url + "#s=5680_0076");
    await p.click("#linkCopy");
    const quickLink = await p.evaluate(() => window.copied);
    await p.click("#targetSend");
    assert.deepEqual(await p.evaluate(() => window.sent), { url: quickLink });
    await p.click("#openImport");
    await p.fill("#entry", quickLink);
    await p.click("#preview");
    await p.waitForSelector("#modal");
    await checkWidths();
    assert.match(await p.textContent("#heading"), /Brown/);
    await p.keyboard.press("Escape");
    assert.equal(await p.textContent("#state"), "Ready");
    await p.fill("#entry", "garbage");
    await p.press("#entry", "Enter");
    assert.ok(await p.locator("#error").isVisible());
    let promptName = "Local sample";
    p.on("dialog", (d) => d.accept(promptName));
    await visit("player");
    await checkShare(p.locator("#openShare"), edited);
    await p.click("#customize");
    await p.click("#save");
    await p.click("#list input");
    await p.click("#backup summary");
    const download = p.waitForEvent("download");
    await p.click("#download");
    await p.click("#actions button");
    const file = await (await download).path();
    assert.ok(!fs.readFileSync(file, "utf8").includes("Local sample"));
    await p.setInputFiles("#file", file);
    await checkShare(p.locator("#body .shareSound"), edited);
    await p.click("#actions button");
    assert.equal(await p.locator("#list input").count(), 2);
    await visit("settings");
    await checkInfo("Quick sounds", /Choosing here is silent/);
    await p.locator("#slots select").nth(0).selectOption("Green");
    await p.locator("#slots select").nth(1).selectOption("saved:Local sample");
    await p.locator("#slots select").nth(2).selectOption("Deep Sleep");
    await checkShare(p.locator("#slots .shareSound").last(), "5680_K37G");
    await p.waitForSelector("text=Ready offline");
    await context.setOffline(true);
    await p.reload();
    assert.deepEqual(await p.locator("#quick button").allTextContents(), [
      "Green",
      "Local sample",
      "Deep Sleep",
    ]);
    await visit("library");
    await checkShare(
      p.getByRole("button", { name: "Share Local sample", exact: true }),
      edited,
    );
    assert.equal(await p.textContent("#state"), "Ready");
    await visit("player");
    await p.locator("#quick button").nth(1).click();
    await p.waitForSelector("text=Playing");
    await checkShare(p.locator("#openShare"), edited);
    await p.click("#stop");
    await visit("library");
    assert.equal(await p.locator("#list input").count(), 2);
    const first = p.locator("#list > div").first();
    assert.equal(await first.getByText("Delete").isVisible(), false);
    await first.locator("summary").click();
    assert.ok(await first.getByText("Delete").isVisible());
    await checkWidths();
    await first.getByText("Load", { exact: true }).click();
    assert.equal(await p.textContent("#state"), "Ready");
    await visit("library");
    promptName = "Renamed";
    await first.getByText("Rename", { exact: true }).click();
    assert.equal(
      await p.locator("#quick button").nth(1).textContent(),
      "Renamed",
    );
    await first.locator("summary").click();
    await first.getByText("Delete", { exact: true }).click();
    assert.equal(await p.locator("#quick button").nth(1).textContent(), "Pink");
    await visit("settings");
    await p
      .locator("#slots select")
      .nth(1)
      .selectOption({ label: "Saved · Sound 1" });
    await visit("library");
    await p.click("#erase");
    assert.equal(await p.locator("#list input").count(), 0);
    assert.deepEqual(await p.locator("#quick button").allTextContents(), [
      "Green",
      "Pink",
      "Deep Sleep",
    ]);
    await visit("settings");
    await p.click("#defaults");
    await visit("sounds");
    await p.getByRole("button", { name: "Pink", exact: true }).click();
    assert.deepEqual(await p.locator("#quick button").allTextContents(), [
      "White",
      "Pink",
      "Brown",
    ]);
    assert.equal(await p.textContent("#state"), "Ready");
    await p.click("#play");
    await p.waitForSelector("text=Playing");
    await p.click("#stop");
    await p.mouse.move(0, 0);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: "build/desktop.png", fullPage: true });
    await p.setViewportSize({ width: 360, height: 800 });
    for (const theme of ["Dark", "Light", "Black"]) {
      await visit("settings");
      await p.selectOption("#theme", theme);
      await visit("player");
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.mouse.move(0, 0);
      const timer = await p.locator("#timer").boundingBox();
      const tray = await p.locator("nav").boundingBox();
      assert.ok(tray.y - timer.y - timer.height >= 280);
      await p.screenshot({ path: "build/" + theme + ".png", fullPage: true });
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
    }
    await visit("sounds");
    assert.equal(
      await p.locator("#choices [aria-current]").textContent(),
      "Pink",
    );
    await p.getByRole("button", { name: "Share Pink", exact: true }).click();
    await p.screenshot({ path: "build/share.png" });
    await p.evaluate(() => {
      window.rejectShare = true;
      window.copied = null;
    });
    await p.click("#targetSend");
    await p.waitForSelector("text=Sharing unavailable. Use Copy or QR.");
    assert.equal(await p.evaluate(() => window.copied), null);
    await p.keyboard.press("Escape");
    await visit("player");
    await visit("settings");
    await p.selectOption("#theme", "Light");
    await p.click("#quickHelp button");
    await p.screenshot({ path: "build/quick-help.png" });
    await p.keyboard.press("Escape");
    await visit("player");
    await p.setViewportSize({ width: 320, height: 640 });
    await p.evaluate(() => {
      document.documentElement.style.fontSize = "150%";
      for (const d of document.querySelectorAll("main details")) d.open = true;
    });
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    for (const screen of ["sounds", "library", "settings", "player"]) {
      await visit(screen);
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
    }
    await visit("sounds");
    await p.getByRole("button", { name: "Share Brown", exact: true }).click();
    await p.click("#targetShow");
    assert.ok(
      await p
        .locator("#soundShare")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await p.keyboard.press("Escape");
    await visit("player");
    await p.evaluate(() =>
      history.replaceState(null, "", location.pathname + "?private=value"),
    );
    await p.click("#openShare");
    assert.equal(await p.textContent("#targetLink"), url + "#s=4P80_007Q");
    await p.keyboard.press("Escape");
    await p.evaluate(() => (location.hash = "s=invalid"));
    await p.waitForFunction(() => !location.hash);
    assert.deepEqual(errors, []);
    console.log(
      "Chrome online, edit, audio spectrum, import/export, offline playback, mobile layout OK",
    );
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.close();
  }
});
