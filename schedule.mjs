import {buildDigest} from './digest.mjs';
const zones=['Asia/Jakarta','Asia/Makassar','Asia/Jayapura'];
const offsets={'Asia/Jakarta':'+07:00','Asia/Makassar':'+08:00','Asia/Jayapura':'+09:00'};
function timing(t,config){
  const due=Date.parse(t.due+'T'+t.dueTime+offsets[config.zone]);
  const choice=t.reminderLead&&t.reminderLead!=='default'?t.reminderLead:config.lead;
  const leads=choice==='both'?[1440,30]:['0','30','1440'].includes(choice)?[Number(choice)]:[];
  return {due,leads};
}
export function scheduler(db,deliver){
  db.exec(`CREATE TABLE IF NOT EXISTS schedules(uid INTEGER,provider TEXT,time TEXT,zone TEXT,last TEXT,PRIMARY KEY(uid,provider));
    CREATE TABLE IF NOT EXISTS deliveries(id INTEGER PRIMARY KEY,uid INTEGER,provider TEXT,stamp TEXT,kind TEXT,status TEXT)`);
  db.exec(`CREATE TABLE IF NOT EXISTS reminder_rules(uid INTEGER,provider TEXT,lead TEXT,zone TEXT,PRIMARY KEY(uid,provider));
    CREATE TABLE IF NOT EXISTS reminder_claims(uid INTEGER,provider TEXT,task TEXT,due INTEGER,lead INTEGER,PRIMARY KEY(uid,provider,task,due,lead))`);
  const rule=(u,p)=>db.prepare('SELECT lead,zone FROM reminder_rules WHERE uid=? AND provider=?').get(u,p);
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
    if(action==='preview'){
      const tasks=JSON.parse(db.prepare('SELECT state FROM users WHERE id=?').get(uid).state)?.tasks||[];
      const task=tasks.find(t=>t?.id===data.id);
      if(!task)return {text:'Tugas belum tersedia di server.'};
      if(task.status!=='active')return {text:task.status==='inbox'?'Masih di Inbox. Aktifkan tugas untuk menjadwalkan pengingat.':'Tugas sudah selesai atau tidak aktif.'};
      if(!task.due||!task.dueTime)return {text:'Isi tanggal dan jam tenggat terlebih dahulu.'};
      if(task.reminderLead==='off')return {text:'Pengingat tugas ini dinonaktifkan.'};
      const rules=db.prepare('SELECT provider,lead,zone FROM reminder_rules WHERE uid=?').all(uid);
      if(!rules.length)return {text:'Aktifkan pengingat kanal melalui Pengaturan → Integrasi.'};
      const lines=[];
      for(const config of rules){
        const {due,leads}=timing(task,config);
        for(const lead of leads){
          const stamp=due-lead*60000;
          if(!Number.isFinite(stamp))continue;
          const claimed=db.prepare('SELECT 1 FROM reminder_claims WHERE uid=? AND provider=? AND task=? AND due=? AND lead=?').get(uid,config.provider,task.id,due,lead);
          const now=Date.now();
          const status=claimed?'Sudah diproses':stamp>now?'Terjadwal':now-stamp<3600000&&(!lead||now<due)?'Menunggu pemeriksaan server':'Waktu terlewat';
          const label={telegram:'Telegram',mailketing:'Email',starsender:'WhatsApp'}[config.provider];
          const zoneLabel={'Asia/Jakarta':'WIB','Asia/Makassar':'WITA','Asia/Jayapura':'WIT'}[config.zone];
          lines.push(label+' · '+new Date(stamp).toLocaleString('id-ID',{timeZone:config.zone,dateStyle:'medium',timeStyle:'short'})+' '+zoneLabel+' · '+status);
        }
      }
      return {text:lines.join('\n')||'Periksa kembali tanggal dan jam tenggat.'};
    }
    if(!['telegram','mailketing','starsender'].includes(provider))throw 400;
    let result={};
    if(action==='reminders'){
      if(data.lead==='off')db.prepare('DELETE FROM reminder_rules WHERE uid=? AND provider=?').run(uid,provider);
      else{
        if(!['0','30','1440','both'].includes(data.lead)||!zones.includes(zone)||!(await deliver(uid,{provider,action:'status'})).saved)throw 400;
        db.prepare('INSERT OR REPLACE INTO reminder_rules VALUES(?,?,?,?)').run(uid,provider,data.lead,zone);
      }
    }else if(action==='schedule'){
      if(time==='')clear(uid,provider);
      else{
        if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!zones.includes(zone)||!(await deliver(uid,{provider,action:'status'})).saved)throw 400;
        db.prepare('INSERT INTO schedules(uid,provider,time,zone) VALUES(?,?,?,?) ON CONFLICT(uid,provider) DO UPDATE SET time=excluded.time,zone=excluded.zone').run(uid,provider,time,zone);
      }
    }else if(action==='test')await send(uid,provider,'Tes kanal LuTug. Koneksi pengiriman dapat digunakan.','Tes kanal');
    else if(action==='send')await send(uid,provider,data.message,'Manual');
    else{
      result=await deliver(uid,data);
      if(action==='remove'){clear(uid,provider);db.prepare('DELETE FROM reminder_rules WHERE uid=? AND provider=?').run(uid,provider);}
    }
    return {...result,reminder:rule(uid,provider)||null,schedule:get(uid,provider)||null,history:history(uid,provider)};
  }
  async function taskAlerts(now){

    db.prepare('DELETE FROM reminder_claims WHERE due<?').run(+now-86400000);
    for(const {uid,provider} of db.prepare('SELECT uid,provider FROM reminder_rules').all()){
      const readTasks=()=>JSON.parse(db.prepare('SELECT state FROM users WHERE id=?').get(uid).state)?.tasks||[];
      const candidates=readTasks();
      let dirty=false;
      for(const old of candidates){
        const t=dirty?readTasks().find(x=>x?.id===old?.id):old;
        const config=rule(uid,provider);
        if(!config)break;
        if(!t||t.status!=='active'||!t.due||!t.dueTime||typeof t.id!=='string')continue;
        const {due,leads}=timing(t,config);
        for(const lead of leads){
          const age=+now-(due-lead*60000);
          if(!Number.isFinite(age)||age<0||age>=3600000||(lead>0&&+now>=due))continue;
          if(!db.prepare('INSERT OR IGNORE INTO reminder_claims VALUES(?,?,?,?,?)').run(uid,provider,t.id,due,lead).changes)continue;
          dirty=true;
          try{await send(uid,provider,'Pengingat LuTug · '+String(t.title).slice(0,250)+'\nTenggat '+t.due+' '+t.dueTime+' ('+config.zone+')','Pengingat tugas')}catch{/* Keep the claim after an uncertain delivery. */}
        }
      }
    }
  }
  async function tick(now=new Date()){
    await taskAlerts(now);
    for(const row of db.prepare('SELECT * FROM schedules').all()){
      const {uid,provider,time,zone}=row;
      const local=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
      const [day,clock]=local.split(' ');
      const minutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3));
      const delay=minutes(clock)-minutes(time);
      if(delay<0||delay>=60||row.last===day)continue;
      try{
        if(!db.prepare('UPDATE schedules SET last=? WHERE uid=? AND provider=? AND time=? AND zone=? AND last IS NOT ?').run(day,uid,provider,time,zone,day).changes)continue;
        const user=db.prepare('SELECT state FROM users WHERE id=?').get(uid);
        await send(uid,provider,buildDigest(JSON.parse(user.state)?.tasks||[],'day',day,zone).slice(0,3500),'Otomatis');
      }catch{/* Outcome remains unconfirmed. Avoid duplicate delivery. */}
    }
  }
  return {handle,tick};
}
