import{HZ,random}from"./rules.mjs"
import{createHand}from"./hands.mjs"
import{says}from"./first.mjs"
// A made-up thumb on the glass, for tests, films and the page that plays by itself. It holds the lower quarter of the picture, sends about 60 places a second, as a phone does, and is never quite still.
// style: what the head above it wants, one of STYLES. late: how late it sees. slow: steps it needs to put the finger down again.
// reads: how many seconds it takes to do what the words of a first match say; 0 for one who never does.
export function createThumb(style,seed,{late=34,slow=8,reads=.7}={}){
  const hand=createHand(style,seed,0,{late}),r=random(seed+1),word={};let down=false,x=200,y=660,wait=0,flick=0,fx=0,fy=0,back=1,text="",since=0
  const swipe=(u,v)=>{const d=Math.hypot(u,v)||1;fx=u/d;fy=v/d;flick=6;back=.04},press=m=>{x=170+60*r();y=640+50*r();m.send("d",x,y);down=true},lift=m=>{m.send("u",x,y);down=false;wait=slow},move=(m,u=0,v=0)=>{x+=u+(r()-.5)*.6;y+=v+(r()-.5)*.6;m.send("m",x,y)}
  return{
    /** Once for every step of the match. */
    step(m){
      const s=m.s,a=hand(s);if(wait>0)wait--
      if(text&&word.hand!=="drag")return
      if(!a.down){if(down)lift(m);return}
      if(!down){if(wait===0)press(m);return}
      if(a.strike)swipe(a.dx,a.dy)
      if(flick>0){flick--;move(m,fx*13,fy*13);return}
      if(s.tick%2)return
      if(s.players[0].strike>=0){move(m);return}
      // After a flick the thumb comes back slowly; a quick way back would break the strike off.
      back=Math.min(1,back+.015);move(m,(200+a.dx*40-x)*.3*back,(660+a.dy*40-y)*.3*back)
    },
    /** Once for every picture: it reads, and after a while it does what the finger beside the words shows. */
    look(m,secs){
      says(m.s,word);if(word.text!==text){text=word.text;since=0}if(!text||!reads||word.hand==="drag")return
      since+=secs;if(flick>0&&down){flick--;move(m,fx*13,fy*13);return}
      if(since<reads){if(down)move(m);return}
      if(word.hand==="hold"&&!down)press(m);else if(word.hand==="lift"&&down)lift(m);else if(word.hand==="swipe"){if(!down)press(m);swipe(word.dx,word.dy);since=-1}
    },
  }
}
