import {createHash} from "node:crypto"
import {createReadStream} from "node:fs"
import {readFile,writeFile} from "node:fs/promises"
import {dirname,join,resolve} from "node:path"
import {pathToFileURL} from "node:url"
import recordingScore from "../../recording-score.js"
import {analyze,attachPulse} from "../../runtime/world/core/score.mjs"

import {fromTimes} from "../../runtime/world/core/pulse.mjs"

const {decode}=recordingScore
const RATE=22050
const usage="Usage: npm run world:score -- AUDIO [--pulse PULSE.json | --pulse-from RESULT.json [--force]] [--click OUT.wav] [--ticks beats|low|mid] [--json]"
const names=["level","air","change","spark","bass","register"]

export function scoreArgs(args){
  const [file,...flags]=args
  if(!file||file.startsWith("--"))throw RangeError(usage)
  const opts={file}
  for(let i=0;i<flags.length;i++){
    const flag=flags[i]
    if(!["--pulse","--pulse-from","--click","--ticks","--json","--force"].includes(flag))throw RangeError("Unknown argument "+flag)
    const key=flag.slice(2)
    if(key in opts)throw RangeError("Duplicate argument "+flag)
    if(key==="json"||key==="force")opts[key]=true
    else{
      const value=flags[++i]
      if(!value||value.startsWith("--"))throw RangeError(flag+" needs a value")
      opts[key]=value
    }
  }
  if(opts.pulse&&opts["pulse-from"])throw RangeError("Choose --pulse or --pulse-from, not both")
  if(opts.force&&!opts["pulse-from"])throw RangeError("--force requires --pulse-from")
  if(opts.ticks&&!["beats","low","mid"].includes(opts.ticks))throw RangeError("--ticks must be beats, low or mid")
  if(opts.ticks&&!opts.click)throw RangeError("--ticks requires --click")
  if(opts.click&&resolve(opts.click)===resolve(file))throw RangeError("--click output must not be the input recording")
  return opts
}

export function tickEvents(sheet,kind=sheet.pulse?"beats":"low"){
  if(kind==="beats"){
    if(!sheet.pulse)throw RangeError("No pulse is available for beat ticks; supply --pulse or choose low or mid")
    const bars=new Set(sheet.pulse.bars)
    return sheet.pulse.beats.map((ms,i)=>[ms,bars.has(i)?1760:880])
  }
  if(kind!=="low"&&kind!=="mid")throw RangeError("Unknown tick kind")
  return (sheet.hits?.[kind]?.at??[]).map(ms=>[ms,kind==="low"?660:1100])
}

export function clickWav(raw,events){
  if(raw.length%2)throw RangeError("PCM is not a whole number of samples")
  const wav=Buffer.alloc(44+raw.length)
  wav.write("RIFF",0);wav.writeUInt32LE(wav.length-8,4)
  wav.write("WAVEfmt ",8);wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(RATE,24)
  wav.writeUInt32LE(RATE*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34)
  wav.write("data",36);wav.writeUInt32LE(raw.length,40);raw.copy(wav,44)
  const samples=raw.length/2,n=Math.round(RATE*.035)
  for(const [ms,hz] of events){
    if(!Number.isFinite(ms)||ms<0||!Number.isFinite(hz)||hz<=0)throw RangeError("Invalid tick")
    const at=Math.round(ms*RATE/1000)
    for(let k=0;k<n&&at+k<samples;k++){
      const fade=Math.min(1,k/16)*(1-k/n)**2,tick=8500*fade*Math.sin(2*Math.PI*hz*k/RATE)
      const byte=44+(at+k)*2
      wav.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(wav.readInt16LE(byte)+tick))),byte)
    }
  }
  return wav
}

function overview(sheet,digest){
  const beats=sheet.pulse?.beats??[],tempi=beats.slice(1).map((t,i)=>60000/(t-beats[i])).sort((a,b)=>a-b)
  const middle=Math.floor(tempi.length/2)
  const bpm=!tempi.length?"unknown":(tempi.length%2?tempi[middle]:(tempi[middle-1]+tempi[middle])/2).toFixed(1)+" BPM"
  const ranges=names.map((name,i)=>{
    let lo=255,hi=0
    const slices=i<4?sheet.arc:sheet.tone,band=i<4?i:i-4
    for(const slice of slices??[]){lo=Math.min(lo,slice[band]);hi=Math.max(hi,slice[band])}
    return name+" "+(slices?.length?lo+".."+hi:"missing")
  })
  const hit=kind=>{
    const n=sheet.hits?.[kind]?.at.length??0
    return kind+" "+n+" ("+(1000*n/sheet.durationMs).toFixed(2)+"/s)"
  }
  return ["Duration "+(sheet.durationMs/1000).toFixed(3)+" s | lifts "+sheet.lifts.length+" | hits "+hit("low")+", "+hit("mid"),
    "Arc: "+ranges.join(", "),"Pulse: "+beats.length+" beats | median "+bpm+" | "+(sheet.pulse?.bars.length??0)+" bars",
    "Audio SHA-256: "+digest].join("\n")
}

async function fileDigest(file){
  const hash=createHash("sha256")
  for await(const chunk of createReadStream(file))hash.update(chunk)
  return hash.digest("hex")
}
export async function scoreMain(args){
  if(args.length===1&&args[0]==="--help"){console.log(usage);return}
  const opts=scoreArgs(args),[raw,digest]=await Promise.all([decode(opts.file),fileDigest(opts.file)])
  if(raw.length%2)throw RangeError("Decoder returned incomplete PCM")
  const pcm=new Int16Array(raw.length/2)
  for(let i=0;i<pcm.length;i++)pcm[i]=raw.readInt16LE(2*i)
  let sheet=analyze(createHash("sha256").update(raw).digest("hex"),pcm)
  if(opts.pulse)sheet=attachPulse(sheet,JSON.parse(await readFile(opts.pulse,"utf8")),digest)
  if(opts["pulse-from"]){
    const {beats,downbeats}=JSON.parse(await readFile(opts["pulse-from"],"utf8"))
    const pulse={file:digest,...fromTimes(beats,downbeats,sheet.durationMs)}
    const output=join(dirname(resolve(opts.file)),"pulse.json")
    if(output===resolve(opts.file))throw RangeError("Cannot replace the input recording")
    try { await writeFile(output,JSON.stringify(pulse,null,2)+"\n",{flag:opts.force?"w":"wx"}) }
    catch (error) {
      if(error.code==="EEXIST")throw Error(output+" already exists; use --force to replace it")
      throw error
    }
    sheet=attachPulse(sheet,pulse,digest)
  }
  if(opts.click)await writeFile(opts.click,clickWav(await decode(opts.file,RATE),tickEvents(sheet,opts.ticks)),{flag:"wx"})
  const summary=overview(sheet,digest)
  if(opts.json){console.error(summary);console.log(JSON.stringify(sheet))}
  else console.log(summary)
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  scoreMain(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1})
}
