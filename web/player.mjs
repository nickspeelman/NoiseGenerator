import {
  presets,
  pure,
  colors,
  match,
  decode,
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
let page = "player";
function displayPage(next, focus = true) {
  const screens = [...document.querySelectorAll("main > section")];
  page = screens.some((s) => s.id === next) ? next : "player";
  for (const s of screens) s.hidden = s.id !== page;
  for (const b of document.querySelectorAll("nav button")) {
    if (
      b.dataset.page === (["custom", "codes"].includes(page) ? "player" : page)
    )
      b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  if (focus) {
    message("");
    const title = $(page).querySelector("h1");
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}
function navigate(next) {
  if (page !== next) {
    if (next === "player" && history.state?.page) {
      history.back();
      return;
    }
    if (page === "player" && !history.state?.page)
      history.pushState({ page: next }, "");
    else history.replaceState({ page: next }, "");
  }
  displayPage(next);
}
window.onpopstate = (e) => displayPage(e.state?.page);
for (const control of document.querySelectorAll("[data-page]"))
  control.onclick = () => navigate(control.dataset.page);
displayPage("player", false);
function message(text) {
  const error = $("error");
  error.textContent = text;
  if (text) error.scrollIntoView({ block: "nearest" });
}
function modal(title, body, buttons = [], dismiss = "Cancel") {
  $("heading").textContent = title;
  $("body").replaceChildren(body);
  $("actions").replaceChildren();
  for (const [text, fn] of [...buttons, [dismiss, () => {}]])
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
  const info = button(heading, "", () =>
    modal(title, description, [], "Close"),
  );
  info.className = "infoButton";
  info.title = "About " + title;
  info.setAttribute("aria-label", info.title);
  make("span", info, "i").setAttribute("aria-hidden", "true");
}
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
      sound: change ? sound : null,
      run: running,
      level: +$("volume").value / 100,
      ramp: Math.max(0, Math.min(60, +$("ramp").value)),
      fade: Math.max(0.05, Math.min(300, +$("fade").value)),
      end: deadline ? ctx.currentTime + left() / 1000 : 0,
      serial: ++serial,
    });
  status();
}
async function start() {
  if (busy) return;
  if (left() <= 0) {
    stop();
    return;
  }
  busy = true;
  $("play").disabled = true;
  const token = ++serial;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      ctx.onstatechange = () => {
        if (ctx.state === "running" && left() <= 0) stop();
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
          if (running) deadline = 0;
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
    running = true;
    post(true);
  } catch (e) {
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
  else if (running && deadline) post();
  else status();
}, 500);
$("theme").onchange = () => {
  if ($("theme").value)
    document.documentElement.dataset.theme = $("theme").value;
  else delete document.documentElement.dataset.theme;
};
function update() {
  const label = match(sound);
  const custom = label.startsWith("Custom ·");
  $("name").className = activeName ? "custom" : "";
  const names = sound[1]
    .filter((l) => l[6] && !l[7])
    .map(
      (l) =>
        colors[l[0]] +
        (l[3] ? " with softer highs" : "") +
        (l[2] ? " with less bass" : ""),
    );
  $("name").textContent =
    activeName ||
    (!names.length ? "All layers silent" : custom ? "Custom sound" : label);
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
    (activeName || custom ? label + " · " : "") +
    (names.length === 1 && colors.includes(label)
      ? about[colors.indexOf(label)]
      : names.join(" + ") || "All layers silent") +
    (sound[4][0] ? " · moving" : "");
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
  activeName = name;
  update();
  editor();
}
for (const [key, value] of Object.entries(presets)) {
  const row = make("div", $("choices"));
  row.className = "soundRow";
  const option = button(row, key, () => {
    load(value);
    navigate("player");
  });
  option.className = "preset";
  option.dataset.code = encode(value);
  shareButton(row, key, value);
}
$("revert").onclick = () => load(original, activeName);
function editor() {
  const el = $("edit");
  el.replaceChildren();
  function change() {
    update();
    editor();
  }
  function toggle(text, fn) {
    button(el, text, () => {
      fn();
      change();
    });
  }
  function slider(parent, title, a, k, min, max, fmt = String, fn) {
    const label = make("label", parent, title),
      out = make("output", label, fmt(a[k])),
      input = make("input", label);
    Object.assign(input, { type: "range", min, max, value: a[k] });
    input.setAttribute("aria-label", title);
    input.oninput = () => {
      let n = +input.value;
      if (fn) fn(n);
      else a[k] = n;
      out.value = fmt(+input.value);
      input.setAttribute("aria-valuetext", out.value);
      update();
    };
  }
  const [, layers, g, bands, m] = sound;
  layers.forEach((l, i) => {
    const d = make("div", el);
    infoHeading(
      d,
      "Layer " + (i + 1) + (l[7] ? " · Muted" : ""),
      "Layers play together. Muting keeps this layer’s settings. Removing it deletes it from the current mix. The level slider affects this layer only. The color menu replaces its base color and resets fine tone.",
    );
    const sel = make("select", d);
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
    slider(d, "Level", l, 6, 0, 1000, (n) => n / 10 + "%");
    make("p", d, "Brown → Pink → White → Blue → Violet");
    const tone = [
      Math.max(
        0,
        Math.min(200, [100, 50, 0, 50, 150, 200, 100][l[0]] + l[1] - 50),
      ),
    ];
    slider(d, "Continuous color", tone, 0, 0, 200, String, (n) => {
      l[0] = [2, 1, 0, 4, 5][Math.floor(n / 50)];
      l[1] = 50 + (n % 50);
      sel.selectedIndex = l[0];
      fine.value = l[1];
      fine.previousElementSibling.value = l[1];
    });
    const anchor = d.lastElementChild.lastElementChild;
    slider(d, "Fine tone", l, 1, 0, 100, String, (n) => {
      l[1] = n;
      anchor.value = [100, 50, 0, 50, 150, 200, 100][l[0]] + n - 50;
      anchor.previousElementSibling.value = anchor.value;
    });
    const fine = d.lastElementChild.lastElementChild;
    make(
      "p",
      d,
      "Raise high-pass to reduce rumble. Lower low-pass to soften hiss. Both use 12 dB per octave.",
    );
    const cutoff = (n) => (n ? Math.round(hz(n)) + " Hz" : "Off");
    for (const k of [2, 3]) {
      slider(
        d,
        k === 2 ? "High-pass" : "Low-pass",
        l,
        k,
        0,
        120,
        cutoff,
        (n) => {
          if (n && ((k === 2 && l[3] && n >= l[3]) || (k === 3 && n <= l[2]))) {
            input.value = l[k];
            return;
          }
          l[k] = n;
        },
      );
      const input = d.lastElementChild.lastElementChild;
      input.onchange = () =>
        (input.previousElementSibling.value = cutoff(l[k]));
    }
    slider(d, "Width", l, 4, 0, 15, (n) => (n ? n + "/15" : "Mono"));
    slider(d, "Balance", l, 5, 0, 14, (n) =>
      n === 7 ? "Center" : (n < 7 ? "Left " : "Right ") + Math.abs(n - 7),
    );
    if (layers.length > 1)
      button(d, "Remove layer", () => {
        layers.splice(i, 1);
        change();
      });
  });
  if (layers.length < 8) toggle("Add layer", () => layers.push(pure(1)[1][0]));
  infoHeading(
    el,
    "Equalizer",
    "Graphic EQ adjusts ten fixed frequency ranges. Each parametric band changes a frequency you choose. Higher Q narrows that range. Both types can work together on the whole mix. Removing a band clears its settings.",
  );
  make(
    "p",
    el,
    (g.length ? "Graphic EQ on" : "Graphic EQ off") +
      " · Parametric bands " +
      bands.length,
  );
  const db = (n) => n / 10 + " dB";
  toggle(
    g.length ? "Remove graphic EQ and its gains" : "Add graphic EQ",
    () => (sound[2] = g.length ? [] : Array(10).fill(0)),
  );
  g.forEach((x, i) => slider(el, 31.25 * 2 ** i + " Hz", g, i, -120, 120, db));
  bands.forEach((b, i) => {
    slider(el, "Frequency", b, 0, 20, 20000, (n) => n + " Hz");
    slider(el, "Gain", b, 1, -120, 120, db);
    slider(el, "Q", b, 2, 10, 2000, (n) => n / 100);
    toggle("Remove band", () => bands.splice(i, 1));
  });
  if (bands.length < 8)
    toggle("Add parametric band", () => bands.push([1000, 0, 100]));
  infoHeading(
    el,
    m[0] ? "Slow pulse · On" : "Slow pulse · Off",
    "The mix repeatedly gets quieter and returns to its level. Depth controls how far it falls. Period is the time for one cycle. Removing the pulse clears both values. The timer is independent.",
  );
  toggle(
    m[0] ? "Remove slow pulse" : "Add slow pulse",
    () => (sound[4] = m[0] ? [0, 0] : [100, 8000]),
  );
  if (m[0]) {
    slider(el, "Depth", m, 0, 1, 1000, (n) => n / 10 + "%");
    slider(el, "Period", m, 1, 1000, 120000, (n) => n + " ms");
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
function quickSounds() {
  $("quick").replaceChildren();
  $("quickShare").replaceChildren();
  $("slots").replaceChildren();
  const choices = new Map(
    Object.entries(presets).map(([name, recipe]) => [name, { name, recipe }]),
  );
  for (const item of library) choices.set("saved:" + item.name, item);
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
    message("Cannot write browser storage. Export a file instead.");
    return false;
  }
}
function save(old = null, recipe = sound) {
  const name = prompt("Sound name", old?.name || match(recipe));
  if (name === null) return;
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
    if (!old) load(recipe, name);
    else if (activeName === old.name) {
      activeName = name;
      update();
    }
    if (old && old.name !== name) {
      remapSlots(old.name, name);
      quickSounds();
    }
    navigate("library");
  }
}
$("save").onclick = $("persist").onclick = () => save();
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
  )
    original = clone(sound);
};
$("undo").onclick = () => {
  if (removed && commit(merge(library, [removed]))) {
    removed = null;
    list();
  }
};
function list() {
  quickSounds();
  const el = $("list");
  el.replaceChildren();
  $("undo").hidden = !removed;
  if (library.length)
    button(el, "Select all for export", () => {
      selected = new Set(library);
      list();
    });
  for (const x of [...library].sort((a, b) => b.pinned - a.pinned)) {
    const d = make("div", el),
      label = make("label", d),
      cb = make("input", label);
    cb.type = "checkbox";
    cb.checked = selected.has(x);
    cb.onchange = () => (cb.checked ? selected.add(x) : selected.delete(x));
    label.append(" " + x.name + (x.pinned ? " · pinned" : ""));
    cb.setAttribute("aria-label", "Include " + x.name + " in export");
    const row = make("div", d);
    row.className = "row";
    button(row, "Load", () => {
      load(x.recipe, x.name);
      navigate("player");
    });
    button(row, "Edit", () => {
      load(x.recipe, x.name);
      navigate("custom");
    });
    shareButton(row, x.name, x.recipe);
    const manage = make("details", d);
    make("summary", manage, "Manage").setAttribute(
      "aria-label",
      "Manage " + x.name,
    );
    const actions = make("div", manage);
    actions.className = "row";
    button(actions, "Rename", () => save(x, x.recipe));
    button(actions, x.pinned ? "Unpin" : "Pin", () =>
      commit(library.map((y) => (x === y ? { ...x, pinned: !x.pinned } : y))),
    );
    button(actions, "Duplicate", () => commit(merge(library, [x])));
    button(actions, "Delete", () => {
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
    });
  }
}
function review(items, type) {
  const pre = document.createElement("div");
  make(
    "p",
    pre,
    "Keep both or skip conflicts to save these recipes, names and pins in this browser. Playback and preferences stay unchanged.",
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
      navigate("library");
      $("backup").open = true;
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
    modal("Sound code v1 · " + match(r), review, [
      [
        "Load sound",
        () => {
          stop();
          load(r);
          navigate("player");
        },
      ],
    ]);
  } catch {
    message("Check the code, version or QR set. Your sound is unchanged.");
  }
}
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
$("openShare").onclick = () => openShare($("name").textContent, sound, true);
$("editShare").onclick = () => openShare(activeName || match(sound), sound);
$("openImport").onclick = () => {
  $("soundShare").close();
  navigate("codes");
  $("entry").focus();
};
$("targetShow").onclick = () => {
  const canvas = $("targetQR");
  if (canvas.hidden) draw(canvas, $("targetCode").textContent);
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
function exportList(asQr) {
  if (!selected.size) {
    message("Select saved sounds to export.");
    return;
  }
  const names = $("names").checked;
  modal(
    "Share " + selected.size + " recipes and pins?",
    (names ? "Includes names. " : "Names omitted. ") +
      [...selected].map((x) => x.name).join(", "),
    [
      [
        "Continue",
        () => {
          try {
            const json = backup([...selected], names);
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
$("download").onclick = () => exportList(false);
$("send").onclick = () => exportList(true);
function fragment(hash) {
  if (!hash) return;
  $("entry").value = hash.startsWith("#s=") ? hash.slice(3) : hash;
  preview($("entry").value);
}
window.onhashchange = () => {
  const h = location.hash;
  history.replaceState(null, "", location.pathname);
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
