// One owner, no account database. Invitations can only be minted on the server.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');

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
  function paired(req) {
    const part = (req.get('cookie') || '').split(/;\s*/).find(s=>s.startsWith(cookie+'='));
    return matches(session,part?.slice(cookie.length+1));
  }
  app.get('/studio/listen.html',(req,res,next)=>{
    res.set({'Cache-Control':'private, no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
    if (!paired(req)) return res.redirect('/');
    next();
  });
  api.use((req,res,next) => {
    if (!paired(req)) {
      if (req.path==='/access' && req.method==='GET') return res.json({paired:false});
      return res.sendStatus(403);
    }
    next();
  });
  api.get('/access',(_req,res)=>res.sendStatus(204));
  api.post('/lock',(_req,res)=>{
    fs.unlinkSync(session);
    res.clearCookie(cookie,opts).sendStatus(204);
  });
  api.get('/',(_req,res)=>res.json(stations.snapshot()));
  api.post('/',(req,res)=>res.status(201).json(stations.create(req.body)));
  api.post('/:id/presence',(req,res)=>{ stations.presence(req.params.id); res.sendStatus(204); });
  api.post('/:id',(req,res)=>{ stations.retune(req.params.id,req.body); res.sendStatus(204); });
  api.delete('/:id',(req,res)=>{ stations.remove(req.params.id); res.sendStatus(204); });
  for (const type of ['cover','audio']) api.get('/:id/'+type+'/:track',(req,res)=>{
    const file = stations.file(req.params.id,req.params.track,type);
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
