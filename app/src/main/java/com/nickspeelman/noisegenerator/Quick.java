package com.nickspeelman.noisegenerator;

import android.app.Activity;
import android.os.Bundle;

public class Quick extends Activity {
  static void install(Activity a) {
    android.content.pm.ShortcutManager manager =
        a.getSystemService(android.content.pm.ShortcutManager.class);
    if (manager == null) return;
    String key = Policy.prefs(a).getString("shortcut", null);
    if (key == null) {
      key = java.util.UUID.randomUUID().toString();
      Policy.prefs(a).edit().putString("shortcut", key).apply();
    }
    try {
      if (!manager.getDynamicShortcuts().isEmpty()) return;
      android.content.Intent intent =
          new android.content.Intent(a, Quick.class)
              .setAction(android.content.Intent.ACTION_VIEW)
              .putExtra("key", key);
      manager.setDynamicShortcuts(
          java.util.Collections.singletonList(
              new android.content.pm.ShortcutInfo.Builder(a, "sleep")
                  .setShortLabel(a.getString(R.string.quick))
                  .setIcon(android.graphics.drawable.Icon.createWithResource(a, R.mipmap.icon))
                  .setIntent(intent)
                  .build()));
    } catch (IllegalStateException unavailable) {
      /* Launcher inaccessible before unlock. */
    }
  }

  public void onCreate(Bundle b) {
    super.onCreate(b);
    String key = Policy.prefs(this).getString("shortcut", null);
    if (key != null && key.equals(getIntent().getStringExtra("key")))
      Playback.send(this, Playback.SLEEP);
    finish();
  }
}
