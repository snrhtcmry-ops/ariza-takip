(() => {
  const folders={electrical:'ELEKTRİK PROJELERİ VE ŞEMALARI',manuals:'SERVİS MANUELLERİ'};
  const encodePath=path=>path.split('/').map(encodeURIComponent).join('/');
  const manifest={
  "electrical": [],
  "manuals": [
    "SCHNEİDER ATV12.pdf",
    "Abb ACS310_modbus_parametre.pdf",
    "ATV312-Turkce-Programlama-Klavuzu.pdf",
    "danfoss vlt fc51.pdf",
    "DELTA_VFD-E_SERISI_HIZ_KONTROL_CiHAZI_KULLANIM_KLAVUZU.pdf",
    "sch ATV12_User_Manual_TR.pdf",
    "Schneider ATV Sürücü Parametre Ayarları.xlsx",
    "VFD-EL-W Sensorless Vector Control Compact Drive.pdf",
    "YASKAWA_V1000_TURKCE_KULLANMA_KLAVUZU.pdf"
  ]
};
  async function listFiles(key){
    if(!Array.isArray(manifest[key]))throw Error('Klasör listesi okunamadı.');
    return manifest[key].filter(name=>typeof name==='string'&&(key==='manuals'?/\.(pdf|xlsx)$/i:/\.pdf$/i).test(name)&&!name.split('/').includes('..'))
      .map(name=>({name:name.split('/').pop(),path:folders[key]+'/'+name}));
  }
  window.openDocumentList=async key=>{
    const folder=folders[key],target=document.getElementById(key+'-files');
    if(!folder||!target)return;
    showSection(key+'-section');
    target.textContent='Dosyalar yükleniyor…';
    try{
      const files=(await listFiles(key)).sort((a,b)=>a.path.localeCompare(b.path,'tr'));
      target.replaceChildren();
      if(!files.length){target.textContent='Henüz dosya eklenmedi.';return}
      for(const file of files){
        const link=document.createElement('a');
        link.className='btn';
        link.style.cssText='display:block;text-align:left;margin:8px 0';
        link.href='./'+encodePath(file.path);
        link.download=file.name;
        link.textContent='📥 '+file.path.slice(folder.length+1);
        target.append(link);
      }
    }catch(err){target.textContent=err.message||'Dosya listesi alınamadı.'}
  };
})();
