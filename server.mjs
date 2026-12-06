import {scheduler} from './schedule.mjs';
import {buildDigest} from './digest.mjs';
import {connections} from './integrations.mjs';
import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes, createHash, scrypt, timingSafeEqual} from 'node:crypto';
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
    if(path==='/login'||path==='/register'){
      const key=req.socket.remoteAddress;
      let limit=limits.get(key);
      if(!limit||limit.until<Date.now())limits.set(key,limit={count:0,until:Date.now()+60000});
      if(++limit.count>30)throw 429;
      const {name,password}=await body(req);
      if(typeof name!=='string'||!/^[a-z0-9_.-]{3,64}$/.test(name)||typeof password!=='string'||password.length<12||password.length>256)throw 400;
      let user=db.prepare('SELECT id,salt,hash FROM users WHERE name=?').get(name);
      const salt=path==='/login'&&user?user.salt:token();
      const hash=await derive(password,salt,64);
      if(path==='/register'){
        const row=db.prepare('INSERT OR IGNORE INTO users(name,salt,hash) VALUES(?,?,?)').run(name,salt,hash);
        if(!row.changes)throw 409;
        user={id:row.lastInsertRowid};
      }else if(!user||!timingSafeEqual(user.hash,hash))throw 401;
      const raw=token();
      db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(raw),user.id,token(),Date.now()+604800000);
      res.setHeader('Set-Cookie',cookie(raw,604800));
      return send(200);
    }
    if(!session||req.headers['x-workspace-token']!==session.nonce)throw 401;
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
