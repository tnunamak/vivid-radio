import {blank as blankTable,check as checkTable,play as playTable,carryLandmark as carryProjection,CYCLE_IDS,SOURCES,
  type Drive,type Drives,type DriveFrame as Frames,type Patch,type DriveValue,type CallerSources} from "./table.mjs"
export {SOURCES} from "./table.mjs"
export type {Drive,LiveSignals,Cue,CycleId,Spread,PatchRow,Patch,Cycle} from "./table.mjs"

const declare=<K extends Drive["kind"]>(kind:K,channel:NonNullable<Drive["channel"]>,{direct=false,pulse=false,...effects}:Partial<Omit<Drive,"kind"|"rest"|"channel">>={})=>Object.freeze({kind,rest:0,direct,channel,pulse,...effects})
// Repeated live measurements still have separately routable artistic meanings.
const levels={
  "anemone.voice":["mid","motion"],"bloom.vocalIntake":["mid","motion"],"bloom.lowIntake":["bass","motion"],
  "choir.low":["bass","motion"],"choir.voice":["mid","motion"],"jellyfish.songTexture":["texture","colour"],
  "jellyfish.bellSwell":["swell","motion",true],"jellyfish.bellBeat":["accent","motion",true],"jellyfish.slowLevel":["slow","colour"],
  "swimmers.cruise":["mid","motion"],"voyage.waterVoice":["mid","motion"],"voyage.waterAir":["air","colour"],
  "voyage.wakeLow":["bass","motion"],"voyage.wakeVoice":["mid","motion"],"voyage.wakeAir":["air","colour"],
  "voyage.wakeAccent":["wakeAccent","motion",true],"voyage.outpostCharge":["energy","motion"],
  "voyage.wakeKick":["kick","motion",true],"voyage.wakeSwell":["swell","motion",true],"pilot.contactBass":["bass","motion"],"chase.framing":["energy","motion"],
  "dome.energy":["slow","colour"],"flock.flow":["bass","motion"],"migration.finBend":["swell","motion"],"migration.glowAccent":["snare","colour"],
  "orchard.flight":["bass","motion"],"orchard.travel":["bass","motion"],"orchard.glow":["bass","colour"],"orchard.air":["air","colour"],"orchard.sap":["kick","motion",true],
  "weather.energy":["energy","motion"],"weather.low":["bass","motion"],"weather.color":["mid","colour"],"weather.air":["air","colour"],
  "palace.turbulence":["bass","motion"],"palace.color":["mid","colour"],"palace.sparkle":["air","colour"],"palace.brightness":["energy","colour"],
  "orrery.turbulence":["bass","motion"],"orrery.color":["mid","colour"],"orrery.sparkle":["air","colour"],"orrery.brightness":["energy","colour"],
  "arbor.turbulence":["bass","motion"],"arbor.color":["mid","colour"],"arbor.sparkle":["air","colour"],"arbor.brightness":["energy","colour"],
  "cetacean.turbulence":["bass","motion"],"cetacean.color":["mid","colour"],"cetacean.sparkle":["air","colour"],"cetacean.brightness":["energy","colour"],
  "pollinator.turbulence":["bass","motion"],"pollinator.color":["mid","colour"],"pollinator.sparkle":["air","colour"],"pollinator.brightness":["energy","colour"],
} as const
type Meaning=keyof typeof levels
const meanings=Object.fromEntries(Object.entries(levels).map(([name,[,channel,...pulse]])=>[name,declare("level",channel,{pulse:pulse[0]})])) as
  Readonly<Record<Meaning,ReturnType<typeof declare<"level">>>>
export const DRIVES=Object.freeze({
  stroke:declare("cycle","motion"), front:declare("event","motion"),
  palace:declare("event","motion",{landmark:Object.freeze({start:-1e9,threshold:.5,strict:true,gap:.35})}),
  orrery:declare("event","motion",{landmark:Object.freeze({start:-1000,threshold:.5,gap:.35})}),
  arbor:declare("event","motion",{landmark:Object.freeze({start:-1000,threshold:.5,peak:1})}),
  cetacean:declare("event","motion",{landmark:Object.freeze({start:-1000,threshold:.5,levelOnly:true})}),
  pollinator:declare("event","motion",{landmark:Object.freeze({start:-1000,threshold:.5,levelOnly:true})}),
  pace:declare("level","motion"), ...meanings,
  "migration.glowAccent":declare("level","colour",{accentFeeds:Object.freeze(["mid","live.snare"])}),
  "swimmers.relay":declare("event","motion",{reportsGain:true}),
  "shoal.breath":declare("cycle","motion",{direct:true}), "motes.stir":declare("level","motion",{direct:true}), "lead.height":declare("level","motion",{direct:true}),
  "soloist.arrive":declare("event","motion",{pulse:true,reportsPart:true}), "soloist.swell":declare("level","motion"),
  "company.presence":Object.freeze({...declare("level","motion",{direct:true}),rest:1}), "place.turn":declare("event","motion"),
  "water.arrival":declare("event","motion"),"water.draw":declare("level","motion",{direct:true}),
  "water.register":Object.freeze({...declare("level","motion",{direct:true}),rest:.5}),
  "company.rise":declare("event","motion"), "company.heartbeat":declare("level","motion",{pulse:true}),
  "company.drive":Object.freeze({...declare("level","colour",{direct:true}),rest:.5}), "company.tone":Object.freeze({...declare("level","colour",{direct:true}),rest:.5}),
  "migration.spacing":declare("level","motion",{direct:true}), "rest.duck":declare("level","motion",{duckModulator:true})
})

export type DriveFrame<D extends Drives=typeof DRIVES>=Frames<D>
export const check=(patch:unknown,drives:Drives=DRIVES,sources?:CallerSources)=>checkTable(patch,drives,sources)
export const blank=<D extends Drives=typeof DRIVES>(drives:D=DRIVES as unknown as D)=>blankTable(drives)
const stroke={drive:"stroke",from:["cycle"],sizes:CYCLE_IDS,spread:"canon",land:.28,pull:16}
const noteStroke={...stroke,from:["played.cycle","lead.stroke"],unison:"cue.peak"}
const company=[
  {drive:"soloist.arrive",from:["lead.event","bar","tap"]},
  {drive:"soloist.swell",from:["lead.swell","live.mid"]},
  {drive:"company.presence",from:["presence"]},
  {drive:"place.turn",from:["place"]},
  {drive:"company.rise",from:["rise"]},
  // The kick on the beat pushes the frame at once and lets go before the next one.
  {drive:"company.heartbeat",from:["heartbeat"],decay:7},
  {drive:"company.drive",from:["song.drive"]},{drive:"company.tone",from:["song.tone"]}
]
const landmarks=["palace","orrery","arbor","cetacean","pollinator"] as const
const ready=landmarks.map(drive=>({drive,from:["bar","tap","low","live.pulse"]}))
const legacyLevels=(Object.keys(levels) as Meaning[]).map(drive=>({drive,from:[`live.${levels[drive][0]}`]}))
const accents:Partial<Record<Meaning,{source:keyof typeof SOURCES,decay:number}>>={
  "jellyfish.bellBeat":{source:"low.accent",decay:5.5},"voyage.wakeAccent":{source:"low.accent",decay:5.5},
  "migration.glowAccent":{source:"mid",decay:10},
  "voyage.wakeKick":{source:"low",decay:7},"orchard.sap":{source:"low",decay:7},
}
const defaultLevels=legacyLevels.map(row=>{
  const attack=accents[row.drive], live=levels[row.drive][0]
  if(attack)return {...row,from:[attack.source,...row.from],decay:attack.decay}
  // Prepared tonal lanes are relative, not absolute gains. On the synthetic
  // paired tape their swings are several times larger than the original bands.
  // Keep the actual live gain first in the established field and body paths.
  const backup=live==="slow"||live==="energy"?"level":live==="air"?"air":live==="bass"?"bass":null
  return backup?{...row,from:[...row.from,backup]}:row
})
// The prepared stand-ins follow the song's own range and need no analyser. On
// six real songs they track the live bass, air and energy (r .83, .71, .72).
// Presence tracks the live mid band poorly (r .41), and the wiki keeps the live
// sound for slow atmosphere, so mid, slow and the rest stay live first.
const PREPARED_FIRST:Readonly<Record<string,keyof typeof SOURCES>>=
  {bass:"prepared.bass",air:"prepared.air",energy:"prepared.energy"}
const songLevels=defaultLevels.map(row=>{
  const first=Object.hasOwn(accents,row.drive)?undefined:PREPARED_FIRST[levels[row.drive][0]]
  if(row.drive==="anemone.voice"||row.drive==="choir.voice"||row.drive==="bloom.vocalIntake")
    return {...row,from:["voice","live.mid"]}
  return first?{...row,from:[first,...row.from.filter(id=>id!=="level")]}:row
})
const oldCalm=[stroke,{drive:"front",from:["tap","low","live.beat"]},...ready,{drive:"pace",from:["bass","live.bass"]},
  ...defaultLevels,{drive:"swimmers.relay",from:["tap","low","live.drop"]}]
const breath={drive:"shoal.breath",from:["cycle"],sizes:["bar"],spread:"unison",land:0,pull:16}
const stir={drive:"motes.stir",from:["density"]}, altitude={drive:"lead.height",from:["register.slow"]}
const duck={drive:"rest.duck",from:["cue.hush"]}
const LIFT_DUCK=.9
const playedEvents=(row:typeof oldCalm[number])=>{
  if(row.drive==="stroke")return noteStroke
  if(!row.from.includes("tap"))return row
  return {...row,from:row.from.flatMap(name=>name==="tap"?["played.tap","lead"]:name==="bar"?["played.bar"]:[name])}
}
export const BUSY=check([...oldCalm.map(playedEvents).map(row=>row.drive==="front"||(landmarks as readonly string[]).includes(row.drive)||
  Object.hasOwn(accents,row.drive)?{...row,duck:LIFT_DUCK}:row),breath,stir,altitude,duck,...company])
export const CALM=check([noteStroke,{drive:"front",from:["played.bar","lead","low","live.beat"],duck:LIFT_DUCK},
  ...landmarks.map(drive=>({drive,from:["played.bar","lead"],duck:LIFT_DUCK})),{drive:"pace",from:["presence","bass","live.bass"]},
  ...songLevels.filter(row=>!Object.hasOwn(accents,row.drive)),
  {drive:"orchard.sap",from:["cue.release"]},
  {drive:"swimmers.relay",from:["played.tap","lead","low","live.drop"],duck:1},
  {drive:"migration.spacing",from:["density"]},duck,...company])
export const DEFAULT=check([...CALM,{...breath,duck:1},stir,altitude,
  {drive:"water.arrival",from:["movement.arrival"]},{drive:"water.draw",from:["movement.draw"]},
  {drive:"water.register",from:["movement.register"]}])
const legacyArrangement:Readonly<{projection:"live"|"prepared",rows:Patch}>=Object.freeze({
  projection:"live",
  rows:check([{drive:"front",from:["live.beat"]},...landmarks.map(drive=>({drive,from:["live.pulse"]})),
    {drive:"pace",from:["live.bass"]},...legacyLevels,{drive:"swimmers.relay",from:["live.drop"]}])
})
export const LEGACY=legacyArrangement.rows
export const SEA=DEFAULT
export const UNISON=check([{...stroke,spread:"unison"},...oldCalm.slice(1)])
// For composing or replaying a vocal entrance: shape the plant's reach around
// line onsets, let a lift launch the wave, and light the destination while the
// camera gathers toward it. No shipped look selects this table.
export const VOCAL_ENTRANCE=check([
  {drive:"anemone.voice",from:["voice.line","live.mid"],decay:4},
  {drive:"front",from:["lift","live.beat"]},
  {drive:"chase.framing",from:["cue.gather","live.energy"]},
  {drive:"voyage.outpostCharge",from:["cue.peak","live.energy"]}
])
export const PATCHES=Object.freeze({default:DEFAULT,busy:BUSY,legacy:LEGACY,calm:CALM,unison:UNISON,sea:DEFAULT,none:LEGACY})
export const patchFor=(name:unknown):Patch=>typeof name==="string"&&Object.hasOwn(PATCHES,name)?PATCHES[name as keyof typeof PATCHES]:DEFAULT

export function carryLandmark(variant:unknown,target:DriveValue,previous:DriveValue):void{
  carryProjection(legacyArrangement.projection==="live"&&patchFor(variant)===LEGACY,target,previous)
}

// Historical callers have also round-tripped the legacy rows through JSON.
// Recognize that old external format here, never inside the table evaluator.
export function play<D extends Drives=typeof DRIVES>(patch:unknown,drives:D=DRIVES as unknown as D,sources?:CallerSources){
  const checked=checkTable(patch,drives,sources)
  const legacy=legacyArrangement.projection==="live"&&(patch===LEGACY||checked.length===LEGACY.length&&LEGACY.every(row=>{
    const next=checked.find(candidate=>candidate.drive===row.drive)
    return next?.from.length===1&&next.from[0]===row.from[0]
  }))
  return playTable(checked,drives,sources,legacy)
}
const rest=blank()
for(const drive of Object.values(rest)){
  if("cycles" in drive){
    for(const cycle of drive.cycles)Object.freeze(cycle)
    Object.freeze(drive.cycles)
  }
  Object.freeze(drive)
}
export const REST:Readonly<DriveFrame>=Object.freeze(rest)
