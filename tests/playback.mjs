// Process the actual worklet with a deterministic audio clock and a local message port.
import assert from "node:assert/strict";
import { pure } from "../web/sound.mjs";

let Processor;
const events = [];
globalThis.sampleRate = 48000;
globalThis.currentTime = 0;
globalThis.AudioWorkletProcessor = class {
  port = { postMessage: n => events.push(n) };
};
globalThis.registerProcessor = (_, implementation) => { Processor = implementation; };
await import("../web/worklet.mjs");
const player = new Processor();
const audio = [[new Float32Array(128), new Float32Array(128)]];
let serial = 0;
function send(run, end, sound) {
  player.port.onmessage({data: {sound, end, run, level: 0.25, fade: 1, ramp: 0.5, serial: ++serial}});
}
function advance(blocks) {
  for (let i = 0; i < blocks; i++) {
    player.process([], audio);
    globalThis.currentTime += 128 / sampleRate;
    assert.ok(audio[0][0].every(x => Math.abs(x) <= 0.25));
  }
}
send(true, 2, pure(2));
advance(80);
assert.ok(player.gain > 0 && player.gain < 0.15);
advance(270);
assert.equal(player.gain, 0.25);
advance(220);
assert.ok(player.gain < 0.15);
send(true, 4, pure(4));
advance(60);
assert.equal(player.gain, 0.25);
send(false, 4);
advance(30);
assert.equal(player.gain, 0);
assert.deepEqual(events, [3]);
send(true, 4, pure(1));
advance(900);
assert.equal(player.gain, 0);
assert.deepEqual(events, [3, 4]);
player.port.onmessage({data: {sound: pure(0), run: true, level: 1, fade: 1, ramp: 0.1, serial: ++serial}});
let power = 0;
for (let block = 0; block < 480; block++) {
  player.process([], audio);
  globalThis.currentTime += 128 / sampleRate;
  for (const channel of audio[0]) for (const x of channel) {
    assert.ok(Math.abs(x) <= 1);
    if (block >= 80) power += x * x;
  }
}
const rms = Math.sqrt(power / (400 * 256));
assert.ok(rms > 0.35 && rms < 0.45);
console.log("Full web volume RMS", rms);
send(false, 0);
for (let i = 0; i < 30; i++) player.process([], audio);
assert.ok(audio[0].every(channel => channel.every(x => x === 0)));
console.log("Worklet ramp, live edit, fade extension, pause and expiry passed.");
