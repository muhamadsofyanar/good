import {propose} from './ai.mjs';
const aiLimits=new Map();
setInterval(()=>{for(const [id,limit] of aiLimits)if(limit.until<=Date.now())aiLimits.delete(id)},60000).unref();
import {scheduler} from './schedule.mjs';
import {buildDigest} from './digest.mjs';
import {connections,sendMessage} from './integrations.mjs';
import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomInt, randomBytes, createHash, scrypt, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';

const derive = promisify(scrypt);
const directory = process.env.DATA_DIR || 'data';
mkdirSync(directory,{recursive:true});
const db = new DatabaseSync(join(directory,'lutug.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE,salt TEXT,hash BLOB,
 state TEXT, rev INTEGER DEFAULT 0,daily TEXT,day TEXT,previous TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,nonce TEXT,expires INTEGER);`);
const agenda=scheduler(db,connections(db,directory));
const integration=agenda.handle;
db.exec(`CREATE TABLE IF NOT EXISTS account_email(uid INTEGER PRIMARY KEY,email TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS challenges(name TEXT, purpose TEXT,email TEXT,proof TEXT,expires INTEGER,tries INTEGER,PRIMARY KEY(name,purpose));`);
const validEmail = value => typeof value==='string' && value.length<=254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(value);
async function issue(name,purpose,email){
  const config={token:process.env.MAILKETING_TOKEN,from:process.env.MAILKETING_FROM,to:email};
  if(!config.token||!validEmail(config.from))throw 503;
  const code=String(randomInt(100000,1000000));
  const proof=digest(token()+code); // Per-request salt also distinguishes concurrent sends.
  const stored=proof+digest(proof+code);
  const now=Date.now();
  const saved=db.prepare(`INSERT INTO challenges VALUES(?,?,?,?,?,5) ON CONFLICT(name,purpose) DO UPDATE SET
    email=excluded.email,proof=excluded.proof,expires=excluded.expires,tries=5 WHERE challenges.expires<=?`).run(name,purpose,email,stored,now+600000,now+540000);
  if(!saved.changes)throw 429;
  try{await sendMessage('mailketing',config,'Kode '+purpose+' untuk akun '+name+' adalah '+code+'. Berlaku 10 menit.', 'Kode akun LuTug');}
  catch(e){db.prepare('DELETE FROM challenges WHERE proof=?').run(stored);throw e;}
}
function consume(name,purpose,code){
  const row=db.prepare('SELECT * FROM challenges WHERE name=? AND purpose=? AND expires>? AND tries>0').get(name,purpose,Date.now());
  if(!row)throw 400;
  if(typeof code!=='string'||digest(row.proof.slice(0,64)+code)!==row.proof.slice(64)){
    db.prepare('UPDATE challenges SET tries=tries-1 WHERE proof=?').run(row.proof);throw 400;
  }
  db.prepare('DELETE FROM challenges WHERE proof=?').run(row.proof);
  return row.email;
}
setInterval(()=>agenda.tick().catch(()=>{}),15000).unref();
const html = readFileSync('index.html','utf8').replace('/*DIGEST_FUNCTION*/',()=>buildDigest.toString());
const login = readFileSync('login.html');
const assets = new Map(['192.png','512.png','sw.js','manifest.webmanifest'].map(file=>['/'+file,readFileSync(file)]));
const token = ()=>randomBytes(32).toString('hex');
const digest = s=>createHash('sha256').update(s).digest('hex');
const limits = new Map();
setInterval(()=>{
  for(const [key,v] of limits) if(v.until<Date.now()) limits.delete(key);
  db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());
},60000).unref();
const secure = process.env.LOCAL_HTTP==='1'?'':'; Secure';
const cookie = (value,age)=>'lutug_session='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+secure;
async function body(req){
  let size=0;const chunks=[];
  for await(const chunk of req){
    size+=chunk.length;
    if(size>8*1024*1024) throw 413;
    chunks.push(chunk);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString())}catch{throw 400}
}
http.createServer(async(req,res)=>{
  function send(code,value='',type='text/plain; charset=utf-8'){
    res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});
    res.end(value);
  }
  try{
    const path=req.url.split('?')[0];
    const sid=digest((req.headers.cookie||'').match(/(?:^|; *)lutug_session=([a-f0-9]{64})(?:;|$)/)?.[1]||'');
    const session=db.prepare('SELECT * FROM sessions WHERE token=? AND expires>?').get(sid,Date.now());
    if(req.method==='GET'){
      if(assets.has(path))return send(200,assets.get(path),path.endsWith('png')?'image/png':path.endsWith('.js')?'text/javascript':'application/manifest+json');
      if(path!=='/'&&path!=='/index.html')throw 404;
      if(!session)return send(200,login,'text/html; charset=utf-8');
      const {state,rev,name}=db.prepare('SELECT state,rev,name FROM users WHERE id=?').get(session.uid);
      const boot=JSON.stringify({state:JSON.parse(state),rev,name,nonce:session.nonce}).replaceAll('<','\\u003c');
      return send(200,html.replace('/*ACCOUNT_BOOT*/null',()=>boot),'text/html; charset=utf-8');
    }
    if(req.method!=='POST'||req.headers['content-type']!=='application/json'||req.headers['x-lutug']!=='1')throw 403;
    if(['/login','/register','/request-register','/request-reset','/reset','/request-bind','/bind'].includes(path)){
      const key=req.socket.remoteAddress;
      let limit=limits.get(key);
      if(!limit||limit.until<Date.now())limits.set(key,limit={count:0,until:Date.now()+60000});
      if(++limit.count>30)throw 429;
      const {name,password,email,code}=await body(req);
      if(typeof name!=='string'||!/^[a-z0-9_.-]{3,64}$/.test(name))throw 400;
      if(path==='/request-register'){
        if(!validEmail(email))throw 400;
        if(db.prepare('SELECT id FROM users WHERE name=?').get(name))throw 409;
        await issue(name,'pendaftaran',email);return send(200);
      }
      if(path==='/request-reset'){
        const contact=db.prepare('SELECT email FROM account_email JOIN users ON uid=id WHERE name=?').get(name);
        if(contact){try{await issue(name,'pemulihan',contact.email)}catch(e){if(e!==429)throw e;}}
        return send(200);
      }
      if(typeof name!=='string'||!/^[a-z0-9_.-]{3,64}$/.test(name)||typeof password!=='string'||password.length<12||password.length>256)throw 400;
      let user=db.prepare('SELECT id,salt,hash FROM users WHERE name=?').get(name);
      const salt=['/login','/request-bind','/bind'].includes(path)&&user?user.salt:token();
      const hash=await derive(password,salt,64);
      if(path==='/register'){
        if(user)throw 409;
        const verified=consume(name,'pendaftaran',code);
        db.exec('BEGIN');
        try{
        const row=db.prepare('INSERT OR IGNORE INTO users(name,salt,hash) VALUES(?,?,?)').run(name,salt,hash);
        if(!row.changes)throw 409;
        user={id:row.lastInsertRowid};
        db.prepare('INSERT INTO account_email VALUES(?,?)').run(user.id,verified);
        db.exec('COMMIT');
        }catch(e){db.exec('ROLLBACK');throw e;}
      }else if(path==='/reset'){
        const verified=consume(name,'pemulihan',code);
        if(!user||db.prepare('SELECT email FROM account_email WHERE uid=?').get(user.id)?.email!==verified)throw 400;
        db.exec('BEGIN');
        try{
          db.prepare('UPDATE users SET salt=?,hash=? WHERE id=?').run(salt,hash,user.id);
          db.prepare('DELETE FROM sessions WHERE uid=?').run(user.id);
          db.exec('COMMIT');
        }catch(e){db.exec('ROLLBACK');throw e;}
        return send(200);
      }else if(!user||!timingSafeEqual(user.hash,hash))throw 401;
      if(path==='/request-bind'||path==='/bind'){
        if(db.prepare('SELECT uid FROM account_email WHERE uid=?').get(user.id))throw 409;
        if(path==='/request-bind'){
          if(!validEmail(email))throw 400;
          await issue(name,'pengaitan',email);
        }else db.prepare('INSERT INTO account_email VALUES(?,?)').run(user.id,consume(name,'pengaitan',code));
        return send(200);
      }
      if(path==='/login'&&!timingSafeEqual(db.prepare('SELECT hash FROM users WHERE id=?').get(user.id).hash,hash))throw 401;
      const raw=token();
      db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(raw),user.id,token(),Date.now()+604800000);
      res.setHeader('Set-Cookie',cookie(raw,604800));
      return send(200);
    }
    if(!session||req.headers['x-workspace-token']!==session.nonce)throw 401;
    if(path==='/ai-plan'){
      let limit=aiLimits.get(session.uid);
      if(!limit||limit.until<=Date.now())aiLimits.set(session.uid,limit={count:0,until:Date.now()+60000});
      if(++limit.count>6)throw 429;
      return send(200,JSON.stringify(await propose(await body(req))),'application/json');
    }
    if(path==='/integration')return send(200,JSON.stringify(await integration(session.uid,await body(req))),'application/json');
    if(path==='/logout'){
      db.prepare('DELETE FROM sessions WHERE token=?').run(sid);
      res.setHeader('Set-Cookie',cookie('',0));return send(200);
    }
    if(path==='/backup'){
      const {which}=await body(req);
      const row=db.prepare('SELECT daily,previous FROM users WHERE id=?').get(session.uid);
      if(!['daily','previous'].includes(which)||!row[which])throw 404;
      return send(200,row[which],'application/json');
    }
    if(path!=='/save')throw 404;
    const {state,rev,previous}=await body(req);
    if(!Array.isArray(state?.tasks)||!state.settings||!Number.isSafeInteger(rev))throw 400;
    const day=new Date().toISOString().slice(0,10);
    const result=db.prepare(`UPDATE users SET daily=CASE WHEN day IS NOT ? AND state IS NOT NULL THEN state ELSE daily END,
      day=?, previous=coalesce(?,previous),state=?, rev=rev+1 WHERE id=? AND rev=?`).run(day,day,previous?JSON.stringify(previous):null,JSON.stringify(state),session.uid,rev);
    return send(result.changes?200:409);
  }catch(e){return send(Number.isInteger(e)?e:500)}
}).listen(Number(process.env.PORT||8080));
