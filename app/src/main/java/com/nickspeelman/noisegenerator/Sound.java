package com.nickspeelman.noisegenerator;

import java.util.*;
import org.json.*;

final class Sound {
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

  List<int[]> layers = new ArrayList<>(), bands = new ArrayList<>();
  int[] eq = {}, motion = {0, 0};

  Sound(int c) {
    this(c, 0, 0, 0);
  }

  Sound(int c, int hi, int lo, int w) {
    layers.add(new int[] {c, 50, hi, lo, w, 7, 1000, 0});
  }

  Sound copy() {
    Sound s = new Sound(0);
    s.layers.clear();
    for (int[] a : layers) s.layers.add(a.clone());
    for (int[] a : bands) s.bands.add(a.clone());
    s.eq = eq.clone();
    s.motion = motion.clone();
    return s;
  }

  String json() {
    return ("[1,"
            + Arrays.deepToString(layers.toArray())
            + ","
            + Arrays.toString(eq)
            + ","
            + Arrays.deepToString(bands.toArray())
            + ","
            + Arrays.toString(motion)
            + "]")
        .replace(" ", "");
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
    check(t.length() < 1280 && t.matches("[0-9,\\[\\]-]+"));
    int depth = 0;
    for (char c : t.toCharArray()) {
      if (c == '[') check(++depth <= 3);
      if (c == ']') check(--depth >= 0);
    }
    JSONArray a = new JSONArray(t),
        l = a.getJSONArray(1),
        g = a.getJSONArray(2),
        b = a.getJSONArray(3);
    check(l.length() > 0 && l.length() <= 8 && b.length() <= 8);
    Sound s = new Sound(0);
    s.layers.clear();
    for (int i = 0; i < l.length(); i++) {
      int[] v = row(l.getJSONArray(i), 0, 6, 0, 100, 0, 120, 0, 120, 0, 15, 0, 14, 0, 1000, 0, 1);
      check(v[2] == 0 || v[3] == 0 || v[2] < v[3]);
      s.layers.add(v);
    }
    if (g.length() != 0) {
      int[] limits = new int[20];
      for (int i = 0; i < 20; i++) limits[i] = i % 2 == 0 ? -120 : 120;
      s.eq = row(g, limits);
    }
    for (int i = 0; i < b.length(); i++)
      s.bands.add(row(b.getJSONArray(i), 20, 20000, -120, 120, 10, 2000));
    s.motion = row(a.getJSONArray(4), 0, 1000, 0, 120000);
    check(s.motion[0] == 0 ? s.motion[1] == 0 : s.motion[1] >= 1000);
    check(t.equals(s.json()));
    return s;
  }

  static final int[] widths = {3, 7, 7, 7, 4, 4};

  static String shareValue(String base, String code) {
    return base.isEmpty() ? code : base + "#s=" + code;
  }

  String code() {
    int[] l = layers.get(0);
    StringBuilder out = new StringBuilder();
    if (layers.size() == 1
        && l[6] == 1000
        && l[7] == 0
        && eq.length == 0
        && bands.isEmpty()
        && motion[0] == 0) {
      long v = 1;
      for (int i = 0; i < 6; i++) v = (v << widths[i]) + l[i];
      for (int i = 30; i >= 0; i -= 5) out.append(BASE.charAt((int) (v >> i) & 31));
    } else {
      out.append('8');
      int buf = 0, n = 0;
      for (char c : json().toCharArray()) {
        buf = (buf << 8) | c;
        n += 8;
        while (n >= 5) out.append(BASE.charAt((buf >> (n -= 5)) & 31));
      }
      if (n > 0) out.append(BASE.charAt((buf << (5 - n)) & 31));
    }
    int sum = 0;
    for (int i = 0; i < out.length(); i++) sum += BASE.indexOf(out.charAt(i));
    return out.append(BASE.charAt((-sum) & 31)).toString().replaceAll("(.{4})(?=.)", "$1_");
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
    check(t.equals(s.code().replace("_", "")));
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
    for (int[] l : layers) if (l[7] == 0 && l[6] > 0) for (int x : l) a.add(x);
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
                + (l[2] > 0 ? " with less bass" : ""));
    return names.length() == 0
        ? "All layers silent"
        : names + (motion[0] > 0 ? " · gently pulsing" : "");
  }
}
