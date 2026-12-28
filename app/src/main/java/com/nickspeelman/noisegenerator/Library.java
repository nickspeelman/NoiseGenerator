package com.nickspeelman.noisegenerator;

import android.content.Context;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.CRC32;
import org.json.*;

final class Library {
  static final int LIMIT = 4194304;

  static final class Item {
    final String name;
    final Sound sound;
    final boolean pinned;

    Item(String name, Sound sound, boolean pinned) {
      Sound.check(!name.trim().isEmpty() && name.length() <= 160);
      this.name = name;
      this.sound = sound;
      this.pinned = pinned;
    }
  }

  static File file(Context c) {
    return new File(c.getFilesDir(), "library.json");
  }

  static String encode(List<Item> items, boolean names) throws JSONException {
    JSONArray list = new JSONArray();
    for (Item i : items) {
      JSONObject o =
          new JSONObject().put("recipe", new JSONArray(i.sound.json())).put("pinned", i.pinned);
      if (names) o.put("name", i.name);
      list.put(o);
    }
    return new JSONObject().put("format", 1).put("names", names).put("sounds", list).toString();
  }

  static String read(InputStream in) throws IOException {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    byte[] b = new byte[8192];
    int n;
    while ((n = in.read(b)) != -1) {
      Sound.check(out.size() + n <= LIMIT);
      out.write(b, 0, n);
    }
    byte[] bytes = out.toByteArray();
    String text = new String(bytes, StandardCharsets.UTF_8);
    Sound.check(Arrays.equals(bytes, text.getBytes(StandardCharsets.UTF_8)));
    return text;
  }

  static List<Item> parse(String text) throws JSONException {
    Sound.check(text.length() <= LIMIT);
    int depth = 0;
    boolean quoted = false;
    for (int i = 0; i < text.length(); i++) {
      char c = text.charAt(i);
      if (quoted && c == '\\') {
        i++;
        continue;
      }
      if (c == '"') quoted = !quoted;
      if (!quoted) {
        if (c == '[' || c == '{') Sound.check(++depth <= 8);
        if (c == ']' || c == '}') Sound.check(--depth >= 0);
        Sound.check(c != '\'' && c != '/' && c != '#');
      }
    }
    Sound.check(depth == 0 && !quoted);
    JSONTokener reader = new JSONTokener(text);
    JSONObject root = (JSONObject) reader.nextValue();
    Sound.check(reader.nextClean() == 0 && Integer.valueOf(1).equals(root.get("format")));
    boolean names = (Boolean) root.get("names");
    JSONArray a = root.getJSONArray("sounds");
    Sound.check(a.length() <= 10000);
    List<Item> out = new ArrayList<>();
    for (int i = 0; i < a.length(); i++) {
      JSONObject o = a.getJSONObject(i);
      out.add(
          new Item(
              names ? (String) o.get("name") : "Sound " + (i + 1),
              Sound.parse(o.getJSONArray("recipe").toString()),
              (Boolean) o.get("pinned")));
    }
    return out;
  }

  static List<Item> merge(List<Item> before, List<Item> incoming, boolean skip) {
    List<Item> out = new ArrayList<>(before);
    Set<String> used = new HashSet<>();
    for (Item i : before) used.add(i.name);
    for (Item i : incoming) {
      String name = i.name;
      int n = 2;
      if (skip && used.contains(name)) continue;
      while (!used.add(name))
        name = i.name.substring(0, Math.min(145, i.name.length())) + " (" + (n++) + ")";
      out.add(new Item(name, i.sound, i.pinned));
    }
    return out;
  }

  static synchronized List<Item> load(Context c) throws Exception {
    AtomicFile f = new AtomicFile(file(c));
    try (InputStream in = f.openRead()) {
      return parse(read(in));
    } catch (FileNotFoundException e) {
      if (file(c).exists()) throw e;
      return new ArrayList<>();
    }
  }

  static synchronized void save(Context c, List<Item> list) throws Exception {
    String text = encode(list, true);
    byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
    Sound.check(bytes.length <= LIMIT && list.size() <= 10000);
    AtomicFile f = new AtomicFile(file(c));
    FileOutputStream out = f.startWrite();
    try {
      out.write(bytes);
      out.getFD().sync();
      f.finishWrite(out);
    } catch (Exception e) {
      f.failWrite(out);
      throw e;
    }
  }

  static String crc(byte[] data) {
    CRC32 c = new CRC32();
    c.update(data);
    return Long.toHexString(c.getValue());
  }

  static List<String> parts(String json) {
    byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
    Sound.check(bytes.length <= 28800);
    String data = Base64.getEncoder().encodeToString(bytes), id = UUID.randomUUID().toString();
    int n = (data.length() + 599) / 600;
    List<String> out = new ArrayList<>();
    for (int i = 0; i < n; i++)
      out.add(
          "NG1:"
              + id
              + ":"
              + n
              + ":"
              + (i + 1)
              + ":"
              + crc(bytes)
              + ":"
              + data.substring(i * 600, Math.min(data.length(), (i + 1) * 600)));
    return out;
  }

  static final class Assembly {
    String key;
    int total;
    Map<Integer, String> parts = new TreeMap<>();

    List<Item> add(String raw) throws Exception {
      String[] p = raw.split(":", -1);
      Sound.check(
          p.length == 6
              && p[0].equals("NG1")
              && p[1].matches("[a-f0-9-]{36}")
              && p[4].matches("[a-f0-9]{1,8}")
              && p[5].matches("[A-Za-z0-9+/=]{1,600}"));
      int n = Integer.parseInt(p[2]), i = Integer.parseInt(p[3]);
      String k = p[1] + ":" + n + ":" + p[4];
      Sound.check(n > 0 && n <= 64 && i > 0 && i <= n && (key == null || key.equals(k)));
      key = k;
      total = n;
      Sound.check(!parts.containsKey(i) || parts.get(i).equals(p[5]));
      parts.put(i, p[5]);
      if (parts.size() < n) return null;
      byte[] bytes = Base64.getDecoder().decode(String.join("", parts.values()));
      Sound.check(crc(bytes).equals(p[4]));
      return parse(read(new ByteArrayInputStream(bytes)));
    }
  }
}
