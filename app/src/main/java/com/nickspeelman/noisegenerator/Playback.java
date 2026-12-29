package com.nickspeelman.noisegenerator;

import android.app.*;
import android.content.*;
import android.media.*;
import android.media.session.*;
import android.os.*;
import java.util.*;

public class Playback extends Service {
  static final String PLAY = "play",
      STOP = "stop",
      PAUSE = "pause",
      TOGGLE = "toggle",
      SLEEP = "sleep";
  static final Deadline deadline = new Deadline();
  static Playback owner;
  static Sound sound;
  private static final String PREVIEW = "preview";
  static Sound previewSound;
  private static boolean wasPlaying, wasPaused;

  static void startPreview(Context context, Sound draft) {
    wasPlaying = playing;
    wasPaused = paused;
    previewSound = draft;
    send(context, PREVIEW);
  }

  static void endPreview() {
    if (previewSound == null) return;
    previewSound = null;
    if (owner == null || owner.stopping || !playing) return;
    if (wasPlaying) {
      owner.engine.set(sound);
      owner.publish();
    } else if (wasPaused) owner.pause(false, "");
    else owner.finishPlayback("", false);
  }

  static void updatePreview(Sound draft) {
    if (previewSound == null) return;
    previewSound = draft;
    if (owner != null && playing) owner.engine.set(draft);
  }

  static String title = "", reason = "", route = "";
  static volatile boolean playing, paused;
  static volatile int volume;
  static volatile int[] behavior;

  static void init(Context c) {
    if (sound != null) return;
    SharedPreferences p = Policy.prefs(c);
    try {
      sound = Sound.decode(p.getString("sound", "4P80_007Q"));
    } catch (Exception bad) {
      sound = new Sound(1);
    }
    volume = p.getInt("level", 24);
    behavior = Policy.get(c, false);
  }

  static void choose(Context c, Sound s, String label) {
    endPreview();
    sound = s.copy();
    title = label;
    Policy.prefs(c).edit().putString("sound", sound.code()).apply();
    if (owner != null && owner.session.isActive()) {
      owner.engine.set(sound);
      owner.publish();
    }
  }

  static long left() {
    return deadline.remaining(SystemClock.elapsedRealtime(), System.currentTimeMillis());
  }

  static void send(Context c, String action) {
    if (owner != null && !owner.stopping) {
      owner.command(action);
      return;
    }
    if (action.equals(STOP) || action.equals(PAUSE)) {
      if (action.equals(STOP)) deadline.clear();
      paused = false;
      return;
    }
    try {
      c.startForegroundService(new Intent(c, Playback.class).setAction(action));
    } catch (RuntimeException denied) {
      previewSound = null;
      reason = "Android blocked background playback. Open the player to try again.";
    }
  }

  static PendingIntent control(Context c, String action) {
    return PendingIntent.getForegroundService(
        c, 0, new Intent(c, Playback.class).setAction(action), PendingIntent.FLAG_IMMUTABLE);
  }

  final Handler main = new Handler(Looper.getMainLooper());
  final Engine engine = new Engine(48000);
  AudioManager audio;
  MediaSession session;
  AudioFocusRequest focus;
  PowerManager.WakeLock wake;
  Thread renderer;
  volatile boolean done, duck;
  volatile AudioTrack output;
  boolean resume, stopping;
  final Runnable shutdown =
      () -> {
        if (stopping) stopSelf();
      };
  final AudioAttributes attrs =
      new AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .build();
  final BroadcastReceiver unplug =
      new BroadcastReceiver() {
        public void onReceive(Context c, Intent i) {
          if (behavior[1] == 1 && (playing || resume)) {
            pause(false, "Audio output disconnected.");
          }
        }
      };
  final AudioDeviceCallback devices =
      new AudioDeviceCallback() {
        public void onAudioDevicesRemoved(AudioDeviceInfo[] removed) {
          if (behavior[1] == 0 || (!playing && !resume)) return;
          for (AudioDeviceInfo d : removed)
            if (d.isSink())
              switch (d.getType()) {
                case AudioDeviceInfo.TYPE_WIRED_HEADSET:
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
                case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
                case AudioDeviceInfo.TYPE_USB_DEVICE:
                case AudioDeviceInfo.TYPE_USB_HEADSET:
                case AudioDeviceInfo.TYPE_HEARING_AID:
                case AudioDeviceInfo.TYPE_BLE_HEADSET:
                case AudioDeviceInfo.TYPE_BLE_SPEAKER:
                  pause(false, "An audio device disconnected.");
                  return;
              }
        }
      };
  long wakeRenewal;

  void keepAwake() {
    long now = SystemClock.elapsedRealtime();
    if (!wake.isHeld() || now >= wakeRenewal) {
      wake.acquire(10 * 60 * 1000L);
      wakeRenewal = now + 5 * 60 * 1000L;
    }
  }

  final Runnable tick =
      new Runnable() {
        public void run() {
          if (done) return;
          if (left() <= 0) {
            finishPlayback("Timer ended.");
            return;
          }
          if (playing) keepAwake();
          AudioTrack t = output;
          if (playing && t != null) {
            AudioDeviceInfo d = t.getRoutedDevice();
            route = d == null ? "" : d.getProductName().toString();
          }
          main.postDelayed(this, 250);
        }
      };

  public void onCreate() {
    super.onCreate();
    init(this);
    owner = this;
    audio = getSystemService(AudioManager.class);
    wake =
        getSystemService(PowerManager.class)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, getPackageName() + ":audio");
    wake.setReferenceCounted(false);
    getSystemService(NotificationManager.class)
        .createNotificationChannel(
            new NotificationChannel("media", "Sound playback", NotificationManager.IMPORTANCE_LOW));
    session = new MediaSession(this, "generator");
    session.setCallback(
        new MediaSession.Callback() {
          public void onPlay() {
            command(PLAY);
          }

          public void onPause() {
            command(PAUSE);
          }

          public void onStop() {
            command(STOP);
          }
        });
    session.setPlaybackToLocal(attrs);
    IntentFilter f = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
    if (Build.VERSION.SDK_INT >= 33) registerReceiver(unplug, f, RECEIVER_NOT_EXPORTED);
    else registerReceiver(unplug, f);
    audio.registerAudioDeviceCallback(devices, main);
    main.post(tick);
  }

  public int onStartCommand(Intent i, int flags, int id) {
    if (i == null) {
      stopSelf();
      return START_NOT_STICKY;
    }
    main.removeCallbacks(shutdown);
    stopping = false;
    startForeground(1, notification());
    command(i.getAction());
    return START_NOT_STICKY;
  }

  void command(String action) {
    if (STOP.equals(action)) {
      finishPlayback("");
      return;
    }
    if (PAUSE.equals(action) || (TOGGLE.equals(action) && playing)) {
      pause(false, "");
      return;
    }
    if (PREVIEW.equals(action)) {
      // A delayed foreground-service start may arrive after the editor closed.
      if (previewSound == null) {
        if (!playing && !paused) finishPlayback("", false);
        return;
      }
      if (playing) {
        engine.set(previewSound);
        publish();
        return;
      }
    }
    if (SLEEP.equals(action)) choose(this, Sound.presets.get("Deep Sleep"), "Deep Sleep");
    if (playing) return;
    if (left() <= 0) {
      finishPlayback("Timer ended.");
      return;
    }
    startForeground(1, notification());
    resume = false;
    duck = false;
    if (!request()) {
      pause(false, "Audio focus unavailable.");
      return;
    }
    engine.set(previewSound != null ? previewSound : sound);
    reason = "";
    paused = false;
    playing = true;
    keepAwake();
    if (renderer == null) {
      renderer = new Thread(this::render, "PCM");
      renderer.start();
    }
    publish();
  }

  void abandon() {
    AudioFocusRequest old = focus;
    focus = null;
    if (old != null) audio.abandonAudioFocusRequest(old);
  }

  boolean request() {
    abandon();
    if (behavior[0] == 0) return true;
    AudioFocusRequest[] token = new AudioFocusRequest[1];
    focus =
        token[0] =
            new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(attrs)
                .setWillPauseWhenDucked(true)
                .setOnAudioFocusChangeListener(
                    change -> {
                      if (focus != token[0]) return;
                      if (change == AudioManager.AUDIOFOCUS_GAIN) {
                        duck = false;
                        if (resume && left() > 0) {
                          resume = false;
                          playing = true;
                          paused = false;
                          reason = "";
                          keepAwake();
                          publish();
                        }
                      } else if (change == AudioManager.AUDIOFOCUS_LOSS || behavior[0] == 3)
                        finishPlayback("Another app took audio focus.");
                      else if (behavior[0] == 1) duck = true;
                      else pause(true, "Paused for other audio.");
                    },
                    main)
                .build();
    return audio.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
  }

  void refresh() {
    if (playing && !request()) {
      pause(false, "Audio focus unavailable.");
      return;
    }
    if (!playing) {
      resume = false;
      abandon();
    }
    duck = false;
    publish();
  }

  void pause(boolean automatic, String why) {
    if (previewSound != null) {
      previewSound = null;
      engine.set(sound);
      automatic = automatic && wasPlaying;
    }
    resume = automatic;
    playing = false;
    paused = true;
    reason = why;
    route = "";
    duck = false;
    if (!automatic) abandon();
    if (wake.isHeld()) wake.release();
    publish();
    if (!automatic) stopForeground(STOP_FOREGROUND_DETACH);
  }

  void finishPlayback(String why) {
    finishPlayback(why, true);
  }

  void finishPlayback(String why, boolean clearTimer) {
    previewSound = null;
    playing = paused = resume = duck = false;
    reason = why;
    route = "";
    if (clearTimer) deadline.clear();
    abandon();
    if (wake.isHeld()) wake.release();
    stopping = true;
    session.setActive(false);
    stopForeground(STOP_FOREGROUND_REMOVE);
    getSystemService(NotificationManager.class).cancel(1);
    // Leave the renderer time to deliver the final 25 ms ramp.
    main.removeCallbacks(shutdown);
    main.postDelayed(shutdown, 150);
  }

  Notification notification() {
    int[] p = Policy.get(this, true);
    String label = previewSound == null && Policy.names(p) && !title.isEmpty() ? title : "Noise";
    session.setMetadata(
        new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, label).build());
    session.setPlaybackState(
        new PlaybackState.Builder()
            .setState(
                playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                PlaybackState.PLAYBACK_POSITION_UNKNOWN,
                playing ? 1 : 0)
            .setActions(
                PlaybackState.ACTION_PLAY
                    | PlaybackState.ACTION_PAUSE
                    | PlaybackState.ACTION_PLAY_PAUSE
                    | PlaybackState.ACTION_STOP)
            .build());
    return new Notification.Builder(this, "media")
        .setSmallIcon(R.drawable.mark)
        .setContentTitle(label)
        .setVisibility(p[3] == 0 ? Notification.VISIBILITY_SECRET : Notification.VISIBILITY_PUBLIC)
        .setLocalOnly(p[3] == 0)
        .setContentIntent(
            PendingIntent.getActivity(
                this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE))
        .addAction(
            android.R.drawable.ic_media_pause,
            playing ? "Pause" : "Play",
            control(this, playing ? PAUSE : PLAY))
        .addAction(android.R.drawable.ic_delete, "Stop", control(this, STOP))
        .setStyle(
            new Notification.MediaStyle()
                .setMediaSession(session.getSessionToken())
                .setShowActionsInCompactView(0, 1))
        .setOnlyAlertOnce(true)
        .setOngoing(playing)
        .build();
  }

  // Every notification is a MediaStyle notification with an active media session.
  @android.annotation.SuppressLint("NotificationPermission")
  void publish() {
    if (stopping) return;
    session.setActive(true);
    getSystemService(NotificationManager.class).notify(1, notification());
  }

  static volatile float[] spectrum;

  void render() {
    android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_AUDIO);
    float[] buffer = new float[960];
    double ramp = 0;
    try {
      while (!done) {
        if (!playing) {
          if (output != null) {
            for (int i = 0; i < 3; i++) {
              engine.render(buffer, 0, 0);
              output.write(buffer, 0, buffer.length, AudioTrack.WRITE_BLOCKING);
            }
            closeTrack();
          }
          SystemClock.sleep(20);
          continue;
        }
        if (output == null) {
          int min =
              AudioTrack.getMinBufferSize(
                  48000, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_FLOAT);
          output =
              new AudioTrack.Builder()
                  .setAudioAttributes(attrs)
                  .setAudioFormat(
                      new AudioFormat.Builder()
                          .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                          .setSampleRate(48000)
                          .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                          .build())
                  .setBufferSizeInBytes(Math.max(min * 2, 15360))
                  .build();
          output.play();
          ramp = 0;
          engine.gain = 0;
        }
        double remaining = left() / 1000.;
        ramp = Math.min(1, ramp + .01 / Math.max(.03, behavior[2]));
        double fade = Math.max(0, Math.min(1, remaining / Math.max(.05, behavior[3])));
        engine.render(buffer, .01 * volume * (duck ? .2 : 1) * Math.min(ramp, fade), 0);
        float[] view = spectrum;
        if (view != null) System.arraycopy(buffer, 0, view, 0, buffer.length);
        int offset = 0;
        while (offset < buffer.length && !done) {
          int written =
              output.write(buffer, offset, buffer.length - offset, AudioTrack.WRITE_BLOCKING);
          if (written <= 0) throw new IllegalStateException();
          offset += written;
        }
      }
    } catch (RuntimeException failure) {
      main.post(
          () -> {
            if (!done) finishPlayback("Audio output unavailable.");
          });
    } finally {
      closeTrack();
    }
  }

  void closeTrack() {
    AudioTrack t = output;
    output = null;
    if (t != null) {
      t.stop();
      t.release();
    }
  }

  public void onDestroy() {
    done = true;
    owner = null;
    previewSound = null;
    playing = paused = resume = false;
    route = "";
    abandon();
    if (wake.isHeld()) wake.release();
    audio.unregisterAudioDeviceCallback(devices);
    unregisterReceiver(unplug);
    main.removeCallbacksAndMessages(null);
    session.release();
    super.onDestroy();
  }

  public IBinder onBind(Intent i) {
    return null;
  }
}
