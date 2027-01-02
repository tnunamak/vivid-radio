import {strict as A} from 'node:assert'
import {test} from 'node:test'
import {writeFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {GLOW_GLSL, GLOW_WATER, glowWater, glow, veil} from '../public/sea/night-glow.js'

const rgb = h => [h>>16&255,h>>8&255,h&255].map(i => {const s=i/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4})
const waters=[0,0x081630,0x010a14,0xf5a8e8,0xb4d8f2,0xffffff].map(rgb), names=['black','navy','night','pink','blue','white']
const lights=[0xffbb73,0xffcd4b,0xf47cae,0x8cc9ff,0x70e2a4,0xc199ff].map(rgb), lamps=['lamp','gold','rose','moon','green','violet']
const over=(p,w)=>w.map((x,i)=>p[i]+(1-p[3])*x), add=(c,a,w)=>w.map((x,i)=>Math.min(1,x+a*c[i]))
const lab=([r,g,b])=>{
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
  return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]
}
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])), delta=(a,b)=>dist(lab(a),lab(b)), hue=c=>Math.atan2(lab(c)[2],lab(c)[1])*180/Math.PI, angle=(a,b)=>Math.abs(((a-b+540)%360)-180)
const maxdiff=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])))
const between=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)

for(const [name,fn] of [['glow',glow],['veil',veil]]){
  test(name+' has no effect at zero and keeps one layer and its composite in gamut',()=>{
    for(const c of lights) for(const w of waters) for(let n=0;n<=100;n++){
      const a=n/100,p=fn(c,a,w),q=over(p,w)
      if(n===0)A.deepEqual(q,w)
      for(const v of [...p,...q])A.ok(Number.isFinite(v)&&v>=-1e-10&&v<=1+1e-10)
      A.ok(maxdiff(fn(c,a,glowWater(w)),p)<1e-12)
    }
  })
  test(name+' matches capped adding on the three dark waters',()=>{
    for(const c of lights) for(const w of waters.slice(0,3)) for(let i=0;i<=100;i++){
      const a=i/100,q=over(fn(c,a,w),w),old=add(c,a,w)
      A.ok(maxdiff(q,old)<=1/255)
      if(w.every((x,k)=>x+a*c[k]<=1))A.ok(maxdiff(q,w.map((x,k)=>x+a*c[k]))<1e-12)
    }
  })
  test(name+' is continuous in amount and across the whole water change, including middle greys',()=>{
    let most=0,least=1
    for(const c of lights)for(const from of waters)for(const to of waters){
      for(const a of [.1,.5,.75,1]){
        let was=over(fn(c,a,from),from)
        for(let n=1;n<=1000;n++){
          const w=between(from,to,n/1000),q=over(fn(c,a,w),w)
          most=Math.max(most,maxdiff(was,q));A.ok(maxdiff(was,q)<.005)
          if(a===.5)least=Math.min(least,delta(q,w))
          for(const v of q)A.ok(v>=-1e-10&&v<=1+1e-10)
          was=q
        }
      }
      let was=over(fn(c,0,to),to)
      for(let n=1;n<=1000;n++){const q=over(fn(c,n/1000,to),to);A.ok(maxdiff(was,q)<.005);was=q}
    }
    console.log(name,'largest .001 water-step RGB difference',most.toFixed(5),'smallest .5-amount transition contrast',least.toFixed(5))
  })
  test(name+' fallback is safe on every water and reuses storage',()=>{
    const out=[9,9,9,9],wbuf=[0,0,0,0]
    A.equal(glowWater(GLOW_WATER,wbuf),wbuf);A.equal(wbuf[3],1)
    for(const c of lights)for(const w of waters)for(let n=0;n<=100;n++){
      A.equal(fn(c,n/100,wbuf,out),out);for(const v of over(out,w))A.ok(v>=-1e-10&&v<=1+1e-10)
    }
  })
}

// What shines on pale water: a small core brighter than the water, and round it a ring that is deeper than the water and richer than the lamp itself.
test('a glow on pink and blue water has a core brighter than the water',()=>{
  for(const c of lights)for(const w of waters.slice(3,5))A.ok(lab(over(glow(c,1,w),w))[0]>lab(w)[0]+.05)
})
test('round the core the light is deeper than the water, or as deep where the lamp itself is paler, and rich in the colour of its lamp',()=>{
  const chroma=c=>Math.hypot(lab(c)[1],lab(c)[2]); let least=1,turned=0
  for(const c of lights)for(const w of waters.slice(3))for(const [fn,hold] of [[glow,1],[veil,.65]])for(let n=35;n<=50;n++){
    const p=fn(c,n/100/hold,w),q=over(p,w),ink=p.slice(0,3).map(v=>v/p[3])
    least=Math.min(least,delta(q,w));turned=Math.max(turned,angle(hue(ink),hue(c)))
    A.ok(lab(q)[0]<lab(w)[0]+.005);A.ok(chroma(ink)>chroma(c)*.94)
  }
  console.log('ring: least OKLab distance from the water',least.toFixed(4),'paint hue away from the lamp at most',turned.toFixed(1),'degrees')
  A.ok(least>.045);A.ok(turned<15)
})

test('same formula for the two shader entry points, and no new program or expensive transcendental',()=>{
  A.match(GLOW_GLSL,/mix\(vec4\(min\(amount\*colour,1\.-water\.rgb\),0\.\),a\*vec4\(mix\(colour\*\(\.33\+\.67\*colour\),vec3\(1\.\),\.85\*a\*a\*a\*a\),1\.\),water\.a\)/)
  A.match(GLOW_GLSL,/nightLight\(colour,amount,water,1\.\)/)
  A.match(GLOW_GLSL,/nightLight\(colour,amount,water,\.65\)/)
  A.doesNotMatch(GLOW_GLSL,/\b(?:pow|sqrt|log|exp|texture2D|main)\s*\(/)
  console.log('OKLab distance from water at amount .75: plain capped add / glow')
  console.log('light',names.join('  '))
  lights.forEach((c,i)=>console.log(lamps[i],waters.map(w=>delta(add(c,.75,w),w).toFixed(3)+'/'+delta(over(glow(c,.75,w),w),w).toFixed(3)).join('  ')))
})

// A picture of the same transfer without tone mapping, saved only when asked. Each pair of rows is one lamp; old above new.
const byte=x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055))
function savePicture(path){
  const W=6*88,H=12*72,raw=Buffer.alloc(H*(W*3+1))
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const w=waters[x/88|0],c=lights[y/144|0],dx=(x%88-43.5)/42,dy=(y%72-35.5)/34,d=dx*dx+dy*dy
    const a=.89*Math.exp(-d*5)+.11*Math.exp(-d*1.6),q=(y/72|0)%2?over(glow(c,a,w),w):add(c,a,w)
    const p=y*(W*3+1)+1+x*3;for(let i=0;i<3;i++)raw[p+i]=Math.max(0,Math.min(255,byte(q[i])))
  }
  // Sub filter: keep the gentle gradients small on disk without changing a pixel.
  for(let y=0;y<H;y++){const row=y*(W*3+1);raw[row]=1;for(let x=W*3;x>3;x--)raw[row+x]=(raw[row+x]-raw[row+x-3])&255}
  const crc=b=>{let n=-1;for(const x of b){n^=x;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)}return (n^-1)>>>0}
  const chunk=(name,data)=>{const head=Buffer.alloc(8),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);head.write(name,4);tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4),data])));return Buffer.concat([head,data,tail])}
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(W);ihdr.writeUInt32BE(H,4);ihdr[8]=8;ihdr[9]=2
  writeFileSync(path,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]))
}
if(process.env.GLOW_PICTURE)savePicture(process.env.GLOW_PICTURE)
