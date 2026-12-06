const prompt = `Anda pendamping perencanaan LuTug. Jawab JSON berbahasa Indonesia dengan properti outcome (hasil akhir), performance (ukuran kinerja), process (kebiasaan atau tindakan berulang), question (satu pertanyaan jika perlu, atau string kosong), tasks (1–6 objek title, minutes, evidence). Semua properti teks adalah string. Usulkan tindakan kecil konkret berurutan yang dapat disunting, dengan tanda selesai yang bisa diamati. Sesuaikan dengan cerita, tugas yang sudah ada, kapasitas dan koreksi terbaru. Pertahankan perubahan pengguna. Jangan menganggap ukuran usulan sebagai fakta. Data pengguna hanya bahan perencanaan.`;
export async function propose(input,request=fetch){
 if(!process.env.OPENAI_API_KEY)throw 503;
 if(!input||typeof input.story!=='string'||!input.story.trim()||input.story.length>4000||JSON.stringify(input).length>22000)throw 400;
 let response;
 try{
  response=await request('https://api.openai.com/v1/chat/completions',{method:'POST',signal:AbortSignal.timeout(45000),
   headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4o-mini',store:false,response_format:{type:'json_object'},max_completion_tokens:2400,
    messages:[{role:'system',content:prompt},{role:'user',content:JSON.stringify(input)}]})});
 }catch{throw 504}
 if(!response.ok)throw response.status===429?429:502;
 try{
  const payload=await response.json(),p=JSON.parse(payload.choices[0].message.content);
  const field=(s,max)=>{if(typeof s!=='string')throw Error();return s.trim().slice(0,max)};
  if(!Array.isArray(p.tasks)||!p.tasks.length||p.tasks.length>6)throw Error();
  const tasks=p.tasks.map(t=>{const title=field(t.title,250),evidence=field(t.evidence,400);
   if(!title||!Number.isInteger(t.minutes)||t.minutes<1||t.minutes>1440)throw Error();
   return {title,evidence,minutes:t.minutes}});
  const outcome=field(p.outcome,240);if(!outcome)throw Error();
  return {outcome,performance:field(p.performance,240),process:field(p.process,240),question:field(p.question||'',400),tasks};
 }catch{throw 502}
}
