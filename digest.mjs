export function buildDigest(tasks, mode, day, zone){
  const offset=n=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
  const active=tasks.filter(t=>t?.status==='active');
  const late=active.filter(t=>t.due&&t.due<day);
  const title=t=>String(t.title||'Tanpa judul').slice(0,90);
  const dateSort=(a,b)=>String(a.due||'9999').localeCompare(String(b.due||'9999'));
  const lines=[];
  function section(label,items){
    lines.push(label+' ('+items.length+')');
    for(const t of items.slice(0,10))lines.push('• '+(t.due?t.due+' · ':'')+title(t));
    if(!items.length)lines.push('Tidak ada tugas.');
    if(items.length>10)lines.push('… dan '+(items.length-10)+' tugas lainnya');
    lines.push('');
  }
  if(mode==='focus'){
    const ranking=t=>t.highlightDate===day?0:t.due&&t.due<day?1:t.due===day?2:3;
    const list=active.sort((a,b)=>ranking(a)-ranking(b)||(Number(a.priority)||3)-(Number(b.priority)||3)||dateSort(a,b)).slice(0,3);
    lines.push('Fokus hari ini · '+day);
    section('Prioritas pilihan',list);
  }else if(mode==='review'){
    const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone});
    const done=tasks.filter(t=>{
      if(t?.status!=='done'||!t.completedAt||!Number.isFinite(Date.parse(t.completedAt)))return false;
      const d=fmt.format(new Date(t.completedAt));return d>=offset(-6)&&d<=day;
    }).sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt));
    lines.push('Review · '+offset(-6)+' hingga '+day);
    section('Selesai dalam tujuh hari',done);
    section('Masih lewat tenggat',late.sort(dateSort));
  }else{
    lines.push((mode==='week'?'Agenda tujuh hari':'Agenda hari ini')+' · '+day);
    section('Lewat tenggat',late.sort(dateSort));
    section('Jatuh tempo',active.filter(t=>t.due>=day&&t.due<=(mode==='week'?offset(6):day)).sort(dateSort));
  }
  return lines.join('\n').trim();
}
