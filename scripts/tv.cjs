// Run on a machine with hardware WebGL, Chrome and ffmpeg. The TV reads
// only the HLS channel. Neither the phone nor the TV needs to render WebGL.
const {chromium}=require("playwright-core");
const {spawn}=require("node:child_process");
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
  await page.goto(origin+"/tv?sea=old",{waitUntil:"domcontentloaded"});
  await page.locator("#tune").click();
  // Listening leaves the song on the audio element. Like Make clip, the
  // recorder needs to create the audio graph after a trusted gesture.
  await page.waitForFunction(()=>ensureAnalyser()?.state==="running" && analyser &&
    window.jamFilmReady && !audio.paused && audio.currentTime>0,null,{timeout:14000});
}
module.exports={tune};

async function render(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"jam-tv-"));
  let browser,ff;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
      chromiumSandbox:true,args:["--enable-gpu","--use-angle=gl","--autoplay-policy=no-user-gesture-required","--disable-background-timer-throttling"]});
    const page=await browser.newPage({viewport:{width:1920,height:1080},serviceWorkers:"block"});
    await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    page.on("pageerror",e=>console.warn(e.message.slice(0,140)));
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
    await page.exposeFunction("writeChunk",async bytes=>{
      if(!ff.stdin.writable)return;
      await new Promise(resolve=>ff.stdin.write(Buffer.from(bytes,"base64"),()=>resolve()));
    });
    await page.evaluate(()=>{
      const canvas=document.querySelector("#abyss");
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
      window.drawJamFilm=()=>{
        const now=performance.now();
        if(now-last<30)return;
        last=now;
        g.drawImage(canvas,0,0,1280,720);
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
      let pending=Promise.resolve();
      recorder.ondataavailable=({data})=>{
        if(!data.size)return;
        pending=pending.then(async()=>{
          const bytes=new Uint8Array(await data.arrayBuffer());
          await window.writeChunk(bytes.toBase64());
        });
      };
      recorder.start(300);
      window.tvRecorder=recorder;
    });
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
        await channel("segment?duration="+duration+"&first="+Number(sent<0),fs.readFileSync(path.join(dir,name)));
        sent=+n; last=Date.now();
      }
    }
    throw Error("TV encoder stopped");
  }finally{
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
