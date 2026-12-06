import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {once} from 'node:events';
const dir=mkdtempSync('./test-data-');
const server=spawn(process.execPath,['--import','./verify-mail-mock.mjs','server.mjs'],{env:{...process.env,PORT:'18765',MAILKETING_TOKEN:'test',MAILKETING_FROM:'app@example.org',LOCAL_HTTP:'1',DATA_DIR:dir}});
const url='http://127.0.0.1:18765';
const post=(path,data,account={})=>fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json','X-LuTug':'1',cookie:account.cookie||'','X-Workspace-Token':account.nonce||''},body:JSON.stringify(data)});
async function read(cookie){
 const html=await(await fetch(url,{headers:{cookie}})).text();
 return JSON.parse(html.match(/const account=(.+);\n/)[1]);
}
async function open(path,credentials){
 if(path==='/register'){assert.equal((await post('/request-register',{...credentials,email:credentials.name+'@example.org'})).status,200);credentials={...credentials,code:readFileSync(dir+'/test-code','utf8')};}
 const r=await post(path,credentials);assert.equal(r.status,200);
 const cookie=r.headers.getSetCookie()[0].split(';')[0];
 return {cookie,...await read(cookie)};
}
try{
 for(let i=0;i<50;i++){try{await fetch(url);break}catch{await new Promise(r=>setTimeout(r,100))}}
 const credentials={name:'alice',password:randomUUID()};
 const a=await open('/register',credentials);
 const b=await open('/register',{...credentials,name:'bob'});
 const change={rev:0,state:{tasks:[{title:'contoh'}],settings:{}}};
 assert.equal((await post('/save',change,a)).status,200);
 assert.equal((await post('/save',change,a)).status,409);
 assert.equal((await read(b.cookie)).state,null);
 assert.equal((await post('/save',change,{cookie:b.cookie,nonce:a.nonce})).status,401);
 assert.equal((await post('/logout',{},a)).status,200);
 assert.equal((await post('/save',change,a)).status,401);
 assert.deepEqual((await open('/login',credentials)).state,change.state);
 assert.equal((await post('/request-reset',{name:'alice'})).status,200);
 const reset={name:'alice',password:randomUUID(),code:readFileSync(dir+'/test-code','utf8')};
 assert.equal((await post('/reset',{...reset,code:'invalid'})).status,400);
 assert.equal((await post('/reset',reset)).status,200);
 assert.equal((await post('/reset',reset)).status,400);
 assert.equal((await post('/login',credentials)).status,401);
 assert.deepEqual((await open('/login',reset)).state,change.state);
 console.log('Lulus: pemulihan akun, kode salah, kode sekali pakai.');
 console.log('Lulus: registrasi, login, persistensi sesi baru, isolasi akun, konflik revisi, logout.');
}finally{server.kill();if(server.exitCode===null&&server.signalCode===null)await once(server,'exit');rmSync(dir,{recursive:true,force:true})}
