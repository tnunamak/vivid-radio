import { RATE } from "../../kit/bodies.mjs";
import { room, voices } from "./timbre.mjs";

for (const [name, sing] of Object.entries(voices)) {
  const samples = sing();
  postMessage({ name, samples, rate: RATE }, [samples.buffer]);
}
const { air, echo } = room();
postMessage({ air, echo, rate: RATE }, [air.buffer, ...Object.values(echo).flat().map(a => a.buffer)]);
close();
