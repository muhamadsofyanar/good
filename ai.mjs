const prompt = `Anda pendamping perencanaan LuTug. Jawab JSON berbahasa Indonesia dengan properti outcome (hasil akhir), performance (ukuran kinerja), process (kebiasaan atau tindakan berulang), question (satu pertanyaan jika perlu, atau string kosong), tasks (1–6 objek title, minutes, evidence). Semua properti teks adalah string. Usulkan tindakan kecil konkret berurutan yang dapat disunting, dengan tanda selesai yang bisa diamati. Sesuaikan dengan cerita, tugas yang sudah ada, kapasitas dan koreksi terbaru. Pertahankan perubahan pengguna. Jangan menganggap ukuran usulan sebagai fakta. Data pengguna hanya bahan perencanaan.`;
export async function propose(input,request=fetch){
 const portal=process.env.CODING_PORTAL_API_KEY?.trim();
 const key=portal||process.env.OPENAI_API_KEY;
 if(!key)throw 503;
 const base=portal?'https://coding-portal.premiumportal.id/api/v1':'https://api.openai.com/v1';
 const headers={Authorization:'Bearer '+key,'Content-Type':'application/json'};
 if(!input||typeof input.story!=='string'||!input.story.trim()||input.story.length>4000||JSON.stringify(input).length>22000)throw 400;
 const split=input.kind==='split';
 if(split&&(!Number.isInteger(input.budget)||input.budget<1||input.budget>1440))throw 400;
 const instruction=split?'Pecah tugas dalam story menjadi 1–6 tindakan kecil baru, konkret, berurutan. Hindari duplikasi existing. Total menit seluruh langkah maksimal budget. Jawab hanya JSON {"tasks":[{"title":"tindakan","minutes":1,"evidence":"tanda selesai"}]}. Gunakan bahasa Indonesia.':prompt;
 let response;
 try{
  let model=portal?process.env.CODING_PORTAL_MODEL?.trim():process.env.OPENAI_MODEL||'gpt-4o-mini';
  if(!model){
   const models=await request(base+'/models',{headers,signal:AbortSignal.timeout(15000)});
   if(!models.ok)throw models.status===429?429:502;
   model=(await models.json()).data?.find(m=>typeof m?.id==='string'&&m.id.trim())?.id;
   if(!model)throw 502;
  }
  response=await request(base+'/chat/completions',{method:'POST',signal:AbortSignal.timeout(45000),
   headers,
   body:JSON.stringify({model,...(portal?{}:{store:false,response_format:{type:'json_object'},max_completion_tokens:2400}),
    messages:[{role:'system',content:instruction},{role:'user',content:JSON.stringify(input)}]})});
 }catch(error){throw Number.isInteger(error)?error:504}
 if(!response.ok)throw response.status===429?429:502;
 try{
  const payload=await response.json(),p=JSON.parse(payload.choices[0].message.content);
  const field=(s,max)=>{if(typeof s!=='string')throw Error();return s.trim().slice(0,max)};
  if(!Array.isArray(p.tasks)||!p.tasks.length||p.tasks.length>6)throw Error();
  const tasks=p.tasks.map(t=>{const title=field(t.title,250),evidence=field(t.evidence,400);
   if(!title||!Number.isInteger(t.minutes)||t.minutes<1||t.minutes>1440)throw Error();
   return {title,evidence,minutes:t.minutes}});
  if(split){
   if(tasks.some(t=>!t.evidence)||tasks.reduce((sum,t)=>sum+t.minutes,0)>input.budget)throw Error();
   return {tasks};
  }
  const outcome=field(p.outcome,240);if(!outcome)throw Error();
  return {outcome,performance:field(p.performance,240),process:field(p.process,240),question:field(p.question||'',400),tasks};
 }catch{throw 502}
}
