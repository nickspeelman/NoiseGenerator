package com.nickspeelman.noisegenerator;

// Keep the descriptions in sync with web/lab-help.mjs.
final class LabHelp {
  private LabHelp() {}

  static final String LAB =
      "Start with white noise. For a softer sound, choose Pink under Layer color, then lower "
          + "Low-pass from its highest setting to reduce hiss."
          + "\n\n"
          + "Preview sound lets you hear edits as you make them. Stop preview returns to the "
          + "player. Save as new keeps a copy. Use sound applies the mix and keeps your timer. "
          + "Start over returns to one white layer.";
  static final String LAYERS =
      "Layers play together. For example, a quiet white layer can add hiss over a deeper "
          + "brown layer. Each layer has its own color, filters and stereo controls. Open Layer effects to adjust EQ and slow pulse for just that layer. Whole mix applies them to all layers together."
          + "\n\n"
          + "Mute keeps a layer’s settings. Remove layer discards them from this mix.";

  static final String COLOR =
      "Brown has the most low rumble. Pink sounds warmer than White, which has equal power "
          + "per hertz. Blue emphasizes highs, and Violet puts even more weight on the highest "
          + "frequencies."
          + "\n\n"
          + "Green emphasizes the middle around 500 Hz. Grey softens frequencies near 3 kHz."
          + "\n\n"
          + "Choosing a color resets Fine tone to 50 and keeps the layer’s other settings.";

  static final String LEVEL =
      "Sets this layer’s contribution to the mix. Try lowering it to let another layer come "
          + "through. At 0% the layer is silent but its settings stay in the sound."
          + "\n\n"
          + "The mixer scales strong layers together, so two layers at 100% do not double the "
          + "volume. App volume controls the whole mix.";

  static final String CONTINUOUS =
      "Move left for a deeper sound or right for a brighter one. The five stops are Brown "
          + "(0), Pink (50), White (100), Blue (150) and Violet (200). Between stops you hear a "
          + "blend."
          + "\n\n"
          + "Moving this slider replaces Green or Grey with a blend on this scale. Use Fine tone "
          + "to keep their special shaping.";

  static final String FINE =
      "50 is the selected color’s starting tone. Lower values blend toward the next deeper "
          + "color. Higher values blend toward the next brighter one. For example, Pink at 75 is "
          + "halfway toward White."
          + "\n\n"
          + "Green and Grey keep their special shaping. The range stops at Brown and Violet.";

  static final String HIGH =
      "Reduces frequencies below the cutoff on this layer. Raise it to trim low rumble. For "
          + "a small change, start near the low end. Higher settings can leave only a thin hiss."
          + "\n\n"
          + "Off lets the lows through. If both filters are on, keep High-pass below Low-pass.";

  static final String LOW =
      "Reduces frequencies above the cutoff on this layer. To soften hiss, start at the high "
          + "end and move down gradually. A very low cutoff can make the layer hard to hear."
          + "\n\n"
          + "Off lets the highs through. If both filters are on, keep Low-pass above High-pass.";

  static final String WIDTH =
      "Mono sends the same noise to both channels before balance is applied. Increase width "
          + "to make the left and right sides sound less alike. The difference is easier to hear "
          + "on headphones or separated speakers and may disappear on a mono speaker.";

  static final String BALANCE =
      "Center gives both sides equal weight. Moving left turns down the right channel and "
          + "vice versa. At either end only one side of this layer remains. Other layers keep "
          + "their own balance.";

  static final String ADD =
      "Each new layer starts with Pink. You can choose any of the seven colors without changing "
          + "the other layers. Adjust its level or mute it to hear what it adds to the mix. "
          + "You can combine up to eight layers.";

  static final String GRAPHIC =
      "Ten sliders adjust fixed ranges across the whole mix. The first controls deep bass, "
          + "the last controls high hiss. Try a small cut before a boost."
          + "\n\n"
          + "0 dB leaves a range unchanged. Removing graphic EQ discards all ten gains.";

  static final String PARAMETRIC =
      "Choose the center frequency, how much to boost or cut it, and how wide the change "
          + "should be. For example, to soften a narrow ringing sound, try a small negative gain "
          + "and increase Q."
          + "\n\n"
          + "Each new band starts at 1,000 Hz, 0 dB and Q 1. You can add up to eight bands. "
          + "Removing one discards its settings.";

  static final String FREQUENCY =
      "Sets the center of this band in hertz (Hz). Lower numbers target rumble, higher "
          + "numbers target hiss. With Gain at 0 dB, moving Frequency makes no audible change. Try "
          + "a small cut first.";

  static final String GAIN =
      "Sets how much this band changes the whole mix. Negative decibels (dB) reduce the "
          + "range around Frequency. Positive values boost it. At 0 dB the band has no effect, but "
          + "its frequency and Q are kept.";

  static final String Q =
      "Q controls the width of this band. A low Q changes a broad range. A high Q targets a "
          + "narrower range around the center frequency. Try Q 1 for broad shaping or Q 5 for a "
          + "more focused cut. Gain must be above or below 0 dB to hear the difference.";

  static final String DEPTH =
      "Sets how far the whole mix dips before rising again. At 10% the dip is slight. At 50% "
          + "the signal falls to half its starting amplitude. At 100% it briefly reaches silence. "
          + "The pulse never raises the mix above its starting level.";

  static final String PERIOD =
      "The time for one complete dip and return, in milliseconds. At 8,000 ms the mix takes "
          + "four seconds to fade down and four to come back up. Increase the period for a slower "
          + "pulse. This does not set a stop timer.";

  static final String[] GRAPHIC_BANDS = {
    "Deep rumble. Small speakers may reproduce very little this low. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "Low bass. Reduce this range if the bottom of the mix feels too heavy. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "Upper bass. A small boost can add warmth. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "Low mids. A small cut can make a thick mix less muffled. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "Middle frequencies. This is also where Green adds emphasis. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "Midrange. A small cut can soften a nasal quality. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "Upper mids. Reduce this range to soften a forward sound. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "Lower treble. A small cut can soften sharp edges. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "High treble. Reduce this range to soften hiss. This slider affects the whole mix. Move below 0 dB to cut or above it to boost.",
    "Very high treble. Changes may be hard to hear on some devices. This slider affects the whole mix. Move below 0 dB to cut or above it to boost."
  };
}
