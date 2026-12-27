(() => {
  const folders={electrical:'ELEKTRİK PROJELERİ VE ŞEMALARI',manuals:'SERVİS MANUELLERİ'};
  const encodePath=path=>path.split('/').map(encodeURIComponent).join('/');
  async function listFiles(key){
    const response=await fetch('./docs-manifest.json',{cache:'no-store'});
    if(!response.ok)throw Error('Dosya listesi alınamadı ('+response.status+'). Daha sonra tekrar deneyin.');
    const manifest=await response.json();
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
