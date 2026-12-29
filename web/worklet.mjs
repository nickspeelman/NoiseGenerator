import { Mix } from "./engine.mjs";

// Leave the quiet end unchanged. Round boosted peaks before the output clips.
function output(x) {
  const excess = Math.abs(x) - 0.7;
  if (excess <= 0) return x;
  return Math.sign(x) * (0.7 + 0.3 * Math.tanh(excess / 0.3));
}

class Noise extends AudioWorkletProcessor {
  constructor() {
    super();
    this.gain = 0;
    this.blend = 1;
    this.level = 0;
    this.port.onmessage = ({ data }) => {
      if (data.sound)
        this.pending = new Mix(
          data.sound,
          sampleRate,
          (Math.random() * 4294967296) | 0,
        );
      const extra = Math.max(0, (data.level - 0.25) / 0.75);
      this.level = data.level + 2 * extra * extra;
      this.end = data.end;
      this.fade = data.fade;
      if (data.run && !this.run) this.attack = 0;
      this.run = data.run;
      this.ramp = data.ramp;
      this.serial = data.serial;
    };
  }
  process(_, outputs) {
    const [l, r] = outputs[0];
    if (this.pending && this.blend >= 1) {
      this.old = this.mix;
      this.mix = this.pending;
      this.pending = null;
      this.blend = this.old ? 0 : 1;
    }
    if (!this.mix) return true;
    const remaining = this.end ? this.end - currentTime : Infinity;
    const target = this.run
      ? this.level *
        Math.max(0, Math.min(1, remaining / this.fade, this.attack))
      : 0;
    const speed = (40 * Math.max(1, this.level, this.gain)) / sampleRate;
    if (this.run)
      this.attack = Math.min(
        1,
        this.attack + l.length / (sampleRate * Math.max(0.03, this.ramp)),
      );
    for (let i = 0; i < l.length; i++) {
      this.mix.frame();
      let a = this.mix.left,
        b = this.mix.right;
      if (this.blend < 1) {
        this.old.frame();
        a = this.old.left + (a - this.old.left) * this.blend;
        b = this.old.right + (b - this.old.right) * this.blend;
        this.blend += 25 / sampleRate;
      }
      this.gain += Math.max(-speed, Math.min(speed, target - this.gain));
      l[i] = output(a * this.gain);
      r[i] = output(b * this.gain);
    }
    if (
      !this.gain &&
      (!this.run || remaining <= 0) &&
      this.sent !== this.serial
    ) {
      this.sent = this.serial;
      this.port.postMessage(this.sent);
    }
    return true;
  }
}
registerProcessor("noise", Noise);
