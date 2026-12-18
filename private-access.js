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

function installPrivate(app, dir, stations) {
  const api = express.Router();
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
  api.get('/access',(_req,res)=>res.sendStatus(204));
  api.post('/lock',(req,res)=>{
    if (req.room !== 'owner') return res.clearCookie(browser,opts).sendStatus(204);
    fs.unlinkSync(session);
    res.clearCookie(cookie,opts).sendStatus(204);
  });
  api.get('/',(req,res)=>{
    const data=stations.snapshot(req.room);
    res.json({...data,browserRoom:req.room!=='owner'});
  });
  api.post('/',(req,res)=>res.status(201).json(stations.create(req.body,req.room)));
  api.post('/:id/presence',(req,res)=>{ stations.presence(req.params.id,req.room); res.sendStatus(204); });
  api.post('/:id',(req,res)=>{ stations.retune(req.params.id,req.body,req.room); res.sendStatus(204); });
  api.delete('/:id',(req,res)=>{ stations.remove(req.params.id,req.room); res.sendStatus(204); });
  for (const type of ['cover','audio']) api.get('/:id/'+type+'/:track',(req,res)=>{
    const file = stations.file(req.params.id,req.params.track,type,req.room);
    if (!file) return res.sendStatus(404);
    res.sendFile(file,{cacheControl:false,lastModified:false,acceptRanges:true});
  });
  api.use((err,req,res,next)=>{
    if (res.headersSent) return next(err);
    const status = [400,404,409,416].includes(err.status) ? err.status : 500;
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
