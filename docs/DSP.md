# Generator revisions 1 and 2

Web playback applies a separate master curve after synthesis. For slider fraction v, gain is v + 2 × max(0, (v − 0.25)/0.75)². The default stays at 24%. At 100% the gain reaches 3. After ramps and fades, magnitudes up to 0.7 pass unchanged. Larger magnitudes m become 0.7 + 0.3 × tanh((m − 0.7)/0.3) with the original sign. This does not change recipes, Android levels or device volume.

Engine.java and web/engine.mjs define the reference behavior. Revision 2 adds optional processing before summation. Revision 1 retains the original signal path. The saved recipe omits the random seed. Character and settings travel, sample sequences vary.

## Sources

Each layer has two separate nonzero xorshift32 states (left 13, unsigned right 17, left 5), signed output divided by 2³¹. Brown is a leaky integrator with pole exp(−2π20/rate) fed at 0.073. Pink uses the seven-state Paul Kellet pinking approximation scaled by 0.32, with the fixed constants in Voice.next at all rates. Blue and violet are first differences of pink and white scaled by 1.9 and 0.7071. Midband power targets, in ascending brightness, are −6, −3, 0, +3 and +6 dB/octave. They are approximate, particularly near Nyquist and the brown stabilization pole.

Tone selects a linear sample blend between neighbors. Map brown, pink, white, blue, violet to 0…4, add (tone − 50)/50 and clamp to that interval. The continuous control encodes the lower neighbor and fraction. Green starts at pink and adds a 500 Hz peak, Q 0.75, +12 dB with gain compensation 0.54. Grey starts at white with a broad −10 dB peak at 3 kHz, Q 0.55, compensation 1.2. This rough sensitivity correction is independent of listening level and calibration.

## Signal path

1. Apply green or grey shaping where selected, then high-pass and low-pass second-order Butterworth sections (Q = √½, 12 dB/octave asymptote). Active indices 1…120 map to 20 × 2^((i−1)/12) Hz. Zero bypasses. Frequencies in every biquad cap at 0.46 times sample rate during render only.
2. For streams A and B and w = width/15, outputs are (A ± wB)/√(1+w²). Width zero produces mono, width 15 decorrelates the channels. Balance b multiplies left by min(1,(14−b)/7), right by min(1,b/7). Muted weight is zero. Other weights are level/1000 divided by max(1, root sum of squared unmuted weights).
3. In revision 2 only, process the weighted stereo contribution of each layer with its own graphic peaks, parametric peaks and pulse, in that order. Use the same coefficients and pulse formula as below with separate left and right filter states and an independent phase per layer. Omit the 0.25 gain and limiter at this stage. A layer without effects passes through unchanged. The level normalization in step 2 is independent of pulse phase.
4. Sum, apply ordered graphic peaks at 31.25 × 2^i Hz with Q 1.4, then parametric peaks. Standard digital peaking biquads use A = 10^(dB/40), ω = 2πf/rate and α = sin(ω)/(2Q). Normalize numerator [1+αA, −2cos(ω), 1−αA] and denominator [1+α/A, −2cos(ω), 1−α/A] by the first denominator coefficient.
5. Whole mix gain is 0.25 × (1 − depth/2000 × (1 − cos(2πt/period))) with t and period in milliseconds. Zero depth disables the envelope. Soft limit finite samples with x/√(1+x²) and silence nonfinite inputs. Master gain follows separately. New graphs crossfade for 40 ms and edits restart modulation phase. Silence and master ramps are independent of recipes.

Android outputs stereo float PCM at 48 kHz in 10 ms blocks. The browser uses the AudioContext rate. Playback volume does not measure physical loudness. Device processing, browser scheduling and transducers affect the result. See tests/sound.mjs and CoreTest for fixed-seed comparisons.
