"use strict";
const exec = require("node:util").promisify(require("node:child_process").execFile);
const normalizer = "loudnorm=I=-14:TP=-1.5:LRA=11";

// Keep the same gain throughout a song if we can get within 3 LU of
// the station target without pushing the measured true peak above -1.5.
function chooseGain({input_i, input_tp}) {
  const loudness = parseFloat(input_i), peak = parseFloat(input_tp);
  if (!Number.isFinite(loudness) || !Number.isFinite(peak)) return null;
  const gain = Math.min(-14 - loudness, -1.5 - peak);
  if (gain > 12 || loudness + gain < -17) return null;
  return Math.floor(gain * 100) / 100;
}

async function masterAudio(file, output, fade) {
  const args = ["-y","-nostats","-i",file,"-af"];
  const prefix = fade ? fade + "," : "";
  let gain = null;
  try {
    const {stderr} = await exec("ffmpeg", [...args, prefix + normalizer + ":print_format=json",
      "-f","null","-"], {timeout:30000});
    gain = chooseGain(JSON.parse(stderr.slice(stderr.lastIndexOf("{"),stderr.lastIndexOf("}") + 1)));
  } catch { /* Older ffmpeg builds can still use the original single pass. */ }
  const filter = gain === null ? normalizer : "volume=" + gain + "dB";
  await exec("ffmpeg", [...args, prefix + filter,"-codec:a","libmp3lame","-b:a","256k",output]);
  return gain === null ? {mode:"dynamic"} : {mode:"fixed", gainDb:gain};
}
module.exports = {chooseGain, masterAudio};
