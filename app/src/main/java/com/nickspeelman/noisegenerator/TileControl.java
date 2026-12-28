package com.nickspeelman.noisegenerator;

import android.service.quicksettings.*;

public class TileControl extends TileService {
  public void onClick() {
    Playback.send(this, Playback.TOGGLE);
  }

  public void onStartListening() {
    Tile t = getQsTile();
    if (t != null) {
      t.setLabel("Play / pause · " + getString(R.string.app_name));
      t.updateTile();
    }
  }
}
