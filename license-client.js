(()=>{
 const api='https://melad.independentschoolmelad.workers.dev';
 const pendingKey='melad_approval_request_v1', browserKey='melad_browser_profile_v1', tokenKey='milad_lab_token';
 const existing=key=>{try{return localStorage.getItem(key);}catch{return null;}};
 const save=(key,v)=>{try{localStorage.setItem(key,v);return true;}catch{return false;}};
 const forget=key=>{try{localStorage.removeItem(key);}catch{}};
 const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
 let transient=null, active=null;
 function remembered(){try{return transient||JSON.parse(existing(pendingKey));}catch{return null;}}
 function profile(){const b=existing(browserKey);if(b&&/^[0-9a-f]{48}$/.test(b))return b;const id=random();save(browserKey,id);return id;}
 async function post(path,data){
  const r=await fetch(api+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
  const v=await r.json().catch(()=>({})); if(!r.ok)throw new Error(v.error||'The service could not be reached. Try again shortly.'); return v;
 }
 function open(){
  if(active)return active;
  const doc=document;
  const dialog=doc.createElement('dialog');
  dialog.setAttribute('aria-labelledby','melad-activation-title');
  dialog.innerHTML=`<style>
 dialog#melad-access-dialog{color:#eef6ff;background:#101e33;border:1px solid #2b405a;border-radius:16px;padding:22px;width:min(440px,calc(100% - 30px));max-height:calc(100dvh - 24px);overflow:auto;font:16px system-ui;text-align:left;z-index:200}dialog#melad-access-dialog::backdrop{background:#020611bb}#melad-access-dialog h2{margin:.2em 0 .45em;font-size:1.55rem}#melad-access-dialog p{color:#d1dff0;line-height:1.5}#melad-access-dialog label{display:block;margin:8px 0 3px}#melad-access-dialog input,#melad-access-dialog select{box-sizing:border-box;display:block;width:100%;padding:9px;border:1px solid #7791aa;border-radius:7px;color:#fff;background:#07111e;font:inherit}#melad-access-dialog button{font:inherit;font-weight:700;min-height:42px;padding:8px 12px;margin:8px 6px 1px 0;border:0;border-radius:7px;background:#75e6ff;color:#081122;cursor:pointer}#melad-access-dialog .cancel-access{background:#283a53;color:white}#melad-access-dialog :focus-visible{outline:3px solid #ffd073;outline-offset:2px}#melad-access-dialog :disabled{opacity:.62}#melad-access-dialog [hidden]{display:none!important}
 </style><h2 id="melad-activation-title">Activate this browser</h2><p>Enter your license key and request approval from Mr. Melad. The key alone does not open the lab. Each approval lasts 24 hours.</p>
 <form id="melad-info-form"><label for="melad-student-name">Student name</label><input id="melad-student-name" required maxlength="80" autocomplete="name"><label for="melad-student-section">Class or section</label><input id="melad-student-section" required maxlength="24" placeholder="For example: 8A" autocomplete="off"><label for="melad-device">Device type</label><select id="melad-device" required><option value="">Choose one</option><option>Phone</option><option>Tablet</option><option>Laptop</option><option>Desktop</option><option>Smart board</option><option>Other</option></select><label for="melad-license">License key</label><input id="melad-license" required maxlength="256" type="password" autocomplete="off" spellcheck="false" autocapitalize="none"><button>Request approval</button></form>
 <div id="melad-wait-form" hidden><button id="melad-check-approval" type="button">Check approval</button></div>
 <p id="melad-access-status" role="status" aria-live="polite"></p><button type="button" class="cancel-access">Close</button>`;
  dialog.id='melad-access-dialog'; doc.body.appendChild(dialog);
  function el(id){return dialog.querySelector('#'+id);}
  const form=el('melad-info-form'), waiting=el('melad-wait-form'), status=el('melad-access-status');
  const check=el('melad-check-approval'), submit=form.querySelector('button');
  let busy=false, result=null;
  const show=(wait,msg)=>{form.hidden=wait;waiting.hidden=!wait;status.textContent=msg;};
  function resetRequest(){forget(pendingKey);transient=null;}
  async function update(){
   const data=remembered();if(!data||busy)return;
   busy=true;check.disabled=true;status.textContent='Checking approval…';
   try{
    const v=await post('/activation/check',data);
    if(v.status==='approved'&&typeof v.token==='string'){
     result=v.token;save(tokenKey,result);resetRequest();if(dialog.open)dialog.close();return;
    }
    if(v.status==='denied'){
     show(true,'Mr. Melad declined this request. Contact him if you think it was a mistake.'); check.hidden=true;return;
    }
    if(v.status==='expired'){resetRequest();show(false,'This request expired. You can request approval again.');return;}
    show(true,'Your request is still waiting for Mr. Melad. You can close this and check again in this same browser.');
   }catch(e){status.textContent=e.message||'Could not check approval.';}
   finally{busy=false;check.disabled=false;}
  }
  form.addEventListener('submit',async e=>{
   e.preventDefault(); if(busy)return;
   busy=true; submit.disabled=true;status.textContent='Sending your request…';
   const license=el('melad-license');
   try{
    const v=await post('/activate',{license:license.value.trim(),name:el('melad-student-name').value.trim(),section:el('melad-student-section').value.trim(),device:el('melad-device').value,browser:profile()});
    if(v.status!=='pending'||typeof v.id!=='string'||typeof v.claim!=='string')throw new Error('The service did not save an approval request. Please try again.');
    license.value='';transient={id:v.id,claim:v.claim};
    const saved=save(pendingKey,JSON.stringify(transient));
    show(true,saved?'Request sent. Your teacher must approve it. You can return here in this same browser.':'Request sent, but this browser cannot remember it after the page closes. Keep this page open until approval.');
   }catch(e){status.textContent=e.message||'Could not send your request.';}
   finally{busy=false;submit.disabled=false;}
  });
  check.addEventListener('click',update);
  dialog.querySelector('.cancel-access').addEventListener('click',()=>dialog.close());
  active=new Promise(resolve=>dialog.addEventListener('close',()=>{dialog.remove();active=null;resolve(result);},{once:true}));
  dialog.showModal();
  if(remembered()){show(true,'Checking your existing request…');void update();}
  return active;
 }
 window.MeladAccess=Object.freeze({request:open});
})();
