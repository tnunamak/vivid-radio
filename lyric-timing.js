const fs = require("node:fs");
const path = require("node:path");
const { alignLines, normWords, recoverPersian } = require("./lyric-alignment");

const primary = "qwen3-asr-1.7b";
const fallback = "stt-quality";
const method = "window-v2";

function languageHint({tags,lyrics}) {
  const words = String(lyrics || "").replace(/\[[^\]]*\]/g,"");
  // Forcing a language on a bilingual take can translate the other singer.
  if (/\b(persian|farsi)\b/i.test(tags) && /\p{Script=Arabic}/u.test(words) &&
      !/[^\p{Script=Arabic}\P{L}]/u.test(words)) return "fa";
}

function plausible(text, seconds) {
  return typeof text==="string" && text.length<=Math.max(60,seconds*58) &&
    normWords(text).length<=Math.max(5,Math.ceil(seconds*7));
}

// Audio.cpp needs complete WAV headers. Each file is closed before upload.
// A cold or unavailable primary must not cost a second timeout on every clip.
function createTimer({run, gatewayBase, apiKey, send=fetch, now=Date.now}) {
  return async function transcribeTimings(file,duration,stats={},song={}) {
    if (!Number.isFinite(duration) || duration<=0 || duration>3600) throw Error("Invalid timing duration");
    const started=now(), deadline=started+60000, seconds=6;
    const hint=languageHint(song);
    const tmp=fs.mkdtempSync(file+".stt-");
    Object.assign(stats,{windows:Math.ceil(duration/seconds),failedWindows:0,seconds,
      primary,primaryWindows:0,fallbackWindows:0,rejectedWindows:0,language:hint||"auto"});
    let failures=0,cursor=0;
    const segments=[];
    async function worker() {
      while (cursor<stats.windows && now()<deadline) {
        const index=cursor++, start=index*seconds, end=Math.min(duration,start+seconds);
        const clip=path.join(tmp,index+".wav");
        try {
          await run("ffmpeg",["-y","-v","error","-ss",String(start),"-t",String(seconds),"-i",file,"-ac","1","-ar","16000",clip]);
          const wav=new Blob([fs.readFileSync(clip)],{type:"audio/wav"});
          for (const model of failures>=2 ? [fallback] : [primary,fallback]) {
            const left=deadline-now();
            if (left<=0) break;
            try {
              const form=new FormData();
              form.set("file",wav,"clip.wav");
              form.set("model",model);
              form.set("response_format","json");
              if (hint && model===primary) form.set("language",hint);
              const res=await send(gatewayBase+"/v1/audio/transcriptions",{
                method:"POST",headers:{Authorization:"Bearer "+apiKey},body:form,
                signal:AbortSignal.timeout(Math.min(15000,left)),
              });
              if (!res.ok) throw Error("Transcription unavailable");
              const {text}=await res.json();
              if (!plausible(text,end-start)) {
                stats.rejectedWindows++;
                throw Error("Implausible transcription");
              }
              if (model===primary) { stats.primaryWindows++; failures=0; }
              else stats.fallbackWindows++;
              if (text.trim()) segments[index]={start,end,text};
              break;
            } catch {
              if (model===primary) failures++;
            }
          }
        } catch {
          // A bad clip leaves a hole. Later audio still has its original time.
        }
      }
    }
    try {
      await Promise.all([worker(),worker()]);
      return segments.filter(Boolean);
    } finally {
      stats.elapsedMs=now()-started;
      stats.failedWindows=stats.windows-stats.primaryWindows-stats.fallbackWindows;
      fs.rmSync(tmp,{recursive:true,force:true});
    }
  };
}

// Never trade an existing lyric for a speculative repair. New lines must fit
// between their nearest original anchors, including across repeated choruses.
function repair(lines, candidate) {
  if (!lines?.length) return candidate;
  if (lines.length!==candidate.length || lines.some((line,i)=>line.text!==candidate[i].text)) return lines;
  let upper=Infinity;
  const result=lines.slice();
  for (let i=lines.length-1;i>=0;i--) {
    if (lines[i].measured) upper=lines[i].start;
    else if (candidate[i].measured && candidate[i].end<=upper) result[i]=candidate[i];
  }
  let lower=0;
  for (let i=0;i<lines.length;i++) {
    if (lines[i].measured) lower=lines[i].end;
    else if (result[i].measured && result[i].start<lower) result[i]=lines[i];
  }
  return result;
}

function timingFor(song,segments) {
  const lines=alignLines(song.lyrics,segments,true);
  return languageHint(song)==="fa" ? recoverPersian(lines,segments) : lines;
}
module.exports={createTimer,languageHint,plausible,repair,timingFor,method};
