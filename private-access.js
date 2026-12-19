// Existing owner invitations and isolated, passwordless browser rooms.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');

const browser = '__Host-jam-room';
const cookie = '__Host-jam-owner';
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const random = () => crypto.randomBytes(32).toString('base64url');
const lifetime = 30 * 86400_000;

function write(file, data) {
  fs.mkdirSync(path.dirname(file), {recursive:true, mode:0o700});
  const tmp = file + '.' + random();
  fs.writeFileSync(tmp, JSON.stringify(data), {mode:0o600, flag:'wx'});
  fs.renameSync(tmp, file);
}

function matches(file, token) {
  if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) return false;
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return data.until > Date.now() && crypto.timingSafeEqual(Buffer.from(data.hash), Buffer.from(digest(token)));
  } catch { return false; }
}

function invite(dir) {
  const token = random();
  write(path.join(dir,'invite.json'), {hash:digest(token), until:Date.now()+15*60_000});
  return token;
}

// Room comparisons outlive a process, independently of invitations and sessions.
// Publish a complete key once. A second opener must never replace the first.
function comparisonKey(dir) {
  const file = path.join(dir,'room-stamp.key');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(dir,{recursive:true,mode:0o700});
    const tmp = file + '.' + random();
    const fd = fs.openSync(tmp,'wx',0o600);
    try {
      fs.writeFileSync(fd,crypto.randomBytes(32));
      fs.fsyncSync(fd);
      try {
        fs.linkSync(tmp,file);
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }
    } finally {
      fs.closeSync(fd);
      fs.unlinkSync(tmp);
    }
  }
  const key = fs.readFileSync(file);
  if (key.length !== 32) throw Error('Invalid private room comparison key');
  return key;
}

function installPrivate(app, dir, stations) {
  const api = express.Router();
  // The stamp only detects room changes. The cookie still determines access.
  const roomKey = comparisonKey(dir);
  const stamp = room => crypto.createHmac('sha256',roomKey).update(room).digest('base64url');
  const inviteFile = path.join(dir,'invite.json');
  const session = path.join(dir,'owner.json');
  const opts = {path:'/', httpOnly:true, secure:true, sameSite:'strict'};
  api.use((req,res,next) => {
    res.set({'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin',
      'X-Content-Type-Options':'nosniff'});
    if (!['HEAD','GET'].includes(req.method) && (req.get('X-Jam-Private') !== '1' ||
        !req.is('application/json') || (req.get('Sec-Fetch-Site') && req.get('Sec-Fetch-Site')!=='same-origin'))) {
      return res.sendStatus(403);
    }
    next();
  });
  api.use(express.json({limit:'12kb'}));
  api.post('/unlock',(req,res) => {
    if (!matches(inviteFile,req.body?.token)) return res.sendStatus(403);
    fs.unlinkSync(inviteFile);
    const token = random();
    write(session,{hash:digest(token), until:Date.now()+lifetime});
    res.cookie(cookie,token,{...opts,maxAge:lifetime}).sendStatus(204);
  });
  function getCookie(req,name) {
    const parts = (req.get('cookie') || '').split(/;\s*/);
    return parts.find(s=>s.startsWith(name+'='))?.slice(name.length+1);
  }
  function room(req) {
    if (matches(session,getCookie(req,cookie))) return 'owner';
    const token = getCookie(req,browser);
    if (token && /^[\w-]{43}$/.test(token)) return digest(token);
  }
  app.get('/admin',(_req,res)=>{
    res.set({'Cache-Control':'private, no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
    res.sendFile(path.join(__dirname,'public/studio/admin.html'));
  });
  api.post('/browser',(req,res)=>{
    if (!room(req)) res.cookie(browser,random(),{...opts,maxAge:lifetime});
    res.sendStatus(204);
  });
  app.get('/studio/listen.html',(req,res,next)=>{
    res.set({'Cache-Control':'private, no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
    const current = room(req);
    if (!current) return res.redirect('/');
    if (current !== 'owner') res.cookie(browser,getCookie(req,browser),{...opts,maxAge:lifetime});
    next();
  });
  api.use((req,res,next) => {
    req.room = room(req);
    if (!req.room) {
      if (req.path==='/access' && req.method==='GET') return res.json({paired:false});
      return res.sendStatus(403);
    }
    next();
  });
  api.get('/access',(req,res)=>res.set('X-Jam-Room',stamp(req.room)).sendStatus(204));
  api.post('/lock',(req,res)=>{
    if (req.room !== 'owner') return res.clearCookie(browser,opts).sendStatus(204);
    fs.unlinkSync(session);
    res.clearCookie(cookie,opts).sendStatus(204);
  });
  api.get('/',(req,res)=>{
    const data=stations.snapshot(req.room);
    res.set('X-Jam-Room',stamp(req.room)).json({...data,browserRoom:req.room!=='owner'});
  });
  function sameRoom(req,res,next) {
    const draft = req.get('X-Jam-Room');
    if ((req.body?.from !== undefined || draft !== undefined) && draft !== stamp(req.room))
      return res.status(412).json({error:'Open the request again in the current private room.'});
    next();
  }
  api.post('/',sameRoom,(req,res)=>res.status(201).json(stations.create(req.body,req.room)));
  api.post('/:id/presence',(req,res)=>{ stations.presence(req.params.id,req.room); res.sendStatus(204); });
  api.post('/:id',sameRoom,(req,res)=>{ stations.retune(req.params.id,req.body,req.room); res.sendStatus(204); });
  api.delete('/:id',(req,res)=>{ stations.remove(req.params.id,req.room); res.sendStatus(204); });
  for (const type of ['cover','audio']) api.get('/:id/'+type+'/:track',(req,res)=>{
    const file = stations.file(req.params.id,req.params.track,type,req.room);
    if (!file) return res.sendStatus(404);
    res.sendFile(file,{cacheControl:false,lastModified:false,acceptRanges:true});
  });
  api.use((err,req,res,next)=>{
    if (res.headersSent) return next(err);
    const status = [400,404,409,413,416].includes(err.status) ? err.status : 500;
    res.status(status).json({error:status===409?'Station limit reached. Remove one to make room.':
      status===400?'Check the name and request.':'Private station unavailable.'});
  });
  app.use('/api/private',api);
}

module.exports = {installPrivate,invite};
if (require.main === module) {
  if (!process.env.DATA_DIR) throw Error('Run inside the station with DATA_DIR set');
  const origin = new URL(process.argv[2] || 'https://radio.vivid.fish');
  if (origin.protocol !== 'https:') throw Error('Use the HTTPS station origin');
  console.log(origin.origin+'/studio/unlock.html#'+invite(path.join(process.env.DATA_DIR,'owner')));
}
