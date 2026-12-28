import{H}from"./rules.mjs"
import{play}from"./match.mjs"
import{createView}from"./view.mjs"
import{createPicture}from"./picture.mjs"
// A recorded match to look at, in the shape the theatre and the page for watching ask of every game (kit/match.mjs). The recording holds no sound, but every beat and opening the match heard.
export function createMatch(_,{recording:{seed,tune,log,ticks}}){
  const m=play({seed,...tune,tape:log}),{view,show,take,stream,follow}=createView(),{s}=m,picture=createPicture(view,stream),done=()=>s.over||s.tick>=ticks
  // One step at a time, so that it stops where the recording stops.
  const upto=go=>{if(s.tick<ticks)take(go)};follow(m);view.phase="playing";show(0)
  return{height:H,session:{input:s.finger},
    s:{get tick(){return s.tick},get score(){return s.score[0]},get over(){return s.over},state:s},
    get finished(){return done()},
    run(dt){view.count=0;if(!done())m.run(dt,undefined,upto);if(s.over){view.phase="over";view.winner=s.winner;view.over+=dt}show(dt);picture.run(dt)},
    draw:g=>picture.draw(g)}
}
