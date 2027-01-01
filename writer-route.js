// Only the writing calls can leave the local gateway. One route per draft.
const fs = require("node:fs");
const path = require("node:path");
const model = "qwen/qwen4-35b-a3b";

function readShift(dir, now=Date.now(), personalKey=process.env.OPENROUTER_API_KEY) {
  try {
    const file=path.join(dir,"writer-shift.json");
    const st=fs.lstatSync(file);
    if (!st.isFile() || (st.mode & 0o077) || st.size>2048) return;
    const {key:legacyKey,credential,start,end}=JSON.parse(fs.readFileSync(file,"utf8"));
    const key=credential==="personal" ? personalKey : legacyKey;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start>now || end<=now || end-start>24*3600000 || !/^sk-or-[\w-]+$/.test(key)) return;
    return {key,start,end};
  } catch { return; }
}

// Glimmer counts planning and JSON against one limit. A top-level budget
// would be replaced by the gateway when it translates reasoning_effort.
function boundThinking(body) {
  const max=body.max_tokens;
  if (body.reasoning_effort!=="xhigh" || !Number.isSafeInteger(max) || max<=0) return body;
  const kwargs=body.chat_template_kwargs || {};
  if (kwargs.enable_thinking===false) return body;
  const budget=Math.floor(max/2);
  const current=kwargs.thinking_budget; // -1 means unlimited
  if (Number.isSafeInteger(current) && current>=0 && current<=budget) return body;
  return {...body, chat_template_kwargs:{...kwargs, thinking_budget:budget}};
}

function route(config,shift,through=fetch) {
  return {
    name:shift ? model : config.llmModel,
    local:!shift,
    async request(body, signal, send=through) {
      if (shift && Date.now()>=shift.end) throw Error("Writer shift ended");
      const base=shift ? "https://openrouter.ai/api" : config.gatewayBase;
      if (shift) {
        body={model,messages:body.messages,max_tokens:body.max_tokens||2000,stream:false,
          reasoning:{enabled:false},
          provider:{sort:"price",data_collection:"deny",zdr:true,max_price:{prompt:0.04,completion:0.20,request:0}}};
      } else if (body.model===config.llmModel) {
        body=boundThinking(body);
      }
      return send(base+"/v1/chat/completions",{
        method:"POST", signal, redirect:"error",
        headers:{Authorization:"Bearer "+(shift?shift.key:config.apiKey),"Content-Type":"application/json"},
        body:JSON.stringify(body),
      }, 90000);
    }
  };
}
module.exports={readShift,route,model};

// Only a local draft can invite the English specialist. Keep requests to the
// hosted writer isolated even if a shift ends while a song is in progress.
async function sketch(writer, context, cancel) {
  if (!writer.local) return;
  const model = "jam-songwriter";
  const fragment = context.vocalRole === "fragments";
  const direction = fragment ? "Two short sung fragments, one per line."
    : "Write one four-line opening that a singer could bring back as a hook.";
  const body = {
    model, stream:false, temperature:.85, top_p:.93, max_tokens:144,
    stop:["\n\n"], chat_template_kwargs:{enable_thinking:false},
    messages:[
      {role:"system",content:"Write original English lyrics only. No headings, commentary or artist names. Honor the listener's words and point of view. A mood or musical reference need not be the subject. "+direction},
      {role:"user",content:JSON.stringify({listener:context.listener,sound:context.requestedSound,
        delivery:context.vocalDirection,feeling:context.requestedFeeling})}
    ]
  };
  const timeout = AbortSignal.timeout(25000);
  try {
    const res = await writer.request(body,cancel ? AbortSignal.any([cancel,timeout]) : timeout);
    if (!res.ok) {
      await res.body?.cancel();
      return {model,status:"unavailable"};
    }
    const data = await res.json();
    const choice = data.choices?.[0];
    const text = choice?.message?.content;
    if (data.model!==model || choice?.finish_reason!=="stop" || typeof text!=="string" ||
        text.length>600 || /[\[\]{}<>]|^\s*(?:verse|chorus|title|hook)\s*:/im.test(text))
      return {model,status:"invalid"};
    const lines = text.trim().split(/\r?\n/).map(s=>s.trim());
    if (lines.length<2 || lines.length>6 || lines.some(s=>!/[a-z]/i.test(s)))
      return {model,status:"invalid"};
    return {model,status:"offered",lines};
  } catch {
    return {model,status:timeout.aborted?"timeout":"unavailable"};
  }
}
module.exports.sketch=sketch;
