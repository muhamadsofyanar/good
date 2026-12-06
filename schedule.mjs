import {buildDigest} from './digest.mjs';
const zones=['Asia/Jakarta','Asia/Makassar','Asia/Jayapura'];
export function scheduler(db,deliver){
  db.exec(`CREATE TABLE IF NOT EXISTS schedules(uid INTEGER,provider TEXT,time TEXT,zone TEXT,last TEXT,PRIMARY KEY(uid,provider));
    CREATE TABLE IF NOT EXISTS deliveries(id INTEGER PRIMARY KEY,uid INTEGER,provider TEXT,stamp TEXT,kind TEXT,status TEXT)`);
  const get=(u,p)=>db.prepare('SELECT time,zone FROM schedules WHERE uid=? AND provider=?').get(u,p);
  const clear=(u,p)=>db.prepare('DELETE FROM schedules WHERE uid=? AND provider=?').run(u,p);
  const history=(u,p)=>db.prepare('SELECT stamp,kind,status FROM deliveries WHERE uid=? AND provider=? ORDER BY id DESC LIMIT 5').all(u,p);
  async function send(u,p,message,kind){
    const id=db.prepare('INSERT INTO deliveries(uid,provider,stamp,kind,status) VALUES(?,?,?,?,?)').run(u,p,new Date().toISOString(),kind,'Belum terkonfirmasi').lastInsertRowid;
    await deliver(u,{provider:p,action:'send',message});
    db.prepare("UPDATE deliveries SET status='Diterima penyedia' WHERE id=?").run(id);
  }
  async function handle(uid,data){
    const {provider,action,time,zone}=data;
    if(!['telegram','mailketing','starsender'].includes(provider))throw 400;
    let result={};
    if(action==='schedule'){
      if(time==='')clear(uid,provider);
      else{
        if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!zones.includes(zone)||!(await deliver(uid,{provider,action:'status'})).saved)throw 400;
        db.prepare('INSERT INTO schedules(uid,provider,time,zone) VALUES(?,?,?,?) ON CONFLICT(uid,provider) DO UPDATE SET time=excluded.time,zone=excluded.zone').run(uid,provider,time,zone);
      }
    }else if(action==='send')await send(uid,provider,data.message,'Manual');
    else{
      result=await deliver(uid,data);
      if(action==='remove')clear(uid,provider);
    }
    return {...result,schedule:get(uid,provider)||null,history:history(uid,provider)};
  }
  async function tick(now=new Date()){
    for(const row of db.prepare('SELECT * FROM schedules').all()){
      const {uid,provider,time,zone}=row;
      const local=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
      const [day,clock]=local.split(' ');
      if(clock!==time||row.last===day)continue;
      try{
        if(!db.prepare('UPDATE schedules SET last=? WHERE uid=? AND provider=? AND time=? AND zone=? AND last IS NOT ?').run(day,uid,provider,time,zone,day).changes)continue;
        const user=db.prepare('SELECT state FROM users WHERE id=?').get(uid);
        await send(uid,provider,buildDigest(JSON.parse(user.state)?.tasks||[],'day',day,zone),'Otomatis');
      }catch{/* Outcome remains unconfirmed. Avoid duplicate delivery. */}
    }
  }
  return {handle,tick};
}
