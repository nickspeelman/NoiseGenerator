package com.nickspeelman.noisegenerator;

import java.util.*;
import org.json.*;

class Effects {
  List<int[]> bands = new ArrayList<>();
  int[] eq = {}, motion = {0, 0};

  boolean present() {
    return eq.length > 0 || !bands.isEmpty() || motion[0] > 0;
  }

  boolean equalized() {
    for (int gain : eq) if (gain != 0) return true;
    for (int[] band : bands) if (band[1] != 0) return true;
    return false;
  }

  void copyTo(Effects target) {
    for (int[] a : bands) target.bands.add(a.clone());
    target.eq = eq.clone();
    target.motion = motion.clone();
  }

  String fields() {
    return Arrays.toString(eq) + "," + Arrays.deepToString(bands.toArray()) + ","
        + Arrays.toString(motion);
  }
}

final class Sound extends Effects {
  static final String BASE = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  static final String[] COLORS = {"White", "Pink", "Brown", "Green", "Blue", "Violet", "Grey"};
  static final Map<String, Sound> presets = new LinkedHashMap<>();

  static {
    for (int i = 0; i < 7; i++) presets.put(COLORS[i], new Sound(i));
    presets.put("Deep Sleep", new Sound(2, 0, 76, 6));
    presets.put("Soft Static", new Sound(1, 0, 99, 9));
    presets.put("Conversation Masking", new Sound(0, 35, 92, 3));
    presets.put("Gentle Fan", new Sound(3, 16, 78, 4));
    presets.put("Distant Waterfall", new Sound(1, 11, 87, 15));
    presets.put("Bright Static", new Sound(4, 0, 106, 11));
  }

  List<int[]> layers = new ArrayList<>();
  final Map<int[], Effects> local = new IdentityHashMap<>();

  boolean layered() {
    for (int[] l : layers) if (local.containsKey(l) && local.get(l).present()) return true;
    return false;
  }

  Sound(int c) {
    this(c, 0, 0, 0);
  }

  Sound(int c, int hi, int lo, int w) {
    layers.add(new int[] {c, 50, hi, lo, w, 7, 1000, 0});
  }

  Sound copy() {
    Sound s = new Sound(0);
    s.layers.clear();
    for (int[] l : layers) {
      int[] next = l.clone();
      s.layers.add(next);
      Effects fx = local.get(l);
      if (fx != null && fx.present()) fx.copyTo(s.local.computeIfAbsent(next, k -> new Effects()));
    }
    copyTo(s);
    return s;
  }

  String json() {
    StringJoiner list = new StringJoiner(",", "[", "]");
    for (int[] l : layers) {
      String row = Arrays.toString(l);
      Effects fx = local.get(l);
      if (fx != null && fx.present())
        row = row.substring(0, row.length() - 1) + "," + fx.fields() + "]";
      list.add(row);
    }
    return ((layered() ? "[2," : "[1,") + list + "," + fields() + "]").replace(" ", "");
  }

  static void check(boolean valid) {
    if (!valid) throw new IllegalArgumentException("Check the format, version and values.");
  }

  static int[] row(JSONArray a, int... ranges) throws JSONException {
    check(a.length() * 2 == ranges.length);
    int[] r = new int[a.length()];
    for (int i = 0; i < r.length; i++) {
      int x = a.getInt(i);
      check(x >= ranges[i * 2] && x <= ranges[i * 2 + 1]);
      r[i] = x;
    }
    return r;
  }

  static Sound parse(String t) throws JSONException {
    check(t.length() < 4096 && t.matches("[0-9,\\[\\]-]+"));
    int depth = 0;
    for (char c : t.toCharArray()) {
      if (c == '[') check(++depth <= 5);
      if (c == ']') check(--depth >= 0);
    }
    JSONArray a = new JSONArray(t),
        l = a.getJSONArray(1);
    check(l.length() > 0 && l.length() <= 8);
    Sound s = new Sound(0);
    s.layers.clear();
    for (int i = 0; i < l.length(); i++) {
      JSONArray layer = l.getJSONArray(i);
      check(layer.length() == 8 || layer.length() == 11);
      JSONArray base = new JSONArray();
      for (int k = 0; k < 8; k++) base.put(layer.get(k));
      int[] v = row(base, 0, 6, 0, 100, 0, 120, 0, 120, 0, 15, 0, 14, 0, 1000, 0, 1);
      check(v[2] == 0 || v[3] == 0 || v[2] < v[3]);
      s.layers.add(v);
      if (layer.length() == 11) {
        Effects fx = new Effects();
        readEffects(layer, 8, fx);
        s.local.put(v, fx);
      }
    }
    readEffects(a, 2, s);
    check(t.equals(s.json()));
    return s;
  }

  static void readEffects(JSONArray a, int offset, Effects s) throws JSONException {
    JSONArray g = a.getJSONArray(offset), b = a.getJSONArray(offset + 1);
    check(b.length() <= 8);
    if (g.length() != 0) {
      int[] limits = new int[20];
      for (int i = 0; i < 20; i++) limits[i] = i % 2 == 0 ? -120 : 120;
      s.eq = row(g, limits);
    }
    for (int i = 0; i < b.length(); i++)
      s.bands.add(row(b.getJSONArray(i), 20, 20000, -120, 120, 10, 2000));
    s.motion = row(a.getJSONArray(offset + 2), 0, 1000, 0, 120000);
    check(s.motion[0] == 0 ? s.motion[1] == 0 : s.motion[1] >= 1000);
  }

  static final int[] widths = {3, 7, 7, 7, 4, 4};

  static String shareValue(String base, String code) {
    return base.isEmpty() ? code : base + "#s=" + code;
  }

  static boolean isPlayerLink(String base, String url) {
    return !base.isEmpty() && url.length() <= 4096
        && (url.startsWith(base + "#s=")
            || url.startsWith(base.substring(0, base.length() - 1) + "#s="));
  }

  // Markers 9 and A. Field order and defaults are part of the wire format.
  private static final int[] LAYER_BITS = {3, 7, 7, 7, 4, 4, 10, 1};
  private static final int[] DEFAULTS = {0, 50, 0, 0, 0, 7, 1000, 0};

  private static final class Bits {
    final StringBuilder digits = new StringBuilder();
    int position;

    void put(int value, int width) {
      check(value >= 0 && value < (1 << width));
      for (int i = width - 1; i >= 0; i--) digits.append((value >> i) & 1);
    }

    int take(int width) {
      check(position + width <= digits.length());
      int value = 0;
      while (width-- > 0) value = value * 2 + (digits.charAt(position++) - '0');
      return value;
    }
  }

  private void pack(StringBuilder out) {
    Bits bits = new Bits();
    bits.put(layers.size() - 1, 3);
    bits.put(eq.length == 0 ? 0 : 1, 1);
    bits.put(bands.size(), 4);
    bits.put(motion[0] == 0 ? 0 : 1, 1);
    for (int[] layer : layers) {
      int saved = 0;
      for (int i = 1; i <= 6; i++)
        if (layer[i] == DEFAULTS[i]) saved += LAYER_BITS[i];
      boolean sparse = saved > 6;
      bits.put(sparse ? 1 : 0, 1);
      for (int i = 0; i < 8; i++) {
        if (sparse && i > 0 && i < 7) {
          bits.put(layer[i] == DEFAULTS[i] ? 0 : 1, 1);
          if (layer[i] == DEFAULTS[i]) continue;
        }
        bits.put(layer[i], LAYER_BITS[i]);
      }
    }
    payload(bits, this);
    if (layered()) for (int[] l : layers) {
      Effects fx = local.get(l);
      boolean active = fx != null && fx.present();
      bits.put(active ? 1 : 0, 1);
      if (!active) continue;
      bits.put(fx.eq.length == 0 ? 0 : 1, 1);
      bits.put(fx.bands.size(), 4);
      bits.put(fx.motion[0] == 0 ? 0 : 1, 1);
      payload(bits, fx);
    }
    out.append(layered() ? 'A' : '9');
    while (bits.digits.length() % 5 != 0) bits.digits.append('0');
    while (bits.position < bits.digits.length()) out.append(BASE.charAt(bits.take(5)));
  }

  private static void payload(Bits bits, Effects fx) {
    int[] eq = fx.eq, motion = fx.motion;
    List<int[]> bands = fx.bands;
    if (eq.length > 0) {
      int nonzero = 0;
      for (int gain : eq) if (gain != 0) nonzero++;
      boolean sparse = nonzero <= 8;
      bits.put(sparse ? 1 : 0, 1);
      for (int gain : eq) {
        if (sparse) bits.put(gain == 0 ? 0 : 1, 1);
        if (!sparse || gain != 0) bits.put(gain + 120, 8);
      }
    }
    for (int[] band : bands) {
      bits.put(band[0], 15);
      bits.put(band[1] + 120, 8);
      bits.put(band[2], 11);
    }
    if (motion[0] != 0) {
      bits.put(motion[0], 10);
      bits.put(motion[1], 17);
    }
  }

  private static Sound unpack(String code) throws JSONException {
    boolean local = code.startsWith("A");
    check(code.length() <= (local ? 770 : 151));
    Bits bits = new Bits();
    for (int i = 1; i < code.length() - 1; i++) bits.put(BASE.indexOf(code.charAt(i)), 5);
    int count = bits.take(3) + 1, graphic = bits.take(1), bands = bits.take(4), pulse = bits.take(1);
    check(bands <= 8);
    Sound s = new Sound(0);
    s.layers.clear();
    for (int n = 0; n < count; n++) {
      boolean sparse = bits.take(1) != 0;
      int[] layer = DEFAULTS.clone();
      for (int i = 0; i < 8; i++) {
        if (sparse && i > 0 && i < 7 && bits.take(1) == 0) continue;
        layer[i] = bits.take(LAYER_BITS[i]);
      }
      s.layers.add(layer);
    }
    readPayload(bits, s, graphic, bands, pulse);
    if (local) for (int[] l : s.layers) if (bits.take(1) != 0) {
      Effects fx = new Effects();
      readPayload(bits, fx, bits.take(1), bits.take(4), bits.take(1));
      check(fx.present());
      s.local.put(l, fx);
    }
    return parse(s.json());
  }

  private static void readPayload(Bits bits, Effects s, int graphic, int bands, int pulse) {
    check(bands <= 8);
    if (graphic != 0) {
      boolean sparse = bits.take(1) != 0;
      s.eq = new int[10];
      for (int i = 0; i < 10; i++)
        if (!sparse || bits.take(1) != 0) s.eq[i] = bits.take(8) - 120;
    }
    for (int i = 0; i < bands; i++)
      s.bands.add(new int[] {bits.take(15), bits.take(8) - 120, bits.take(11)});
    if (pulse != 0) s.motion = new int[] {bits.take(10), bits.take(17)};
  }

  String code() {
    return format(false);
  }

  private String format(boolean legacy) {
    int[] l = layers.get(0);
    StringBuilder out = new StringBuilder();
    if (!layered() && layers.size() == 1
        && l[6] == 1000
        && l[7] == 0
        && eq.length == 0
        && bands.isEmpty()
        && motion[0] == 0) {
      long v = 1;
      for (int i = 0; i < 6; i++) v = (v << widths[i]) + l[i];
      for (int i = 30; i >= 0; i -= 5) out.append(BASE.charAt((int) (v >> i) & 31));
    } else if (legacy) {
      out.append('8');
      int buf = 0, n = 0;
      for (char c : json().toCharArray()) {
        buf = (buf << 8) | c;
        n += 8;
        while (n >= 5) out.append(BASE.charAt((buf >> (n -= 5)) & 31));
      }
      if (n > 0) out.append(BASE.charAt((buf << (5 - n)) & 31));
    } else pack(out);
    int sum = 0;
    for (int i = 0; i < out.length(); i++) sum += BASE.indexOf(out.charAt(i));
    return out.append(BASE.charAt((-sum) & 31)).toString().replaceAll("(.{4})(?=.)", "$1_");
  }

  static String groupEntry(String raw) {
    if (raw.length() > 4096 || "https".startsWith(raw) || !raw.matches("[A-Za-z0-9 _-]+"))
      return raw;
    String upper = raw.toUpperCase(Locale.ROOT);
    if (raw.contains(" ") || raw.contains("-")) return upper;
    String digits = upper.replace("_", "");
    if (digits.length() > 2048) return raw;
    return digits.replaceAll("(.{4})(?=.)", "$1_");
  }

  static Sound decode(String raw) throws JSONException {
    check(raw.length() <= 4096);
    if (raw.matches("https?://[^\\s?#]+#s=.+")) raw = raw.substring(raw.indexOf('#') + 3);
    check(raw.matches("[A-Za-z0-9 _-]+"));
    String t = raw.toUpperCase(Locale.ROOT).replaceAll("[ _-]", "");
    check(t.length() >= 3 && t.length() <= 2048);
    int sum = 0;
    for (char c : t.toCharArray()) {
      int v = BASE.indexOf(c);
      check(v >= 0);
      sum += v;
    }
    check(sum % 32 == 0);
    Sound s;
    if (t.startsWith("8")) {
      StringBuilder j = new StringBuilder();
      int buf = 0, n = 0;
      for (int i = 1; i < t.length() - 1; i++) {
        buf = (buf << 5) | BASE.indexOf(t.charAt(i));
        n += 5;
        if (n >= 8) j.append((char) ((buf >> (n -= 8)) & 255));
      }
      s = parse(j.toString());
      check(!s.layered());
    } else if (t.startsWith("9") || t.startsWith("A")) {
      s = unpack(t);
    } else {
      check(t.length() == 8);
      long v = 0;
      for (int i = 0; i < 7; i++) v = v * 32 + BASE.indexOf(t.charAt(i));
      s = new Sound(0);
      for (int i = 5; i >= 0; i--) {
        s.layers.get(0)[i] = (int) v & ((1 << widths[i]) - 1);
        v >>= widths[i];
      }
      s = parse(s.json());
    }
    check(t.equals(s.format(t.startsWith("8")).replace("_", "")));
    return s;
  }

  String match() {
    Map<String, int[]> options = new LinkedHashMap<>();
    presets.forEach((name, p) -> options.put(name, p.values()));
    return closest(values(), options);
  }

  int[] values() {
    ArrayList<Integer> a = new ArrayList<>();
    for (int x : eq.length == 0 ? new int[10] : eq) a.add(x);
    for (int x : motion) a.add(x);
    for (int[] b : bands) if (b[1] != 0) for (int x : b) a.add(x);
    // Keep layer positions independent of EQ length.
    while (a.size() < 36) a.add(0);
    for (int[] l : layers) if (l[7] == 0 && l[6] > 0) {
      for (int x : l) a.add(x);
      Effects fx = local.get(l);
      if (fx == null) continue;
      for (int x : fx.eq) if (x != 0) a.add(x);
      for (int[] b : fx.bands) if (b[1] != 0) for (int x : b) a.add(x);
      if (fx.motion[0] > 0) for (int x : fx.motion) a.add(x);
    }
    return a.stream().mapToInt(i -> i).toArray();
  }

  static String closest(int[] a, Map<String, int[]> options) {
    String best = "";
    int min = Integer.MAX_VALUE;
    for (String k : options.keySet()) {
      int[] b = options.get(k);
      int n = Math.abs(a.length - b.length);
      for (int i = 0; i < Math.min(a.length, b.length); i++) if (a[i] != b[i]) n++;
      if (n < min) {
        best = k;
        min = n;
      }
    }
    return min == 0
        ? best
        : "Custom · Closest to "
            + best
            + " · "
            + min
            + (min == 1 ? " setting differs" : " settings differ");
  }

  String describe() {
    StringJoiner names = new StringJoiner(" + ");
    for (int[] l : layers)
      if (l[7] == 0 && l[6] > 0)
        names.add(
            COLORS[l[0]]
                + (l[3] > 0 ? " with softer highs" : "")
                + (l[2] > 0 ? " with less bass" : "")
                + (local.containsKey(l) && local.get(l).equalized() ? " (EQ)" : "")
                + (local.containsKey(l) && local.get(l).motion[0] > 0 ? " (pulsing)" : ""));
    return names.length() == 0
        ? "All layers silent"
        : names + (equalized() ? " · mix EQ" : "") + (motion[0] > 0 ? " · gently pulsing" : "");
  }
}
