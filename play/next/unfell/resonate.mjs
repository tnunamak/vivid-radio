import { instruments, wave } from "./sound.mjs";

for (const name of instruments) {
  const samples = wave(name);
  postMessage([name, samples], [samples.buffer]);
}
close();
