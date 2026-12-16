// Only the writing calls can leave the local gateway. One route per draft.
const fs = require("node:fs");
const path = require("node:path");
const model = "qwen/qwen4-35b-a3b";

function readShift(dir, now=Date.now()) {
  try {
    const file=path.join(dir,"writer-shift.json");
    const st=fs.lstatSync(file);
    if (!st.isFile() || (st.mode & 0o077) || st.size>2048) return;
    const {key,start,end}=JSON.parse(fs.readFileSync(file,"utf8"));
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start>now || end<=now || end-start>24*3600000 || !/^sk-or-[\w-]+$/.test(key)) return;
    return {key,start,end};
  } catch { return; }
}

function route(config,shift) {
  return {
    name:shift ? model : config.llmModel,
    async request(body, signal, send=fetch) {
      if (shift && Date.now()>=shift.end) throw Error("Writer shift ended");
      const base=shift ? "https://openrouter.ai/api" : config.gatewayBase;
      if (shift) {
        body={model,messages:body.messages,max_tokens:body.max_tokens||2000,stream:false,
          reasoning:{enabled:false},
          provider:{sort:"price",data_collection:"deny",max_price:{prompt:0.04,completion:0.20,request:0}}};
      }
      return send(base+"/v1/chat/completions",{
        method:"POST", signal, redirect:"error",
        headers:{Authorization:"Bearer "+(shift?shift.key:config.apiKey),"Content-Type":"application/json"},
        body:JSON.stringify(body),
      });
    }
  };
}
module.exports={readShift,route,model};
