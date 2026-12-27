(() => {
  const style=document.createElement('style');
  style.textContent=`
    .bots-home-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:12px;margin-top:18px}
    .bots-home-card{display:flex;flex-direction:column;gap:7px;align-items:flex-start;text-align:left;padding:17px;border:1px solid #b8c7d8;border-radius:12px;background:#f4f8fc;color:#18324b;font:inherit;cursor:pointer}
    .bots-home-card:hover{background:#e4effb}.bots-home-card strong{font-size:17px}
    .bots-home-card span{font-size:13px;color:#415a72}.bots-home-card b{font-size:23px;color:#1264b2}
  `;
  document.head.append(style);
  const put=(id,value)=>{const e=document.getElementById(id);if(e)e.textContent=String(value)};
  let serviceRecords=[];
  function renderMachineHistory(){
    const input=document.getElementById('machine-history-search'),target=document.getElementById('machine-history-results');
    if(!input||!target)return;
    const q=input.value.trim().toLocaleUpperCase('tr-TR');
    target.replaceChildren();
    if(!q){target.textContent='Makine / ekipman adı veya numarası girin.';return}
    const matches=(...values)=>values.join(' ').toLocaleUpperCase('tr-TR').includes(q);
    const faults=typeof arizaKayitlari==='undefined'?[]:arizaKayitlari
      .filter(r=>matches(r.lokasyon,r.ekipmanNo)).map(r=>({
        type:'Arıza',name:r.lokasyon,no:r.ekipmanNo,ref:r.kayitNo,status:r.statu,
        text:r.aciklama,time:r.rawDate,closed:r.kapanisTarihi,note:r.teknikNot,events:r.islemGecmisi||[]
      }));
    const services=serviceRecords.filter(r=>matches(r.item,r.equipmentNo)).map(r=>({
      type:'Dış servis',name:r.item,no:r.equipmentNo,ref:'T-'+String(r.number||'').padStart(5,'0'),
      status:r.status,text:r.description,time:r.sent,closed:r.received,note:r.notes
    }));
    const rows=[...faults,...services].sort((a,b)=>(Date.parse(b.time)||0)-(Date.parse(a.time)||0));
    if(!rows.length){target.textContent='Eşleşen kayıt bulunamadı.';return}
    for(const r of rows){
      const card=document.createElement('div');card.style.cssText='border:1px solid #ccd7e3;border-radius:9px;padding:12px;margin:10px 0';
      const title=document.createElement('strong');
      title.textContent=[r.type,r.name,r.no,r.ref].filter(Boolean).join(' · ');
      const meta=document.createElement('p'),d=new Date(r.time);
      meta.textContent=[Number.isNaN(d.getTime())?'':d.toLocaleDateString('tr-TR'),r.status].filter(Boolean).join(' · ');
      const desc=document.createElement('p');desc.textContent=r.text||'';
      card.append(title,meta,desc);
      if(r.note){const note=document.createElement('p');note.textContent='Not: '+r.note;card.append(note)}
      if(r.closed){const closed=document.createElement('p');const d=new Date(r.closed);closed.textContent='Tamamlanma / dönüş: '+(Number.isNaN(d.getTime())?r.closed:d.toLocaleDateString('tr-TR'));card.append(closed)}
      if(r.events?.length){
        const details=document.createElement('details'),summary=document.createElement('summary');
        summary.textContent='İşlem geçmişi';details.append(summary);
        for(const event of r.events){
          const line=document.createElement('p');
          line.textContent=[event.zaman,event.eylemYapan,event.islem].filter(Boolean).join(' · ');
          details.append(line);
        }
        card.append(details);
      }
      target.append(card);
    }
  }
  window.updateMachineHistory=renderMachineHistory;
  window.openMachineHistory=()=>{showSection('machine-history-section');renderMachineHistory()};
  window.openHistoryForTicket=id=>{
    const ticket=arizaKayitlari.find(t=>String(t.id)===String(id));
    if(!ticket)return;
    showSection('machine-history-section');
    document.getElementById('machine-history-search').value=ticket.ekipmanNo||ticket.lokasyon||'';
    renderMachineHistory();
  };
  document.getElementById('machine-history-search')?.addEventListener('input',renderMachineHistory);
  window.updateBotsSummary=()=>{
    if(typeof arizaKayitlari!=='undefined')put('home-fault-count',arizaKayitlari.filter(t=>t.statu!=='Tamamlandı').length);
  };
  let attached=false;
  function connect(){
    window.updateBotsSummary();
    if(attached||typeof firebaseDb==='undefined'||!firebaseDb||!firebaseAuthReady)return;
    attached=true;
    const sources=[
      ['workshopOrders','home-order-count',r=>!['Teslim alındı','İptal'].includes(r.status)],
      ['workshopRepairs','home-service-count',r=>!['Teslim alındı','İptal'].includes(r.status)],
      ['otherRequests','home-request-count',()=>true]
    ];
    for(const [path,id,include] of sources){
      firebaseDb.ref(path).on('value',snap=>{
        const rows=Object.values(snap.val()||{});put(id,rows.filter(include).length);
        if(path==='workshopRepairs'){serviceRecords=rows;renderMachineHistory()}
      },()=>put(id,'—'));
    }
  }
  connect();const timer=setInterval(()=>{connect();if(attached)clearInterval(timer)},1500);
})();
