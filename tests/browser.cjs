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
      if (page === "lab") page = "custom";
      await p.waitForSelector("#" + page);
      assert.equal(await p.locator("main > section:visible").count(), 1);
      assert.ok(await p.locator("#" + page).isVisible());
      await checkWidths();
    };
    // Capture payloads without invoking the system share sheet or clipboard.
    await p.addInitScript(() => {
      const send = MessagePort.prototype.postMessage;
      MessagePort.prototype.postMessage = function(data, ...rest) {
        if (data?.serial && "run" in data) {
          window.audioRunning = data.run;
          if (data.sound) window.audioRecipe = structuredClone(data.sound);
        }
        return send.call(this, data, ...rest);
      };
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
    const presetMenu = (name) =>
      p.locator("#choices").getByRole("button", { name: "Options for " + name, exact: true });
    const shareMenuItem = () => p.locator(".savedOptions").getByText("Share", { exact: true }).click();
    const menuAction = (name) =>
      p.locator(".savedOptions").getByText(name, { exact: true }).click();
    const playerAction = async (name) => {
      await p.click("#playerMenu");
      await menuAction(name);
    };
    const checkShare = async (opener, code, menu = false) => {
      const current = await p.textContent("#name");
      await opener.click();
      if (menu) await shareMenuItem();
      await p.waitForSelector("#soundShare");
      await checkWidths();
      assert.equal(await p.textContent("#targetCode"), code);
      assert.doesNotMatch(await p.innerText("#soundShare"), /older players/i);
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
      assert.ok(await p.evaluate(async (link) => {
        const { draw } = await import("./qr.mjs");
        const expected = document.createElement("canvas");
        draw(expected, link);
        return expected.toDataURL() === document.querySelector("#targetQR").toDataURL();
      }, link));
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
    await checkShare(p.locator("#playerMenu"), "55G1_PWQW", true);
    assert.equal(await p.textContent("#state"), "Ready");
    assert.equal(await p.locator("main details[open]").count(), 0);
    assert.equal(await p.locator("#entry").isVisible(), false);
    assert.deepEqual(await p.locator("#quick button").allTextContents(), [
      "White",
      "Pink",
      "Brown",
    ]);
    await visit("sounds");
    assert.ok(await p.locator("#emptyLibrary").isVisible());
    await p.click("#savedMenu");
    assert.deepEqual(await p.locator(".savedOptions button").allTextContents(), [
      "Save current sound", "Restore sounds from backup file",
    ]);
    await p.keyboard.press("Escape");
    await checkShare(presetMenu("White"), "4680_0077", true);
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
    const beforeQuickEdit = await p.textContent("#currentCode");
    await playerAction("Make quick sound");
    assert.deepEqual(await p.locator(".savedOptions button").allTextContents(), [
      "Button 1 · White", "Button 2 · Pink", "Button 3 · Brown",
    ]);
    await p.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.equal(await p.locator("#quick button").first().textContent(), "White");
    await visit("sounds");
    await presetMenu("Green").click();
    await menuAction("Make quick sound");
    await menuAction("Button 1 · White");
    await presetMenu("Green").click();
    assert.doesNotMatch(await p.innerText("#body"), /Make quick sound/);
    await p.keyboard.press("Escape");
    await visit("lab");
    assert.equal(await p.innerText("#editorTitle"), "Sound Lab");
    await checkInfo("Sound Lab", /Save as new/);
    await checkInfo("Layer color", /Green emphasizes/);
    await checkInfo("Layer level", /contribution/);
    await checkInfo("Continuous color", /blend/);
    const colorRange = p.getByRole("slider", { name: "Continuous color", exact: true });
    assert.match(await colorRange.evaluate(el => el.nextElementSibling.textContent),
      /^Move the Continuous color slider left for a deeper sound .*right for a brighter sound/);
    await checkInfo("Fine tone", /Pink at 75/);
    assert.doesNotMatch(await p.innerText("#edit"), /Raise high-pass/);
    await checkInfo("High-pass", /rumble/);
    await checkInfo("Low-pass", /hiss/);
    await checkInfo("Stereo width", /Mono/);
    await checkInfo("Balance", /left/);
    await checkInfo("Add layer", /starts with Pink.*seven colors.*eight layers/);
    const addLayer = p.getByRole("button", {name: "Add layer", exact: true});
    const expanded = () => p.locator(".editorHeading button.disclosure").evaluateAll(
      buttons => buttons.map(b => b.getAttribute("aria-expanded") === "true"));
    assert.deepEqual(await expanded(), [true, false]);
    await addLayer.click();
    assert.deepEqual(await expanded(), [false, true, false]);
    await p.click("#layer0");
    await addLayer.click();
    assert.deepEqual(await expanded(), [true, false, true, false]);
    const removeLayer = p.getByRole("button", {name: "Remove layer", exact: true});
    await removeLayer.last().click();
    assert.deepEqual(await expanded(), [true, false, false]);
    await p.click("#layer1");
    await p.click("#mixHeading");
    const sections = p.locator("#edit .editorHeading h2");
    assert.deepEqual(await sections.allTextContents(), ["Layer 1", "Layer 2", "Whole mix"]);
    assert.deepEqual(await p.locator("#edit h2, #edit h3").allTextContents(),
      ["Layer 1", "Layer 2", "Whole mix", "Equalizer", "Slow pulse · Off"]);
    await sections.last().evaluate(el => el.scrollIntoView({block:"center"}));
    await p.screenshot({ path: "build/mix-sections.png" });
    const layerColors = p.locator("#edit select");
    assert.equal(await layerColors.nth(1).inputValue(), "Pink");
    await layerColors.nth(1).selectOption({label: "Blue"});
    assert.equal(await layerColors.first().inputValue(), "White");
    assert.equal(await layerColors.nth(1).inputValue(), "Blue");
    await p.getByRole("button", {name: "Remove layer", exact: true}).last().click();
    assert.equal(await p.textContent("#state"), "Playing");
    assert.match(await p.textContent("#timer"), /15 min left/);
    await checkShare(p.locator("#editShare"), "4680_0077");
    await p.locator("#edit select").first().selectOption({ label: "Pink" });
    await checkShare(p.locator("#editShare"), "4P80_007Q");
    assert.equal(await p.textContent("#currentCode"), beforeQuickEdit);
    const audition = p.locator("#previewSound");
    const priorRecipe = await p.evaluate(() => window.audioRecipe);
    await audition.click();
    await p.waitForFunction(() => window.audioRunning && window.audioRecipe[1][0][0] === 1);
    await layerColors.first().selectOption({ label: "White" });
    await p.waitForFunction(() => window.audioRecipe[1][0][0] === 0);
    await layerColors.first().selectOption({ label: "Pink" });
    assert.ok(await p.evaluate(() => !dispatchEvent(new Event("beforeunload", {cancelable:true}))));
    await p.waitForSelector('#previewSound:text("Stop preview")');
    await p.goBack();
    await p.getByRole("button", {name: "Keep editing"}).click();
    assert.equal(await layerColors.first().inputValue(), "Pink");
    await audition.click();
    assert.equal(await audition.innerText(), "Preview sound");
    assert.deepEqual(await p.evaluate(() => window.audioRecipe), priorRecipe);
    await audition.click();
    await p.click('nav [data-page="player"]');
    await p.getByRole("button", {name: "Discard changes"}).click();
    await p.waitForSelector("#player");
    assert.equal(await p.textContent("#state"), "Playing");
    assert.equal(await p.textContent("#currentCode"), beforeQuickEdit);
    await visit("lab");
    await checkShare(p.locator("#editShare"), "4680_0077");
    await visit("player");
    assert.equal(await p.locator("#quick button").first().textContent(), "Green");
    const quickHeading = p.getByRole("heading", { name: "Quick Sounds", exact: true });
    const editQuick = p.getByRole("button", { name: "Edit quick sounds", exact: true });
    assert.equal(await editQuick.innerText(), "…");
    assert.ok((await quickHeading.boundingBox()).y < (await p.locator("#quick").boundingBox()).y);
    await editQuick.click();
    assert.ok(await p.locator("#quickHelp h3").evaluate(el => el === document.activeElement));
    await p.locator("#slots select").first().selectOption("Green");
    await p.goBack();
    await p.waitForSelector("#player");
    assert.equal(await p.locator("#quick button").first().textContent(), "Green");
    assert.equal(await p.textContent("#currentCode"), beforeQuickEdit);
    assert.equal(await p.textContent("#state"), "Playing");
    assert.match(await p.textContent("#timer"), /15 min left/);
    await p.click("#editQuick");
    await p.click("#defaults");
    await visit("player");
    await playerAction("Customize sound");
    assert.deepEqual(await sections.allTextContents(), ["Layer 1", "Whole mix"]);
    await checkInfo("Layer 1", /Layers play together/);
    await p.click("#mixHeading");
    assert.ok(await p.getByRole("heading", { name: "Equalizer", exact: true }).isVisible());
    assert.equal(await p.getByRole("button", { name: "About Equalizer", exact: true }).count(), 0);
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
    assert.ok(edited.startsWith("9"));
    await checkShare(p.locator("#editShare"), edited);
    assert.equal(await p.textContent("#state"), "Playing");
    await p.click('nav [data-page="sounds"]');
    await p.getByRole("button", {name: "Keep changes"}).click();
    await checkShare(presetMenu("Pink"), "4P80_007Q", true);
    assert.equal(await p.textContent("#state"), "Playing");
    await visit("player");
    await playerAction("Customize sound");
    await p.locator("#edit input").first().press("ArrowRight");
    await p.click('nav [data-page="player"]');
    await p.getByRole("button", {name: "Discard changes"}).click();
    await p.waitForSelector("#player");
    assert.equal(await p.textContent("#currentCode"), edited);
    await playerAction("Customize sound");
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
    await playerAction("Share");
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
    await p.fill("#entry", "");
    await p.locator("#entry").pressSequentially("55g1pwqw");
    assert.equal(await p.inputValue("#entry"), "55G1_PWQW");
    await p.press("#entry", "Backspace");
    assert.equal(await p.inputValue("#entry"), "55G1_PWQ");
    await p.fill("#entry", edited.toLowerCase().replaceAll("_", ""));
    assert.equal(await p.inputValue("#entry"), edited);
    await p.click("#preview");
    assert.equal(await p.textContent("#body .shareValue code"), edited);
    await p.keyboard.press("Escape");
    await p.fill("#entry", quickLink);
    assert.equal(await p.inputValue("#entry"), quickLink);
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
    await checkShare(p.locator("#playerMenu"), edited, true);
    await playerAction("Customize sound");
    assert.ok(await p.locator("#editorStorage").isVisible());
    assert.match(await p.innerText("#editorStorage"), /private session/);
    await p.click("#save");
    const option = menuAction;
    const savedMenu = p.getByRole("button", {name: "Saved sounds options"});
    assert.ok(await savedMenu.isVisible());
    assert.equal(await p.locator("#sounds #backupHelp").count(), 0);
    await savedMenu.click();
    await option("Save current sound");
    assert.ok(await p.locator("#libraryStorage").isVisible());
    assert.match(await p.innerText("#libraryStorage"), /Clearing site data/);
    await p.click("#backupHelp summary");
    assert.match(await p.innerText("#backupHelp"), /Export backup file/);
    assert.match(await p.innerText("#backupHelp"), /Restore sounds from backup file/);
    assert.match(await p.innerText("#backupHelp"), /Uninstalling/);
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("#list input").count(), 1);
    await savedMenu.click();
    await option("Restore sounds from backup file");
    assert.match(await p.innerText("#body"), /JSON file/);
    await p.keyboard.press("Escape");
    await p.click("#selectAll");
    assert.equal(await p.locator("#list input:checked").count(), 1);
    await p.click("#bulk");
    await option("Export backup file");
    const download = p.waitForEvent("download");
    await p.click("#actions button");
    const file = await (await download).path();
    assert.ok(!fs.readFileSync(file, "utf8").includes("Local sample"));
    await savedMenu.click();
    await option("Restore sounds from backup file");
    const picker = p.waitForEvent("filechooser");
    await p.getByRole("button", { name: "Choose file" }).click();
    await (await picker).setFiles(file);
    await p.waitForSelector("#modal");
    assert.match(await p.innerText("#body"), /keep your backup/);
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
    await visit("lab");
    await audition.click();
    await p.waitForFunction(() => window.audioRunning && window.audioRecipe[1][0][0] === 0);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    assert.ok(await audition.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= document.querySelector("nav").getBoundingClientRect().top;
    }));
    await visit("player");
    assert.equal(await p.evaluate(() => window.audioRunning), false);
    assert.equal(await p.textContent("#state"), "Ready");
    assert.deepEqual(await p.locator("#quick button").allTextContents(), [
      "Green",
      "Local sample",
      "Deep Sleep",
    ]);
    await visit("sounds");
    const first = p.locator("#list > div").first();
    const more = first.locator(".more");
    await more.click();
    assert.doesNotMatch(await p.innerText("#body"), /Make quick sound/);
    await option("Share");
    assert.equal(await p.textContent("#targetCode"), edited);
    assert.equal(await p.textContent("#targetLink"), url + "#s=" + edited);
    await p.click("#closeShare");
    assert.ok(await more.evaluate((el) => document.activeElement === el));
    await p.click("#selectAll");
    assert.equal(await p.locator("#list input:checked").count(), 2);
    await more.click();
    await option("Export backup file");
    await p.click("#body input");
    const single = p.waitForEvent("download");
    await p.click("#actions button");
    const savedFile = JSON.parse(fs.readFileSync(await (await single).path(), "utf8"));
    assert.deepEqual(savedFile.sounds.map(x => x.name), ["Local sample"]);
    assert.equal(await p.locator("#list input:checked").count(), 2);
    await p.click("#bulk");
    await option("Library QR code");
    assert.match(await p.textContent("#heading"), /· 2/);
    await p.click("#actions button");
    await p.waitForSelector("#body canvas");
    await p.keyboard.press("Escape");
    await p.click("#selectAll");
    assert.equal(await p.locator("#list input:checked").count(), 0);
    assert.equal(await p.textContent("#state"), "Ready");
    await visit("player");
    await p.locator("#quick button").nth(1).click();
    await p.waitForSelector("text=Playing");
    await checkShare(p.locator("#playerMenu"), edited, true);
    await p.click("#stop");
    await visit("sounds");
    assert.equal(await p.locator("#list input").count(), 2);
    await more.click();
    assert.ok(await p.locator(".savedOptions").getByText("Delete").isVisible());
    await checkWidths();
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("nav button").count(), 4);
    assert.ok(await p.locator("#choices").isVisible());
    assert.equal(await p.locator("#sounds").getByText("Load", { exact: true }).count(), 0);
    await first.locator("input").click();
    assert.ok(await p.locator("#sounds").isVisible());
    await first.getByText("Local sample", { exact: true }).click();
    await p.waitForSelector("#player");
    assert.equal(await p.textContent("#currentCode"), edited);
    assert.equal(await p.textContent("#state"), "Ready");
    await visit("sounds");
    promptName = "Renamed";
    await more.click();
    await option("Rename");
    assert.equal(
      await p.locator("#quick button").nth(1).textContent(),
      "Renamed",
    );
    await more.click();
    await option("Delete");
    assert.equal(await p.locator("#quick button").nth(1).textContent(), "Pink");
    await visit("settings");
    await p
      .locator("#slots select")
      .nth(1)
      .selectOption({ label: "Saved · Sound 1" });
    await visit("sounds");
    promptName = "Long saved sound ".repeat(8).trim();
    await savedMenu.click();
    await option("Save current sound");
    await p.fill("#backupName", promptName);
    await p.getByRole("button", { name: "Save", exact: true }).click();
    const previousSize = p.viewportSize();
    await p.setViewportSize({ width: 360, height: 800 });
    await p.screenshot({ path: "build/saved.png" });
    await p.setViewportSize({ width: 320, height: 800 });
    await p.evaluate(() => document.documentElement.style.fontSize = "150%");
    assert.ok(await p.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth <= root.clientWidth &&
        [...document.querySelectorAll("#list > div")].every(row => {
          const [label, name, more] = [...row.children].map(x => x.getBoundingClientRect());
          return label.right <= name.left && name.right <= more.left && more.width >= 48;
        });
    }));
    await p.locator("#list .more").last().click();
    await option("Pin");
    assert.match(await first.textContent(), /Pinned/);
    await more.click();
    await option("Duplicate");
    assert.equal(await p.locator("#list input").count(), 3);
    await more.click();
    await option("Edit");
    await p.waitForSelector("#custom");
    await p.evaluate(() => document.documentElement.style.fontSize = "");
    await p.setViewportSize(previousSize);
    await visit("sounds");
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
    await presetMenu("Pink").click();
    await shareMenuItem();
    await p.screenshot({ path: "build/share.png" });
    await p.evaluate(() => {
      window.rejectShare = true;
      window.copied = null;
    });
    await p.click("#targetSend");
    await p.waitForSelector("text=Sharing unavailable. Use Copy or QR.");
    await p.evaluate(() => { window.rejectShare = false; });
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
    for (const screen of ["sounds", "lab", "settings", "player"]) {
      await visit(screen);
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
    }
    await visit("sounds");
    await presetMenu("Brown").click();
    await shareMenuItem();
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
    await playerAction("Share");
    assert.equal(await p.textContent("#targetLink"), url + "#s=4P80_007Q");
    await p.keyboard.press("Escape");
    await p.evaluate(() => (location.hash = "s=invalid"));
    await p.waitForFunction(() => !location.hash);
    await p.keyboard.press("Escape");
    await visit("lab");
    await p.locator("#edit select").first().selectOption({ label: "Brown" });
    await p.click("#revert");
    await checkShare(p.locator("#editShare"), "4680_0077");
    await p.click("#useSound");
    await p.waitForSelector("#player");
    assert.equal(await p.textContent("#currentCode"), "4680_0077");
    await p.click("#playerMenu");
    assert.doesNotMatch(await p.innerText("#body"), /Make quick sound/);
    await p.keyboard.press("Escape");
    await p.setViewportSize({ width: 360, height: 800 });
    await p.evaluate(() => { document.documentElement.style.fontSize = ""; });
    await visit("lab");
    await p.screenshot({ path: "build/lab.png" });
    await p.click("#effects0");
    await checkInfo("Graphic EQ", /this layer/);
    await p.getByText("Add graphic EQ", {exact: true}).click();
    await p.getByRole("slider", {name:"125 Hz",exact:true}).press("ArrowRight");
    await p.getByText("Add parametric band", {exact: true}).click();
    await p.getByText("Add slow pulse", {exact: true}).click();
    await checkInfo("Depth", /this layer/);
    await p.click("#editShare");
    const localCode = await p.textContent("#targetCode");
    assert.ok(localCode.startsWith("A"));
    await p.keyboard.press("Escape");
    await addLayer.click();
    assert.deepEqual(await expanded(), [false, true, false]);
    await removeLayer.click();
    await p.click("#layer0");
    await p.click("#editShare");
    assert.equal(await p.textContent("#targetCode"), localCode);
    await p.keyboard.press("Escape");
    await p.click("#layer0");
    await p.click("#mixHeading");
    assert.ok(await p.getByText("Add graphic EQ", {exact:true}).isVisible());
    await p.click("#revert");
    assert.deepEqual(await expanded(), [true,false]);
    await p.click("#mixHeading");
    await checkInfo("Graphic EQ", /Ten sliders/);
    await checkInfo("Parametric EQ", /eight bands/);
    const editButton = text => p.locator("#edit").getByRole("button", {name: text, exact: true});
    await editButton("Add graphic EQ").click();
    for (let i = 0; i < 10; i++) await checkInfo(31.25 * 2 ** i + " Hz", /whole mix/);
    await editButton("Add parametric band").click();
    await checkInfo("Frequency", /hertz/);
    await checkInfo("Gain", /decibels/);
    await checkInfo("Q", /narrower/);
    await editButton("Add slow pulse").click();
    await checkInfo("Depth", /50%/);
    await checkInfo("Period", /8,000 ms/);
    await p.click("#revert");
    const range = name => p.getByRole("slider", {name, exact: true});
    await range("Continuous color").press("ArrowRight");
    assert.equal(await range("Fine tone").inputValue(), "51");
    await range("Fine tone").press("ArrowLeft");
    assert.equal(await range("Continuous color").inputValue(), "100");
    await range("Low-pass").press("ArrowRight");
    await range("High-pass").press("ArrowRight");
    assert.equal(await range("High-pass").inputValue(), "0");
    await p.screenshot({ path: "build/layer-help.png" });
    await p.getByRole("button", { name: "About High-pass", exact: true }).click();
    await p.screenshot({ path: "build/filter-help.png" });
    await p.getByRole("button", { name: "Close", exact: true }).click();
    assert.equal(await range("Low-pass").inputValue(), "1");
    await p.click("#revert");
    await p.locator("#edit select").first().selectOption({ label: "Green" });
    promptName = "Lab sample";
    await p.click("#save");
    assert.equal(await p.textContent("#currentCode"), "4680_0077");
    await visit("sounds");
    await p.locator("#list .more").first().click();
    await menuAction("Make quick sound");
    await menuAction("Button 2 · Pink");
    assert.equal(await p.textContent("#currentCode"), "4680_0077");
    assert.equal(await p.locator("#quick button").nth(1).textContent(), "Lab sample");
    await visit("lab");
    await p.click("#mixHeading");
    await p.getByText("Add slow pulse", { exact: true }).click();
    await audition.click();
    await p.waitForSelector('#previewSound:text("Stop preview")');
    await p.click("#useSound");
    await p.waitForSelector("#player");
    assert.notEqual(await p.textContent("#state"), "Playing");
    assert.equal(await p.evaluate(() => window.audioRunning), false);
    const pulseCode = await p.textContent("#currentCode");
    assert.ok(pulseCode.startsWith("9"));
    await playerAction("Make quick sound");
    promptName = "Gentle rain under a very long uninterrupted midnight sky";
    const initialHeight = (await p.locator("#quick button").first().boundingBox()).height;
    await menuAction("Button 3 · Brown");
    const longQuick = p.locator("#quick button").last();
    assert.equal(await longQuick.textContent(), promptName);
    assert.equal(await longQuick.getAttribute("aria-label"), "Play " + promptName);
    assert.equal(await longQuick.getAttribute("title"), promptName);
    assert.ok(await longQuick.evaluate(b => b.scrollWidth > b.clientWidth &&
      getComputedStyle(b).whiteSpace === "nowrap" && getComputedStyle(b).textOverflow === "ellipsis"));
    assert.deepEqual(await p.locator("#quick button").evaluateAll(bs =>
      bs.map(b => b.getBoundingClientRect().height)), Array(3).fill(initialHeight));
    await p.screenshot({ path: "build/quick-long.png" });
    assert.equal(await p.textContent("#currentCode"), pulseCode);
    await p.click("#playerMenu");
    assert.doesNotMatch(await p.innerText("#body"), /Make quick sound/);
    await p.keyboard.press("Escape");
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
