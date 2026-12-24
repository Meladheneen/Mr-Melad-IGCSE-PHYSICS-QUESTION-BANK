'use strict';
(()=>{
 const $=s=>document.querySelector(s),{boards,bank,stop}=window.searchData, stops=new Set(stop);let limit=18,image=null,busy=false,wordLinks=null,wordLinkStatus="loading";
 const modes={all:'e.g. momentum, Q5, or 1PH0 2H',topic:'e.g. Electricity and circuits',word:'e.g. conservation',lesson:'e.g. specific heat capacity',ref:'e.g. Q7, 01.2, or 1PH0 2025 2H Q4',year:'e.g. 2025',paper:'e.g. 4PH1/1P or 0625_s24_qp_41'};
 const opt=(v,label)=>new Option(label,v);const elem=(tag,txt='',cls='')=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
 const flat=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 let byBoard=[...new Set(Object.values(boards).map(x=>x[0]))]; $('#board').replaceChildren(opt('','All boards'),...byBoard.map(b=>opt(b,b)));
 function fillSections(){const board=$('#board').value,old=$('#section').value;const list=Object.entries(boards).filter(([,v])=>!board||v[0]===board);$('#section').replaceChildren(opt('','All qualifications'),...list.map(([k,v])=>opt(k,`${v[0].replace('Pearson Edexcel','Edexcel').replace('Cambridge International','Cambridge')} ${v[1]} · ${v[2]}`)));if(list.some(([k])=>k===old))$('#section').value=old;}
 fillSections();const initial=new URLSearchParams(location.search).get('section');if(initial&&Object.hasOwn(boards,initial))$('#section').value=initial;let years=[...new Set(bank.map(x=>x.year))].sort((a,b)=>b-a);$('#year').replaceChildren(opt('','All years'),...years.map(y=>opt(y,y)));
 const num=n=>Number(n).toLocaleString('en-US');const pCount=new Set(bank.map(r=>`${r.section} ${r.session} ${r.paper}`)).size;const scanRows=bank.filter(r=>r.fp.b.length&&r.fp.t.length);
 $('#coverage-title').textContent=`${num(bank.length)} questions across ${num(pCount)} papers`;$('#coverage').append(...Object.entries(boards).map(([k,v])=>{const rows=bank.filter(r=>r.section===k), papers=new Set(rows.map(r=>`${r.session} ${r.paper}`)).size, ocr=scanRows.filter(r=>r.section===k).length;return elem('li',`${v[0]} · ${v[1]} · ${v[2]}: ${num(rows.length)} questions, ${papers} papers. ${v[3]}${ocr<rows.length?` Screenshot search: ${num(ocr)} of these questions.`:''}`);}));
 $('#image-coverage').textContent=`Screenshot search checks ${num(scanRows.length)} questions. For Cambridge 0625, it covers ${num(scanRows.filter(r=>r.section==='0625').length)} of ${num(bank.filter(r=>r.section==='0625').length)} questions across all ${num(new Set(bank.filter(r=>r.section==='0625').map(r=>`${r.session} ${r.paper}`)).size)} papers in this archive. The other ${num(bank.filter(r=>r.section==='0625').length-scanRows.filter(r=>r.section==='0625').length)} do not have enough reliable text to match by screenshot. You can still find them with text search.`;
 const match=(list,s)=>list.some(s1=>flat(s1).includes(s)), every=(list,s)=>{const field=flat(list.join(' '));return s.split(' ').every(x=>field.includes(x));};
 let filterBaseline=null;
 const advancedIds=['#pilot-point','#pilot-type','#pilot-marks','#pilot-command'];
 const questionType=r=>r.section==='0625'?(r.tier.includes('multiple choice')||r.tier==='Multiple choice'?'Multiple choice':r.tier.includes('theory')?'Theory':r.tier==='Alternative to practical'?'Alternative to practical':null):null;
 const currentFilters=()=>advancedIds.map(id=>$(id).value);
 const exactMeta=r=>filterBaseline&&r.section===filterBaseline.section?filterBaseline.rows[`${r.session}/${r.paper}/Q${r.q}`]:null;
 const validPart=(part,point,cmd,marks)=>{const [,score,commands,codes]=part;return (!point||codes.includes(point))&&(!cmd||commands.includes(cmd))&&(!marks||(part[0].includes('(')&&score===marks));};
 function advanced(r,active){const [point,type,marks,cmd]=active;if(type&&questionType(r)!==type)return false;if(!(point||marks||cmd))return true;
  const m=exactMeta(r);if(!m)return false;const [mode,target]=(marks||'/').split('/');if(mode==='total'&&m.total!==Number(target))return false;
  if(!(point||cmd||mode==='part'))return true;return m.parts.some(x=>validPart(x,point,cmd,mode==='part'?Number(target):null));
 }
 function showPilot(r,d){const m=exactMeta(r),[point,type,marks,cmd]=currentFilters();if(!m){const note=r.section==='0625'?filterBaseline?.notes[`${r.session}/${r.paper}/Q${r.q}`]:null;if(note)d.append(elem('p',note,'pilot-match'));return;}
  const [mode,target]=(marks||'/').split('/'),focussed=!!(point||cmd||mode==='part');const parts=m.parts.filter(x=>validPart(x,point,cmd,mode==='part'?Number(target):null));
  const panel=elem('div','','pilot-match');const title=elem('strong',`${m.total} ${m.total===1?'mark':'marks'} for the whole question`);panel.append(title);
  if(focussed){for(const [ref,score,commands,codes] of parts){const row=elem('div','','pilot-part');row.append(elem('strong',`Q${ref} · ${score} ${score===1?'mark':'marks'}`),elem('span',commands.length?commands.join(' / '):(questionType(r)==='Multiple choice'?'Multiple-choice prompt':'Command word not verified')),elem('small',codes.map(c=>`${c} ${filterBaseline.points[c]}`).join(' · ')));panel.append(row);}}
  d.append(panel);
 }
 function setPilot(){if(!filterBaseline)return;const t=filterBaseline.totals;$('#advanced-intro').textContent=`20-paper Cambridge 0625 review (May/June and Oct/Nov 2024). Whole-question marks checked for ${t.totals} of ${t.indexed} bank questions. Syllabus points use the 2023–2025 edition. Command words come from the question paper.`;$('#advanced-coverage').textContent=`Same-part matching. ${t.scoredParts} checked structured part marks · ${t.commandParts} parts with checked prompt words · ${t.withPoint} questions with exact syllabus points. Unchecked tags don't match.`;$('#advanced').hidden=false;
  const point=$('#pilot-point');const families={'1':'Motion, forces and energy','2':'Thermal physics','3':'Waves, light and sound','4':'Electricity and magnetism','5':'Nuclear physics','6':'Space physics'};for(const [name,title] of Object.entries(families)){const group=document.createElement('optgroup');group.label=`${name} ${title}`;for(const [k,label] of Object.entries(filterBaseline.points))if(k.startsWith(name+'.'))group.append(opt(k,`${k} ${label}`));if(group.children.length)point.append(group);}
  const scores=Object.values(filterBaseline.rows);const groups=[['Whole question','total',scores.map(r=>r.total)],['One question part','part',scores.flatMap(r=>r.parts.filter(p=>p[0].includes('(')).map(p=>p[1]))]];
  for(const [title,basis,values] of groups){const group=document.createElement('optgroup');group.label=title;for(const n of [...new Set(values)].sort((a,b)=>a-b))group.append(opt(`${basis}/${n}`,`${n} ${n===1?'mark':'marks'} ${basis==='total'?'total':'on one part'}`));$('#pilot-marks').append(group);}
  for(const cmd of [...new Set(scores.flatMap(r=>r.parts.flatMap(p=>p[2])))].sort())$('#pilot-command').append(opt(cmd,cmd));
  for(const id of advancedIds)$(id).addEventListener('change',()=>{limit=18;render();});
  $('#pilot-reset').addEventListener('click',()=>{for(const id of advancedIds)$(id).value='';limit=18;render();$('#pilot-point').focus();});
 }
 const selection=()=>{const board=$('#board').value,sec=$('#section').value,y=$('#year').value;const active=currentFilters();return bank.filter(r=>(!board||boards[r.section][0]===board)&&(!sec||r.section===sec)&&(!y||String(r.year)===y)&&advanced(r,active));};
 async function getFilterBatch(){
  try{const token=localStorage.getItem('milad_lab_token');if(!token)throw new Error();const rsp=await fetch('https://melad.independentschoolmelad.workers.dev/owner/paper-sources?questionSearch=filter-batch-v1',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});if(!rsp.ok||!rsp.headers.get('content-type')?.startsWith('application/json'))throw new Error();const next=await rsp.json();if(next?.section!=='0625'||next.edition!=='2023–2025'||!next.points||!next.rows||!next.sources||!next.notes||next.totals?.papers!==20||Object.keys(next.rows).length!==next.totals.totals)throw new Error();filterBaseline=next;setPilot();render();}catch{$('#advanced-unavailable').hidden=false;}
 }
 function refMatch(r,s){const compact=s.trim().toLowerCase().replace(/\s*\.\s*/g,'.');const re=/(?:q(?:uestion)?\s*)?0*([1-9][0-9]?)(?:(\.\d+)|\s*(\([a-z]\)(?:\([ivx]+\))?)|([a-z]))?/i;
  const part=(dot,br,bare)=>{let tail=dot||br||(bare?`(${bare})`:null);return !tail||(r.aliases||[]).some(x=>{let a=x.toLowerCase().replace(/\s/g,'');if(tail.startsWith('.'))return a===`${String(r.q).padStart(2,'0')}${tail}`||a===`${r.q}${tail}`;if(a.startsWith(`${r.q}${tail}`))return true;const exp=a.match(/^\d+\(([a-z])[–-]([a-z])\)/);return tail.length===3&&exp&&tail[1]>=exp[1]&&tail[1]<=exp[2];});};
  const alone=compact.match(new RegExp(`^${re.source}$`,'i'));if(alone)return r.q===+alone[1]&&part(...alone.slice(2));
  const qm=compact.match(new RegExp(`(?:^|\\s)(q(?:uestion)?\\s*)(${re.source})(?=\\s|$)`,'i'));const ctx=qm?compact.replace(qm[0],' '):compact;
  return (!qm||(r.q===+qm[3]&&part(...qm.slice(4))))&&every([...r.paperNames,`${r.year}`,r.session,`Q${r.q}`,`Question ${r.q}`,r.tier,...r.aliases],flat(ctx));
 }
 function textRank(r,q,mode){const s=flat(q);if(!s)return 1;
  const topics=r.topics,lessons=r.lessons,papers=[...r.paperNames,`${r.year}`,r.session,r.tier,`Paper ${r.paper}`];if(mode==='topic')return match(topics,s)?5:0;if(mode==='word')return s.split(' ').every(x=>topics.some(t=>flat(t).split(' ').includes(x)))?5:0;if(mode==='lesson')return match([...lessons,...(r.lessonCodes||[])],s)?5:0;
  if(mode==='ref')return refMatch(r,q)?5:0;if(mode==='year')return /^\d{4}$/.test(s)&&String(r.year)===s?5:0;if(mode==='paper')return match(papers,s)||every(papers,s)?5:0;
  return (match(topics,s)?12:0)+(match(lessons,s)?10:0)+(match(papers,s)?9:0)+(refMatch(r,q)?8:0)+(every([...topics,...lessons,...papers,...r.labels],s)?3:0);
 }
 const tok=s=>flat(s).match(/[a-z][a-z]+/g)?.filter(x=>x.length>2&&!stops.has(x))||[];
 const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return h;};
 function grams(tokens,n){return new Set(tokens.slice(0,Math.max(0,tokens.length-n+1)).map((_,i)=>tokens.slice(i,i+n)).filter(x=>new Set(x).size>1).map(x=>hash(x.join(' '))));}
 const df=new Map();for(const r of scanRows)for(const t of r.fp.t)df.set(t,(df.get(t)||0)+1);
 function imageRank(text,rows){const tokens=tok(text),b=grams(tokens,2),t=grams(tokens,3);if(tokens.length<7||b.size<6)return [];return rows.map(r=>{const mb=r.fp.b.filter(x=>b.has(x)).length,ts=r.fp.t.filter(x=>t.has(x));return {r,mb,mt:ts.length,score:ts.reduce((s,h)=>s+1+Math.log1p(scanRows.length/(df.get(h)**1.25)),0)+mb*.60};}).filter(x=>x.mb>=6&&x.mt>=3&&x.mb/Math.max(1,b.size)>=.18).sort((a,b)=>b.score-a.score);}
 const metadata=new Map(), termFrequency=new Map();
 for(const r of bank){const names=[...new Set([...r.topics,...r.lessons,...r.labels].map(flat).filter(Boolean))];metadata.set(r,names);for(const t of new Set(names.flatMap(tok)))termFrequency.set(t,(termFrequency.get(t)||0)+1);}
 function relatedRank(r,ocr,words){let score=0;for(const phrase of metadata.get(r)){const terms=[...new Set(tok(phrase))];if(!terms.length)continue;
  if(terms.length>1&&ocr.includes(` ${phrase} `))score=Math.max(score,12+terms.length);
  else{const hits=terms.filter(w=>words.has(w));if(hits.length>=2){score=Math.max(score,6+hits.length);continue;}if(terms.length===1&&hits.length===1&&(termFrequency.get(hits[0])||0)<=bank.length*.045)score=Math.max(score,Math.log1p(bank.length/termFrequency.get(hits[0])));}
 }return score;}
 function addLink(group,url,label,title){const a=elem('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';if(title)a.title=title;group.append(a);}
 function wordPacksFor(r,links){if(!r.wordPacks)return;
  const key=`${r.session}|${r.paper}|${r.q}`,refs=wordLinks?.parts?.[key], group=elem('div','','word-links');
  group.append(elem('small','Teacher Word packs'));
  r.wordPacks.forEach((pack,i)=>{const unit=pack.match(/^Unit \d+ .+?(?= (?:(?:February )?March|May June|October November) \d{4})/)?.[0]||pack;const parts=refs?.[i]||((r.wordPacks.length===1)?r.aliases:[]),label=`${unit}${parts.length?` · ${parts.map(q=>`Q${q}`).join(', ')}`:''}`;
   const id=wordLinks?.links?.[pack];if(typeof id==='string'&&/^[A-Za-z0-9_-]{22,80}$/.test(id))addLink(group,`https://docs.google.com/document/d/${id}/edit?rtpof=true`,`${label} ↗`,pack);else if(wordLinkStatus!=='loading')group.append(elem('small',`${label} (direct link unavailable)`));});
  if(wordLinkStatus==='loading')group.append(elem('small','Loading direct links…'));
  if(wordLinkStatus==='failed')group.append(elem('small','Direct links could not load. Reload Question Search to try again.'));
  links.append(group);
 }
 function item(r,badges){let d=elem('article','','card');d.dataset.session=r.session;d.dataset.key=`${r.section}/${r.year}/${r.paper}/Q${r.q}`;const v=boards[r.section];const meta=elem('div','','meta');meta.append(elem('span',`${v[0]} ${v[1]} · ${v[2]}`,'spec'),elem('span',r.session),elem('span',`${r.section==='0625'?'Component':'Paper'} ${r.paper} · Q${r.q}`,'chip'));if(r.tier)meta.append(elem('span',r.tier,'chip'));for(const badge of badges)meta.append(elem('span',badge,'chip match-chip'));d.append(meta,elem('h3',r.labels.join(' / ')),elem('p',r.topics.join(' · '),'topics'));showPilot(r,d);const links=elem('div','','links');
  const targets=[];if(r.qp)targets.push([r.qp+'#page='+r.page,`Question paper ↗ (PDF p. ${r.page})`]);const verifiedScheme=r.section==='0625'?filterBaseline?.sources[`${r.session}/${r.paper}`]?.ms:null;if(verifiedScheme||r.ms)targets.push([verifiedScheme||r.ms,'Mark scheme ↗']);
  for(const [u,label] of targets)addLink(links,u,label);
  wordPacksFor(r,links);
  if(r.aliases?.length||r.lessonCodes?.length){const detail=elem('details','','refs');detail.append(elem('summary','Question parts and lesson codes'));if(r.aliases?.length)detail.append(elem('p',`Question references: ${r.aliases.join(', ')}`));if(r.lessonCodes?.length)detail.append(elem('p',`Lesson codes: ${r.lessonCodes.join(', ')}`));d.append(detail);}
  if(r.paperSourceLabel)links.append(elem('small',`Paper source: ${r.paperSourceLabel}.`));if(r.seriesNote)links.append(elem('small',r.seriesNote));if(r.section==='9203')links.append(elem('small','Source: Dynamic Papers mirror.'));d.append(links);return d;
 }
 function render(){
  const scoped=selection(),query=$('#query').value.trim(),mode=$('#mode').value;const compare=(r,s)=>s.year-r.year||r.section.localeCompare(s.section)||r.session.localeCompare(s.session)||r.paper.localeCompare(s.paper)||r.q-s.q;
  let rows=[],message='',heading='Questions';
  const typed=(!image||query)?scoped.map(r=>({r,t:textRank(r,query,mode)})).filter(x=>x.t>0).sort((a,b)=>b.t-a.t||compare(a.r,b.r)):[];
  if(image){const ids=new Set(scoped), candidates=image.candidates.filter(x=>ids.has(x.r)),top=candidates[0],runner=candidates[1], merged=new Map();
   const ambiguous=!!runner&&runner.score>=top.score*.80, picked=!top?[]:ambiguous?candidates.filter(x=>x.score>=top.score*.80).slice(0,5):[top];
   const row=r=>{if(!merged.has(r))merged.set(r,{r,badges:[],t:0,o:0,i:0});return merged.get(r);};
   for(const x of picked){const k=row(x.r);k.i=x.score;k.badges.push(ambiguous?'Possible image match':'Likely image match');}
   for(const x of typed){const k=row(x.r);k.t=x.t;k.badges.push('Search terms');}
   const related=scoped.map(r=>({r,o:relatedRank(r,image.phrase,image.words)})).filter(x=>x.o>0).sort((a,b)=>b.o-a.o||compare(a.r,b.r)).filter(x=>!merged.get(x.r)?.i);
   const suggested=related.filter(x=>!merged.has(x.r)).slice(0,12);
   for(const x of [...related.filter(x=>merged.has(x.r)),...suggested]){const k=row(x.r);k.o=x.o;k.badges.push('Related to image text');}
   rows=[...merged.values()].sort((a,b)=>Number(!!b.i)-Number(!!a.i)||(a.i&&b.i?Number(!!b.t)-Number(!!a.t)||b.i-a.i:0)||Number(!!b.t)-Number(!!a.t)||b.t-a.t||b.o-a.o||compare(a.r,b.r));
   heading=query?'Text + image results':'Image search results';$('#close-img').hidden=false;
   message=[!top?'No confident image match':ambiguous?`${picked.length} possible image matches`:'1 likely image match',...(query?[`${typed.length} ${typed.length===1?'result':'results'} from search terms`]:[]),...(suggested.length?[`${suggested.length} additional related to image text`]:[])].join(' · ');
   if(rows.length>limit)message+=` · Showing ${limit} of ${rows.length}`;
   if(!busy)$('#ocr-status').textContent=top?'Image matches use readable words, not diagrams. Open the paper to confirm.':'The screenshot may be out of scope or hard to read. Related results are not an exact match.';
  }else{rows=typed.map(x=>({r:x.r,badges:[]}));message=`${rows.length} ${rows.length===1?'question':'questions'}${rows.length>limit?` · Showing ${limit}`:''}`;}
  $('#result-title').textContent=heading;$('#status').textContent=message;$('#results').replaceChildren(...(rows.length?rows.slice(0,limit).map(x=>item(x.r,x.badges)):[elem('p',image?'No results to show for this image and the selected filters.':currentFilters().some(Boolean)?'No verified questions match these filters. Try another point, command word or marks.':'No questions match these filters. Try a shorter search or change the qualification.','empty')]));$('#next').hidden=rows.length<=limit;
 }
 let scanGeneration=0;
 function clearImage(){scanGeneration++;image=null;$('#file').value='';$('#ocr-status').textContent='';$('#close-img').hidden=true;}
 $('#filters').addEventListener('submit',e=>{e.preventDefault();limit=18;render();});
 $('#board').addEventListener('change',()=>{fillSections();limit=18;render();});for(const q of ['#section','#year'])$(q).addEventListener('change',()=>{limit=18;render();});$('#mode').addEventListener('change',()=>{$('#query').placeholder=modes[$('#mode').value];limit=18;render();});
 $('#clear').addEventListener('click',()=>{$('#filters').reset();for(const id of advancedIds)$(id).value='';fillSections();clearImage();limit=18;render();$('#query').focus();});$('#close-img').addEventListener('click',()=>{clearImage();limit=18;render();});$('#next').addEventListener('click',()=>{limit+=18;render();});
 async function getWordLinks(){try{const token=localStorage.getItem('milad_lab_token');if(!token)throw new Error();const resp=await fetch('https://melad.independentschoolmelad.workers.dev/owner/paper-sources?questionSearch=word-links-v1',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)});if(!resp.ok||!resp.headers.get('content-type')?.startsWith('application/json'))throw new Error();const x=await resp.json();if(!x||typeof x.links!=='object'||!x.links||typeof x.parts!=='object'||!x.parts)throw new Error();wordLinks=x;wordLinkStatus='ready';}catch{wordLinkStatus='failed';}render();}
 async function loader(){if(window.Tesseract)return;await new Promise((yes,no)=>{const s=document.createElement('script');s.src='./question-search-tesseract.min.js';s.onload=yes;s.onerror=no;document.head.append(s);});}
 $('#scan').addEventListener('click',async()=>{if(busy)return;const file=$('#file').files[0];if(!file){$('#ocr-status').textContent='Choose an image first.';return;}if(location.protocol==='file:'){$('#ocr-status').textContent='Open the local preview launcher to use image search. Text search works here.';return;}
  if(!file.type.startsWith('image/')||file.size>12*1024*1024){$('#ocr-status').textContent='Choose a supported image under 12 MB.';return;}
  busy=true;const scanID=++scanGeneration,go=$('#scan');go.disabled=true;let worker;image=null;render();$('#close-img').hidden=false;$('#ocr-status').textContent='Starting local OCR…';
  try{const bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas'),scale=Math.min(1,2200/Math.max(bitmap.width,bitmap.height));canvas.width=Math.floor(bitmap.width*scale);canvas.height=Math.floor(bitmap.height*scale);if(canvas.width<40||canvas.height<40)throw new TypeError('small');const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
   await loader();const local=name=>new URL('./question-search-'+name,location.href).href;worker=await Tesseract.createWorker('eng',1,{workerPath:local('worker.min.js'),corePath:local('tesseract-core-lstm.wasm.js'),langPath:new URL('.',location.href).href,cacheMethod:'none',logger:m=>{if(scanID===scanGeneration&&m.status==='recognizing text')$('#ocr-status').textContent=`Reading screenshot locally… ${Math.round(m.progress*100)}%`;}});await worker.setParameters({tessedit_pageseg_mode:'11'});let {data}=await worker.recognize(canvas);canvas.width=canvas.height=0;if(scanID===scanGeneration){const text=data.text||'';image={candidates:imageRank(text,scanRows),phrase:` ${flat(text)} `,words:new Set(tok(text))};}data=null;
  }catch(e){if(scanID===scanGeneration)$('#ocr-status').textContent='Could not read this image. Try another crop or reload Question Search.';}
  finally{if(worker)await worker.terminate().catch(()=>{});$('#file').value='';go.disabled=false;busy=false;if(scanID===scanGeneration&&image){limit=18;render();}else if(scanID===scanGeneration)$('#close-img').hidden=true;}
 });
 render();getFilterBatch();getWordLinks();
})();
