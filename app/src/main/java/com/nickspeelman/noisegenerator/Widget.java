package com.nickspeelman.noisegenerator;

import android.appwidget.*;
import android.content.Context;
import android.widget.RemoteViews;

public class Widget extends AppWidgetProvider {
  public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.widget);
    r.setOnClickPendingIntent(R.id.toggle, Playback.control(c, Playback.TOGGLE));
    r.setOnClickPendingIntent(R.id.sleep, Playback.control(c, Playback.SLEEP));
    r.setOnClickPendingIntent(R.id.stop, Playback.control(c, Playback.STOP));
    m.updateAppWidget(ids, r);
  }
}
