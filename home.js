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
      firebaseDb.ref(path).on('value',snap=>put(id,Object.values(snap.val()||{}).filter(include).length),()=>put(id,'—'));
    }
  }
  connect();const timer=setInterval(()=>{connect();if(attached)clearInterval(timer)},1500);
})();
