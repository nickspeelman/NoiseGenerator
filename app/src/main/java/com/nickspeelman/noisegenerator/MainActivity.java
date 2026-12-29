package com.nickspeelman.noisegenerator;

import static com.nickspeelman.noisegenerator.Playback.*;

import android.app.*;
import android.content.*;
import android.content.res.*;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import com.google.zxing.*;
import com.google.zxing.common.BitMatrix;
import java.io.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.*;

public class MainActivity extends Activity {
  SharedPreferences prefs;
  LinearLayout root, box;
  ScrollView scroll;
  int bg, fg, soft, primary, muted, page;
  boolean dark, details, showSpectrum, individual;
  TextView state, summary, play, timerText;
  EditText codeInput;
  String draft = "", export, source = "";
  Sound original, editEntry;
  String entryTitle = "";
  Button previewButton;
  Sound labSound = new Sound(0);
  List<Library.Item> library;
  final Set<String> selected = new LinkedHashSet<>();
  Library.Item removed;
  Library.Assembly assembly = new Library.Assembly();
  final Handler handler = new Handler(Looper.getMainLooper());
  final Runnable refresh =
      new Runnable() {
        public void run() {
          status();
          handler.postDelayed(this, 500);
        }
      };

  int dp(int d) {
    return Math.round(d * getResources().getDisplayMetrics().density);
  }

  void toast(String message) {
    Toast.makeText(this, message, Toast.LENGTH_LONG).show();
  }

  public void onCreate(Bundle saved) {
    super.onCreate(saved);
    init(this);
    prefs = Policy.prefs(this);
    Quick.install(this);
    try {
      library = Library.load(this);
    } catch (Exception bad) {
      toast("Could not read saved sounds. Library edits disabled to protect the file.");
    }
    original = sound.copy();
    if (saved != null) {
      page = saved.getInt("page");
      if (page == 6) page = 1; // Previous Saved sounds destination.
      individual = saved.getBoolean("individual");
      draft = saved.getString("draft", "");
      source = saved.getString("source", "");
      try {
        if (saved.containsKey("sections")) {
          sections = saved.getIntArray("sections");
          layerEffects = saved.getBooleanArray("layerEffects");
          mixOpen = saved.getBoolean("mixOpen");
        }
        entryTitle = saved.getString("entryTitle", "");
        if (saved.containsKey("editEntry")) editEntry = Sound.decode(saved.getString("editEntry"));
        original = Sound.decode(saved.getString("original"));
        if (page == 10 && saved.containsKey("lab")) labSound = Sound.decode(saved.getString("lab"));
      } catch (Exception ignored) {
      }
    }
    if (Build.VERSION.SDK_INT >= 33)
      getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
    draw();
    if (saved == null) openLink(getIntent());
    if (saved == null
        && behavior[4] == 1
        && behavior[5] == 1
        && Intent.ACTION_MAIN.equals(getIntent().getAction())
        && getIntent().hasCategory(Intent.CATEGORY_LAUNCHER)
        && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0
        && !paused
        && !playing) send(this, PLAY);
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    openLink(intent);
  }

  private void openLink(Intent intent) {
    if (!Intent.ACTION_VIEW.equals(intent.getAction())
        || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
    String url = intent.getDataString();
    if (url == null || !url.contains("#")) return;
    if (Sound.isPlayerLink(getString(R.string.base_url), url)) accept(url);
    else toast("Check the sound link. No changes made.");
  }

  public void onSaveInstanceState(Bundle out) {
    remember();
    out.putInt("page", page);
    out.putBoolean("individual", individual);
    out.putString("source", source);
    out.putString("draft", draft);
    if (editEntry != null) out.putString("editEntry", editEntry.code());
    out.putIntArray("sections", sections.clone());
    out.putBooleanArray("layerEffects", layerEffects.clone());
    out.putBoolean("mixOpen", mixOpen);
    out.putString("entryTitle", entryTitle);
    out.putString("original", original.code());
    if (page == 10) out.putString("lab", labSound.code());
    super.onSaveInstanceState(out);
  }

  public void onResume() {
    super.onResume();
    draw();
    handler.post(refresh);
  }

  public void onPause() {
    endPreview();
    handler.removeCallbacks(refresh);
    spectrum = null;
    super.onPause();
  }

  // Only for API 26–32. Newer systems use the registered OnBackInvokedCallback.
  @android.annotation.SuppressLint("GestureBackNavigation")
  public void onBackPressed() {
    back();
  }

  void back() {
    if (page == 0) moveTaskToBack(true);
    else go(page == 4 || page == 5 ? 8 : 0);
  }

  void remember() {
    if (codeInput != null) draft = codeInput.getText().toString();
  }

  void markClean() {
    editEntry = page == 10 ? labSound.copy() : page == 2 ? sound.copy() : null;
    entryTitle = title;
  }

  boolean changed() {
    return editEntry != null && !editEntry.code().equals((page == 10 ? labSound : sound).code());
  }

  void guard(boolean replacing, Runnable leave) {
    if (!changed()) {
      leave.run();
      return;
    }
    boolean live = page == 2 && !replacing;
    AlertDialog.Builder prompt = dialog()
        .setTitle(live ? "Keep your changes?" : "Discard changes?")
        .setMessage(live
            ? "Keep this mix on the player? Your saved sounds will stay unchanged."
            : "You’ll lose your unsaved sound changes.")
        .setNegativeButton("Keep editing", null)
        .setPositiveButton("Discard changes", (d, i) -> {
          if (live) choose(this, editEntry, entryTitle);
          leave.run();
        });
    if (live) prompt.setNeutralButton("Keep changes", (d, i) -> leave.run());
    prompt.show();
  }

  void go(int next) {
    if (page != next) guard(false, () -> openPage(next));
  }

  void openPage(int next) {
    if (page == 10) endPreview();
    if (page != next) individual = page == 3 && next == 4;
    if (next == 10 && page != 10) labSound = new Sound(0);
    page = next;
    if (page == 2 || page == 10) resetSections();
    markClean();
    draw();
  }

  void rebuild() {
    int y = scroll.getScrollY();
    draw();
    scroll.post(() -> scroll.scrollTo(0, y));
  }

  void draw() {
    remember();
    state = timerText = summary = play = codeInput = null;
    spectrum = null;
    int mode = prefs.getInt("theme", 0);
    dark = mode >= 2 || mode == 0 && (getResources().getConfiguration().uiMode & 48) == 32;
    bg = mode == 3 ? Color.BLACK : dark ? 0xff081b18 : 0xffeef7f4;
    fg = dark ? 0xffdcefe9 : 0xff183f38;
    soft = dark ? 0xff0d2722 : 0xffdcefe9;
    primary = dark ? 0xff9dcebf : 0xff347567;
    muted = dark ? 0xff9cb9b1 : 0xff55716a;
    boolean hide = Policy.get(this, true)[4] == 0;
    if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(!hide);
    else if (hide) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    getWindow()
        .getDecorView()
        .setSystemUiVisibility(
            dark
                ? 0
                : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    scroll = new ScrollView(this);
    scroll.setBackgroundColor(bg);
    scroll.setFillViewport(true);
    LinearLayout layout = new LinearLayout(this);
    layout.setOrientation(LinearLayout.VERTICAL);
    layout.setBackgroundColor(bg);
    layout.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
    layout.setOnApplyWindowInsetsListener(
        (v, i) -> {
          int pad = Math.max(0, (v.getWidth() - dp(600)) / 2);
          v.setPadding(
              pad + i.getSystemWindowInsetLeft(),
              i.getSystemWindowInsetTop(),
              pad + i.getSystemWindowInsetRight(),
              i.getSystemWindowInsetBottom());
          return i;
        });
    root = box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    box.setPadding(dp(20), dp(16), dp(20), dp(36));
    scroll.addView(box);
    if (page == 4 || page == 5) link("‹  Settings", () -> go(8));
    else if (page != 0 && behavior[4] == 1) link("‹  Player", () -> go(0));
    switch (page) {
      case 0:
        home();
        break;
      case 1:
        sounds();
        break;
      case 2:
      case 10:
        edit();
        break;
      case 3:
        timer();
        break;
      case 4:
        settings(false);
        break;
      case 5:
        settings(true);
        break;
      case 7:
        codes();
        break;
      case 8:
        preferences();
        break;
      case 9:
        head("Quick sounds");
        quickSettings();
        break;
    }
    previewButton = null;
    if (page == 10) {
      box = layout;
      previewButton = button("Preview sound", () -> {
        if (previewSound == null) startPreview(this, labSound);
        else endPreview();
        status();
      });
      LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-2, -2);
      params.gravity = Gravity.CENTER_HORIZONTAL;
      params.setMargins(dp(8), dp(4), dp(8), dp(4));
      previewButton.setLayoutParams(params);
      previewButton.setPadding(dp(24), dp(8), dp(24), dp(8));
      previewButton.setBackgroundTintList(ColorStateList.valueOf(primary));
      previewButton.setTextColor(dark ? bg : 0xffeef7f4);
      previewButton.setElevation(dp(5));
      box = root;
    }
    if (behavior[4] == 0 || page != 0) tray(layout);
    setContentView(layout);
    status();
  }

  void tray(LinearLayout layout) {
    LinearLayout bar = new LinearLayout(this);
    bar.setGravity(Gravity.CENTER_VERTICAL);
    bar.setPadding(0, dp(4), 0, dp(4));
    int[] pages = {0, 1, 10, 8};
    int[] icons = {
      R.drawable.tray_player,
      R.drawable.tray_sounds,
      R.drawable.tray_lab,
      R.drawable.tray_settings
    };
    String[] labels = {"Player", "More sounds", "Sound Lab", "Settings"};
    int current = page == 4 || page == 5 ? 8 : page == 1 || page == 8 || page == 10 ? page : 0;
    for (int i = 0; i < pages.length; i++) {
      int dest = pages[i];
      boolean selected = dest == current;
      Button b = new Button(this);
      b.setAllCaps(false);
      b.setText(labels[i]);
      b.setTextSize(13);
      b.setGravity(Gravity.CENTER);
      b.setSelected(selected);
      b.setTypeface(Typeface.DEFAULT, selected ? Typeface.BOLD : Typeface.NORMAL);
      b.setPadding(dp(2), dp(6), dp(2), dp(6));
      b.setMinHeight(dp(52));
      b.setTextColor(selected ? fg : muted);
      b.setCompoundDrawablesWithIntrinsicBounds(0, icons[i], 0, 0);
      b.setCompoundDrawableTintList(ColorStateList.valueOf(selected ? fg : muted));
      b.setCompoundDrawablePadding(dp(4));
      b.setBackgroundResource(android.R.drawable.list_selector_background);
      b.setSoundEffectsEnabled(false);
      b.setOnClickListener(v -> go(dest));
      bar.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
    }
    View rule = new View(this);
    rule.setBackgroundColor(soft);
    layout.addView(rule, -1, dp(1));
    layout.addView(bar, -1, -2);
  }

  void add(View v) {
    boolean row = box.getOrientation() == LinearLayout.HORIZONTAL;
    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(row ? 0 : -1, -2, row ? 1 : 0);
    lp.setMargins(dp(2), dp(4), dp(2), dp(4));
    box.addView(v, lp);
    v.setSoundEffectsEnabled(false);
  }

  void row(Runnable actions) {
    LinearLayout before = box, r = new LinearLayout(this);
    if (getResources().getConfiguration().screenWidthDp
            / getResources().getConfiguration().fontScale
        < 320) r.setOrientation(LinearLayout.VERTICAL);
    add(r);
    box = r;
    actions.run();
    box = before;
  }

  TextView text(String s) {
    TextView t = new TextView(this);
    t.setText(s);
    t.setTextColor(fg);
    t.setTextSize(16);
    t.setLineSpacing(0, 1.15f);
    add(t);
    return t;
  }

  void hint(String s) {
    text(s).setTextColor(muted);
  }

  void head(String s) {
    TextView t = text(s);
    t.setTextSize(28);
    t.setTypeface(Typeface.SERIF);
    t.setPadding(0, dp(12), 0, dp(4));
  }

  Button button(String s, Runnable f) {
    Button b = new Button(this);
    b.setText(s);
    b.setAllCaps(false);
    b.setTextSize(16);
    b.setTextColor(fg);
    b.setMinHeight(dp(52));
    b.setMinimumHeight(dp(52));
    b.setPadding(dp(8), dp(8), dp(8), dp(8));
    b.setOnClickListener(v -> f.run());
    b.setBackgroundTintList(ColorStateList.valueOf(soft));
    add(b);
    return b;
  }

  Button link(String label, Runnable action) {
    Button b = button(label, action);
    b.setStateListAnimator(null);
    b.setElevation(0);
    b.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
    b.setBackgroundTintList(
        new ColorStateList(
            new int[][] {{android.R.attr.state_focused}, {android.R.attr.state_pressed}, {}},
            new int[] {primary, primary, Color.TRANSPARENT}));
    b.setTextColor(
        new ColorStateList(
            new int[][] {{android.R.attr.state_focused}, {android.R.attr.state_pressed}, {}},
            new int[] {dark ? bg : 0xffeef7f4, dark ? bg : 0xffeef7f4, fg}));
    return b;
  }

  void subhead(String label) {
    TextView t = text(label);
    t.setTypeface(Typeface.DEFAULT_BOLD);
    t.setPadding(0, dp(16), 0, dp(4));
  }

  EditText input(String label, String value) {
    text(label);
    EditText v = new EditText(this);
    v.setHint(label);
    v.setHintTextColor(muted);
    v.setTextColor(fg);
    v.setText(value);
    v.setMinHeight(dp(52));
    v.setBackgroundTintList(ColorStateList.valueOf(primary));
    v.setInputType(
        android.text.InputType.TYPE_CLASS_TEXT
            | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
    v.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
    add(v);
    return v;
  }

  void slide(
      String title, int low, int high, int value, IntFunction<String> format, IntConsumer change) {
    slide(title, low, high, value, format, change, null);
  }

  void slide(
      String title,
      int low,
      int high,
      int value,
      IntFunction<String> format,
      IntConsumer change,
      String help) {
    String caption = title + " · " + format.apply(value);
    TextView label;
    if (help == null) label = text(caption);
    else {
      LinearLayout header = new LinearLayout(this);
      header.setGravity(Gravity.CENTER_VERTICAL);
      add(header);
      LinearLayout parent = box;
      box = header;
      label = text(caption);
      info(title, help);
      box = parent;
    }
    SeekBar s = new SeekBar(this);
    s.setMax(high - low);
    s.setProgress(value - low);
    s.setMinimumHeight(dp(48));
    s.setThumbTintList(ColorStateList.valueOf(primary));
    s.setProgressTintList(ColorStateList.valueOf(primary));
    s.setContentDescription(label.getText());
    add(s);
    s.setOnSeekBarChangeListener(
        new SeekBar.OnSeekBarChangeListener() {
          public void onProgressChanged(SeekBar v, int n, boolean user) {
            if (user) change.accept(n + low);
            label.setText(title + " · " + format.apply(n + low));
            s.setContentDescription(label.getText());
          }

          public void onStartTrackingTouch(SeekBar b) {}

          public void onStopTrackingTouch(SeekBar b) {}
        });
  }

  void status() {
    if (previewButton != null) {
      String label = previewSound == null ? "Preview sound" : "Stop preview";
      if (!label.contentEquals(previewButton.getText())) previewButton.setText(label);
    }
    if (play != null) {
      play.setText(playing ? "Pause" : paused ? "Resume" : "Play");
      current();
    }
    if (state != null)
      state.setText(
          (playing ? "Playing" : paused ? "Paused" : "Ready")
              + (route.isEmpty() ? "" : " · " + route)
              + (reason.isEmpty() ? "" : "\n" + reason));
    if (timerText != null) {
      long ms = left();
      if (ms <= 0 && owner == null) {
        deadline.clear();
        ms = Long.MAX_VALUE;
      }
      timerText.setText(
          (page == 0 ? "Timer · " : "")
              + (ms == Long.MAX_VALUE
                  ? "Until stopped"
                  : String.format(
                      Locale.ROOT,
                      "%d:%02d:%02d left · ends %s",
                      ms / 3600000,
                      ms / 60000 % 60,
                      ms / 1000 % 60,
                      LocalDateTime.now()
                          .plusNanos(Math.max(0, ms) * 1000000)
                          .format(DateTimeFormatter.ofPattern("HH:mm")))));
    }
  }

  void current() {
    if (summary == null) return;
    Sound shown = page == 10 ? labSound : sound;
    String match = shown.match();
    String description = shown.describe();
    String label = page == 10 || source.isEmpty() ? match : source;
    if (page == 0) {
      if (source.isEmpty() && match.startsWith("Custom ·"))
        label = description.equals("All layers silent") ? description : "Custom sound";
    } else {
      if (!label.equals(match)) label += "\n" + match;
      if (!description.equals(match)) label += "\n" + description;
    }
    if (!label.contentEquals(summary.getText())) summary.setText(label);
  }

  void home() {
    boolean dedicated = behavior[4] == 1;
    LinearLayout parent = box;
    box = new LinearLayout(this);
    box.setGravity(Gravity.CENTER_VERTICAL);
    parent.addView(box, -1, -2);
    summary = text("");
    summary.setTypeface(Typeface.SERIF);
    summary.setTextSize(source.isEmpty() ? 32 : 24);
    current();
    overflow("Current sound options", () ->
        soundOptions(summary.getText().toString(), sound.copy(), null,
            new String[] {"Customize sound", "Share"}, which -> {
              if (which == 0) go(2);
              else shareCurrent();
            }));
    box = parent;
    state = text("");
    state.setTextColor(muted);
    Runnable transport =
        () -> {
          play = button("Play", () -> send(this, TOGGLE));
          play.setTextSize(dedicated ? 44 : 24);
          play.setMinHeight(dp(dedicated ? 172 : 68));
          play.setBackgroundTintList(ColorStateList.valueOf(primary));
          play.setTextColor(dark ? 0xff183f38 : 0xffeef7f4);
          Button stop = button("Stop", () -> send(this, STOP));
          stop.setMinHeight(dp(dedicated ? 92 : 68));
          if (!dedicated && box.getOrientation() == LinearLayout.HORIZONTAL)
            ((LinearLayout.LayoutParams) play.getLayoutParams()).weight = 2;
        };
    if (dedicated) transport.run();
    else row(transport);
    if (!dedicated) {
      box = new LinearLayout(this);
      box.setGravity(Gravity.CENTER_VERTICAL);
      parent.addView(box, -1, -2);
      TextView quickTitle = text("Quick Sounds");
      quickTitle.setTextSize(14);
      quickTitle.setTypeface(Typeface.DEFAULT_BOLD);
      if (Build.VERSION.SDK_INT >= 28) quickTitle.setAccessibilityHeading(true);
      overflow("Edit quick sounds", () -> go(9));
      box = parent;
      row(
          () -> {
            for (int i = 0; i < DEFAULTS.length; i++) {
              String key = quickKey(i);
              String label = quickLabel(key);
              Button quick = button(label, () -> playQuick(key));
              quick.setContentDescription("Play " + label);
              quick.setOnLongClickListener(
                  v -> {
                    showShare(label, quickRecipe(key));
                    return true;
                  });
              quick.setSingleLine(true);
              quick.setEllipsize(android.text.TextUtils.TruncateAt.END);
            }
          });
    }
    slide(
        "App volume",
        0,
        100,
        volume,
        n -> n + "%",
        n -> {
          volume = n;
          prefs.edit().putInt("level", n).apply();
        });
    timerText = link("Timer", () -> go(3));
    if (dedicated) {
      button("Black surface", () -> theme(3));
      button(
          "Exit dedicated mode",
          () -> {
            behavior[4] = behavior[5] = 0;
            Policy.put(this, false, behavior);
            draw();
          });
      return;
    }
  }

  static final String[] DEFAULTS = {"White", "Pink", "Brown"};

  String quickKey(int slot) {
    String key = prefs.getString("quick." + slot, DEFAULTS[slot]);
    if (Sound.presets.containsKey(key)) return key;
    if (library != null)
      for (Library.Item item : library) if (key.equals("saved:" + item.name)) return key;
    return DEFAULTS[slot];
  }

  String quickLabel(String key) {
    return key.startsWith("saved:") ? key.substring(6) : key;
  }

  Sound quickRecipe(String key) {
    if (library != null && key.startsWith("saved:"))
      for (Library.Item item : library) if (item.name.equals(quickLabel(key))) return item.sound;
    return Sound.presets.get(key);
  }

  void playQuick(String key) {
    if (Sound.presets.containsKey(key)) {
      select(key, true);
      return;
    }
    if (library != null)
      for (Library.Item item : library)
        if (key.equals("saved:" + item.name)) {
          load(item.sound, item.name, item.name);
          send(this, PLAY);
          go(0);
          return;
        }
  }

  void renameQuick(String old, String next) {
    SharedPreferences.Editor change = prefs.edit();
    for (int i = 0; i < DEFAULTS.length; i++) {
      String id = "quick." + i;
      if (("saved:" + old).equals(prefs.getString(id, ""))) {
        if (next == null) change.remove(id);
        else change.putString(id, "saved:" + next);
      }
    }
    change.apply();
  }

  void soundOptions(String title, Sound recipe, String key, String[] actions, IntConsumer choose) {
    String code = recipe.code();
    List<String> labels = new ArrayList<>(Arrays.asList(actions));
    boolean assigned = false;
    for (int i = 0; i < DEFAULTS.length; i++)
      if (quickRecipe(quickKey(i)).code().equals(code)) assigned = true;
    if (!assigned) labels.add(2, "Make quick sound");
    boolean hasQuick = !assigned;
    dialog().setTitle(title).setItems(labels.toArray(new String[0]), (d, which) -> {
      if (hasQuick && which == 2) replaceQuick(recipe, key);
      else choose.accept(hasQuick && which > 2 ? which - 1 : which);
    }).show();
  }

  String currentQuickKey(Sound recipe) {
    String code = recipe.code();
    if (library != null)
      for (Library.Item item : library)
        if (item.name.equals(source) && item.sound.code().equals(code)) return "saved:" + item.name;
    for (Map.Entry<String, Sound> entry : Sound.presets.entrySet())
      if (entry.getValue().code().equals(code)) return entry.getKey();
    if (library != null)
      for (Library.Item item : library)
        if (item.sound.code().equals(code)) return "saved:" + item.name;
    return null;
  }

  void replaceQuick(Sound recipe, String requested) {
    String key = requested == null ? currentQuickKey(recipe) : requested;
    String[] labels = new String[DEFAULTS.length];
    for (int i = 0; i < labels.length; i++)
      labels[i] = "Button " + (i + 1) + " · " + quickLabel(quickKey(i));
    dialog()
        .setTitle("Which quick sound should this replace?")
        .setNegativeButton("Cancel", null)
        .setItems(labels, (d, slot) -> {
          if (key != null) assignQuick(slot, key);
          else if (library == null) toast("Saved sounds unavailable. Button unchanged.");
          else name(null, recipe, slot);
        }).show();
  }

  void assignQuick(int slot, String key) {
    prefs.edit().putString("quick." + slot, key).apply();
    rebuild();
    toast("Button " + (slot + 1) + " · " + quickLabel(key));
  }

  void chooseQuick(int slot) {
    List<String> keys = new ArrayList<>(Sound.presets.keySet());
    if (library != null) for (Library.Item item : library) keys.add("saved:" + item.name);
    String[] names =
        keys.stream()
            .map(k -> k.startsWith("saved:") ? "Saved · " + quickLabel(k) : k)
            .toArray(String[]::new);
    dialog()
        .setTitle("Button " + (slot + 1))
        .setSingleChoiceItems(
            names,
            keys.indexOf(quickKey(slot)),
            (d, which) -> {
              prefs.edit().putString("quick." + slot, keys.get(which)).apply();
              d.dismiss();
              rebuild();
            })
        .show();
  }

  void preferences() {
    head("Settings");
    button("Playback", () -> go(4));
    button("Privacy", () -> go(5));
    String[] modes = {"System", "Light", "Dark", "Black"};
    int mode = prefs.getInt("theme", 0);
    button(
        "Appearance · " + modes[mode],
        () ->
            dialog()
                .setTitle("Appearance")
                .setSingleChoiceItems(
                    modes,
                    mode,
                    (dialog, which) -> {
                      dialog.dismiss();
                      theme(which);
                    })
                .show());
    subhead("Quick sounds");
    quickSettings();
  }

  void quickSettings() {
    hint(
        "Changing a button here does not start playback. On the player, tapping one replaces the"
            + " mix and plays it. Deleting a saved sound resets its button.");
    for (int i = 0; i < DEFAULTS.length; i++) {
      int slot = i;
      String key = quickKey(i);
      withShare(
          quickLabel(key),
          quickRecipe(key),
          () -> button("Button " + (slot + 1) + " · " + quickLabel(key), () -> chooseQuick(slot)));
    }
    link(
        "Reset quick sounds",
        () -> {
          SharedPreferences.Editor edit = prefs.edit();
          for (int i = 0; i < DEFAULTS.length; i++) edit.remove("quick." + i);
          edit.apply();
          rebuild();
        });
  }

  void theme(int mode) {
    prefs.edit().putInt("theme", mode).apply();
    rebuild();
  }

  void select(String key, boolean start) {
    load(Sound.presets.get(key), key, "");
    if (start) send(this, PLAY);
    go(0);
  }

  void load(Sound next, String title, String name) {
    source = name;
    original = next.copy();
    choose(this, next, title);
  }

  void sounds() {
    head("More sounds");
    hint("Tap a sound name to replace the current mix. Your timer stays in place.");
    link("Enter or scan a sound code", () -> go(7));
    saved();
    subhead("Built-in sounds");
    String selectedCode = sound.code();
    Sound.presets.forEach((key, recipe) -> libraryRow(false, () -> {
      String label = key.equals(recipe.describe()) ? key : key + " · " + recipe.describe();
      soundName((selectedCode.equals(recipe.code()) ? "Current · " : "") + label,
          () -> select(key, false));
      overflow("Options for " + key, () -> soundOptions(key, recipe, key,
          new String[] {"Edit", "Share"}, which -> {
            if (which == 0) {
              load(recipe, key, "");
              go(2);
            } else showShare(key, recipe);
          }));
    }));
    hint(
        "Green emphasizes the middle around 500 Hz. Grey softens the sensitive region near 3 kHz."
            + " Masking varies with your surroundings.");
  }

  void timer() {
    head("Timer");
    settingRow(
        () -> {
          text("One timer at a time");
          info(
              "Timer",
              "Set minutes or choose the next local end time. Both replace any existing timer. Add"
                  + " 15 minutes extends the timer or starts a new 15-minute countdown. Until"
                  + " stopped clears the timer without stopping playback. Time continues during"
                  + " pauses. Stop clears the timer. No alarm sounds.");
        });
    hint("A duration or end time replaces the timer. Only +15 min adds time.");
    timerText = text("");
    row(
        () -> {
          for (int x : new int[] {15, 30, 60}) button(x + " min", () -> duration(x));
        });
    EditText m = input("Minutes", "45");
    m.setInputType(2);
    button(
        "Set duration",
        () -> {
          try {
            duration(Integer.parseInt(m.getText().toString()));
          } catch (Exception e) {
            toast("Enter whole minutes.");
          }
        });
    button(
        "Until a local time",
        () ->
            new TimePickerDialog(
                    this,
                    (v, h, min) -> {
                      deadline.until(Deadline.next(ZonedDateTime.now(), h, min));
                      status();
                    },
                    7,
                    0,
                    android.text.format.DateFormat.is24HourFormat(this))
                .show());
    row(
        () -> {
          button(
              "+15 min",
              () -> {
                deadline.extend(SystemClock.elapsedRealtime(), 900000);
                status();
              });
          button(
              "Until stopped",
              () -> {
                deadline.clear();
                status();
              });
        });
    hint("Time keeps running during pauses. Stop clears the timer.");
    button("Ramp and fade", () -> go(4));
  }

  void duration(int min) {
    if (min < 1 || min > 10080) {
      toast("Choose 1 to 10080 minutes.");
      return;
    }
    deadline.after(SystemClock.elapsedRealtime(), min * 60000L);
    status();
  }

  void edited() {
    if (page == 10) updatePreview(labSound);
    else choose(this, sound, "");
    current();
  }

  void slider(String name, int[] values, int i, int lo, int hi, IntFunction<String> fmt,
      String help) {
    slide(
        name,
        lo,
        hi,
        values[i],
        fmt,
        n -> {
          values[i] = n;
          editedInPlace();
        }, help);
  }

  void editedInPlace() {
    if (page == 10) {
      updatePreview(labSound);
      current();
      return;
    }
    title = "";
    Policy.prefs(this).edit().putString("sound", sound.code()).apply();
    if (owner != null) {
      owner.engine.set(sound);
      owner.publish();
    }
    current();
  }

  // Give the control and its explanation separate touch targets.
  void helpRow(String title, String help, Runnable control) {
    LinearLayout parent = box;
    box = new LinearLayout(this);
    box.setGravity(Gravity.CENTER_VERTICAL);
    parent.addView(box, -1, -2);
    control.run();
    info(title, help);
    box = parent;
  }

  // Expansion belongs to this editor visit, never to the sound.
  static final int CLOSED = 0, AUTO = 1, MANUAL = 2;
  int[] sections = {AUTO, 0, 0, 0, 0, 0, 0, 0};
  boolean[] layerEffects = new boolean[8];
  boolean mixOpen;

  void resetSections() {
    Arrays.fill(sections, CLOSED);
    sections[0] = AUTO;
    Arrays.fill(layerEffects, false);
    mixOpen = false;
  }

  void removeSection(int index) {
    for (int i = index; i < 7; i++) {
      sections[i] = sections[i + 1];
      layerEffects[i] = layerEffects[i + 1];
    }
    sections[7] = CLOSED;
    layerEffects[7] = false;
  }

  TextView editorHeading(String label, String layer, boolean open, Runnable toggle) {
    LinearLayout parent = box;
    LinearLayout bar = new LinearLayout(this);
    bar.setGravity(Gravity.CENTER_VERTICAL);
    bar.setMinimumHeight(dp(48));
    bar.setPadding(dp(12), 0, dp(4), 0);
    android.graphics.drawable.GradientDrawable surface =
        new android.graphics.drawable.GradientDrawable();
    surface.setColor(fg);
    surface.setCornerRadius(dp(10));
    bar.setBackground(surface);
    add(bar);
    ((LinearLayout.LayoutParams) bar.getLayoutParams()).topMargin = dp(18);
    box = bar;
    Button heading = link((open ? "▾  " : "▸  ") + label, toggle);
    heading.setBackgroundTintList(new ColorStateList(
        new int[][] {{android.R.attr.state_focused}, {android.R.attr.state_pressed}, {}},
        new int[] {primary, primary, Color.TRANSPARENT}));
    heading.setContentDescription(label + (open ? ", expanded" : ", collapsed"));
    heading.setTypeface(Typeface.DEFAULT_BOLD);
    heading.setTextSize(18);
    heading.setTextColor(bg);
    if (Build.VERSION.SDK_INT >= 28) heading.setAccessibilityHeading(true);
    if (layer != null) info(layer, LabHelp.LAYERS).setImageTintList(ColorStateList.valueOf(bg));
    box = parent;
    return heading;
  }

  String scopeHelp(String text, boolean local) {
    return local ? text.replace("the whole mix", "this layer")
        .replace("The whole mix", "This layer").replace("the mix", "this layer") : text;
  }

  void effects(Effects recipe, boolean local) {
    settingRow(
        () -> text(
            "Equalizer · "
                + (recipe.eq.length > 0 ? "Graphic EQ on" : "Graphic EQ off")
                + "\nParametric bands · "
                + recipe.bands.size()));
    helpRow("Graphic EQ", scopeHelp(LabHelp.GRAPHIC, local), () -> button(
        recipe.eq.length > 0 ? "Remove graphic EQ and its gains" : "Add graphic EQ",
        () -> {
          recipe.eq = recipe.eq.length == 0 ? new int[10] : new int[0];
          edited();
          rebuild();
        }));
    IntFunction<String> db = n -> n / 10. + " dB";
    for (int i = 0; i < recipe.eq.length; i++)
      slider(31.25 * (1 << i) + " Hz", recipe.eq, i, -120, 120, db, scopeHelp(LabHelp.GRAPHIC_BANDS[i], local));
    for (int[] band : recipe.bands) {
      subhead("Band " + (recipe.bands.indexOf(band) + 1));
      slider("Frequency", band, 0, 20, 20000, n -> n + " Hz", LabHelp.FREQUENCY);
      slider("Gain", band, 1, -120, 120, db, scopeHelp(LabHelp.GAIN, local));
      slider("Q", band, 2, 10, 2000, n -> "" + n / 100., LabHelp.Q);
      button(
          "Remove band",
          () -> {
            recipe.bands.remove(band);
            edited();
            rebuild();
          });
    }
    if (recipe.bands.size() < 8)
      helpRow("Parametric EQ", scopeHelp(LabHelp.PARAMETRIC, local), () -> button(
          "Add parametric band",
          () -> {
            recipe.bands.add(new int[] {1000, 0, 100});
            edited();
            rebuild();
          }));
    settingRow(
        () -> {
          text(recipe.motion[0] > 0 ? "Slow pulse · On" : "Slow pulse · Off");
          info(
              "Slow pulse",
              scopeHelp("The whole mix repeatedly gets quieter and returns to its level. Depth controls how"
                  + " far the volume falls. Period is the time for one cycle. Removing the pulse"
                  + " clears both values. The timer is independent.", local));
        });
    button(
        recipe.motion[0] > 0 ? "Remove slow pulse" : "Add slow pulse",
        () -> {
          recipe.motion = recipe.motion[0] == 0 ? new int[] {100, 8000} : new int[2];
          edited();
          rebuild();
        });
    if (recipe.motion[0] > 0) {
      slider("Depth", recipe.motion, 0, 1, 1000, n -> n / 10. + "%", scopeHelp(LabHelp.DEPTH, local));
      slider("Period", recipe.motion, 1, 1000, 120000, n -> n + " ms", scopeHelp(LabHelp.PERIOD, local));
    }
  }

  void edit() {
    boolean lab = page == 10;
    Sound recipe = lab ? labSound : sound;
    LinearLayout editorBox = box;
    box = new LinearLayout(this);
    box.setGravity(Gravity.CENTER_VERTICAL);
    editorBox.addView(box, -1, -2);
    head(lab ? "Sound Lab" : "Your sound");
    if (lab) info("Sound Lab", LabHelp.LAB);
    Button share = link("Share", lab ? () -> showShare(labSound.match(), labSound) : this::shareCurrent);
    share.setLayoutParams(new LinearLayout.LayoutParams(-2, -2));
    share.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
    box = editorBox;
    summary = text("");
    current();
    row(
        () -> {
          button("Save as new", () -> name(null, recipe));
          button(
              lab ? "Start over" : "Revert",
              () -> {
                Runnable reset = () -> {
                  resetSections();
                  if (lab) {
                    labSound = new Sound(0);
                    updatePreview(labSound);
                  } else choose(this, original, source);
                  markClean();
                  draw();
                };
                if (lab ? changed() : !original.code().equals(sound.code()))
                  confirm(lab ? "Discard your changes and start over?"
                      : "Discard your changes and revert to the original sound?", reset);
                else reset.run();
              });
        });
    if (lab) {
      button("Use sound", () -> {
        endPreview();
        load(recipe, "", "");
        openPage(0);
      });
    } else if (!source.isEmpty() && library != null)
      for (Library.Item i : library)
        if (i.name.equals(source))
          button(
              "Update " + source,
              () ->
                  confirm(
                      "Replace " + source + " with these settings?",
                      () -> replace(i, new Library.Item(source, sound.copy(), i.pinned))));
    String help = "How sounds are compared";
    Button info =
        link(
            help,
            () ->
                dialog()
                    .setTitle(help)
                    .setMessage(
                        "The closest preset has the fewest settings that differ. Each difference"
                            + " counts once, whatever its size. Ties go to the first preset in the"
                            + " list. Silent layers and bands with zero gain are ignored. This"
                            + " compares settings. How similar they sound depends on your speakers"
                            + " or headphones.")
                    .setPositiveButton("Close", null)
                    .show());
    info.setPaintFlags(info.getPaintFlags() | Paint.UNDERLINE_TEXT_FLAG);
    link(
        details ? "▾  Hide filter details" : "▸  Show filter details",
        () -> {
          details = !details;
          rebuild();
        });
    if (details)
      hint(
          "12 dB/octave Butterworth cutoffs. Graphic bands use Q 1.4. Green adds 12 dB at 500 Hz,"
              + " grey cuts 10 dB at 3 kHz. Tone blends neighboring colors.");
    for (int[] l : recipe.layers) {
      int index = recipe.layers.indexOf(l);
      String layer = "Layer " + (index + 1);
      String prefix = layer + " · ";
      boolean open = sections[index] != CLOSED;
      TextView layerTitle = editorHeading(prefix + Sound.COLORS[l[0]], layer, open, () -> {
        sections[index] = open ? CLOSED : MANUAL;
        rebuild();
      });
      layerTitle.setTag("layer" + index);
      if (!open) continue;
      helpRow("Layer color", LabHelp.COLOR, () -> button(
          "Change color",
          () ->
              dialog()
                  .setTitle("Layer color")
                  .setSingleChoiceItems(
                      Sound.COLORS,
                      l[0],
                      (d, i) -> {
                        d.dismiss();
                        l[0] = i;
                        l[1] = 50;
                        edited();
                        rebuild();
                      })
                  .show()));
      settingSwitch(
          "Mute layer " + (recipe.layers.indexOf(l) + 1),
          "Silence only this layer. Unmuting restores its level and filters. Other layers continue"
              + " to play.",
          l[7] == 1,
          () -> {
            l[7] ^= 1;
            edited();
            rebuild();
          });
      slider("Layer level", l, 6, 0, 1000, n -> n / 10. + "%", LabHelp.LEVEL);
      int pos =
          Math.max(0, Math.min(200, new int[] {100, 50, 0, 50, 150, 200, 100}[l[0]] + l[1] - 50));
      SeekBar[] toneControls = new SeekBar[2];
      slide(
          "Continuous color",
          0,
          200,
          pos,
          n -> n + " / 200",
          n -> {
            int base = Math.min(4, n / 50);
            l[0] = new int[] {2, 1, 0, 4, 5}[base];
            l[1] = 50 + n % 50;
            layerTitle.setText("▾  " + prefix + Sound.COLORS[l[0]]);
            layerTitle.setContentDescription(prefix + Sound.COLORS[l[0]] + ", expanded");
            toneControls[1].setProgress(l[1]);
            editedInPlace();
          }, LabHelp.CONTINUOUS);
      toneControls[0] = (SeekBar) box.getChildAt(box.getChildCount() - 1);
      hint("Move the Continuous color slider left for a deeper sound (Brown) or right for a brighter sound (Violet).");
      slide(
          "Fine tone",
          0,
          100,
          l[1],
          Integer::toString,
          n -> {
            l[1] = n;
            toneControls[0].setProgress(new int[] {100, 50, 0, 50, 150, 200, 100}[l[0]] + n - 50);
            editedInPlace();
          }, LabHelp.FINE);
      toneControls[1] = (SeekBar) box.getChildAt(box.getChildCount() - 1);
      IntFunction<String> cutoff =
          n -> n == 0 ? "Off" : details ? Math.round(Engine.hz(n)) + " Hz" : n + " / 120";
      for (int i = 2; i <= 3; i++) {
        int k = i;
        slide(
            i == 2 ? "High-pass" : "Low-pass",
            0,
            120,
            l[i],
            cutoff,
            n -> {
              if (n > 0 && (k == 2 && l[3] > 0 && n >= l[3] || k == 3 && n <= l[2])) {
                toast("High-pass must stay below low-pass.");
                rebuild();
              } else {
                l[k] = n;
                editedInPlace();
              }
            }, k == 2 ? LabHelp.HIGH : LabHelp.LOW);
      }
      slider("Stereo width", l, 4, 0, 15, n -> n == 0 ? "Mono" : n + " / 15", LabHelp.WIDTH);
      slider(
          "Balance",
          l,
          5,
          0,
          14,
          n -> n == 7 ? "Center" : (n < 7 ? "Left " : "Right ") + Math.abs(n - 7), LabHelp.BALANCE);
      Effects fx = recipe.local.computeIfAbsent(l, key -> new Effects());
      String effectLabel = fx.present() ? "Layer effects · On" : "Layer effects";
      Button effectsButton = button((layerEffects[index] ? "▾  " : "▸  ") + effectLabel, () -> {
        layerEffects[index] = !layerEffects[index];
        rebuild();
      });
      effectsButton.setContentDescription(effectLabel + (layerEffects[index] ? ", expanded" : ", collapsed"));
      if (layerEffects[index]) effects(fx, true);
      if (recipe.layers.size() > 1)
        button(
            "Remove layer",
            () -> {
              removeSection(index);
              recipe.local.remove(l);
              recipe.layers.remove(l);
              edited();
              rebuild();
            });
    }
    if (recipe.layers.size() < 8)
      helpRow("Add layer", LabHelp.ADD, () -> button(
          "Add layer",
          () -> {
            for (int i = 0; i < sections.length; i++)
              if (sections[i] == AUTO) sections[i] = CLOSED;
            int next = recipe.layers.size();
            sections[next] = AUTO;
            recipe.layers.add(new Sound(1).layers.get(0));
            edited();
            draw();
            View added = root.findViewWithTag("layer" + next);
            scroll.post(() -> scroll.scrollTo(0, ((View) added.getParent()).getTop()));
          }));
    editorHeading("Whole mix", null, mixOpen, () -> {
      mixOpen = !mixOpen;
      rebuild();
    });
    if (mixOpen) effects(recipe, false);
    if (lab) return;
    settingSwitch(
        "Live spectrum",
        "Show relative frequency levels from the generated sound during playback. This display does"
            + " not change the mix or use the microphone.",
        showSpectrum,
        () -> {
          showSpectrum = !showSpectrum;
          rebuild();
        });
    if (showSpectrum) {
      spectrum = new float[960];
      View plot =
          new View(this) {
            final Paint pen = new Paint();

            protected void onDraw(Canvas c) {
              float[] a = spectrum;
              if (a == null) return;
              pen.setColor(primary);
              pen.setStrokeWidth(dp(4));
              for (int j = 0; j < 32 && playing; j++) {
                double x = 0, y = 0, w = Math.PI * 2 * (j + 1) * (j + 1) / 4800.;
                for (int i = 0; i < 480; i++) {
                  x += a[i * 2] * Math.cos(i * w);
                  y += a[i * 2] * Math.sin(i * w);
                }
                float px = getWidth() * (j + .5f) / 32;
                c.drawLine(
                    px,
                    getHeight(),
                    px,
                    (float) (getHeight() * (1 - Math.min(1, Math.hypot(x, y) / 4))),
                    pen);
              }
              postInvalidateDelayed(180);
            }
          };
      plot.setMinimumHeight(dp(120));
      plot.setContentDescription("Live output frequency levels");
      add(plot);
    }
  }

  AlertDialog.Builder dialog() {
    return new AlertDialog.Builder(this, dark ? R.style.DarkDialog : R.style.LightDialog) {
      @Override
      public AlertDialog create() {
        AlertDialog result = super.create();
        result.setOnShowListener(ignored -> equalizeDialogActions(result));
        return result;
      }
    };
  }

  // Keep Android's own button bar free to stack actions when the labels cannot fit.
  void equalizeDialogActions(AlertDialog dialog) {
    Button[] buttons = {
      dialog.getButton(AlertDialog.BUTTON_NEGATIVE),
      dialog.getButton(AlertDialog.BUTTON_NEUTRAL),
      dialog.getButton(AlertDialog.BUTTON_POSITIVE)
    };
    int widest = 0;
    for (Button b : buttons) {
      if (b == null || b.getVisibility() != View.VISIBLE) continue;
      b.measure(View.MeasureSpec.UNSPECIFIED, View.MeasureSpec.UNSPECIFIED);
      widest = Math.max(widest, b.getMeasuredWidth());
    }
    for (Button b : buttons)
      if (b != null && b.getVisibility() == View.VISIBLE) b.setMinWidth(widest);
  }

  void confirm(String message, Runnable action) {
    dialog()
        .setMessage(message)
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Continue", (d, i) -> action.run())
        .show();
  }

  // Keep help independent of the control so reading a description never applies a change.
  ImageButton info(String title, String explanation) {
    ImageButton b =
        iconAction(
            R.drawable.ic_info,
            "About " + title,
            () ->
                dialog()
                    .setTitle(title)
                    .setMessage(explanation)
                    .setPositiveButton("Close", null)
                    .show());
    b.setLayoutParams(new LinearLayout.LayoutParams(dp(48), dp(48)));
    b.setImageTintList(ColorStateList.valueOf(primary));
    return b;
  }

  void settingRow(Runnable content) {
    LinearLayout parent = box;
    LinearLayout row = new LinearLayout(this);
    row.setGravity(Gravity.CENTER_VERTICAL);
    row.setPadding(dp(8), dp(4), dp(6), dp(4));
    android.graphics.drawable.GradientDrawable surface =
        new android.graphics.drawable.GradientDrawable();
    surface.setColor(soft);
    surface.setCornerRadius(dp(14));
    row.setBackground(surface);
    add(row);
    box = row;
    content.run();
    box = parent;
  }

  void settingSwitch(String label, String help, boolean checked, Runnable change) {
    settingRow(
        () -> {
          TextView caption = text(label);
          caption.setGravity(Gravity.CENTER_VERTICAL);
          caption.setMinHeight(dp(48));
          caption.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
          info(label, help);
          Switch control = new Switch(this);
          control.setContentDescription(label);
          control.setChecked(checked);
          control.setMinHeight(dp(48));
          control.setSwitchMinWidth(dp(48));
          control.setThumbTintList(ColorStateList.valueOf(checked ? primary : muted));
          control.setTrackTintList(ColorStateList.valueOf(checked ? primary : muted).withAlpha(95));
          control.setOnCheckedChangeListener(
              (v, requested) -> {
                if (requested == checked) return;
                // Taps, drags and accessibility actions all use the same confirmation path.
                // Reflect only saved values until the change is accepted and the view rebuilt.
                v.setChecked(checked);
                change.run();
              });
          caption.setOnClickListener(v -> control.performClick());
          caption.setFocusable(false);
          add(control);
          control.setLayoutParams(new LinearLayout.LayoutParams(-2, -2));
        });
  }

  void settings(boolean priv) {
    int[] a = Policy.get(this, priv);
    Map<String, int[]> options = priv ? Policy.privacy(Policy.modern()) : Policy.playback();
    head(priv ? "Privacy" : "Playback");
    TextView current = text("");
    current.setTypeface(Typeface.DEFAULT_BOLD);
    TextView effects = text("");
    subhead("Presets");
    hint("Choose one preset at a time. Each replaces all settings on this screen.");
    if (!priv) hint("Your sound, timer and privacy choices stay the same.");
    Map<String, RadioButton> radios = new LinkedHashMap<>();
    options.forEach(
        (name, values) ->
            settingRow(
                () -> {
                  RadioButton choice = new RadioButton(this);
                  choice.setText(name);
                  choice.setTextSize(16);
                  choice.setTextColor(fg);
                  choice.setButtonTintList(ColorStateList.valueOf(primary));
                  choice.setMinHeight(dp(48));
                  choice.setPadding(dp(6), dp(4), dp(4), dp(4));
                  choice.setOnClickListener(
                      v -> {
                        if (Arrays.equals(a, values)) return;
                        choice.setChecked(false);
                        apply(priv, values);
                      });
                  radios.put(name, choice);
                  add(choice);
                  info(
                      name,
                      priv
                          ? Policy.describe(values)
                              + "\n\n"
                              + "Android controls backup and transfer. Earlier copies may remain."
                              + " Only saved sounds and their names are eligible. Settings stay"
                              + " here."
                          : Policy.playbackInfo(values));
                }));
    Runnable refreshSelection =
        () -> {
          String active = Policy.activePreset(a, options);
          current.setText(getString(R.string.current_selection, Sound.closest(a, options)));
          effects.setText(priv ? Policy.privacySummary(a) : Policy.playbackSummary(a));
          radios.forEach((name, radio) -> radio.setChecked(active.equals(name)));
        };
    refreshSelection.run();
    if (priv) {
      if (!Policy.modern())
        hint(
            "This Android version combines cloud backup and device transfer. Balanced excludes"
                + " both.");
      hint(
          "Android controls backups. Earlier copies can remain. Lock screens and connected devices"
              + " may still show media.");
      link(
          "More about privacy",
          () ->
              dialog()
                  .setTitle("Privacy limits")
                  .setMessage(
                      "Only the saved library is eligible. Settings stay here. No account, Internet"
                          + " permission, tracking or persistent diagnostics. Sound codes omit"
                          + " names. Files can include names. Providers may sync files. Keyboards"
                          + " and clipboards may retain input. Changing a setting affects future"
                          + " disclosures.")
                  .setPositiveButton("Close", null)
                  .show());
    } else {
      hint(
          "Except for mixing, requesting audio focus can interrupt another app. Android controls"
              + " routing and can interrupt playback.");
    }
    Button expand =
        link(
            individual ? "▾  Hide individual controls" : "▸  Show individual controls",
            () -> {
              individual = !individual;
              rebuild();
            });
    expand.setContentDescription(
        individual ? "Hide individual controls, expanded" : "Show individual controls, collapsed");
    if (individual) {
      hint("Changes save immediately. If no preset matches, the current setting is Custom.");
      individualControls(priv, a, refreshSelection);
    }
    if (!priv)
      link(
          "Playback shortcuts",
          () ->
              dialog()
                  .setTitle("Playback shortcuts")
                  .setMessage(
                      "Long-press the launcher icon for Deep Sleep. The widget and Quick Settings"
                          + " tile can play the last sound. Dedicated mode can start playback when"
                          + " you open the app from its icon. Nothing plays automatically at boot.")
                  .setPositiveButton("Close", null)
                  .show());
    button(
        "Reset to " + options.keySet().iterator().next(),
        () -> apply(priv, options.values().iterator().next()));
  }

  void individualControls(boolean priv, int[] a, Runnable refreshSelection) {
    String[] labels =
        priv
            ? new String[] {
              Policy.modern() ? "Cloud backup" : "Cloud and transfer",
              "Device transfer",
              "Allow sound names",
              "Media visibility",
              "Recent Apps preview"
            }
            : new String[] {
              "Other audio",
              "Pause on disconnect",
              "Ramp in",
              "Timer fade out",
              "Dedicated mode",
              "Play on launcher open"
            };
    String[] help =
        priv
            ? new String[] {
              "Allow Android to back up saved sounds and their names. Settings are excluded."
                  + " Turning this off cannot erase earlier copies."
                  + (Policy.modern()
                      ? ""
                      : " On this Android version the same choice also controls device transfer."),
              "Allow Android to copy saved sounds and names to another phone during setup. This is"
                  + " separate from a manual file export.",
              "Only Full media visibility can show sound names. With Limited or Generic selected,"
                  + " the media label stays generic even when this switch is on. This does not"
                  + " change names in the library or on the player.",
              "Limited asks Android to keep controls local and hide them on the lock screen."
                  + " Generic uses a generic label. Full can show names when Allow sound names is"
                  + " on. Android and connected devices decide what actually appears.",
              "Allow a preview of this app in Recent Apps. Turning it off also blocks screenshots"
                  + " on Android 12 and earlier."
            }
            : new String[] {
              "Choose one response to other apps.\n\nMix alongside · "
                  + Policy.audioHelp(0)
                  + "\n\nLower this sound · "
                  + Policy.audioHelp(1)
                  + "\n\nPause and resume · "
                  + Policy.audioHelp(2)
                  + "\n\nStop · "
                  + Policy.audioHelp(3)
                  + "\n\nWith audio focus, permanent loss stops playback.",
              "Pause when a supported wired or wireless audio device disconnects. Press Play to"
                  + " resume. With this off, sound may continue on the speaker.",
              "Time to reach the chosen app volume after starting or resuming. Zero skips the"
                  + " gradual rise. Device volume is unchanged.",
              "Time to lower the sound before a timer ends. Zero skips the gradual fade. This does"
                  + " not start a timer or delay Stop.",
              "Enlarge playback controls and hide the tray. Exit dedicated mode on the player"
                  + " restores the tray and turns off Play on launcher open.",
              "Start sound when opening the app from its launcher icon while idle in dedicated"
                  + " mode. This may play through the speaker. Imports and device restarts never"
                  + " start playback."
            };
    for (int i = 0; i < a.length; i++) {
      int k = i;
      if (priv && i == 1 && !Policy.modern() || !priv && i == 5 && a[4] == 0) continue;
      if (priv && i == 3 || !priv && i == 0) {
        String[] choices = priv ? Policy.VISIBILITY : Policy.AUDIO;
        settingRow(
            () -> {
              link(
                  labels[k] + "\n" + choices[a[k]] + "  ▾",
                  () ->
                      dialog()
                          .setTitle(labels[k])
                          .setSingleChoiceItems(
                              choices,
                              a[k],
                              (d, j) -> {
                                d.dismiss();
                                if (a[k] == j) return;
                                int[] v = a.clone();
                                v[k] = j;
                                apply(priv, v);
                              })
                          .show());
              info(labels[k], help[k]);
            });
      } else if (!priv && (i == 2 || i == 3)) {
        slide(
            labels[i],
            0,
            i == 2 ? 60 : 300,
            a[i],
            n -> n + " s",
            n -> {
              a[k] = n;
              behavior = a.clone();
              Policy.put(this, false, a);
              refreshSelection.run();
            },
            help[i]);
      } else {
        settingSwitch(
            labels[i],
            help[i],
            a[i] == 1,
            () -> {
              int[] v = a.clone();
              v[k] ^= 1;
              if (priv && !Policy.modern()) v[1] = v[0];
              if (!priv && v[4] == 0) v[5] = 0;
              apply(priv, v);
            });
        if (priv && i == 2 && a[3] != 2) hint("Names stay hidden unless media visibility is Full.");
      }
    }
  }

  void apply(boolean priv, int[] next) {
    int[] old = Policy.get(this, priv);
    Runnable save =
        () -> {
          Policy.put(this, priv, next);
          if (!priv) behavior = next.clone();
          if (owner != null) {
            if (priv) owner.publish();
            else owner.refresh();
          }
          rebuild();
          Toast.makeText(this, "Settings saved", Toast.LENGTH_SHORT).show();
        };
    if (priv && Policy.reveals(old, next))
      confirm(
          Policy.describe(next)
              + " Android and other devices may keep copies. Change this back in Privacy.",
          save);
    else if (!priv && (old[1] > next[1] || old[5] < next[5]))
      confirm("Sound may play aloud on the speaker. Reverse this under Playback.", save);
    else save.run();
  }

  void name(Library.Item old, Sound value) {
    name(old, value, -1);
  }

  void name(Library.Item old, Sound value, int slot) {
    if (library == null) return;
    AlertDialog.Builder editor = dialog();
    if (slot >= 0) editor.setMessage("Save this mix with a name to use it on button " + (slot + 1) + ".");
    else if (old == null)
      editor.setMessage("Choose a name for this sound. To keep a separate copy, select it in"
          + " More sounds and choose Export backup file from the menu beside Select all.");
    EditText e = new EditText(editor.getContext());
    e.setHint("Sound name");
    if (old != null) e.setText(old.name);
    editor
        .setTitle(old == null ? "Save current sound" : "Rename")
        .setView(e)
        .setNegativeButton("Cancel", null)
        .setPositiveButton(
            "Save",
            (d, i) -> {
              try {
                String n = e.getText().toString();
                for (Library.Item x : library)
                  if (x != old && x.name.equals(n)) {
                    toast("Choose a different name.");
                    return;
                  }
                Library.Item item = new Library.Item(n, value.copy(), old != null && old.pinned);
                if (slot < 0 && page != 10) replace(old, item);
                else {
                  List<Library.Item> next = new ArrayList<>(library);
                  next.add(item);
                  if (commit(next)) {
                    if (slot >= 0) assignQuick(slot, "saved:" + n);
                    else {
                      markClean();
                      toast("Saved " + n);
                    }
                  }
                }
              } catch (Exception bad) {
                toast("Use 1 to 160 characters.");
              }
            })
        .show();
  }

  boolean commit(List<Library.Item> list) {
    try {
      Library.save(this, list);
      library = list;
      return true;
    } catch (Exception bad) {
      toast("Could not save. Check free space and library limits.");
      return false;
    }
  }

  void replace(Library.Item old, Library.Item next) {
    List<Library.Item> list = new ArrayList<>(library);
    if (old != null) list.set(list.indexOf(old), next);
    else list.add(next);
    if (commit(list)) {
      if (old != null && !old.name.equals(next.name)) renameQuick(old.name, next.name);
      if (page == 2 || old == null) {
        source = next.name;
        original = next.sound.copy();
        markClean();
      } else if (source.equals(old.name)) source = next.name;
      selected.clear();
      rebuild();
    }
  }

  void restoreFile() {
    dialog()
        .setTitle("Restore sounds from backup file")
        .setMessage("Choose a JSON file made with Export backup file. Preview the sounds and pins"
            + " before adding them. Keep both or skip matching names. Unnamed sounds get numbered"
            + " names. Playback and settings stay unchanged.")
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Choose file", (d, which) ->
            startActivityForResult(
                new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .setType("*/*")
                    .addCategory(Intent.CATEGORY_OPENABLE),
                2))
        .show();
  }

  void saved() {
    libraryRow(false, () -> {
      TextView heading = text("Saved sounds");
      heading.setTypeface(Typeface.DEFAULT_BOLD);
      if (Build.VERSION.SDK_INT >= 28) heading.setAccessibilityHeading(true);
      if (library != null) overflow("Saved sounds options", () ->
          dialog().setTitle("Saved sounds")
              .setItems(new String[] {"Save current sound", "Restore sounds from backup file"},
                  (d, which) -> {
                    if (which == 0) name(null, sound.copy());
                    else restoreFile();
                  })
              .setNegativeButton("Cancel", null)
              .show());
    });
    if (library == null) {
      text("Library unavailable.");
      return;
    }
    if (removed != null)
      button(
          "Recover " + removed.name,
          () -> {
            if (commit(Library.merge(library, Collections.singletonList(removed), false))) {
              removed = null;
              rebuild();
            }
          });
    if (library.isEmpty()) {
      hint("No saved sounds yet.");
      return;
    }
    CheckBox all = libraryCheck("Select all", selected.size() == library.size());
    all.setOnClickListener(v -> {
      selected.clear();
      if (all.isChecked()) for (Library.Item item : library) selected.add(item.name);
      rebuild();
    });
    libraryRow(true, () -> {
      all.setTypeface(Typeface.DEFAULT_BOLD);
      add(all);
      overflow("Selected sounds", () ->
          dialog().setTitle("Selected sounds · " + selected.size())
              .setItems(new String[] {"Export backup file", "Library QR code"}, (d, which) -> {
                List<Library.Item> items = new ArrayList<>();
                for (Library.Item item : library)
                  if (selected.contains(item.name)) items.add(item);
                export(items, which == 1);
              }).show());
    });
    for (boolean pin : new boolean[] {true, false})
      for (Library.Item i : library)
        if (i.pinned == pin) libraryRow(false, () -> {
          CheckBox include = libraryCheck("", selected.contains(i.name));
          include.setContentDescription("Select " + i.name + " for backup");
          include.setOnCheckedChangeListener((v, checked) -> {
            if (checked) selected.add(i.name);
            else selected.remove(i.name);
            all.setChecked(selected.size() == library.size());
          });
          add(include);
          include.setLayoutParams(new LinearLayout.LayoutParams(dp(48), dp(48)));
          soundName((pin ? "Pinned · " : "") + i.name, () -> {
            load(i.sound, i.name, i.name);
            go(0);
          });
          overflow("Options for " + i.name, () -> savedOptions(i));
        });
  }

  void soundName(String label, Runnable chooseSound) {
    Button name = link(label, chooseSound);
    name.setLayoutParams(new LinearLayout.LayoutParams(0, -2, 1));
    name.setMinHeight(dp(52));
  }

  CheckBox libraryCheck(String title, boolean checked) {
    CheckBox check = new CheckBox(this);
    check.setText(title);
    check.setTextColor(fg);
    check.setButtonTintList(ColorStateList.valueOf(primary));
    check.setMinHeight(dp(48));
    check.setChecked(checked);
    return check;
  }

  void libraryRow(boolean header, Runnable content) {
    LinearLayout parent = box;
    LinearLayout line = new LinearLayout(this);
    line.setGravity(Gravity.CENTER_VERTICAL);
    if (header) line.setBackgroundColor(soft);
    parent.addView(line, -1, -2);
    box = line;
    content.run();
    box = parent;
    View divider = new View(this);
    divider.setBackgroundColor(muted);
    divider.setAlpha(0.25f);
    parent.addView(divider, -1, dp(1));
  }

  void overflow(String title, Runnable action) {
    Button more = link("…", action);
    more.setGravity(Gravity.CENTER);
    more.setContentDescription(title);
    more.setTooltipText(title);
    more.setPadding(0, 0, 0, 0);
    more.setLayoutParams(new LinearLayout.LayoutParams(dp(48), dp(48)));
  }

  void savedOptions(Library.Item i) {
    String[] choices = {"Edit", "Share", "Export backup file", "Rename",
        i.pinned ? "Unpin" : "Pin", "Duplicate", "Delete"};
    soundOptions(i.name, i.sound, "saved:" + i.name, choices, which -> {
      switch (which) {
        case 0 -> {
          load(i.sound, i.name, i.name);
          go(2);
        }
        case 1 -> showShare(i.name, i.sound);
        case 2 -> export(Collections.singletonList(i), false);
        case 3 -> name(i, i.sound);
        case 4 -> replace(i, new Library.Item(i.name, i.sound, !i.pinned));
        case 5 -> {
          if (commit(Library.merge(library, Collections.singletonList(i), false))) rebuild();
        }
        case 6 -> confirm(
            "Delete "
                + i.name
                + "? Recover the last deletion until you leave this activity."
                + " Outside copies remain.",
            () -> {
              List<Library.Item> next = new ArrayList<>(library);
              next.remove(i);
              if (commit(next)) {
                renameQuick(i.name, null);
                removed = i;
                selected.remove(i.name);
                if (i.name.equals(source)) source = "";
                rebuild();
              }
            });
      }
    });
  }

  void export(List<Library.Item> items, boolean qr) {
    if (items.isEmpty()) {
      toast("Select saved sounds first.");
      return;
    }
    List<String> names = new ArrayList<>();
    for (Library.Item item : items) names.add(item.name);
    dialog()
        .setTitle((qr ? "Library QR code" : "Export backup file") + " · " + items.size())
        .setMessage(
            String.join(", ", names) + "\n\nIncludes recipes and pins only unless you include names. No preferences. Readable by"
                + " anyone with a copy. Providers may sync files. You cannot revoke shared copies.")
        .setNegativeButton("Cancel", null)
        .setNeutralButton("Omit names", (d, i) -> write(items, false, qr))
        .setPositiveButton("Include names", (d, i) -> write(items, true, qr))
        .show();
  }

  void write(List<Library.Item> list, boolean names, boolean qr) {
    try {
      String data = Library.encode(list, names);
      if (qr) showQr(Library.parts(data), 0);
      else {
        export = data;
        startActivityForResult(
            new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .setType("application/json")
                .putExtra(Intent.EXTRA_TITLE, "sounds.json")
                .addCategory(Intent.CATEGORY_OPENABLE),
            1);
      }
    } catch (Exception e) {
      toast("Too large for QR. Use a JSON file.");
    }
  }

  void showQr(List<String> codes, int index) {
    try {
      BitMatrix bits =
          new MultiFormatWriter().encode(codes.get(index), BarcodeFormat.QR_CODE, 960, 960);
      Bitmap bitmap = Bitmap.createBitmap(960, 960, Bitmap.Config.ARGB_8888);
      int[] line = new int[960];
      for (int y = 0; y < 960; y++) {
        for (int x = 0; x < 960; x++) line[x] = bits.get(x, y) ? Color.BLACK : Color.WHITE;
        bitmap.setPixels(line, 0, 960, 0, y, 960, 1);
      }
      ImageView v = new ImageView(this);
      v.setAdjustViewBounds(true);
      v.setImageBitmap(bitmap);
      v.setContentDescription("QR part " + (index + 1));
      AlertDialog.Builder dialog =
          dialog()
              .setTitle("Part " + (index + 1) + " of " + codes.size())
              .setView(v)
              .setNegativeButton("Close", null);
      if (index > 0) dialog.setNeutralButton("Previous", (d, i) -> showQr(codes, index - 1));
      if (index + 1 < codes.size())
        dialog.setPositiveButton("Next", (d, i) -> showQr(codes, index + 1));
      dialog.show();
    } catch (Exception e) {
      toast("Cannot render this QR. Use copy or file.");
    }
  }

  void withShare(String name, Sound recipe, Runnable primaryAction) {
    row(
        () -> {
          primaryAction.run();
          // Only a non-interactive label gets extra room beside Share.
          if (box.getOrientation() == LinearLayout.HORIZONTAL
              && !(box.getChildAt(0) instanceof Button))
            ((LinearLayout.LayoutParams) box.getChildAt(0).getLayoutParams()).weight = 3;
          Button action = link("Share", () -> showShare(name, recipe));
          action.setContentDescription("Share " + name);
          action.setTextSize(14);
          action.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
        });
  }

  void shareCurrent() {
    showShare(source.isEmpty() ? sound.match() : source, sound, page == 0 && behavior[4] == 0);
  }

  void showShare(String name, Sound recipe) {
    showShare(name, recipe, false);
  }

  void showShare(String name, Sound recipe, boolean player) {
    ScrollView panel = new ScrollView(this);
    AlertDialog modal =
        dialog().setTitle("Share sound").setView(panel).setPositiveButton("Close", null).create();
    LinearLayout before = box;
    box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    box.setPadding(dp(16), dp(8), dp(16), dp(8));
    panel.addView(box);
    try {
      text(name);
      String code = recipe.code();
      String base = getString(R.string.base_url);
      String payload = Sound.shareValue(base, code);
      copyRow("Sound code", code, true);
      if (!base.isEmpty()) copyRow("Web player link", payload, false);
      hint(
          (base.isEmpty() ? "Share and QR use the sound code. " : "Share and QR use the web player link. ")
              + "Anyone with a copy can recreate the sound. The name, timer and volume stay here."
              + " Copies cannot be revoked.");
      row(
          () -> {
            button("QR", () -> showQr(Collections.singletonList(payload), 0));
            iconAction(
                R.drawable.ic_share,
                base.isEmpty() ? "Share sound code" : "Share web player link",
                () -> share(payload));
          });
      if (player) {
        link(
            "Share a quick sound",
            () -> {
              String[] keys = new String[DEFAULTS.length];
              String[] labels = new String[keys.length];
              for (int i = 0; i < keys.length; i++) {
                keys[i] = quickKey(i);
                labels[i] = quickLabel(keys[i]);
              }
              dialog()
                  .setTitle("Share a quick sound")
                  .setItems(
                      labels,
                      (d, i) -> {
                        modal.dismiss();
                        showShare(labels[i], quickRecipe(keys[i]), true);
                      })
                  .show();
            });
        link(
            "Enter or scan a sound code",
            () -> {
              modal.dismiss();
              go(7);
            });
      }
    } finally {
      box = before;
    }
    modal.show();
  }

  ImageButton iconAction(int drawable, String description, Runnable action) {
    ImageButton b = new ImageButton(this);
    b.setImageResource(drawable);
    b.setImageTintList(ColorStateList.valueOf(fg));
    b.setContentDescription(description);
    b.setTooltipText(description);
    b.setBackgroundResource(android.R.drawable.list_selector_background);
    b.setMinimumHeight(dp(52));
    b.setMinimumWidth(dp(48));
    b.setOnClickListener(v -> action.run());
    add(b);
    return b;
  }

  void copyRow(String title, String value, boolean monospace) {
    subhead(title);
    LinearLayout before = box;
    box = new LinearLayout(this);
    before.addView(box, -1, -2);
    try {
      TextView label = text(value);
      if (monospace) label.setTypeface(Typeface.MONOSPACE);
      label.setMaxLines(4);
      label.setEllipsize(android.text.TextUtils.TruncateAt.END);
      label.setTextIsSelectable(true);
      ImageButton copy =
          iconAction(
              R.drawable.ic_copy,
              "Copy " + title.toLowerCase(Locale.ROOT),
              () -> {
                getSystemService(ClipboardManager.class)
                    .setPrimaryClip(ClipData.newPlainText(title, value));
                if (Build.VERSION.SDK_INT < 33) toast(title + " copied.");
              });
      copy.setLayoutParams(new LinearLayout.LayoutParams(dp(48), dp(48)));
      box.setGravity(Gravity.CENTER_VERTICAL);
    } finally {
      box = before;
    }
  }

  void codes() {
    head("Import sound");
    codeInput = input("Type a code or paste a link or QR part", draft);
    codeInput.addTextChangedListener(new android.text.TextWatcher() {
      private boolean forwardDelete;

      public void beforeTextChanged(CharSequence text, int start, int count, int after) {
        forwardDelete = count == 1 && after == 0 && start == codeInput.getSelectionStart();
      }

      public void onTextChanged(CharSequence text, int start, int before, int count) {}

      public void afterTextChanged(android.text.Editable text) {
        String raw = text.toString(), grouped = Sound.groupEntry(raw);
        if (raw.equals(grouped)) return;
        int end = Math.max(0, android.text.Selection.getSelectionEnd(text));
        int n = raw.substring(0, end).replace("_", "").length();
        int cursor = raw.equalsIgnoreCase(grouped) ? end : n + Math.max(0, n - 1) / 4;
        if (forwardDelete && cursor < grouped.length() && grouped.charAt(cursor) == '_') cursor++;
        text.replace(0, text.length(), grouped);
        android.text.Selection.setSelection(text, cursor);
      }
    });
    button("Preview import", () -> accept(codeInput.getText().toString()));
    hint("Scan locally with the camera. No images saved.");
    button("Scan QR", () -> startActivityForResult(new Intent(this, Scan.class), 3));
    if (assembly.total > 0)
      button(
          assembly.parts.size() + " of " + assembly.total + " · Cancel transfer",
          () -> {
            assembly = new Library.Assembly();
            rebuild();
          });
  }

  void share(String payload) {
    startActivity(
        Intent.createChooser(
            new Intent(Intent.ACTION_SEND)
                .setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, payload),
            "Share sound"));
  }

  void accept(String raw) {
    try {
      if (raw.startsWith("NG1:")) {
        List<Library.Item> list = assembly.add(raw);
        rebuild();
        if (list != null) {
          assembly = new Library.Assembly();
          preview(list, "Library QR v1");
        }
        return;
      }
      Sound next = Sound.decode(raw);
      String match = next.match(), description = next.describe();
      LinearLayout actions = new LinearLayout(this);
      actions.setOrientation(LinearLayout.VERTICAL);
      LinearLayout before = box;
      box = actions;
      row(
          () -> {
            link(
                "View settings",
                () ->
                    dialog()
                        .setTitle("Sound settings")
                        .setMessage(next.json())
                        .setPositiveButton("Close", null)
                        .show());
            link("Share", () -> showShare(match, next));
          });
      box = before;
      dialog()
          .setTitle("Load sound?")
          .setMessage(
              match
                  + (match.equals(description) ? "" : "\n" + description)
                  + "\nLoading stops playback. Press Play when you're ready.")
          .setView(actions)
          .setNegativeButton("Cancel", null)
          .setPositiveButton(
              "Load",
              (d, which) -> {
                guard(true, () -> {
                  send(this, STOP);
                  load(next, "", "");
                  openPage(2);
                });
              })
          .show();
    } catch (Exception e) {
      toast("Check the code, checksum and transfer set. No changes made.");
    }
  }

  void preview(List<Library.Item> incoming, String type) {
    if (library == null || incoming.isEmpty()) {
      toast("No sounds available to restore.");
      return;
    }
    ListView list = new ListView(this);
    list.setItemsCanFocus(true);
    TextView notice = new TextView(this);
    notice.setTextColor(fg);
    notice.setPadding(dp(12), dp(8), dp(12), dp(8));
    notice.setText(R.string.restore_scope);
    list.addHeaderView(notice, null, false);
    list.setAdapter(
        new ArrayAdapter<Library.Item>(this, android.R.layout.simple_list_item_1, incoming) {
          @Override
          public View getView(int position, View recycled, ViewGroup parent) {
            Library.Item item = getItem(position);
            LinearLayout content = new LinearLayout(MainActivity.this);
            content.setOrientation(LinearLayout.VERTICAL);
            LinearLayout before = box;
            box = content;
            try {
              withShare(
                  item.name, item.sound, () -> text(item.name + " · " + item.sound.describe()));
            } finally {
              box = before;
            }
            return content;
          }
        });
    dialog()
        .setTitle(type + " · " + incoming.size() + " sounds")
        .setView(list)
        .setNegativeButton("Cancel", null)
        .setNeutralButton("Skip conflicts", (d, i) -> restore(incoming, true))
        .setPositiveButton("Keep both", (d, i) -> restore(incoming, false))
        .show();
  }

  void restore(List<Library.Item> incoming, boolean skip) {
    if (commit(Library.merge(library, incoming, skip))) go(1);
  }

  protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    if (result != RESULT_OK || data == null) {
      export = null;
      return;
    }
    try {
      if (request == 3) {
        accept(data.getStringExtra("raw"));
        return;
      }
      if (request == 1) {
        if (export == null) {
          toast("Export interrupted. Select your sounds again.");
          return;
        }
        try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
          out.write(export.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }
        toast("Saved readable JSON.");
        export = null;
      } else
        try (InputStream in = getContentResolver().openInputStream(data.getData())) {
          preview(Library.parse(Library.read(in)), "JSON v1");
        }
    } catch (Exception e) {
      toast("File unavailable, oversized or invalid. Library unchanged.");
    }
  }
}
