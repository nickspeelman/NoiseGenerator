package com.nickspeelman.noisegenerator;

import static org.junit.Assert.*;

import com.google.zxing.*;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.decoder.Decoder;
import java.io.*;
import java.time.*;
import java.util.*;
import org.json.*;
import org.junit.Test;

public class CoreTest {
  static List<Object> items(JSONArray array) throws Exception {
    List<Object> result = new ArrayList<>();
    for (int i = 0; i < array.length(); i++) result.add(array.get(i));
    return result;
  }

  @Test
  public void playerLinks() throws Exception {
    String base = "https://underscore.nickspeelman.com/";
    for (String root : List.of(base, "https://underscore.nickspeelman.com")) {
      String url = Sound.shareValue(root, "55G1_PWQW");
      assertTrue(Sound.isPlayerLink(base, url));
      assertEquals("55G1_PWQW", Sound.decode(url).code());
    }
    for (String root : List.of("http://underscore.nickspeelman.com/", base + "other",
        "https://underscore.nickspeelman.com.example/", "https://underscore.nickspeelman.com@evil.invalid/"))
      assertFalse(Sound.isPlayerLink(base, root + "#s=55G1_PWQW"));
    assertFalse(Sound.isPlayerLink(base, base + "#s=" + "0".repeat(4096)));
    assertThrows(Exception.class, () -> Sound.decode(base + "#s=55G1_PWQX"));
  }

  @Test
  public void codes() throws Exception {
    JSONObject vectors =
        new JSONObject(Library.read(getClass().getResourceAsStream("/sound-codes.json")));
    for (Object entry : items(vectors.getJSONArray("entry"))) {
      JSONObject x = (JSONObject) entry;
      assertEquals(x.getString("expected"), Sound.groupEntry(x.getString("input")));
    }
    for (Object entry : items(vectors.getJSONArray("valid"))) {
      JSONObject x = (JSONObject) entry;
      String code = x.getString("code");
      Sound s = Sound.decode(code);
      assertEquals(x.getJSONArray("recipe").toString(), s.json());
      assertEquals(code, s.code());
      if (x.has("legacy")) {
        String old = x.getString("legacy");
        assertEquals(s.json(), Sound.decode(old).json());
        assertEquals(code, Sound.decode("https://underscore.nickspeelman.com/#s=" + old).code());
      }
      assertEquals(code, Sound.shareValue("", code));
      String link = Sound.shareValue("https://example.invalid/player/", code);
      assertEquals("https://example.invalid/player/#s=" + code, link);
      assertEquals(s.json(), Sound.decode(link).json());
    }
    for (Object entry : items(vectors.getJSONArray("invalid")))
      assertThrows(Exception.class, () -> Sound.decode(((JSONObject) entry).getString("code")));
    for (Object entry : items(vectors.getJSONArray("normalization")))
      assertEquals(
          ((JSONObject) entry).getString("expected"),
          Sound.decode(((JSONObject) entry).getString("input")).code());
    Random random = new Random(89);
    for (int i = 0; i < 500; i++) {
      Sound s =
          new Sound(
              random.nextInt(7), random.nextInt(60), 60 + random.nextInt(61), random.nextInt(16));
      s.layers.get(0)[1] = random.nextInt(101);
      if (i % 2 == 0)
        s.bands.add(
            new int[] {
              20 + random.nextInt(19981), random.nextInt(241) - 120, 10 + random.nextInt(1991)
            });
      assertEquals(s.json(), Sound.decode(s.code()).json());
    }
    assertThrows(Exception.class, () -> Sound.decode(" ".repeat(4097)));
    assertThrows(Exception.class, () -> Sound.parse("[".repeat(500)));
    assertEquals("4680_0077", new Sound(0).code());
  }

  @Test
  public void policies() {
    for (boolean modern : new boolean[] {true, false}) {
      Map<String, int[]> presets = Policy.privacy(modern);
      presets.forEach((name, p) -> assertEquals(name, Sound.closest(p, presets)));
      int[] a = presets.get("Balanced"), b = a.clone();
      b[0] = 1;
      assertEquals(modern ? 1 : 0, a[1]);
      assertFalse(Policy.names(a));
      assertTrue(Policy.names(presets.get("Maximum ease")));
      assertTrue(Policy.reveals(a, b));
      assertFalse(Policy.reveals(b, a));
      assertTrue(Policy.describe(a).contains("excluded from cloud"));
      assertTrue(Sound.closest(b, presets).contains("1 setting differs"));
    }
    Policy.playback().forEach((key, v) -> assertEquals(key, Sound.closest(v, Policy.playback())));
    Sound pink = new Sound(1);
    pink.layers.add(new int[] {4, 50, 0, 0, 0, 7, 1000, 1});
    assertEquals("Pink", pink.match());
  }

  @Test
  public void currentSettingsAndInfo() {
    Map<String, int[]> playback = Policy.playback();
    playback.forEach(
        (name, a) -> {
          assertEquals(name, Policy.activePreset(a, playback));
          assertTrue(Policy.playbackSummary(a).contains(Policy.AUDIO[a[0]]));
          assertTrue(Policy.playbackSummary(a).contains(a[3] + " s timer fade"));
          assertTrue(Policy.playbackInfo(a).contains(Policy.audioHelp(a[0])));
          assertTrue(Policy.playbackInfo(a).contains("last " + a[3] + " seconds"));
          assertEquals(a[4] == 1, Policy.playbackSummary(a).contains("Dedicated mode"));
        });
    int[] custom = playback.get("Sleep").clone();
    custom[2]++;
    assertEquals("Custom", Policy.activePreset(custom, playback));
    assertTrue(Sound.closest(custom, playback).contains("Closest to Sleep"));
    custom[2]--;
    assertEquals("Sleep", Policy.activePreset(custom, playback));
    assertTrue(Policy.audioHelp(3).contains("clear the timer"));
    for (boolean modern : new boolean[] {true, false}) {
      Map<String, int[]> privacy = Policy.privacy(modern);
      privacy.forEach(
          (name, a) -> {
            assertEquals(name, Policy.activePreset(a, privacy));
            String summary = Policy.privacySummary(a);
            assertEquals(Policy.names(a), summary.contains("with names"));
            assertEquals(a[1] == 1, summary.contains("Transfer allowed"));
          });
      int[] customPrivacy = privacy.get("Maximum ease").clone();
      customPrivacy[3] = 1;
      assertEquals("Custom", Policy.activePreset(customPrivacy, privacy));
      assertTrue(Policy.privacySummary(customPrivacy).contains("without names"));
    }
  }

  @Test
  public void clocks() {
    Deadline d = new Deadline();
    d.after(1000, 8000);
    assertEquals(6000, d.remaining(3000, 1000000));
    d.extend(3100, 500);
    assertEquals(0, d.remaining(9500, 1));
    d.until(15000);
    assertEquals(5000, d.remaining(1, 10000));
    assertTrue(d.remaining(1, 15500) < 0);
    d.clear();
    assertEquals(Long.MAX_VALUE, d.remaining(1, 1));
    ZonedDateTime now = ZonedDateTime.parse("2026-04-12T22:00:00Z");
    assertEquals(now.plusHours(9).toInstant().toEpochMilli(), Deadline.next(now, 7, 0));
  }

  @Test
  public void library() throws Exception {
    List<Library.Item> original = new ArrayList<>();
    for (int i = 0; i < 20; i++) original.add(new Library.Item("A / 私 " + i, new Sound(3), true));
    String data = Library.encode(original, true);
    assertFalse(Library.encode(original, false).contains("私"));
    assertThrows(Exception.class, () -> Library.parse(data + " garbage"));
    assertThrows(
        Exception.class, () -> Library.parse(data.replace("\"format\":1", "\"format\":2")));
    List<String> parts = Library.parts(data);
    Collections.reverse(parts);
    Library.Assembly a = new Library.Assembly();
    a.add(parts.get(0));
    assertThrows(Exception.class, () -> a.add(Library.parts(data).get(0)));
    List<Library.Item> list = null;
    for (String p : parts) list = a.add(p);
    assertEquals(data, Library.encode(list, true));
    assertEquals(40, Library.merge(original, list, false).size());
    assertEquals(20, Library.merge(original, list, true).size());
  }

  @Test
  public void smoothBuffers() {
    Engine e = new Engine(48000);
    e.set(new Sound(1));
    float[] out = new float[960];
    for (int i = 0; i < 300; i++) {
      if (i % 11 == 0) e.set(new Sound(i % 7));
      e.render(out, i < 250 ? 1 : 0, 0);
      for (float x : out) assertTrue(Math.abs(x) <= 1);
    }
    assertEquals(0, e.gain, 0);
  }

  @Test
  public void browserParity() throws Exception {
    File input = new File("../build/interop.json");
    org.junit.Assume.assumeTrue("Run node tests/sound.mjs first", input.exists());
    JSONObject root;
    try (FileInputStream in = new FileInputStream(input)) {
      root = new JSONObject(Library.read(in));
    }
    JSONObject help = root.getJSONObject("labHelp");
    for (Iterator<String> keys = help.keys(); keys.hasNext(); ) {
      String key = keys.next();
      if (key.equals("graphicBands"))
        assertArrayEquals(LabHelp.GRAPHIC_BANDS, items(help.getJSONArray(key)).toArray());
      else
        assertEquals(help.getString(key), LabHelp.class.getDeclaredField(key.toUpperCase(Locale.ROOT)).get(null));
    }
    for (Object entry : items(root.getJSONArray("packed"))) {
      JSONObject x = (JSONObject) entry;
      String recipe = x.getJSONArray("recipe").toString(), code = x.getString("code");
      assertEquals(recipe, Sound.decode(code).json());
      Sound decoded = Sound.parse(recipe);
      assertEquals(code, decoded.code());
      assertEquals(recipe, decoded.copy().json());
      assertEquals(decoded.match(), decoded.copy().match());
      if (decoded.layered()) {
        String data = Library.encode(Collections.singletonList(
            new Library.Item("Layer test", decoded, false)), true);
        assertEquals(code, Library.parse(data).get(0).sound.code());
      }
    }
    for (Object obj : items(root.getJSONArray("expected"))) {
      JSONObject sample = (JSONObject) obj;
      JSONArray rows = sample.getJSONArray("rows");
      BitMatrix qr = new BitMatrix(rows.length());
      for (int i = 0; i < rows.length(); i++)
        for (int j = 0; j < rows.length(); j++)
          if (rows.getString(i).charAt(j) == '1') qr.set(j, i);
      assertEquals(sample.getString("text"), new Decoder().decode(qr).getText());
    }
    Library.Assembly transfer = new Library.Assembly();
    List<Library.Item> imported = null;
    for (Object part : items(root.getJSONArray("chunks"))) imported = transfer.add((String) part);
    assertEquals(Sound.presets.size(), imported.size());
    Sound changed = Sound.decode("55G1_PWQW");
    changed.layers.get(0)[5] = 6;
    assertEquals(changed.json(), Sound.decode(root.getString("code")).json());
    for (Object obj : items(root.getJSONArray("stats"))) {
      JSONObject stat = (JSONObject) obj;
      Engine.Mix m =
          new Engine.Mix(
              Sound.parse(stat.getJSONArray("sound").toString()), stat.getInt("rate"), 77);
      double power = 0, dc = 0, cross = 0, peak = 0, rightPower = 0;
      for (int i = 0; i < 32768; i++) {
        m.frame();
        power += m.left * m.left;
        dc += m.left;
        cross += m.left * m.right;
        peak = Math.max(peak, Math.abs(m.left));
        rightPower += m.right * m.right;
      }
      assertEquals(stat.getDouble("rms"), Math.sqrt(power / 32768), 1e-7);
      assertEquals(stat.getDouble("peak"), peak, 1e-7);
      assertEquals(stat.getDouble("dc"), dc / 32768, 1e-7);
      assertEquals(stat.getDouble("rightRms"), Math.sqrt(rightPower / 32768), 1e-7);
      if (stat.isNull("corr")) assertEquals(0, power * rightPower, 0);
      else assertEquals(stat.getDouble("corr"), cross / Math.sqrt(power * rightPower), 1e-7);
    }
  }
}
