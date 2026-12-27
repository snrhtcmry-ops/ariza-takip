(() => {
  const root=document.getElementById('dis-talep-section');
  if(!root)return;
  const el=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
  const form=el('form'),fields={};
  for(const [key,label,tag] of [
    ['subject','Talep edilen konu','input'],['description','Açıklama','textarea'],['requester','Talep eden','input']
  ]){
    const group=el('div');group.className='group';
    const title=el('label',label+' *'),input=el(tag);input.required=true;
    if(tag==='textarea')input.rows=4;
    title.append(input);group.append(title);form.append(group);fields[key]=input;
  }
  const save=el('button','Kaydet');save.type='submit';save.className='btn primary';
  const cancel=el('button','Vazgeç');cancel.type='button';cancel.className='btn';cancel.hidden=true;
  const excel=el('button','Excel’e Aktar');excel.type='button';excel.className='btn';
  const actions=el('div');actions.className='row';actions.append(save,cancel,excel);form.append(actions);
  const message=el('p','Bağlantı bekleniyor…'),list=el('div');
  list.style.overflowX='auto';root.append(form,message,list);
  let records={},editing=null,ready=false,attached=false;
  function reset(){editing=null;form.reset();save.textContent='Kaydet';cancel.hidden=true}
  cancel.onclick=reset;
  function action(label,fn){const b=el('button',label);b.type='button';b.className='btn small';b.onclick=fn;return b}
  function render(){
    list.replaceChildren();
    const entries=Object.entries(records).sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));
    message.textContent='Toplam talep: '+entries.length;
    if(!entries.length)return;
    const table=el('table'),head=el('tr');
    for(const label of ['Talep edilen konu','Açıklama','Talep eden',''])head.append(el('th',label));
    table.append(head);
    for(const [id,r] of entries){
      const row=el('tr');
      for(const k of ['subject','description','requester'])row.append(el('td',r[k]||'—'));
      const cell=el('td');
      cell.append(action('Düzenle',()=>{
        editing=id;for(const k of Object.keys(fields))fields[k].value=r[k]||'';
        save.textContent='Değişiklikleri kaydet';cancel.hidden=false;fields.subject.focus();
      }));
      cell.append(action('Sil',async()=>{
        if(!confirm('Talep silinsin mi?'))return;
        try{await firebaseDb.ref('otherRequests/'+id).remove();if(editing===id)reset()}
        catch(e){alert('Talep silinemedi: '+e.message)}
      }));
      row.append(cell);table.append(row);
    }
    list.append(table);
  }
  form.onsubmit=async e=>{
    e.preventDefault();if(!ready){alert('Bağlantı henüz hazır değil.');return}
    const values=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]));
    if(Object.values(values).some(v=>!v)){alert('Üç alanı da doldurun.');return}
    save.disabled=true;
    try{
      if(editing)await firebaseDb.ref('otherRequests/'+editing).update(values);
      else await firebaseDb.ref('otherRequests').push().set({...values,createdAt:Date.now()});
      reset();
    }catch(err){alert('Talep kaydedilemedi: '+err.message)}finally{save.disabled=false}
  };
  excel.onclick=()=>{
    if(!ready||!Object.keys(records).length){alert('Aktarılacak kayıt yok.');return}
    if(!window.XLSX){alert('Excel bileşeni yüklenemedi.');return}
    const rows=[['Talep edilen konu','Açıklama','Talep eden'],...Object.values(records).map(r=>[r.subject||'',r.description||'',r.requester||''])];
    const book=XLSX.utils.book_new(),sheet=XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols']=[{wch:35},{wch:60},{wch:25}];
    XLSX.utils.book_append_sheet(book,sheet,'Talepler');XLSX.writeFile(book,'Ariza-Bakim-Disi-Talepler.xlsx');
  };
  function connect(){
    if(attached||typeof firebaseDb==='undefined'||!firebaseDb||!firebaseAuthReady)return;
    attached=true;
    firebaseDb.ref('otherRequests').on('value',snap=>{records=snap.val()||{};ready=true;render()},
      err=>{ready=false;message.textContent='Kayıtlar okunamadı: '+err.message});
  }
  connect();const timer=setInterval(()=>{connect();if(attached)clearInterval(timer)},1500);
})();
