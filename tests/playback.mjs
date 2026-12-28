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
console.log("Worklet ramp, live edit, fade extension, pause and expiry passed.");
