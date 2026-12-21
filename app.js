(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  let source = 'html';
  let zipFile = null;
  let zipEntries = [];
  const HISTORY_KEY = 'deployhub_history_v2';
  const getHistory = () => { try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { return []; } };
  const saveHistory = (items) => localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0,50)));
  const slugify = (v) => v.toLowerCase().trim().replace(/[^a-z0-9-]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,50);
  const notify = (msg) => { const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2600); };
  function navigate(page){
    $$('.page').forEach(p=>p.classList.toggle('active',p.id===`page-${page}`));
    $$('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
    const names={deploy:'Deploy website',history:'Riwayat deploy',account:'Info akun',faq:'Pusat bantuan'};
    $('#crumb').textContent=names[page]||'Workspace';
    if(page==='history') renderHistory(); if(page==='account') renderStats();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  $$('[data-page]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.page)));
  $$('[data-goto="faq"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();navigate('faq')}));
  $$('.segment').forEach(b=>b.addEventListener('click',()=>{
    source=b.dataset.source; $$('.segment').forEach(x=>x.classList.toggle('active',x===b));
    $('#html-source').classList.toggle('hidden',source!=='html'); $('#zip-source').classList.toggle('hidden',source!=='zip');
    $('#summarySource').textContent=source==='html'?'Kode HTML':'File ZIP';
  }));
  $('#siteName').addEventListener('input',e=>{const v=slugify(e.target.value);$('#summaryName').textContent=v||'Belum diatur';});
  $$('input[name="target"]').forEach(r=>r.addEventListener('change',()=>{$$('.target-option').forEach(x=>x.classList.toggle('selected',x.querySelector('input').checked));$('#summaryTarget').textContent=r.value==='production'?'Production':'Preview';}));
  $('#toggleToken').addEventListener('click',()=>{const i=$('#vercelToken');i.type=i.type==='password'?'text':'password';$('#toggleToken').textContent=i.type==='password'?'Tampilkan':'Sembunyikan';});
  $('#zipFile').addEventListener('change',e=>{zipFile=e.target.files[0]||null;zipEntries=[];$('#zip-files').classList.add('hidden');if(!zipFile)return;$('#zip-title').textContent=zipFile.name;$('#zip-subtitle').textContent=`${(zipFile.size/1024/1024).toFixed(2)} MB dipilih`;if(zipFile.size>4*1024*1024){notify('Ukuran ZIP maksimal 4 MB.');zipFile=null;return;} });
  const drop=$('.dropzone'); ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.style.borderColor='#6874ee'}));['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.style.borderColor=''}));drop.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f&&f.name.toLowerCase().endsWith('.zip')){$('#zipFile').files=e.dataTransfer.files;$('#zipFile').dispatchEvent(new Event('change'));}});
  function setMessage(message,type=''){const el=$('#deployMessage');el.className='deploy-message '+type;el.innerHTML=message;}
  function encodeBase64(bytes){let binary='';const chunk=0x8000;for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode(...bytes.subarray(i,i+chunk));return btoa(binary);}
  async function collectFiles(){
    if(source==='html'){
      const html=$('#htmlCode').value.trim();if(!html)throw new Error('Masukkan kode HTML terlebih dahulu.');
      return [{file:'index.html',data: btoa(unescape(encodeURIComponent(html))),encoding:'base64'}];
    }
    if(!zipFile)throw new Error('Pilih file ZIP project terlebih dahulu.');
    if(!window.JSZip)throw new Error('Library pembaca ZIP belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
    const zip=await JSZip.loadAsync(zipFile);const files=[];
    const entries=Object.values(zip.files).filter(f=>!f.dir&&!f.name.startsWith('__MACOSX/')&&!f.name.split('/').some(x=>x.startsWith('.')));
    if(entries.length===0)throw new Error('ZIP tidak berisi file website.');
    if(entries.length>100)throw new Error('Maksimal 100 file dalam satu deployment.');
    const hasIndex=entries.some(f=>f.name.replace(/^\.\//,'')==='index.html');
    if(!hasIndex)throw new Error('File index.html tidak ditemukan di root ZIP. Pindahkan index.html ke folder utama ZIP.');
    let total=0;
    for(const entry of entries){const bytes=await entry.async('uint8array');total+=bytes.byteLength;if(total>3.2*1024*1024)throw new Error('Total isi file terlalu besar. Batas aman project adalah 3,2 MB.');files.push({file:entry.name.replace(/^\.\//,''),data:encodeBase64(bytes),encoding:'base64'});}
    return files;
  }
  async function deploy(){
    const btn=$('#deployBtn');const token=$('#vercelToken').value.trim();const name=slugify($('#siteName').value);const target=$('input[name="target"]:checked').value;
    if(!token){setMessage('Masukkan Vercel Access Token terlebih dahulu.','error');$('#vercelToken').focus();return;}
    if(!name){setMessage('Masukkan nama project yang valid.','error');$('#siteName').focus();return;}
    btn.disabled=true;btn.innerHTML='<span>◌</span> Menyiapkan file...';setMessage('Membaca file project dan menyiapkan deployment...');
    const started=new Date().toISOString();
    try{
      const files=await collectFiles();btn.innerHTML='<span>◌</span> Mengirim ke Vercel...';
      const response=await fetch('/api/deploy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,name,target,files})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||'Vercel menolak deployment.');
      const url=data.url?`https://${data.url}`:'';
      const record={id:data.id||String(Date.now()),name,url,target,source,createdAt:started,status:'processing'};const history=getHistory();history.unshift(record);saveHistory(history);
      setMessage(`Deployment berhasil dikirim ke Vercel.<br><b>Status:</b> Sedang diproses<br>${url?`<b>URL:</b> <a href="${url}" target="_blank" rel="noopener">${url}</a><br>`:''}ID: ${data.id||'-'}<br><small>Halaman ini akan memeriksa status deployment secara berkala.</small>`);
      if(data.id)pollStatus(data.id,token,record.id);
      notify('Project berhasil dikirim ke Vercel.');
    }catch(err){setMessage(escapeHtml(err.message),'error');const history=getHistory();history.unshift({id:String(Date.now()),name,url:'',target,source,createdAt:started,status:'failed',error:err.message});saveHistory(history);}
    finally{btn.disabled=false;btn.innerHTML='<span>↑</span> Deploy sekarang <b>→</b>';}
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function pollStatus(deploymentId,token,recordId){
    for(let i=0;i<18;i++){
      await new Promise(r=>setTimeout(r,5000));
      try{const res=await fetch(`/api/status?id=${encodeURIComponent(deploymentId)}`,{headers:{Authorization:`Bearer ${token}`}});const d=await res.json();if(!res.ok)break;
        const state=d.readyState||d.status||'BUILDING';const history=getHistory();const item=history.find(x=>x.id===recordId);if(item){item.status=state==='READY'?'success':(['ERROR','CANCELED'].includes(state)?'failed':'processing');if(d.url)item.url=`https://${d.url}`;saveHistory(history);}
        if(state==='READY'){setMessage(`🎉 <b>Website berhasil online!</b><br>URL: <a href="https://${d.url}" target="_blank" rel="noopener">https://${d.url}</a><br>Status: Ready`,'success');notify('Website berhasil online!');return;}
        if(['ERROR','CANCELED'].includes(state)){setMessage(`Deployment gagal diproses Vercel. Status: ${escapeHtml(state)}. Periksa log di Vercel Dashboard.`,'error');return;}
        setMessage(`Deployment sedang diproses...<br>Status Vercel: <b>${escapeHtml(state)}</b>${d.url?`<br>URL: <a href="https://${d.url}" target="_blank" rel="noopener">https://${d.url}</a>`:''}`);
      }catch{break;}
    }
  }
  $('#deployBtn').addEventListener('click',deploy);
  function renderHistory(){const items=getHistory();const root=$('#historyList');if(!items.length){root.innerHTML='<div class="empty-state">Belum ada riwayat deployment.<br>Website yang kamu deploy akan muncul di sini.</div>';return;}root.innerHTML=items.map(x=>`<div class="history-item"><div class="history-icon">↗</div><div class="history-info"><b>${escapeHtml(x.name)}</b><small>${new Date(x.createdAt).toLocaleString('id-ID')} · ${x.target==='production'?'Production':'Preview'}</small>${x.url?`<small><a href="${escapeHtml(x.url)}" target="_blank" rel="noopener">${escapeHtml(x.url)}</a></small>`:''}</div><span class="history-state ${x.status==='failed'?'failed':''}">${x.status==='success'?'READY':x.status==='failed'?'FAILED':x.status==='processing'?'PROCESSING':'SENT'}</span></div>`).join('');}
  function renderStats(){const items=getHistory();$('#statTotal').textContent=items.length;$('#statSuccess').textContent=items.filter(x=>x.status==='success').length;$('#statFailed').textContent=items.filter(x=>x.status==='failed').length;}
  $('#clearHistory').addEventListener('click',()=>{if(confirm('Hapus semua riwayat deployment dari browser ini?')){saveHistory([]);renderHistory();notify('Riwayat dihapus.');}});
})();
