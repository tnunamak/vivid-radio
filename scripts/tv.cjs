// Run on a machine with hardware WebGL, Chrome and ffmpeg. The TV reads
// only the HLS channel. Neither the phone nor the TV needs to render WebGL.
const {chromium}=require("playwright-core");
const {spawn,execFile}=require("node:child_process");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {setTimeout:delay}=require("node:timers/promises");
const base=process.env.JAM_TV_ORIGIN || "https://jellyfishjam.vivid.fish";
const key=process.env.JAM_TV_KEY;
if(require.main===module && !key) throw Error("Missing JAM_TV_KEY");
async function channel(route,body){
  const res=await fetch(base+"/api/tv/"+route,{
    method:body?"POST":"GET",signal:AbortSignal.timeout(body?6000:26000),
    headers:{Authorization:"Bearer "+key,...(body?{"Content-Type":"video/mp2t"}:{})},body
  });
  if(!res.ok)throw Error(route+" returned "+res.status);
  return body?null:(await res.json()).watching;
}

async function tune(page,origin){
  await page.goto(origin+"/tv",{waitUntil:"domcontentloaded"});
  await page.locator("#tune").click();
  // Listening leaves the song on the audio element. Like Make clip, the
  // recorder needs to create the audio graph after a trusted gesture.
  await page.waitForFunction(()=>ensureAnalyser()?.state==="running" && analyser &&
    window.jamFilmReady && !audio.paused && audio.currentTime>0,null,{timeout:14000});
}
module.exports={tune,record,watchPictures};

// A missing probe should neither lower the measured rate nor erase the
// other measurements at the next log line. Decide once per 30 measured
// seconds, keeping only whole segments from the last 90 seconds of film.
function pictureRate(onSlow){
  const samples=[];
  let film=0;
  return (duration,frames)=>{
    film+=duration;
    while(samples.length && samples[0].start<film-90)samples.shift();
    if(!frames)return;
    samples.push({start:film-duration,duration,frames});
    let seconds=0,encoded=0;
    for(const sample of samples){
      seconds+=sample.duration;
      encoded+=sample.frames;
    }
    if(seconds<30)return;
    samples.length=0;
    if(encoded<24*seconds)onSlow();
  };
}

// Count the video packets that actually made it into the closed segments.
// MPEG-TS timestamps have 90 ticks per millisecond and wrap after 33 bits.
function watchPictures(onSlow=()=>{}){
  const rate=pictureRate(onSlow);
  let elapsed=0,seconds=0,encoded=0,late=0,longest=0,last=null;
  return (duration,points)=>{
    elapsed+=duration;
    const valid=Array.isArray(points) && points.length && points.every((pts,i)=>
      Number.isSafeInteger(pts) && Math.abs(pts)<2**33 && (!i || pts>points[i-1]));
    rate(duration,valid?points.length:0);
    if(valid){
      seconds+=duration;
      for(const pts of points){
        if(last!==null){
          const gap=(pts-last+2**33)%2**33;
          if(gap>4500)late++;
          longest=Math.max(longest,gap);
        }
        last=pts;encoded++;
      }
    }else last=null; // never count a missed sample as a gap in the picture
    if(elapsed<30)return;
    const report=seconds?{seconds:+seconds.toFixed(2),encoded,late,longestMs:Math.round(longest/90)}:null;
    elapsed=seconds=encoded=late=longest=0;
    return report;
  };
}

// A viewer needs three segments to start. Never hold one back for a probe,
// or queue work behind a slow probe. Feed it the bytes already read for the
// upload, since the encoder can unlink the segment at any time.
function measurePictures(report,onSlow){
  const count=watchPictures(onSlow);
  let running,skipped=0;
  function observe(duration,points){
    const stats=count(duration,points);
    if(stats!==undefined)report(stats);
  }
  return {
    sample(duration,bytes){
      if(running){skipped+=duration;return;}
      let child,failed=false;
      function finish(error,stdout,stderr){
        if(running!==child)return;
        running=null;
        let points;
        if(!failed && !error && !stderr){
          try{points=JSON.parse(stdout).packets.map(p=>p.pts).sort((a,b)=>a-b);}
          catch{} // unreadable output leaves this interval unmeasured
        }
        observe(duration,points);
        if(skipped){observe(skipped,null);skipped=0;}
      }
      try{
        child=execFile("ffprobe",["-v","error","-select_streams","v:0","-show_entries","packet=pts","-of","json","-f","mpegts","pipe:0"],
          {timeout:1200,killSignal:"SIGKILL"},finish);
        running=child;
        child.stdin?.on("error",()=>{failed=true;}); // probe exited before reading the whole segment
        child.stdin?.end(bytes);
      }catch{
        running?.kill("SIGKILL");running=null;
        observe(duration,null);
      }
    },
    stop(){running?.kill("SIGKILL");running=null;},
  };
}

function record(){
  const out=analyser.context.createMediaStreamDestination();
  analyser.disconnect(analyser.context.destination);
  analyser.connect(out);
  // Composite in the WebGL render callback before its back buffer is
  // discarded. The TV gets the music and timed words, never the controls.
  const frame=document.createElement("canvas");
  frame.width=1920;frame.height=1080;
  const g=frame.getContext("2d",{alpha:false});
  g.scale(1.5,1.5);
  const shade=g.createLinearGradient(0,500,0,720);
  shade.addColorStop(0,"transparent");shade.addColorStop(1,"#020516bc");
  let last=-100,title="",since=0;
  let start=performance.now(),drawn=0,size="",switched=false;
  // The player can restore the original picture without navigating away
  // from the song, the audio graph or the encoder. This choice dies with the tab.
  function original(reason){
    if(switched)return;
    switched=true;
    if(window.__sea && !window.__sea.useOriginal){
      console.warn("TV keeping current picture, player cannot switch",reason);
      return;
    }
    console.warn("TV switching to /tv?sea=old",reason);
    history.replaceState(history.state,"","/tv?sea=old");
    window.__sea?.useOriginal();
  }
  // Take the canvas that just finished drawing. A replacement can have
  // the same id and leave the old canvas showing its last picture forever.
  window.drawJamFilm=canvas=>{
    const now=performance.now();
    if(now-last<30)return;
    last=now;
    g.drawImage(canvas,0,0,1280,720);
    drawn++;size=canvas.width+"x"+canvas.height;
    const song=currentTrack();
    if(!song)return;
    if(title!==song.id){title=song.id;since=now;}
    const line=song.timings?.[lyricLineAt(song,audio.currentTime)]?.text;
    const intro=now-since<6500;
    if(!intro && !line)return;
    g.fillStyle=shade;g.fillRect(0,500,1280,220);
    g.save();
    g.fillStyle="#fff8ec";g.shadowColor="#020211";g.shadowBlur=9;
    g.textAlign="center";g.font="500 31px system-ui";
    if(line)g.fillText(line,640,660,1130);
    if(intro){
      g.textAlign="left";g.font="600 22px system-ui";
      g.fillText(song.title,56,62,1100);
    }
    g.restore();
  };
  const stream=frame.captureStream(30);
  stream.addTrack(out.stream.getAudioTracks()[0]);
  const recorder=new MediaRecorder(stream,{mimeType:"video/webm;codecs=h264,opus",
    videoBitsPerSecond:7200000,audioBitsPerSecond:192000,videoKeyFrameIntervalDuration:1500});
  let pending=Promise.resolve(),queued=0;
  recorder.ondataavailable=({data})=>{
    if(!data.size || recorder.state==="inactive")return;
    // A stalled encoder can retain every blob behind one unresolved write.
    // Stop accepting work and let the existing segment watchdog restart it.
    if(queued+data.size>8*1024*1024){recorder.stop();return;}
    queued+=data.size;
    const now=performance.now();
    if(!window.__sea)original("new picture unavailable");
    else if(now-(last<0?start:last)>2500)original("no picture for 2.5 seconds");
    const stats={sea:!!window.__sea,ms:Math.round(now-start),drawn,size};
    pending=pending.then(async()=>{
      const bytes=new Uint8Array(await data.arrayBuffer());
      if(await window.writeChunk(bytes.toBase64(),stats))original("below 24 encoded fps for 30 seconds");
      queued-=data.size;
    }).catch(()=>{if(recorder.state!=="inactive")recorder.stop();});
  };
  recorder.start(300);
  window.tvRecorder=recorder;
}

async function render(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"jam-tv-"));
  let browser,ff,pictures;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
      chromiumSandbox:true,args:["--enable-gpu","--use-angle=gl","--autoplay-policy=no-user-gesture-required","--disable-background-timer-throttling"]});
    const page=await browser.newPage({viewport:{width:1920,height:1080},serviceWorkers:"block"});
    await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    page.on("pageerror",e=>console.warn(e.message.slice(0,140)));
    page.on("console",m=>{if(m.text().startsWith("TV "))console.log(m.text());});
    await tune(page,base);
    const renderer=await page.evaluate(()=>{
      const gl=document.querySelector("#abyss").getContext("webgl2");
      return gl?.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
    });
    if(!renderer || /swiftshader|llvmpipe/i.test(renderer))throw Error("Hardware WebGL unavailable");
    ff=spawn("ffmpeg",["-hide_banner","-loglevel","error","-f","webm","-probesize","64k","-analyzeduration","350000",
      "-i","pipe:0","-map","0:v:0","-map","0:a:0","-c:v","copy","-c:a","aac","-b:a","160k","-ar","48000",
      "-f","hls","-hls_time","1.5","-hls_list_size","8","-hls_flags","delete_segments+temp_file","live.m3u8"],
      {cwd:dir,stdio:["pipe","ignore","inherit"]});
    ff.stdin.on("error",()=>{});
    ff.on("error",e=>console.warn(e.message));
    let latest,previous={drawn:0,ms:0},slow=false;
    pictures=measurePictures(stats=>{
      console.log("TV pictures",JSON.stringify({sea:latest.sea,size:latest.size,drawn:latest.drawn-previous.drawn,
        drawnMs:latest.ms-previous.ms,...(stats??{encoded:"unavailable"})}));
      previous=latest;
    },()=>{slow=true;});
    await page.exposeFunction("writeChunk",async (bytes,stats)=>{
      latest=stats;
      if(!ff.stdin.writable)return;
      await new Promise(resolve=>ff.stdin.write(Buffer.from(bytes,"base64"),()=>resolve()));
      return slow;
    });
    await page.evaluate(record);
    console.log("TV rendering",renderer);
    let sent=-1, last=Date.now(), check=last;
    while(ff.exitCode===null && browser.isConnected()){
      if(Date.now()-check>5000){
        if(!await channel("demand?active=1"))return;
        check=Date.now();
      }
      if(Date.now()-last>12500)throw Error("No recent TV segment");
      await delay(150);
      const file=path.join(dir,"live.m3u8");
      if(!fs.existsSync(file))continue;
      for(const [,duration,name,n] of fs.readFileSync(file,"utf8").matchAll(/#EXTINF:([\d.]+),\s*(live(\d+)\.ts)/g)){
        if(+n<=sent)continue;
        const segment=path.join(dir,name);
        const bytes=fs.readFileSync(segment);
        await channel("segment?duration="+duration+"&first="+Number(sent<0),bytes);
        pictures.sample(+duration,bytes);
        sent=+n; last=Date.now();
      }
    }
    throw Error("TV encoder stopped");
  }finally{
    pictures?.stop();
    ff?.kill("SIGKILL");
    await browser?.close();
    fs.rmSync(dir,{recursive:true,force:true});
    console.log("TV idle");
  }
}
if(require.main===module)(async()=>{
  while(true){
    try { if(await channel("demand"))await render(); }
    catch(e){console.warn(e.message.slice(0,220));await delay(4000);}
  }
})();
