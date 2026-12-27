(() => {
  const definitions = {
    sts: {
      title: 'STS · Sipariş Takip Sistemi', section: 'sts-section', path: 'workshopOrders', prefix: 'S',
      singular: 'Sipariş', attachment: true, materialImage: true, fields: [
        ['item','Malzeme adı','text',true],
        ['code','Malzeme kodu','text'],
        ['specifications','Özellikleri','textarea'],
        ['quantity','Miktar','number',true],
        ['unit','Birim','select',true,['Adet','Metre','Kg']],
        ['vendor','Sipariş edilen firma','text',true],
        ['requester','Siparişi veren kişi','text',true],
        ['ordered','Sipariş tarihi','autoDate',true],
        ['leadTime','Termin süresi (gün)','number'],
        ['delivered','Teslim edilen miktar','number'],
        ['receiver','Teslim alan kişi','text'],
        ['received','Teslim tarihi','date'],
        ['dispatchNo','İrsaliye no','text'],
        ['receiptNo','Fiş no','text'],
        ['invoiceNo','Fatura no','text'],
        ['status','Durum','select',true,['Teklif veya onay bekliyor','Sipariş verildi','Teslimat bekleniyor','Teslim alındı','İptal']],
        ['description','Ek açıklama','textarea']
      ]
    },
    tbts: {
      title: 'DSTS · Dış Servis Takip Sistemi', section: 'tbts-section', path: 'workshopRepairs', prefix: 'T',
      singular: 'Talep', fields: [
        ['item','Cihaz / Ekipman adı','text',true],
        ['equipmentNo','Makine / Ekipman No','text'],
        ['description','Tamir/Bakım Açıklaması','textarea',true],
        ['vendor','Gönderilen firma','text',true],
        ['sent','Gidiş tarihi','date',true],
        ['received','Dönüş tarihi','date'],
        ['status','Durum','select',true,['Planlandı','Gönderildi','İşlemde','Teklif bekleniyor','Teslim alındı','İptal']],
        ['notes','Notlar','textarea']
      ]
    }
  };
  const element = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const number = (d,n) => d.prefix+'-'+String(n).padStart(5,'0');
  const date = s => s ? s.split('-').reverse().join('.') : '—';
  const today = () => {
    const d = new Date();
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const dayMs=86400000;
  const dayNumber=s=>s?Math.round(Date.parse(s+'T00:00:00Z')/dayMs):null;
  function dueDate(r){
    if(!r.ordered||r.leadTime==null||r.leadTime==='')return '';
    const days=Number(r.leadTime);
    if(!Number.isInteger(days)||days<0)return '';
    const n=dayNumber(r.ordered);
    if(!Number.isFinite(n))return '';
    const d=new Date((n+days)*dayMs);
    return Number.isNaN(d.getTime())?'':d.toISOString().slice(0,10);
  }
  function serviceDays(r){
    const start=dayNumber(r.sent),end=dayNumber(r.received||today());
    return start==null||!Number.isFinite(start)||!Number.isFinite(end)?'':Math.max(0,end-start);
  }
  const transitions={
    'Teklif veya onay bekliyor':['Sipariş verildi','İptal'],
    'Teslimat bekleniyor':['Teslim alındı','İptal'],
    'Teklif bekliyor':['Teklif veya onay bekliyor','İptal'],
    'Yönetici onayı bekliyor':['Teklif veya onay bekliyor','İptal'],
    'Yönetici onaylandı':['Sipariş verildi','İptal'],
    'Hazırlanıyor':['Teklif veya onay bekliyor','Sipariş verildi','İptal'],
    'Sipariş verildi':['Teslimat bekleniyor','Kısmi teslim','Teslim alındı','İptal'],
    'Kısmi teslim':['Kısmi teslim','Teslim alındı'],
    'Teslim alındı':[], 'İptal':[]
  };
  function isOverdue(r){
    const due=dueDate(r);
    return ['Sipariş verildi','Teslimat bekleniyor','Kısmi teslim'].includes(r.status)&&!!due&&due<today();
  }
  function addHistory(record,from,to){
    if(from===to)return record.history||{};
    const id=Date.now()+'-'+Math.random().toString(36).slice(2,9);
    return {...(record.history||{}),[id]:{from:from||'Yeni kayıt',to,at:Date.now()}};
  }
  function orderStage(status){
    if(status==='İptal')return -1;
    if(status==='Teslim alındı')return 3;
    if(['Teslimat bekleniyor','Kısmi teslim'].includes(status))return 2;
    if(status==='Sipariş verildi')return 1;
    return 0;
  }
  function progress(status){
    const box=element('div',null,'order-progress'),stage=orderStage(status);
    if(stage<0){box.textContent='İptal';return box}
    ['Teklif / onay','Sipariş verildi','Teslimat bekleniyor','Teslim alındı'].forEach((label,i)=>{
      const step=element('div',null,'order-step '+(i<stage?'passed':i===stage?'current':''));
      step.append(element('span',i<stage?'✓':String(i+1)),element('small',label));box.append(step);
    });
    return box;
  }
  async function placeOrder(id){
    if(!confirm('Sipariş verildi olarak işaretlensin mi?'))return;
    try{
      const ref=firebaseDb.ref(modules.sts.d.path+'/'+id);
      const result=await ref.transaction(r=>{
        if(!r||orderStage(r.status)>0||r.status==='İptal')return;
        const history=addHistory(r,r.status,'Sipariş verildi');
        const next={...r,history};
        return {...next,status:'Teslimat bekleniyor',history:addHistory(next,'Sipariş verildi','Teslimat bekleniyor'),updatedAt:Date.now()};
      });
      if(!result.committed)alert('Sipariş durumu değişmiş. Listeyi kontrol edin.');
    }catch(err){alert('Durum güncellenemedi: '+err.message)}
  }
  function receiveOrder(id){
    const m=modules.sts,r=m.records[id];if(!r)return;
    dialog.replaceChildren();
    const form=element('form'),grid=element('div',null,'workshop-grid'),inputs={};
    form.append(element('h2',number(m.d,r.number)+' · Teslim al'));
    for(const [key,label,type,required] of [
      ['receiver','Teslim alan kişi','text',true],['received','Teslim tarihi','date',true],
      ['dispatchNo','İrsaliye no','text',false],['receiptNo','Fiş no','text',false],['invoiceNo','Fatura no','text',false]
    ]){
      const l=element('label',label+(required?' *':'')),input=element('input');
      input.type=type;input.required=required;input.value=r[key]||(key==='received'?today():'');
      if(key==='received'&&r.ordered)input.min=r.ordered;
      inputs[key]=input;l.append(input);grid.append(l);
    }
    const actions=element('div',null,'workshop-actions'),save=element('button','Teslimi kaydet','btn primary');save.type='submit';
    actions.append(button('Vazgeç','btn',()=>dialog.close()),save);form.append(grid,actions);dialog.append(form);
    form.onsubmit=async e=>{
      e.preventDefault();save.disabled=true;
      try{
        const values=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]));
        if(!values.receiver||!values.received||values.received<(r.ordered||''))throw Error('Teslim alan kişi ve geçerli teslim tarihi gerekli.');
        const result=await firebaseDb.ref(m.d.path+'/'+id).transaction(current=>{
          if(!current||!['Teslimat bekleniyor','Sipariş verildi','Kısmi teslim'].includes(current.status))return;
          return {...current,...values,delivered:current.quantity||current.delivered||'',status:'Teslim alındı',
            history:addHistory(current,current.status,'Teslim alındı'),updatedAt:Date.now()};
        });
        if(!result.committed)throw Error('Sipariş durumu değişmiş. Listeyi kontrol edin.');
        dialog.close();
      }catch(err){alert('Teslim kaydedilemedi: '+err.message)}finally{save.disabled=false}
    };
    dialog.showModal();
  }
  const modules = {};
  const anchor = document.getElementById('form-section');
  const dialog = element('dialog', null, 'workshop-dialog');
  document.body.append(dialog);
  const style = element('style');
  style.textContent = `
    .workshop-toolbar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:16px 0}
    .workshop-toolbar input,.workshop-toolbar select,.workshop-dialog input,.workshop-dialog select,.workshop-dialog textarea{padding:10px;border:1px solid #b8c5d3;border-radius:8px;font:inherit;color:#17283c;background:white}
    .workshop-toolbar input{flex:1;min-width:160px}
    .workshop-summary{margin:12px 0;color:#475569;font-weight:600}
    .workshop-table{overflow:auto}.workshop-table table{width:100%;border-collapse:collapse;text-align:left}
    .workshop-table th,.workshop-table td{padding:10px;border-bottom:1px solid #dce4ed;vertical-align:top}
    .workshop-dialog{border:1px solid #b8c5d3;border-radius:14px;width:min(620px,90vw);max-height:85vh;color:#17283c}
    .workshop-dialog::backdrop{background:#14283f88}
    .workshop-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0}
    .workshop-grid label{display:flex;flex-direction:column;gap:5px}.workshop-grid .full{grid-column:1/-1}
    .workshop-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
    .order-progress{display:flex;min-width:270px;margin:8px 0}
    .order-step{position:relative;flex:1;text-align:center;color:#64748b;font-size:12px}
    .order-step:not(:last-child)::after{content:'';position:absolute;top:12px;left:60%;width:80%;height:3px;background:#cbd5e1}
    .order-step.passed:not(:last-child)::after{background:#16805d}
    .order-step span{position:relative;z-index:1;display:block;width:25px;height:25px;line-height:25px;border-radius:50%;background:#e2e8f0;margin:0 auto 4px}
    .order-step.passed span{background:#16805d;color:white}
    .order-step.current span{background:#1264b2;color:white}
    .order-step small{display:block;padding:0 3px}
    @media(max-width:520px){.workshop-grid{grid-template-columns:1fr}}
  `;
  document.head.append(style);
  function button(text, cls, fn) {
    const b = element('button',text,cls || 'btn');
    b.type = 'button'; b.onclick = fn; return b;
  }
  for (const [key,d] of Object.entries(definitions)) {
    const section = element('section',null,'card hidden');
    section.id = d.section;
    section.append(element('div',d.title,'card-title'));
    const toolbar = element('div',null,'workshop-toolbar');
    const search = element('input'); search.type='search'; search.placeholder='Numara, malzeme veya firma ara';
    const filter = element('select'); filter.append(element('option','Tüm durumlar')); filter.firstChild.value='';
    for (const s of d.fields.find(f=>f[0]==='status')[4]) {
      const o=element('option',s);o.value=s;filter.append(o);
    }
    const add=button('+ Yeni '+d.singular,'btn primary',()=>edit(key));
    const exportButton=button('Excel’e Aktar','btn',()=>exportExcel(key));
    toolbar.append(add,search,filter,exportButton);section.append(toolbar);
    const summary=element('div','Firebase bağlantısı bekleniyor…','workshop-summary');
    const tableWrap=element('div',null,'workshop-table');
    section.append(summary,tableWrap);anchor.before(section);
    modules[key]={d,section,search,filter,summary,tableWrap,records:{},ready:false};
    search.oninput=filter.onchange=()=>render(key);
  }
  function render(key) {
    const m=modules[key],d=m.d;
    const columns=d.fields.filter(f=>key==='sts'?['item','vendor','ordered','status'].includes(f[0]):f[0]!=='notes');
    const all=Object.entries(m.records);
    const q=m.search.value.toLocaleLowerCase('tr-TR'),f=m.filter.value;
    const list=all.filter(([id,r])=>
      (!f||r.status===f) && [number(d,r.number),...d.fields.map(([k])=>r[k]||'')].join(' ').toLocaleLowerCase('tr-TR').includes(q)
    ).sort((a,b)=>b[1].number-a[1].number);
    if(m.ready)m.summary.textContent='Toplam '+all.length+' · Açık '+all.filter(([,r])=>!['Teslim alındı','İptal'].includes(r.status)).length+
      (key==='sts'?' · Geciken '+all.filter(([,r])=>isOverdue(r)).length:'');
    m.tableWrap.replaceChildren();
    if(!list.length){m.tableWrap.append(element('p','Gösterilecek kayıt yok.'));return}
    const table=element('table'),head=element('thead'),hr=element('tr');
    hr.append(element('th',d.singular+' no'));
    for(const f of columns)hr.append(element('th',f[1]));
    if(key==='sts')hr.append(element('th','Süreç'));
    if(key==='sts'){hr.append(element('th','Tahmini teslim'),element('th','Kalan miktar'))}
    else hr.append(element('th','Serviste geçen gün'));
    if(d.materialImage)hr.append(element('th','Malzeme resmi'));
    if(d.attachment)hr.append(element('th','Fiş / İrsaliye / Fatura'));
    hr.append(element('th',''));head.append(hr);table.append(head);
    const body=element('tbody');
    for(const [id,r] of list){
      const tr=element('tr');tr.append(element('td',number(d,r.number)));
      for(const [k,,type] of columns)tr.append(element('td',['date','autoDate'].includes(type)?date(r[k]):r[k]??'—'));
      if(key==='sts'){const cell=element('td');cell.append(progress(r.status));tr.append(cell)}
      if(key==='sts'){
        tr.append(element('td',date(dueDate(r))+(isOverdue(r)?' · Gecikti':'')));
        const remaining=r.quantity!==''&&r.quantity!=null?Math.max(0,Number(r.quantity)-Number(r.delivered||0)):null;
        tr.append(element('td',remaining==null?'—':remaining+' '+(r.unit||'')));
      }else{
        const days=serviceDays(r);tr.append(element('td',days===''?'—':days));
      }
      if(d.materialImage){
        const cell=element('td');
        if(r.materialImage)cell.append(button('Görüntüle','btn',()=>viewImage(r.materialImage,'Malzeme resmi')));
        else cell.textContent='—';
        tr.append(cell);
      }
      if(d.attachment){
        const cell=element('td');
        if(r.documentImage)cell.append(button('Görüntüle','btn',()=>viewImage(r.documentImage)));
        else cell.textContent='—';
        tr.append(cell);
      }
      const td=element('td');
      if(key==='sts'){
        if(orderStage(r.status)===0)td.append(button('Sipariş verildi','btn primary',()=>placeOrder(id)));
        if(['Teslimat bekleniyor','Sipariş verildi','Kısmi teslim'].includes(r.status))td.append(button('Teslim al','btn primary',()=>receiveOrder(id)));
        td.append(button('Excel','btn',()=>exportExcel(key,id)));
        td.append(button('Yazdır','btn',()=>printOrder(id)));
      }
      if(key!=='sts'||!['Teslim alındı','İptal'].includes(r.status))td.append(button('Düzenle','btn',()=>edit(key,id)));
      tr.append(td);body.append(tr);
    }
    table.append(body);m.tableWrap.append(table);
  }
  function exportExcel(key,id) {
    const m=modules[key],d=m.d;
    if(!m.ready){alert('Firebase verileri henüz yüklenmedi.');return}
    if(!window.XLSX){alert('Excel kütüphanesi yüklenemedi. İnternet bağlantısını kontrol edin.');return}
    const records=(id?(m.records[id]?[m.records[id]]:[]):Object.values(m.records)).sort((a,b)=>b.number-a.number);
    if(!records.length){alert('Aktarılacak kayıt bulunmuyor.');return}
    const fields=d.fields;
    const headers=[d.singular+' no',...fields.map(f=>f[1])];
    if(d.materialImage)headers.push('Malzeme resmi var mı?');
    if(d.attachment)headers.push('Fiş / İrsaliye / Fatura görüntüsü var mı?');
    const rows=records.map(r=>{
      const row=[number(d,r.number),...fields.map(([k,,type])=>{
        const value=r[k]??'';
        if(type==='number'&&value!==''&&Number.isFinite(Number(value)))return Number(value);
        if(['date','autoDate'].includes(type))return value?date(value):'';
        return String(value);
      })];
      if(d.materialImage)row.push(r.materialImage?'Var':'Yok');
      if(d.attachment)row.push(r.documentImage?'Var':'Yok');
      return row;
    });
    const sheet=XLSX.utils.aoa_to_sheet([headers,...rows]);
    sheet['!cols']=headers.map(h=>({wch:Math.min(32,Math.max(16,h.length+3))}));
    sheet['!autofilter']={ref:sheet['!ref']};
    const book=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book,sheet,key==='sts'?'Siparişler':'Dış Servis');
    XLSX.writeFile(book,(key==='sts'?'STS':'DSTS')+'-'+(id?number(d,records[0].number):today())+'.xlsx');
  }
  function printOrder(id){
    const m=modules.sts,r=m.records[id];
    if(!r)return;
    const page=window.open('','_blank');
    if(!page){alert('Yazdırma penceresi açılamadı. Açılır pencerelere izin verin.');return}
    const doc=page.document;
    doc.title=number(m.d,r.number);
    const style=doc.createElement('style');
    style.textContent='body{font:15px Arial,sans-serif;color:#17283c;margin:32px}h1{font-size:22px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:9px;text-align:left;vertical-align:top;white-space:pre-wrap}th{width:32%}';
    doc.head.append(style);
    const h=doc.createElement('h1');h.textContent='Sipariş Formu · '+number(m.d,r.number);doc.body.append(h);
    const table=doc.createElement('table');
    for(const [key,label,type] of m.d.fields){
      const tr=doc.createElement('tr'),th=doc.createElement('th'),td=doc.createElement('td');
      th.textContent=label;td.textContent=['date','autoDate'].includes(type)?date(r[key]):r[key]||'—';
      tr.append(th,td);table.append(tr);
    }
    doc.body.append(table);
    const images=[];
    for(const [key,label] of [['materialImage','Malzeme resmi'],['documentImage','Fiş / İrsaliye / Fatura']]){
      if(!r[key])continue;
      const title=doc.createElement('h3'),img=doc.createElement('img');
      title.textContent=label;img.style.cssText='max-width:100%;max-height:420px';
      images.push(new Promise(resolve=>{img.onload=img.onerror=resolve;img.src=r[key]}));
      doc.body.append(title,img);
    }
    Promise.all(images).then(()=>{page.focus();page.print()});
  }
  async function prepareImage(file) {
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('JPG, PNG veya WebP görüntüsü seçin.');
    if(file.size>12*1024*1024)throw Error('Görüntü en fazla 12 MB olabilir.');
    const url=URL.createObjectURL(file);
    try{
      const image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Görüntü açılamadı.'));image.src=url});
      let scale=Math.min(1,2400/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      for(let attempt=0;attempt<8;attempt++){
        canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
        ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        const data=canvas.toDataURL('image/jpeg',Math.max(.65,.92-attempt*.04));
        if(data.length<=2*1024*1024)return data;
        scale*=.88;
      }
      throw Error('Görüntü çok büyük. Daha küçük bir görüntü seçin.');
    }finally{URL.revokeObjectURL(url)}
  }
  function viewImage(src,caption='Belge görüntüsü') {
    if(!/^data:image\/jpeg;base64,/.test(src)){alert('Görüntü biçimi desteklenmiyor.');return}
    const viewer=element('dialog',null,'workshop-dialog');
    viewer.style.width='min(1000px,95vw)';
    const image=element('img');image.src=src;image.alt=caption;
    image.style.cssText='display:block;max-width:100%;max-height:70vh;margin:12px auto;object-fit:contain';
    const close=button('Kapat','btn',()=>viewer.close());
    viewer.append(element('h2',caption),image,close);
    viewer.onclose=()=>viewer.remove();document.body.append(viewer);viewer.showModal();
  }
  function edit(key,id) {
    const m=modules[key],d=m.d,r=id?m.records[id]:null;
    if(!m.ready){alert('Firebase bağlantısı henüz hazır değil.');return}
    dialog.replaceChildren();
    const form=element('form'),title=element('h2',r?number(d,r.number)+' · Düzenle':'Yeni '+d.singular);
    const grid=element('div',null,'workshop-grid'),inputs={};
    for(const [k,label,type,required,options] of d.fields){
      if(key==='sts'&&['delivered','receiver','received','dispatchNo','receiptNo','invoiceNo'].includes(k))continue;
      const l=element('label',label+(required?' *':''),type==='textarea'?'full':'');
      const input=element(type==='textarea'?'textarea':type==='select'?'select':'input');
      if(type==='select')for(const s of (key==='sts'&&k==='status'&&r?[r.status,...(transitions[r.status]||[])]:options))input.append(element('option',s));
      else if(type==='autoDate'){input.type='date';input.readOnly=true;}
      else if(type!=='textarea')input.type=type;
      else input.rows=3;
      if(type==='number'){input.min=k==='quantity'?'0.000001':'0';input.step=k==='quantity'?'any':'1'}
      input.required=!!required;
      if(type==='autoDate')input.value=r?.[k]||today();
      else if(r)input.value=r[k]??'';
      else if(type==='date'&&['sent','ordered'].includes(k))input.value=today();
      if(key==='sts'&&k==='status'){input.value=r?.status||'Teklif veya onay bekliyor';input.disabled=true}
      if(key==='sts'&&k==='delivered'&&!r){input.value='';input.disabled=true}
      inputs[k]=input;l.append(input);grid.append(l);
    }
    const images={},pending=new Set();
    const attachments=[];
    if(d.materialImage)attachments.push(['materialImage','Malzeme resmi']);
    if(d.attachment)attachments.push(['documentImage','Fiş / İrsaliye / Fatura Görüntüsü']);
    for(const [imageKey,caption] of attachments){
      images[imageKey]=r?.[imageKey]||'';
      let imageVersion=0;
      const label=element('label',caption+' (isteğe bağlı)','full');
      const file=element('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';
      const preview=element('div');
      function refreshPreview(){
        preview.replaceChildren();
        if(images[imageKey]){
          preview.append(button('Görüntüle','btn',()=>viewImage(images[imageKey],caption)));
          preview.append(button('Görüntüyü kaldır','btn',()=>{
            imageVersion++;images[imageKey]='';pending.delete(imageKey);save.disabled=pending.size>0;file.value='';refreshPreview();
          }));
        }
      }
      file.onchange=async()=>{
        const selected=file.files[0];if(!selected)return;
        const version=++imageVersion;pending.add(imageKey);save.disabled=true;
        try{
          const image=await prepareImage(selected);
          if(version===imageVersion){images[imageKey]=image;refreshPreview()}
        }catch(err){if(version===imageVersion){alert(err.message);file.value=''}}
        finally{if(version===imageVersion){pending.delete(imageKey);save.disabled=pending.size>0}}
      };
      label.append(file,preview);grid.append(label);refreshPreview();
    }
    const actions=element('div',null,'workshop-actions');
    const save=element('button','Kaydet','btn primary');save.type='submit';
    const cancel=button('Vazgeç','btn',()=>dialog.close());
    if(r)actions.append(button('Sil','btn',async()=>{
      if(!confirm('Bu kayıt silinsin mi?'))return;
      try{await firebaseDb.ref(d.path+'/'+id).remove();dialog.close()}catch(e){alert('Kayıt silinemedi: '+e.message)}
    }));
    actions.append(cancel,save);form.append(title,grid);
    if(r?.history){
      const history=element('details'),summary=element('summary','Durum geçmişi');
      history.append(summary);
      for(const event of Object.values(r.history).sort((a,b)=>b.at-a.at)){
        history.append(element('p',new Date(event.at).toLocaleString('tr-TR')+' · '+event.from+' → '+event.to));
      }
      form.append(history);
    }
    form.append(actions);dialog.append(form);
    form.onsubmit=async e=>{
      e.preventDefault();save.disabled=true;
      try{
        const values=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value.trim()]));
        if(key==='sts')values.status=r?.status||'Teklif veya onay bekliyor';
        if(d.fields.some(f=>f[0]==='ordered'))values.ordered=r?.ordered||today();
        if(key==='sts'){
          const quantity=Number(values.quantity),delivered=Number(r?.delivered||0);
          if(!Number.isFinite(quantity)||quantity<=0||delivered>quantity)throw Error('Miktar geçersiz.');
        }
        if(values.received&&values.received<(values.sent||values.ordered||''))throw Error('Dönüş/teslim tarihi başlangıç tarihinden önce olamaz.');
        if(key==='tbts'&&values.received&&values.status!=='Teslim alındı')throw Error('Dönüş tarihi için durum Teslim alındı olmalıdır.');
        if(values.status==='Teslim alındı'&&!values.received)values.received=today();
        let recordId=id,recordNumber=r?.number;
        if(!r){
          const result=await firebaseDb.ref('meta/workshopCounters/'+key).transaction(n=>(Number(n)||0)+1);
          if(!result.committed)throw Error('Numara oluşturulamadı.');
          recordNumber=result.snapshot.val();recordId=firebaseDb.ref(d.path).push().key;
        }
        if(pending.size)throw Error('Görüntü hazırlanıyor.');
        const retained={...r};
        for(const [imageKey] of attachments)delete retained[imageKey];
        const changes={...values,...Object.fromEntries(Object.entries(images).filter(([,v])=>v)),number:recordNumber,updatedAt:Date.now()};
        const ref=firebaseDb.ref(d.path+'/'+recordId);
        if(r){
          const result=await ref.transaction(current=>{
            if(!current||current.updatedAt!==r.updatedAt)return;
            return {...retained,...changes,history:addHistory(current,current.status,values.status)};
          });
          if(!result.committed)throw Error('Kayıt başka biri tarafından değiştirildi. Formu kapatıp güncel kaydı açın.');
        }else{
          await ref.set({...changes,history:addHistory({},null,values.status)});
        }
        dialog.close();
      }catch(err){alert('Kayıt yapılamadı: '+err.message)}finally{save.disabled=false}
    };
    dialog.showModal();
  }
  let attached=false;
  function connect(){
    if(attached||typeof firebaseDb==='undefined'||!firebaseDb||!firebaseAuthReady)return;
    attached=true;
    for(const [key,m] of Object.entries(modules)){
      firebaseDb.ref(m.d.path).on('value',snap=>{
        m.records=snap.val()||{};m.ready=true;render(key);
      },err=>{m.ready=false;m.summary.textContent='Veriler okunamadı: '+err.message});
    }
  }
  connect();
  const timer=setInterval(()=>{connect();if(attached)clearInterval(timer)},1500);
})();
