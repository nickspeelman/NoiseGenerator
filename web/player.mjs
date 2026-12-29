import { labHelp } from "./lab-help.mjs";
import {
  presets,
  pure,
  colors,
  match,
  decode,
  groupEntry,
  encode,
  backup,
  restore,
  merge,
  parts,
  Assembly,
  check,
} from "./sound.mjs";
import { hz } from "./engine.mjs";
import { draw } from "./qr.mjs";
const $ = (id) => document.getElementById(id),
  clone = structuredClone;
const make = (tag, parent, text = "") => {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
};
function button(parent, text, fn) {
  const b = make("button", parent, text);
  b.onclick = fn;
  return b;
}
let openLayers, openEffects, mixOpen;
function resetSections() {
  openLayers = ["auto"];
  openEffects = [];
  mixOpen = false;
}
resetSections();
let page = "player", labSound = null, entry = null;
function changed() {
  return entry && encode(entry) !== encode(labSound || sound);
}
function guard(leave, replacing = false) {
  if (!changed()) return leave();
  const live = !labSound && !replacing;
  const actions = [["Keep editing", () => {}]];
  if (live) actions.push(["Keep changes", leave]);
  modal(live ? "Keep your changes?" : "Discard changes?",
    live ? "Keep this mix on the player? Your saved sounds will stay unchanged."
      : "You’ll lose your unsaved sound changes.",
    actions.concat([["Discard changes", () => {
      if (live) {
        sound = clone(entry);
        update();
      }
      leave();
    }]]), null);
}
window.addEventListener("beforeunload", event => {
  if (!changed()) return;
  event.preventDefault();
  event.returnValue = true;
});
function displayPage(next, focus = true) {
  if (next === "library") next = "sounds";
  const screens = [...document.querySelectorAll("main > section")];
  const screen = next === "lab" ? "custom" : next;
  const target = screens.find(s => s.id === screen) || $("player");
  if (next === "lab" && page !== "lab") labSound = clone(presets.White);
  if (next !== "lab" && labSound) {
    endPreview();
    labSound = null;
    describeEditor();
  }
  if (page !== next && target.id === "custom") resetSections();
  if (page !== next) entry = target.id === "custom" ? clone(labSound || sound) : null;
  $("previewSound").hidden = !labSound;
  page = labSound ? "lab" : target.id;
  for (const s of screens) s.hidden = s !== target;
  if (target.id === "custom") {
    $("editorTitle").textContent = labSound ? "Sound Lab" : "Customize sound";
    $("labActions").hidden = !labSound;
    $("labHelp").hidden = !labSound;
    $("scope").hidden = !!labSound;
    $("update").hidden = !!labSound || !activeName;
    $("revert").textContent = labSound ? "Start over" : "Revert";
    describeEditor();
    editor();
  }
  for (const b of document.querySelectorAll("nav button")) {
    if (
      b.dataset.page === (["custom", "codes"].includes(page) ? "player" : page)
    )
      b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  if (focus) {
    message("");
    const title = target.querySelector("h1");
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}
function navigate(next) {
  if (page === next) return displayPage(next);
  guard(() => leaveFor(next));
}
function leaveFor(next) {
  entry = null;
  if (next === "player" && history.state?.page) {
    history.back();
    return;
  }
  if (page === "player" && !history.state?.page)
    history.pushState({ page: next }, "");
  else history.replaceState({ page: next }, "");
  displayPage(next);
}
window.onpopstate = (e) => {
  if (location.hash) return;
  const next = e.state?.page || "player";
  if (page !== next && changed()) {
    history.pushState({ page }, "");
    guard(() => leaveFor(next));
  } else displayPage(next);
};
for (const control of document.querySelectorAll("[data-page]"))
  control.onclick = () => navigate(control.dataset.page);
displayPage("player", false);
$("editQuick").onclick = () => {
  navigate("settings");
  const heading = $("quickHelp").querySelector("h3");
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  $("quickHelp").scrollIntoView({ block: "start" });
};
function message(text) {
  const error = $("error");
  error.textContent = text;
  if (text) error.scrollIntoView({ block: "nearest" });
}
function modal(title, body, buttons = [], dismiss = "Cancel") {
  $("heading").textContent = title;
  $("body").replaceChildren(body);
  $("actions").replaceChildren();
  for (const [text, fn] of dismiss ? [...buttons, [dismiss, () => {}]] : buttons)
    button($("actions"), text, () => {
      $("modal").close();
      fn();
    });
  $("modal").showModal();
}
function infoHeading(parent, title, description) {
  const heading = make("div", parent);
  heading.className = "infoHeading";
  make("h3", heading, title);
  infoButton(heading, title, description);
}
function infoButton(heading, title, description) {
  const info = button(heading, "", () =>
    modal(title, description, [], "Close"),
  );
  info.className = "infoButton";
  info.title = "About " + title;
  info.setAttribute("aria-label", info.title);
  make("span", info, "i").setAttribute("aria-hidden", "true");
}
infoButton($("labHelp"), "Sound Lab", labHelp.lab);
infoHeading(
  $("timerHelp"),
  "One timer at a time",
  "A duration counts from now. An end time uses the next occurrence on this device. +15 min extends the timer or starts a 15-minute countdown. Until stopped clears the timer without stopping playback. Ramp in raises the sound after starting or resuming. Timer fade lowers it before the timer ends. Neither starts a timer or changes device volume.",
);
infoHeading(
  $("quickHelp"),
  "Quick sounds",
  "Each choice changes one player button. Choosing here is silent. Tapping the button on the player plays that sound in place of the current mix. Reset restores White, Pink and Brown without changing your library.",
);
$("compare").onclick = () =>
  modal(
    "How sounds are compared",
    "The closest preset has the fewest settings that differ. Each difference counts once, whatever its size. Ties go to the first preset in the list. Silent layers and bands with zero gain are ignored. How similar the sounds seem also depends on your speakers or headphones.",
    [],
    "Close",
  );
let sound = clone(presets.Pink),
  original = clone(sound),
  activeName = "",
  ctx,
  node,
  analyser,
  previewing = false,
  running = false,
  busy = false,
  serial = 0,
  deadline = 0,
  wall = false;
function left() {
  return deadline
    ? deadline - (wall ? Date.now() : performance.now())
    : Infinity;
}
function status() {
  $("previewSound").textContent = previewing ? "Stop preview" : "Preview sound";
  $("play").textContent = running
    ? ctx.state === "running"
      ? "Pause"
      : "Resume"
    : "Play";
  $("state").textContent = running
    ? ctx.state === "running"
      ? "Playing"
      : "Suspended · resume to listen"
    : "Ready";
  const ms = left();
  $("timer").textContent =
    "Timer · " +
    (deadline
      ? Math.max(0, Math.ceil(ms / 60000)) +
        " min left · ends " +
        new Date(Date.now() + ms).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Until stopped");
}
function post(change = false) {
  if (node)
    node.port.postMessage({
      sound: change ? (previewing ? labSound : sound) : null,
      run: running || previewing,
      level: +$("volume").value / 100,
      ramp: Math.max(0, Math.min(60, +$("ramp").value)),
      fade: Math.max(0.05, Math.min(300, +$("fade").value)),
      end: deadline ? ctx.currentTime + left() / 1000 : 0,
      serial: ++serial,
    });
  status();
}
function endPreview() {
  if (!previewing) return;
  previewing = false;
  serial++;
  post(running);
}
$("previewSound").onclick = () => previewing ? endPreview() : start(true);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) endPreview();
});
window.addEventListener("pagehide", endPreview);
async function start(preview = false) {
  if (busy) return;
  if (left() <= 0) {
    stop();
    return;
  }
  previewing = preview;
  busy = true;
  status();
  $("play").disabled = true;
  const token = ++serial;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      ctx.onstatechange = () => {
        if (ctx.state === "running" && left() <= 0) stop();
        else if (ctx.state !== "running" && previewing) endPreview();
        else status();
      };
    }
    await ctx.resume();
    if (!node) {
      await ctx.audioWorklet.addModule("./worklet.mjs");
      node = new AudioWorkletNode(ctx, "noise", {
        numberOfInputs: 0,
        outputChannelCount: [2],
      });
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      node.connect(analyser).connect(ctx.destination);
      node.onprocessorerror = () => {
        stop();
        message("Audio failed. Reload to try again.");
      };
      node.port.onmessage = ({ data }) => {
        if (data === serial) {
          if (running || previewing) deadline = 0;
          previewing = false;
          running = false;
          ctx.suspend();
          status();
        }
      };
    }
    if (serial !== token || left() <= 0) {
      if (!running) ctx.suspend();
      return;
    }
    if (!preview) running = true;
    post(true);
  } catch (e) {
    previewing = false;
    running = false;
    message(
      "Playback requires Web Audio on HTTPS or localhost. Check audio permission.",
    );
  } finally {
    busy = false;
    $("play").disabled = false;
    status();
  }
}
function stop(clear = true) {
  if (clear) deadline = 0;
  previewing = false;
  running = false;
  serial++;
  post();
}
$("play").onclick = () =>
  running && ctx.state === "running" ? stop(false) : start();
$("stop").onclick = () => stop();
$("volume").oninput = () => {
  $("level").value = $("volume").value + "%";
  post();
};
$("ramp").onchange = $("fade").onchange = () => post();
function duration(minutes) {
  wall = false;
  deadline = minutes ? performance.now() + minutes * 60000 : 0;
  post();
}
document
  .querySelectorAll("[data-min]")
  .forEach((b) => (b.onclick = () => duration(+b.dataset.min)));
$("duration").onclick = () => {
  if ($("minutes").reportValidity() && $("minutes").value)
    duration(+$("minutes").value);
};
$("extend").onclick = () => {
  if (deadline && left() > 0) {
    deadline += 900000;
    post();
  } else duration(15);
};
$("until").onclick = () => {
  if (!$("time").value) return;
  const end = new Date();
  end.setHours(...$("time").value.split(":").map(Number), 0, 0);
  if (+end <= Date.now()) end.setDate(end.getDate() + 1);
  deadline = +end;
  wall = true;
  post();
};
setInterval(() => {
  if (left() <= 0) stop();
  else if ((running || previewing) && !busy && deadline) post();
  else status();
}, 500);
$("theme").onchange = () => {
  if ($("theme").value)
    document.documentElement.dataset.theme = $("theme").value;
  else delete document.documentElement.dataset.theme;
};
function describeEditor() {
  if (previewing && !busy) post(true);
  const recipe = labSound || sound;
  const label = match(recipe);
  const custom = label.startsWith("Custom ·");
  const names = recipe[1]
    .filter((l) => l[6] && !l[7])
    .map(
      (l) =>
        colors[l[0]] +
        (l[3] ? " with softer highs" : "") +
        (l[2] ? " with less bass" : "") +
        (l[8]?.some(Boolean) || l[9]?.some(b => b[1]) ? " (EQ)" : "") +
        (l[10]?.[0] ? " (pulsing)" : ""),
    );
  if (!labSound) {
    $("name").className = activeName ? "custom" : "";
    $("name").textContent = activeName ||
      (!names.length ? "All layers silent" : custom ? "Custom sound" : label);
  }
  const about = [
    "Even energy across frequencies",
    "A warm, steady wash",
    "A deep, low rumble",
    "A gentle emphasis around 500 Hz",
    "Crisp, rising highs",
    "Bright, fine hiss",
    "Softer around 3 kHz",
  ];
  $("description").textContent =
    (labSound || activeName || custom ? label + " · " : "") +
    (names.length === 1 && colors.includes(label)
      ? about[colors.indexOf(label)]
      : names.join(" + ") || "All layers silent") +
    (names.length && (recipe[2].some(Boolean) || recipe[3].some(b => b[1])) ? " · mix EQ" : "") +
    (names.length && recipe[4][0] ? " · moving" : "");
}
function update() {
  describeEditor();
  const code = encode(sound);
  $("currentCode").textContent = code;
  for (const option of $("choices").querySelectorAll(".preset")) {
    if (option.dataset.code === code)
      option.setAttribute("aria-current", "true");
    else option.removeAttribute("aria-current");
  }
  $("update").hidden = !activeName;
  if (running) post(true);
}
function load(r, name = "") {
  sound = clone(r);
  original = clone(r);
  if (page === "custom") entry = clone(r);
  activeName = name;
  update();
  editor();
}
function soundActions(row, name, label, choose, showOptions) {
  row.setAttribute("role", "listitem");
  const option = button(row, label, choose);
  option.className = "soundName";
  const more = button(row, "…", showOptions);
  more.className = "more";
  more.setAttribute("aria-label", "Options for " + name);
  more.setAttribute("aria-haspopup", "dialog");
  return option;
}
for (const [key, value] of Object.entries(presets)) {
  const row = make("div", $("choices"));
  const choose = (destination) => {
    load(value);
    navigate(destination);
  };
  const option = soundActions(row, key, key, () => choose("player"), () =>
    options(key, [
      ["Edit", () => choose("custom")],
      ["Share", () => openShare(key, value)],
      ...quickOption(value, key),
    ]),
  );
  option.classList.add("preset");
  option.dataset.code = encode(value);
}
$("revert").onclick = () => {
  if ((labSound ? changed() : encode(original) !== encode(sound)) &&
      !confirm("Discard your changes and " + (labSound ? "start over?" : "revert to the original sound?"))) return;
  if (!labSound) { resetSections(); return load(original, activeName); }
  labSound = clone(presets.White);
  resetSections();
  entry = clone(labSound);
  describeEditor();
  editor();
};
$("useSound").onclick = () => {
  if (!labSound) return;
  endPreview();
  entry = null;
  const draft = labSound;
  labSound = null;
  load(draft);
  navigate("player");
};
function editor() {
  const el = $("edit");
  const recipe = labSound || sound;
  const refresh = labSound ? describeEditor : update;
  el.replaceChildren();
  function change() {
    for (const l of recipe[1])
      if (l[8] && !l[8].length && !l[9].length && !l[10][0]) l.length = 8;
    recipe[0] = recipe[1].some(l => l.length === 11) ? 2 : 1;
    refresh();
    editor();
  }
  function helpRow(parent) {
    const row = make("div", parent);
    row.className = "infoHeading editControl";
    return row;
  }
  function toggle(el, text, fn, topic, explanation) {
    const parent = explanation ? helpRow(el) : el;
    button(parent, text, () => {
      fn();
      change();
    });
    if (explanation) infoButton(parent, topic, explanation);
  }
  function slider(parent, title, a, k, min, max, help, fmt = String, fn) {
    const row = helpRow(parent);
    const label = make("label", row, title);
    const out = make("output", row);
    infoButton(row, title, help);
    const input = make("input", parent);
    input.id = "editRange" + rangeIndex++;
    label.htmlFor = input.id;
    Object.assign(input, { type: "range", min, max });
    function sync() {
      input.value = a[k];
      out.value = fmt(a[k]);
      input.setAttribute("aria-valuetext", out.value);
    }
    input.oninput = () => {
      const n = +input.value;
      if (fn) fn(n);
      else a[k] = n;
      sync();
      refresh();
    };
    sync();
    return sync;
  }
  function disclosure(parent, title, key, expanded, action) {
    const control = button(parent, title, () => {
      action();
      editor();
      document.getElementById(key).focus({ preventScroll: true });
    });
    control.id = key;
    control.className = "disclosure";
    control.setAttribute("aria-expanded", String(!!expanded));
  }
  function editorHeading(parent, title, key, expanded, action, help) {
    const bar = make("div", parent);
    bar.className = "infoHeading editorHeading";
    disclosure(make("h2", bar), title, key, expanded, action);
    if (help) infoButton(bar, title, help);
  }
  let rangeIndex = 0;
  const layers = recipe[1];
  layers.forEach((l, i) => {
    const d = make("div", el);
    editorHeading(d, "Layer " + (i + 1) + (l[7] ? " · Muted" : ""), "layer" + i,
      openLayers[i], () => { openLayers[i] = openLayers[i] ? null : "manual"; }, labHelp.layers);
    if (!openLayers[i]) return;
    const choice = helpRow(d);
    const sel = make("select", choice);
    infoButton(choice, "Layer color", labHelp.color);
    sel.setAttribute("aria-label", "Layer color");
    colors.forEach((c) => make("option", sel, c));
    sel.selectedIndex = l[0];
    sel.onchange = () => {
      l[0] = sel.selectedIndex;
      l[1] = 50;
      change();
    };
    button(d, l[7] ? "Unmute layer" : "Mute layer", () => {
      l[7] ^= 1;
      change();
    });
    slider(d, "Layer level", l, 6, 0, 1000, labHelp.level, (n) => n / 10 + "%");
    const tone = [
      Math.max(
        0,
        Math.min(200, [100, 50, 0, 50, 150, 200, 100][l[0]] + l[1] - 50),
      ),
    ];
    const syncColor = slider(d, "Continuous color", tone, 0, 0, 200, labHelp.continuous, String, (n) => {
      tone[0] = n;
      l[0] = [2, 1, 0, 4, 5][Math.floor(n / 50)];
      l[1] = 50 + (n % 50);
      sel.selectedIndex = l[0];
      syncFine();
    });
    make("p", d, "Move the Continuous color slider left for a deeper sound (Brown) or right for a brighter sound (Violet).");
    const syncFine = slider(d, "Fine tone", l, 1, 0, 100, labHelp.fine, String, (n) => {
      l[1] = n;
      tone[0] = Math.max(0, Math.min(200, [100, 50, 0, 50, 150, 200, 100][l[0]] + n - 50));
      syncColor();
    });
    const cutoff = (n) => (n ? Math.round(hz(n)) + " Hz" : "Off");
    for (const k of [2, 3]) {
      slider(
        d,
        k === 2 ? "High-pass" : "Low-pass",
        l,
        k,
        0,
        120,
        k === 2 ? labHelp.high : labHelp.low,
        cutoff,
        (n) => {
          if (n && ((k === 2 && l[3] && n >= l[3]) || (k === 3 && n <= l[2]))) {
            return;
          }
          l[k] = n;
        },
      );
    }
    slider(d, "Stereo width", l, 4, 0, 15, labHelp.width, (n) => (n ? n + "/15" : "Mono"));
    slider(d, "Balance", l, 5, 0, 14, labHelp.balance, (n) =>
      n === 7 ? "Center" : (n < 7 ? "Left " : "Right ") + Math.abs(n - 7),
    );
    disclosure(d, l[8] ? "Layer effects · On" : "Layer effects", "effects" + i,
      openEffects[i], () => { openEffects[i] = !openEffects[i]; });
    if (openEffects[i]) effects(d, l, 8);
    if (layers.length > 1)
      button(d, "Remove layer", () => {
        layers.splice(i, 1);
        openLayers.splice(i, 1);
        openEffects.splice(i, 1);
        change();
      });
  });
  if (layers.length < 8) {
    const add = helpRow(el);
    button(add, "Add layer", () => {
      openLayers = layers.map((_, i) => openLayers[i] === "manual" ? "manual" : null);
      openLayers.push("auto");
      layers.push(pure(1)[1][0]);
      change();
      const added = document.getElementById("layer" + (layers.length - 1));
      added.focus({ preventScroll: true });
      added.scrollIntoView({block: "start"});
    });
    infoButton(add, "Add layer", labHelp.add);
  }
  editorHeading(el, "Whole mix", "mixHeading", mixOpen, () => { mixOpen = !mixOpen; });
  if (mixOpen) effects(el, recipe, 2);

  function effects(el, target, offset) {
    const [g = [], bands = [], m = [0, 0]] = target.slice(offset);
    const save = (graphic, parametric, motion) => target.splice(offset, 3, graphic, parametric, motion);
    const scopeHelp = text => offset === 2 ? text : text.replaceAll("the whole mix", "this layer")
      .replaceAll("The whole mix", "This layer").replaceAll("the mix", "this layer");
    make("h3", el, "Equalizer");
    make(
      "p",
      el,
      (g.length ? "Graphic EQ on" : "Graphic EQ off") +
        " · Parametric bands " +
        bands.length,
    );
    const db = (n) => n / 10 + " dB";
    toggle(el,
      g.length ? "Remove graphic EQ and its gains" : "Add graphic EQ",
      () => save(g.length ? [] : Array(10).fill(0), bands, m),
      "Graphic EQ", scopeHelp(labHelp.graphic),
    );
    g.forEach((x, i) => slider(el, 31.25 * 2 ** i + " Hz", g, i, -120, 120, scopeHelp(labHelp.graphicBands[i]), db));
    bands.forEach((b, i) => {
      make("h3", el, "Band " + (i + 1));
      slider(el, "Frequency", b, 0, 20, 20000, labHelp.frequency, (n) => n + " Hz");
      slider(el, "Gain", b, 1, -120, 120, scopeHelp(labHelp.gain), db);
      slider(el, "Q", b, 2, 10, 2000, labHelp.q, (n) => n / 100);
      toggle(el, "Remove band", () => bands.splice(i, 1));
    });
    if (bands.length < 8)
      toggle(el, "Add parametric band", () => save(g, [...bands, [1000, 0, 100]], m), "Parametric EQ", scopeHelp(labHelp.parametric));
    infoHeading(
      el,
      m[0] ? "Slow pulse · On" : "Slow pulse · Off",
      scopeHelp("The whole mix repeatedly gets quieter and returns to its level. Depth controls how far it falls. Period is the time for one cycle. Removing the pulse clears both values. The timer is independent."),
    );
    toggle(el,
      m[0] ? "Remove slow pulse" : "Add slow pulse",
      () => save(g, bands, m[0] ? [0, 0] : [100, 8000]),
    );
    if (m[0]) {
      slider(el, "Depth", m, 0, 1, 1000, scopeHelp(labHelp.depth), (n) => n / 10 + "%");
      slider(el, "Period", m, 1, 1000, 120000, scopeHelp(labHelp.period), (n) => n + " ms");
    }
  }
}
const bins = new Uint8Array(512);
setInterval(() => {
  if (!running || document.hidden || !$("scope").open || page !== "custom")
    return;
  analyser.getByteFrequencyData(bins);
  const g = $("graph").getContext("2d");
  g.clearRect(0, 0, 500, 120);
  g.fillStyle = getComputedStyle(document.body).color;
  for (let i = 0; i < 50; i++) g.fillRect(i * 10, 120, 6, -bins[i * 10] * 0.45);
}, 160);

const storageKey = "noise.library.v1";
let library = [],
  selected = new Set(),
  removed,
  assembly = new Assembly(),
  blocked = false;
try {
  const saved = localStorage.getItem(storageKey);
  if (saved) library = restore(saved);
} catch {
  blocked = true;
  message(
    "Browser storage unavailable or unreadable. Saving disabled to protect existing data.",
  );
}
const quickKey = "noise.quick.v1";
const defaults = ["White", "Pink", "Brown"];
let slots = [...defaults];
try {
  const stored = JSON.parse(localStorage.getItem(quickKey));
  if (
    Array.isArray(stored) &&
    stored.length === 3 &&
    stored.every((k) => typeof k === "string")
  )
    slots = stored;
} catch {
  /* Keep defaults when storage is unavailable. */
}

function saveSlots() {
  try {
    if (slots.every((key, i) => key === defaults[i]))
      localStorage.removeItem(quickKey);
    else localStorage.setItem(quickKey, JSON.stringify(slots));
  } catch {
    message("Quick sound changes are only available for this session.");
  }
}
function remapSlots(old, next) {
  if (!slots.includes("saved:" + old)) return;
  slots = slots.map((key, i) =>
    key === "saved:" + old ? (next ? "saved:" + next : defaults[i]) : key,
  );
  saveSlots();
}
let quickChoices;
function quickSounds() {
  $("quick").replaceChildren();
  $("quickShare").replaceChildren();
  $("slots").replaceChildren();
  const choices = new Map(
    Object.entries(presets).map(([name, recipe]) => [name, { name, recipe }]),
  );
  for (const item of library) choices.set("saved:" + item.name, item);
  quickChoices = choices;
  slots.forEach((key, i) => {
    const selected = choices.has(key) ? key : defaults[i];
    const item = choices.get(selected);
    const b = button($("quick"), item.name, () => {
      load(item.recipe, selected.startsWith("saved:") ? item.name : "");
      if (!running) start();
    });
    b.setAttribute("aria-label", "Play " + item.name);
    b.title = item.name;
    button($("quickShare"), item.name, () =>
      openShare(item.name, item.recipe, true),
    );
    const row = make("div", $("slots"));
    row.className = "soundRow";
    const label = make("label", row, "Button " + (i + 1));
    const select = make("select", label);
    for (const [value, choice] of choices)
      select.add(
        new Option(
          (value.startsWith("saved:") ? "Saved · " : "") + choice.name,
          value,
        ),
      );
    select.value = selected;
    shareButton(row, item.name, item.recipe);
    select.onchange = () => {
      slots[i] = select.value;
      saveSlots();
      quickSounds();
      $("slots").querySelectorAll("select")[i].focus();
    };
  });
}
$("defaults").onclick = () => {
  slots = [...defaults];
  saveSlots();
  quickSounds();
};
function commit(next) {
  try {
    check(!blocked);
    if (next.length) localStorage.setItem(storageKey, backup(next, true));
    else localStorage.removeItem(storageKey);
    library = next;
    selected.clear();
    list();
    return true;
  } catch {
    message("Changes weren’t saved. Check browser storage. You can copy the current sound code from Share.");
    return false;
  }
}
function save(old = null, recipe = sound, slot = null) {
  const question = slot === null ? "Sound name" :
    "Save this mix for button " + (slot + 1) + ". Anyone using this browser profile can see it. Clearing site data can erase it. Enter a name.";
  const name = prompt(question, old?.name || match(recipe));
  if (name !== null) storeNamedSound(name, recipe, old, slot);
}
function storeNamedSound(name, recipe, old = null, slot = null) {
  if (
    !name.trim() ||
    name.length > 160 ||
    library.some((x) => x !== old && x.name === name)
  ) {
    message("Choose a unique name of 1–160 characters.");
    return;
  }
  const value = { name, recipe: clone(recipe), pinned: old?.pinned || false };
  if (
    commit(
      old ? library.map((x) => (x === old ? value : x)) : [...library, value],
    )
  ) {
    if (slot !== null) {
      assignQuick(slot, "saved:" + name);
      return;
    }
    if (page === "lab") {
      entry = clone(recipe);
      message("Saved " + name);
      return;
    }
    if (!old) load(recipe, name);
    else if (activeName === old.name) {
      activeName = name;
      update();
    }
    if (old && old.name !== name) {
      remapSlots(old.name, name);
      quickSounds();
    }
    navigate("sounds");
  }
}
$("save").onclick = () => save(null, labSound || sound);
$("erase").onclick = () => {
  if (
    confirm("Erase all saved sounds from this browser? Outside copies remain.")
  ) {
    try {
      localStorage.removeItem(storageKey);
      blocked = false;
      removed = null;
      activeName = "";
      library = [];
      selected.clear();
      slots = slots.map((k, i) => (k.startsWith("saved:") ? defaults[i] : k));
      saveSlots();
      list();
      update();
    } catch {
      message("Storage unavailable.");
    }
  }
};
$("update").onclick = () => {
  if (
    activeName &&
    confirm("Replace " + activeName + " with current settings?") &&
    commit(
      library.map((x) =>
        x.name === activeName ? { ...x, recipe: clone(sound) } : x,
      ),
    )
  ) {
    original = clone(sound);
    entry = clone(sound);
  }
};
$("undo").onclick = () => {
  if (removed && commit(merge(library, [removed]))) {
    removed = null;
    list();
  }
};
$("savedMenu").onclick = () => options("Saved sounds", [
  ["Save current sound", () => {
    const recipe = clone(sound);
    const body = document.createElement("div");
    const label = make("label", body, "Sound name");
    const name = make("input", label);
    name.id = "backupName";
    name.value = activeName || match(recipe);
    name.setAttribute("aria-describedby", "libraryStorage");
    body.append($("backupNotes").content.cloneNode(true));
    modal("Save current sound", body, [
      ["Save", () => storeNamedSound(name.value, recipe)],
    ]);
    name.focus();
    name.select();
    name.onkeydown = (event) => {
      if (event.key === "Enter" && !event.isComposing) $("actions").firstElementChild.click();
    };
  }],
  ["Restore sounds from backup file", () => {
    const body = document.createElement("div");
    make("p", body, "Choose a JSON file made with Export backup file. Preview the sounds and pins before adding them. Keep both or skip matching names. Unnamed sounds get numbered names. Playback and settings stay unchanged.");
    body.append($("backupNotes").content.cloneNode(true));
    modal("Restore sounds from backup file", body, [
      ["Choose file", () => $("file").click()],
    ]);
  }],
], "Cancel");
function assignQuick(slot, key) {
  slots[slot] = key;
  saveSlots();
  quickSounds();
}
function quickOption(recipe, key) {
  const code = encode(recipe);
  const buttons = slots.map((id, i) => quickChoices.get(id) || quickChoices.get(defaults[i]));
  if (buttons.some(item => encode(item.recipe) === code)) return [];
  return [["Make quick sound", () => {
    if (!key) {
      const saved = quickChoices.get("saved:" + activeName);
      key = saved && encode(saved.recipe) === code ? "saved:" + activeName :
        [...quickChoices].find(([, item]) => encode(item.recipe) === code)?.[0];
    }
    options("Which quick sound should this replace?", buttons.map((item, i) => [
      "Button " + (i + 1) + " · " + item.name,
      () => key ? assignQuick(i, key) : save(null, recipe, i),
    ]), "Cancel");
  }]];
}
function options(title, choices, dismiss = "Close") {
  const menu = document.createElement("div");
  menu.className = "savedOptions";
  for (const [label, action] of choices)
    button(menu, label, () => {
      $("modal").close();
      action();
    });
  modal(title, menu, [], dismiss);
}
$("bulk").onclick = () =>
  options("Selected sounds · " + selected.size, [
    ["Export backup file", () => exportList(false)],
    ["Library QR code", () => exportList(true)],
  ]);
$("selectAll").onchange = () => {
  selected = new Set($("selectAll").checked ? library : []);
  for (const input of $("list").querySelectorAll("input"))
    input.checked = $("selectAll").checked;
};
function selectionState() {
  $("selectAll").checked = selected.size === library.length;
  $("selectAll").indeterminate = selected.size > 0 && selected.size < library.length;
}
function list() {
  quickSounds();
  const el = $("list");
  el.replaceChildren();
  $("undo").hidden = !removed;
  $("emptyLibrary").hidden = !!library.length;
  $("emptyLibrary").textContent = blocked ? "Saved sounds unavailable." : "No saved sounds yet.";
  $("libraryHeader").hidden = !library.length;
  $("erase").hidden = !library.length && !blocked;
  selectionState();
  for (const x of [...library].sort((a, b) => b.pinned - a.pinned)) {
    const d = make("div", el),
      label = make("label", d),
      cb = make("input", label);
    cb.setAttribute("aria-label", "Select " + x.name + " for backup");
    cb.type = "checkbox";
    cb.checked = selected.has(x);
    cb.onchange = () => {
      if (cb.checked) selected.add(x);
      else selected.delete(x);
      selectionState();
    };
    soundActions(d, x.name, (x.pinned ? "Pinned · " : "") + x.name, () => {
      load(x.recipe, x.name);
      navigate("player");
    }, () => savedOptions(x));
  }
}
function savedOptions(x) {
  options(x.name, [
    ["Edit", () => {
      load(x.recipe, x.name);
      navigate("custom");
    }],
    ["Share", () => openShare(x.name, x.recipe)],
    ...quickOption(x.recipe, "saved:" + x.name),
    ["Export backup file", () => exportList(false, [x])],
    ["Rename", () => save(x, x.recipe)],
    [x.pinned ? "Unpin" : "Pin", () =>
      commit(library.map((y) => (x === y ? { ...x, pinned: !x.pinned } : y)))],
    ["Duplicate", () => commit(merge(library, [x]))],
    ["Delete", () => {
      if (
        confirm(
          "Delete " +
            x.name +
            "? You can recover the last deletion this session.",
        ) &&
        commit(library.filter((y) => x !== y))
      ) {
        remapSlots(x.name, null);
        removed = x;
        if (activeName === x.name) {
          activeName = "";
          update();
        }
        list();
      }
    }],
  ]);
}
function review(items, type) {
  const pre = document.createElement("div");
  make(
    "p",
    pre,
    "Keep both or skip conflicts to save these recipes, names and pins. Anyone using this browser profile can see them. Clearing site data can erase them, so keep your backup. Playback and preferences stay unchanged.",
  );
  for (const x of items)
    shareRow(pre, x.name, x.recipe, x.name + " · " + match(x.recipe));
  modal(type + " · " + items.length + " sounds", pre, [
    ["Keep both", () => commit(merge(library, items))],
    ["Skip conflicts", () => commit(merge(library, items, true))],
  ]);
}
function reset() {
  assembly = new Assembly();
  $("progress").textContent = "";
  $("cancel").hidden = true;
}
$("cancel").onclick = reset;
function preview(raw) {
  message("");
  try {
    if (raw.startsWith("NG1:")) {
      const items = assembly.add(raw);
      navigate("sounds");
      $("progress").textContent =
        assembly.chunks.size + " of " + assembly.total + " received";
      $("cancel").hidden = false;
      if (items) {
        reset();
        review(items, "Library QR v1");
      }
      return;
    }
    const r = decode(raw);
    const review = document.createElement("div");
    const codeRow = make("div", review);
    codeRow.className = "shareValue";
    const code = make("code", codeRow, encode(r));
    code.className = "code";
    code.tabIndex = 0;
    const copy = $("targetCopy").cloneNode(true);
    copy.id = "previewCopy";
    codeRow.append(copy);
    const status = make("small", review);
    status.setAttribute("role", "status");
    copy.onclick = () => copyValue(code, "Sound code", status);
    const layers =
      r[1]
        .filter((l) => l[6] && !l[7])
        .map((l) => colors[l[0]])
        .join(" + ") || "All layers silent";
    if (layers !== match(r)) make("p", review, layers);
    make("p", review, "Loading stops playback. Press Play when you're ready.");
    const details = make("details", review);
    make("summary", details, "View exact settings");
    make("code", details, JSON.stringify(r));
    shareButton(review, match(r), r);
    modal("Sound settings · " + match(r), review, [
      [
        "Load sound",
        () => guard(() => {
          stop();
          load(r);
          leaveFor("player");
        }, true),
      ],
    ]);
  } catch {
    message("Check the code, version or QR set. Your sound is unchanged.");
  }
}
function groupInput(event) {
  if (event.isComposing) return;
  const field = event.target;
  const grouped = groupEntry(field.value);
  if (field.value === grouped) return;
  const n = field.value.slice(0, field.selectionEnd).replaceAll("_", "").length;
  let cursor = grouped === field.value.toUpperCase()
    ? field.selectionEnd
    : n + Math.floor(Math.max(0, n - 1) / 4);
  if (event.inputType === "deleteContentForward" && grouped[cursor] === "_") cursor++;
  field.value = grouped;
  field.setSelectionRange(cursor, cursor);
}
$("entry").oninput = groupInput;
$("entry").addEventListener("compositionend", groupInput);
$("preview").onclick = () => preview($("entry").value);
$("entry").onkeydown = (e) => {
  if (e.key === "Enter") $("preview").click();
};
$("file").onchange = async () => {
  try {
    const file = $("file").files[0];
    if (!file) return;
    check(file.size <= 4194304);
    const data = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
    if (data.trimStart().startsWith("{")) review(restore(data), "JSON v1");
    else preview(data.trim());
  } catch {
    message("Invalid or oversized file. No changes made.");
  } finally {
    $("file").value = "";
  }
};
function qr(codes, index = 0) {
  const canvas = document.createElement("canvas");
  draw(canvas, codes[index]);
  const actions = [];
  if (index) actions.push(["Previous", () => qr(codes, index - 1)]);
  if (index + 1 < codes.length)
    actions.push(["Next", () => qr(codes, index + 1)]);
  modal("QR · " + (index + 1) + " of " + codes.length, canvas, actions);
}
function shareButton(parent, name, recipe) {
  const action = button(parent, "Share", () => openShare(name, recipe));
  action.className = "quiet shareSound";
  action.setAttribute("aria-label", "Share " + name);
}
function shareRow(parent, name, recipe, label = name) {
  const row = make("div", parent);
  row.className = "soundRow";
  make("span", row, label);
  shareButton(row, name, recipe);
}
function openShare(name, recipe, player = false) {
  const code = encode(recipe);
  $("targetName").textContent = name;
  $("targetCode").textContent = code;
  const url = new URL(location.href);
  url.username = url.password = url.search = "";
  $("linkRow").hidden = !["http:", "https:"].includes(url.protocol);
  url.hash = "s=" + code;
  $("targetLink").textContent = url.href;
  const action = $("linkRow").hidden
    ? "Share sound code"
    : "Share web player link";
  $("targetSend").title = action;
  $("targetSend").setAttribute("aria-label", action);
  $("localLink").hidden = !["localhost", "127.0.0.1", "[::1]"].includes(
    url.hostname,
  );
  $("targetStatus").textContent = "";
  $("targetQR").hidden = true;
  $("targetShow").textContent = "QR";
  $("playerOptions").hidden = !player;
  $("quickOptions").open = false;
  const panel = $("soundShare");
  if (!panel.open) panel.showModal();
  else $("targetCopy").focus();
  panel.scrollTop = 0;
  $("targetCode").scrollTop = $("targetLink").scrollTop = 0;
}
$("closeShare").onclick = () => $("soundShare").close();
$("playerMenu").onclick = () => options($("name").textContent, [
  ["Customize sound", () => navigate("custom")],
  ["Share", () => openShare($("name").textContent, sound, true)],
  ...quickOption(sound),
]);
$("editShare").onclick = () => labSound
  ? openShare(match(labSound), labSound)
  : openShare(activeName || match(sound), sound);
$("openImport").onclick = () => {
  $("soundShare").close();
  navigate("codes");
  $("entry").focus();
};
$("targetShow").onclick = () => {
  const canvas = $("targetQR");
  if (canvas.hidden)
    draw(canvas, $($("linkRow").hidden ? "targetCode" : "targetLink").textContent);
  canvas.hidden = !canvas.hidden;
  $("targetShow").textContent = canvas.hidden ? "QR" : "Hide QR";
  if (!canvas.hidden) canvas.scrollIntoView({ block: "nearest" });
};
async function copyValue(field, label, status) {
  const value = field.textContent;
  try {
    await navigator.clipboard.writeText(value);
    status.textContent = label + " copied.";
  } catch {
    status.textContent =
      "Select and copy the " + label.toLowerCase() + " manually.";
    field.focus();
  }
}
$("playerCopy").onclick = async () => {
  const status = $("copyStatus");
  await copyValue($("currentCode"), "Sound code", status);
  clearTimeout(copyNotice);
  copyNotice = setTimeout(() => (status.textContent = ""), 2500);
};
let copyNotice;
$("targetCopy").onclick = () =>
  copyValue($("targetCode"), "Sound code", $("targetStatus"));
$("linkCopy").onclick = () =>
  copyValue($("targetLink"), "Web player link", $("targetStatus"));
$("targetSend").onclick = async () => {
  try {
    const data = $("linkRow").hidden
      ? { text: $("targetCode").textContent }
      : { url: $("targetLink").textContent };
    await navigator.share(data);
  } catch (e) {
    if (e.name !== "AbortError")
      $("targetStatus").textContent = "Sharing unavailable. Use Copy or QR.";
  }
};
function exportList(asQr, items = [...selected]) {
  if (!items.length) {
    message("Select saved sounds to export.");
    return;
  }
  const body = document.createElement("div");
  make("p", body, items.map((x) => x.name).join(", "));
  make("p", body, "Only recipes and pins are included by default. Anyone with the file or QR code can read, copy or sync it. You cannot recall copies.");
  const label = make("label", body);
  const names = make("input", label);
  names.type = "checkbox";
  label.append(" Include sound names");
  modal(
    (asQr ? "Library QR code" : "Export backup file") + " · " + items.length,
    body,
    [
      [
        "Continue",
        () => {
          try {
            const json = backup(items, names.checked);
            if (asQr) {
              qr(parts(json));
              return;
            }
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([json], { type: "application/json" }),
            );
            a.download = "sounds.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 5000);
          } catch {
            message("Selection too large. Try a smaller file export.");
          }
        },
      ],
    ],
  );
}
function fragment(hash) {
  if (!hash) return;
  $("entry").value = groupEntry(hash.startsWith("#s=") ? hash.slice(3) : hash);
  preview($("entry").value);
}
window.onhashchange = () => {
  const h = location.hash;
  history.replaceState(page === "player" ? null : { page }, "", location.pathname);
  fragment(h);
};
list();
load(sound);
fragment(incomingFragment);
incomingFragment = "";
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = ({ data }) => {
        if (data) $("offline").textContent = "Ready offline on this browser";
      };
      reg.active.postMessage("ready", [channel.port2]);
    })
    .catch(() => {});
}
