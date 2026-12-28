package com.nickspeelman.noisegenerator;

import android.content.*;
import android.os.Build;
import java.util.*;

final class Policy {
  // Focus (mix, duck, pause, stop), route pause, ramp, fade, dedicated, launch.
  static Map<String, int[]> playback() {
    Map<String, int[]> m = new LinkedHashMap<>();
    m.put("Everyday", new int[] {0, 1, 1, 10, 0, 0});
    m.put("Sleep", new int[] {2, 1, 5, 30, 0, 0});
    m.put("Focus", new int[] {1, 1, 1, 5, 0, 0});
    m.put("Dedicated noise machine", new int[] {0, 1, 2, 15, 1, 0});
    return m;
  }

  // Cloud, transfer, names, visibility (limited, generic, full), recents.
  static Map<String, int[]> privacy(boolean modern) {
    Map<String, int[]> m = new LinkedHashMap<>();
    m.put("Balanced", new int[] {0, modern ? 1 : 0, 0, 1, 1});
    m.put("Maximum ease", new int[] {1, 1, 1, 2, 1});
    m.put("Maximum privacy", new int[] {0, 0, 0, 0, 0});
    return m;
  }

  static final String[] AUDIO = {"Mix alongside", "Lower this sound", "Pause and resume", "Stop"};
  static final String[] VISIBILITY = {"Limited", "Generic", "Full"};

  static String activePreset(int[] values, Map<String, int[]> options) {
    for (Map.Entry<String, int[]> item : options.entrySet())
      if (Arrays.equals(values, item.getValue())) return item.getKey();
    return "Custom";
  }

  static String playbackSummary(int[] a) {
    return "Other audio · " + AUDIO[a[0]] + "\n"
        + (a[1] == 1 ? "Pause on disconnect" : "Speaker fallback possible")
        + "\n"
        + a[2]
        + " s ramp in · "
        + a[3]
        + " s timer fade"
        + (a[4] == 0
            ? ""
            : "\nDedicated mode · " + (a[5] == 1 ? "Play on launch" : "Start silent"));
  }

  static String audioHelp(int mode) {
    switch (mode) {
      case 0:
        return "This sound can play alongside other apps without asking for audio focus. Android"
                   + " can still interrupt it.";
      case 1:
        return "During a temporary interruption, lower this sound to 20% of its usual level."
                   + " Restore it when audio focus returns.";
      case 2:
        return "Pause for a temporary interruption and resume when audio focus returns. An explicit"
                   + " pause or stop prevents automatic resume.";
      default:
        return "Stop playback and clear the timer when another app takes audio focus, even"
                   + " briefly.";
    }
  }

  static String playbackInfo(int[] a) {
    return audioHelp(a[0])
        + (a[0] == 0
            ? ""
            : " Requesting audio focus may interrupt other apps. Losing it permanently stops"
                  + " playback.")
        + "\n\n"
        + (a[1] == 1 ? "Pause if headphones disconnect." : "Audio may switch to the speaker.")
        + " Raise the sound over "
        + a[2]
        + (a[2] == 1 ? " second" : " seconds")
        + " after starting or resuming. Fade out over the last "
        + a[3]
        + " seconds of a timer. This preset sets no timer."
        + "\n\n"
        + (a[4] == 0
            ? "Keep the standard player."
            : "Show larger controls and hide the tray. Use Exit dedicated mode to return to the"
                  + " standard player.")
        + (a[4] == 1 && a[5] == 1
            ? " Opening from the launcher can start playback."
            : " Opening the app does not start playback.");
  }

  static boolean modern() {
    return Build.VERSION.SDK_INT >= 28;
  }

  static SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("local", 0);
  }

  static int[] get(Context c, boolean privacy) {
    Map<String, int[]> options = privacy ? privacy(modern()) : playback();
    int[] a = options.values().iterator().next();
    for (int i = 0; i < a.length; i++) a[i] = prefs(c).getInt((privacy ? "p" : "b") + i, a[i]);
    if (privacy && !modern()) a[1] = a[0];
    if (!privacy && a[4] == 0) a[5] = 0;
    return a;
  }

  static void put(Context c, boolean privacy, int[] a) {
    SharedPreferences.Editor e = prefs(c).edit();
    for (int i = 0; i < a.length; i++) e.putInt((privacy ? "p" : "b") + i, a[i]);
    e.apply();
  }

  static boolean reveals(int[] old, int[] next) {
    for (int i = 0; i < old.length; i++) if (next[i] > old[i]) return true;
    return false;
  }

  static boolean names(int[] p) {
    return p[2] == 1 && p[3] == 2;
  }

  static String privacySummary(int[] p) {
    return "Cloud backup "
        + (p[0] == 1 ? "allowed" : "off")
        + " · Transfer "
        + (p[1] == 1 ? "allowed" : "off")
        + "\nMedia "
        + VISIBILITY[p[3]].toLowerCase(Locale.ROOT)
        + (names(p) ? " with names" : " without names")
        + "\nRecent Apps preview "
        + (p[4] == 1 ? "allowed" : "hidden where supported");
  }

  static String describe(int[] p) {
    return "Sounds are made here. Saved sounds and names are "
        + (p[0] == 1 ? "eligible for" : "excluded from")
        + " cloud backup and "
        + (p[1] == 1 ? "eligible for" : "excluded from")
        + " phone transfer. "
        + (names(p) ? "Media can show names. " : "Media uses a generic label. ")
        + (p[3] == 0 ? "Limited visibility requested. " : "")
        + (p[4] == 0 ? "Previews hidden where supported." : "Recent Apps may show previews.");
  }
}
