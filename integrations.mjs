import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

export function connections(db, directory) {
  db.exec('CREATE TABLE IF NOT EXISTS connections(uid INTEGER, provider TEXT, secret BLOB, PRIMARY KEY(uid,provider))');
  const path=join(directory,'connections.key');
  try { writeFileSync(path,randomBytes(32),{flag:'wx',mode:0o600}); }
  catch(error){ if(error.code!=='EEXIST')throw error; }
  const key=readFileSync(path);
  const email=/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
  return async function handle(uid,{provider,action,token,to,from,message}){
    if(!['telegram','starsender','mailketing'].includes(provider))throw 400;
    const row=db.prepare('SELECT secret FROM connections WHERE uid=? AND provider=?').get(uid,provider);
    let config;
    if(row){
      const blob=Buffer.from(row.secret);
      const cipher=createDecipheriv('aes-256-gcm',key,blob.subarray(0,12));
      cipher.setAuthTag(blob.subarray(12,28));
      config=JSON.parse(Buffer.concat([cipher.update(blob.subarray(28)),cipher.final()]));
    }
    if(action==='status')return {saved:!!config,to:config?.to||'',from:config?.from||''};
    if(action==='remove'){
      db.prepare('DELETE FROM connections WHERE uid=? AND provider=?').run(uid,provider);
      return {};
    }
    if(action==='save'){
      token=token||config?.token;
      if(typeof token!=='string'||!/^\S{1,512}$/.test(token)||typeof to!=='string'||to.length>254)throw 400;
      if(provider==='telegram'&&(!/^\d+:[\w-]+$/.test(token)||!/^(-?\d+|@[\w]{5,})$/.test(to)))throw 400;
      if(provider==='starsender'&&!/^\+?\d{8,16}$/.test(to))throw 400;
      if(provider==='mailketing'&&(!email.test(to)||typeof from!=='string'||from.length>254||!email.test(from)))throw 400;
      const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv);
      const encrypted=Buffer.concat([cipher.update(JSON.stringify({token,to,from:provider==='mailketing'?from:''})),cipher.final()]);
      db.prepare('INSERT OR REPLACE INTO connections VALUES(?,?,?)').run(uid,provider,Buffer.concat([iv,cipher.getAuthTag(),encrypted]));
      return {};
    }
    if(action!=='send'||!config||typeof message!=='string'||!message.trim()||message.length>3500)throw 400;
    await sendMessage(provider,config,message);
    return {};
  };
}

export async function sendMessage(provider,config,message,subject='Ringkasan LuTug'){
    const headers={'Content-Type':'application/json'};
    let url,payload;
    if(provider==='telegram'){
      url='https://api.telegram.org/bot'+config.token+'/sendMessage';
      payload={chat_id:config.to,text:message};
    } else if(provider==='starsender'){
      url='https://api.starsender.online/api/send';
      headers.Authorization=config.token;
      payload={messageType:'text',to:config.to,body:message};
    } else {
      url='https://api.mailketing.co.id/api/v2/send';
      headers['X-Api-Token']=config.token;
      const content=message.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\n','<br>');
      payload={from_name:'LuTug',from_email:config.from,recipient:config.to,subject,content};
    }
    try{
      const res=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers,body:JSON.stringify(payload)});
      const data=await res.json();
      if(!res.ok||(provider==='telegram'?data.ok:data.success)!==true)throw 502;
    }catch{throw 502;}
}
