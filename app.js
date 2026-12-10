'use strict';
const $=id=>document.getElementById(id);
const view=$('mode-view');
function el(tag,text,cls){const e=document.createElement(tag); if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function btn(text,handler,cls){const control=el('button',text,cls);control.type='button';control.addEventListener('click',handler);return control;}
function shuffled(items){const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
let content,progress,key,mode,storageOK=true,initializing=true,audio;
const topicItems=items=>items.filter(x=>$('topic').value==='all'||x.topic===$('topic').value);
const integer=value=>Number.isSafeInteger(value)&&value>=0?value:0;
const blank=()=>({seen:[],known:[],missed:[],answered:0,correct:0,xp:0,streak:0,hideKnown:false,sound:false,confetti:false,theme:'dark',mode:'',topic:'all'});
function focusHeading(node){if(initializing)return;node.tabIndex=-1;node.focus({preventScroll:true});const r=node.getBoundingClientRect(),bar=document.querySelector('.study-nav')?.getBoundingClientRect();if(r.top<Math.max(0,bar?.bottom||0)||r.bottom>innerHeight)node.scrollIntoView({block:'center'});}
function clean(saved){
 const out=blank();if(!saved||typeof saved!=='object')return out;
 const ids=new Set(content.terms.map(t=>t.id)),miss=new Set(questionModesCatalog().map(x=>typeof x==='string'?x:x.id));
 const keep=(arr,allow)=>Array.isArray(arr)?[...new Set(arr.filter(x=>allow.has(x)))]:[];
 out.seen=keep(saved.seen,ids);out.known=keep(saved.known,ids);
 out.missed=keep(Array.isArray(saved.missed)?saved.missed.map(x=>typeof x==='string'?x.replace(/^(.+):(false|true)$/,'vocab:$1'):x):[],miss);
 out.answered=integer(saved.answered);out.correct=Math.min(out.answered,integer(saved.correct));
 out.xp=integer(saved.xp);out.streak=Math.min(out.correct,integer(saved.streak));
 for(const k of ['hideKnown','sound','confetti'])out[k]=saved[k]===true;
 if(['auto','light','dark'].includes(saved.theme))out.theme=saved.theme;
 if(typeof saved.mode==='string')out.mode=saved.mode;
 if(typeof saved.topic==='string')out.topic=saved.topic;
 if(saved.exam&&typeof saved.exam==='object'&&JSON.stringify(saved.exam).length<18000)out.exam=saved.exam;
 return out;
}
function renderProgress(){
 const parts=[progress.answered?progress.correct+' correct · '+progress.answered+' answered':'0 answered',progress.seen.length+' flashcards reviewed',progress.missed.length+' to review'];
 $('progress-text').textContent=parts.join(' · ')+(storageOK?'':' · Storage is unavailable; copy a resume code to keep your progress.');
}
function persist(){
 try{localStorage.setItem(key,JSON.stringify(progress));storageOK=true;}catch{storageOK=false;}
 renderProgress();
}
function record(id,correct,quiet=false){
 progress.answered++;
 if(correct){progress.correct++;progress.xp+=10;progress.streak++;if(id)progress.missed=progress.missed.filter(x=>x!==id);}
 else {progress.streak=0;if(id&&!progress.missed.includes(id))progress.missed.push(id);}
 persist();if(!quiet)playCue(correct);
}
function playCue(right){
 if(!progress.sound)return;
 try{
  const Engine=window.AudioContext||window.webkitAudioContext;if(!Engine)return;
  audio??=new Engine();if(audio.state==='suspended')audio.resume().catch(()=>{});
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  osc.type='sine';osc.frequency.value=right?540:285;
  gain.gain.setValueAtTime(.035,now);gain.gain.exponentialRampToValueAtTime(.001,now+.13);
  osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+.14);
 }catch{}
}
function celebrate(){
 if(!progress.confetti||matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
 const layer=el('div');layer.setAttribute('aria-hidden','true');
 Object.assign(layer.style,{position:'fixed',inset:'0',overflow:'hidden',zIndex:10,pointerEvents:'none'});
 const colors=['#8da2ff','#a789ea','#eef0ff'];
 for(let i=0;i<14;i++){
  const bit=el('span');Object.assign(bit.style,{position:'absolute',left:(12+i*5.8)+'%',top:'-10px',width:'6px',height:'8px',background:colors[i%3]});
  layer.append(bit);bit.animate([{transform:'translateY(0)',opacity:1},{transform:'translateY(37vh) rotate('+((i%2?1:-1)*(65+i*10))+'deg)',opacity:0}],{duration:650+(i%4)*60,delay:i*12,fill:'both'});
 }
 document.body.append(layer);setTimeout(()=>layer.remove(),1200);
}
function resultsLine(){return el('p',progress.xp+' XP · Streak '+progress.streak,'subtle mode-meta');}
function tableSection(t){
 const section=el('section',undefined,'panel cheat-block');
 const title=el('h3',t.title);title.id='cheat-'+t.id+(document.querySelector('#cheat-'+t.id)?'-print':'');section.setAttribute('aria-labelledby',title.id);section.append(title);
 if(t.note)section.append(el('p',t.note,'subtle'));
 const wrap=el('div',undefined,'table-wrap');const table=el('table');table.setAttribute('aria-labelledby',title.id);
 const thead=el('thead'),head=el('tr');for(const col of t.columns){const th=el('th',col);th.scope='col';head.append(th);}thead.append(head);table.append(thead);
 const tbody=el('tbody');for(const data of t.rows){const row=el('tr');data.forEach((cell,i)=>{const item=el(i===0?'th':'td',cell);if(i===0)item.scope='row';row.append(item);});tbody.append(row);}table.append(tbody);wrap.append(table);section.append(wrap);return section;
}
function renderCheat(){
 view.replaceChildren();const title=el('h2','Cheat sheet');view.append(title);
 const tables=topicItems(content.tables);if(!tables.length){view.append(el('p','No reference tables for this topic. Choose All topics to see the full cheat sheet.','panel'));return;}
 for(const t of tables)view.append(tableSection(t));
}
const modes=[
 ['arena','Arena',renderArena,c=>c.questions.length],
 ['exam','Exam Sim',renderExam,c=>c.questions.length+c.terms.length>=25],
 ['showdown','Showdown',renderShowdown,c=>c.showdowns.length],
 ['fill','Fill-in',renderFill,c=>c.terms.length],
 ['match','Matching Tiles',renderMatch,c=>c.terms.length>=2],
 ['cards','Flashcards',renderCards,c=>c.terms.length],
 ['cheat','Cheat sheet',renderCheat,c=>c.tables.length]
];
function show(id,focus=false){
 const shown=modes.filter(([, , ,enabled])=>enabled(content)),selected=shown.find(([k])=>k===id)||shown[0];
 if(!selected){view.replaceChildren(el('p','No study activities in this content file.'));return;}
 mode=selected[0];progress.mode=mode;
 for(const b of $('mode-nav').children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 view.replaceChildren();selected[2]();if(focus){persist();const h=view.querySelector('h2');if(h)focusHeading(h);}
}
function resume(){
 const blob=JSON.stringify({v:4,guide:content.id,progress});
 return 'AP4.'+btoa(Array.from(new TextEncoder().encode(blob),b=>String.fromCharCode(b)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function loadResume(raw){
 if(!/^AP4\.[A-Za-z0-9_-]{1,40000}$/.test(raw))throw Error('code');
 const bytes=Uint8Array.from(atob(raw.slice(4).replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
 const decoded=JSON.parse(new TextDecoder().decode(bytes));
 if(decoded.v!==4||decoded.guide!==content.id||!decoded.progress||typeof decoded.progress!=='object')throw Error('guide');
 return clean(decoded.progress);
}
function applyPrefs(){
 document.documentElement.dataset.theme=progress.theme;
 $('theme').value=progress.theme;$('sound').checked=progress.sound;$('confetti').checked=progress.confetti;
 $('topic').value=content.topics.some(t=>t.id===progress.topic)?progress.topic:'all';
}
function setupPrint(){
 const out=$('print-guide');const query=matchMedia('print');
 const ready=()=>{if(out.childElementCount)return;if(content.tables.length){out.append(el('h2','Quick reference'));for(const t of content.tables)out.append(tableSection(t));}
 if(content.terms.length){const d=el('dl');for(const t of content.terms)d.append(el('dt',t.term),el('dd',t.definition));out.append(el('h2','Key terms'),d);}};
 const clear=()=>out.replaceChildren();
 addEventListener('beforeprint',ready);addEventListener('afterprint',()=>{if(!query.matches)clear();});
 const change=e=>e.matches?ready():clear();if(query.addEventListener)query.addEventListener('change',change);else query.addListener?.(change);
}
function start(){
 const g=window.GUIDE;
 if(!g||typeof g.id!=='string'||!Array.isArray(g.topics)||!g.title||!g.subject)throw Error('Guide data');
 content={...g};for(const k of ['questions','terms','showdowns','tables'])content[k]=Array.isArray(g[k])?g[k]:[];
 const tids=new Set(content.topics.map(t=>t.id));
 if(tids.size!==content.topics.length||content.topics.some(t=>typeof t.id!=='string'||typeof t.title!=='string'))throw Error('Topic ids');
 for(const k of ['terms','questions','showdowns','tables']){
  const ids=new Set();
  for(const item of content[k]){if(!item||typeof item.id!=='string'||ids.has(item.id)||!tids.has(item.topic))throw Error('Item ids');ids.add(item.id);}
 }
 key='study-guide:v1:'+content.id;
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key));}catch{storageOK=false;}
 progress=clean(saved);
 document.title=g.pageTitle||g.title;const description=document.querySelector('meta[name=description]');if(g.description)description.content=g.description;
 $('brand').textContent=g.subject;$('unit').textContent=g.unit||'';$('title').textContent=g.title;
 $('summary').textContent=g.summary||[content.terms.length?content.terms.length+' key terms':'',content.questions.length?content.questions.length+' scenarios':'',modes.filter(([, , ,enabled])=>enabled(content)).length+' study modes'].filter(Boolean).join(' · ');
 $('footer-text').textContent=g.footer||'Independent, student-made study guide. Not affiliated with College Board.';
 if(g.contact&&typeof g.contact.label==='string'&&/^(mailto:|https:\/\/)/.test(g.contact.href??'')){const c=$('contact');c.href=g.contact.href;c.textContent=g.contact.label;c.hidden=false;}
 $('topic').replaceChildren(new Option('All topics','all'));for(const t of content.topics)$('topic').append(new Option(t.id+' '+t.title,t.id));
 for(const [id,label,,enabled] of modes){if(!enabled(content))continue;const b=btn(label,()=>show(id,true),'mode');b.dataset.mode=id;b.setAttribute('aria-pressed','false');$('mode-nav').append(b);}
 applyPrefs();
 for(const k of ['theme','sound','confetti'])$(k).addEventListener('change',e=>{progress[k]=k==='theme'?e.target.value:e.target.checked;if(k==='theme')document.documentElement.dataset.theme=progress.theme;persist();});
 $('topic').addEventListener('change',()=>{progress.topic=$('topic').value;persist();show(mode);});
 $('export-code').addEventListener('click',async()=>{
  const field=$('resume-code');field.value=resume();field.focus();field.select();
  try{await navigator.clipboard.writeText(field.value);$('resume-status').textContent='Resume code copied.';}catch{$('resume-status').textContent='Resume code selected. Copy it to save a backup.';}
 });
 $('import-code').addEventListener('click',()=>{
  const field=$('resume-code');try{progress=loadResume(field.value.trim());termCardTopic=null;applyPrefs();show(progress.mode);persist();$('resume-status').textContent='Progress restored.';}
  catch{$('resume-status').textContent='Could not restore this code. Use a complete code from this guide.';}
 });
 $('export-code').setAttribute('aria-controls','resume-code');
 show(progress.mode);renderProgress();setupPrint();
 $('loading').hidden=true;$('intro').hidden=false;$('guide').hidden=false;$('footer').hidden=false;initializing=false;
}
/* Practice, exam simulation, and confusion checks. */
const qModeLetters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
let arenaDOK='all', arenaMissed=false;

function qModeDOK(value){
 const match=String(value??'').match(/^(?:DOK\s*)?([123])$/i);
 return match?match[1]:'';
}
function qModeValid(item){
 return item&&typeof item.id==='string'&&typeof item.question==='string'&&Array.isArray(item.options)&&item.options.length>=2&&Number.isInteger(item.answer)&&item.answer>=0&&item.answer<item.options.length&&item.options.every(x=>typeof x==='string');
}
function qModeQuestions(){return (content.questions??[]).filter(qModeValid);}
function qModeShowdowns(){return (content.showdowns??[]).filter(qModeValid);}
function qModeTerms(){return (content.terms??[]).filter(x=>typeof x.id==='string'&&typeof x.term==='string'&&x.term.trim()&&typeof x.definition==='string'&&x.definition.trim());}
function qModeDistinctTerms(terms){
 const names=new Set();return terms.filter(term=>{const key=term.term.trim().toLowerCase();if(names.has(key))return false;names.add(key);return true;});
}
function qModeVocab(term){
 const name=term.term.trim().toLowerCase(),all=qModeTerms().filter(x=>x.term.trim().toLowerCase()!==name&&x.definition!==term.definition);
 const near=shuffled(all.filter(x=>x.topic===term.topic)),far=shuffled(all.filter(x=>x.topic!==term.topic)),alternatives=qModeDistinctTerms([...near,...far]).slice(0,3);
 if(alternatives.length<2)return null;
 const example=typeof term.example==='string'?term.example.trim():'';
 return {id:'vocab:'+term.id,topic:term.topic,dok:1,question:'Which term best matches this definition? '+term.definition,options:[term.term,...alternatives.map(x=>x.term)],answer:0,explanation:term.term+': '+term.definition+(example?' Example: '+example:'')};
}
function questionModesCatalog(){
 return [...qModeQuestions(),...qModeShowdowns(),...qModeTerms().map(qModeVocab).filter(Boolean)];
}
function qModePrepare(item){
 const options=shuffled(item.options.map((text,index)=>({text,isCorrect:index===item.answer})));
 return {...item,modeOptions:options,modeAnswer:options.findIndex(option=>option.isCorrect)};
}
function qModeText(item,index){
 return qModeLetters[index]+'. '+item.modeOptions[index].text;
}
function qModeRationale(item){
 const text=String(item.explanation??'').trim();
 return text||'Review the definition and the details in the prompt before trying another question.';
}
function qModeFeedback(item,chosen){
 const box=el('div',undefined,'question-feedback');
 const answer=qModeText(item,item.modeAnswer);
 const header=el('h4',(chosen===item.modeAnswer?'Correct. ':'Incorrect. The correct answer is ')+answer+(/[.!?]$/.test(answer)?'':'.'));
 box.append(header,el('p',qModeRationale(item)));
 return {box,header};
}
function qModeSummary(title,total,correct,again){
 view.replaceChildren();
 const heading=el('h3',title);
 view.append(heading,el('p',correct+' of '+total+' correct.','mode-meta'),resultsLine(),again);
 focusHeading(heading);
}
function qModePractice({title,empty,items,controls,onRestart,showTitle=false}){
 let index=0,correct=0;
 const questions=shuffled(items).map(qModePrepare);
 function draw(){
  view.replaceChildren();
  view.append(el('h2',title));
  if(controls)view.append(controls);
  if(!questions.length){
   view.append(el('h3','No questions in this set'),el('p',empty));
   return;
  }
  if(index>=questions.length){
   qModeSummary(title+' complete',questions.length,correct,btn('Try another round',onRestart));
   if(controls)view.prepend(controls);
   view.prepend(el('h2',title));
   return;
  }
  const item=questions[index],card=el('article',undefined,'question-card');
  const heading=el('h3',item.question);
  const dok=qModeDOK(item.dok),label='Question '+(index+1)+' of '+questions.length+(dok?' · DOK '+dok:'');
  card.append(el('p',label,'mode-meta'));
  if(showTitle&&typeof item.title==='string'&&item.title.trim()&&item.title!==item.question)card.append(el('p',item.title,'mode-meta'));
  card.append(heading);
  const options=el('div',undefined,'question-options');
  let answered=false;
  item.modeOptions.forEach((option,i)=>options.append(btn(qModeText(item,i),()=>{
   if(answered)return;answered=true;
   const right=i===item.modeAnswer;if(right)correct++;
   record(item.id,right);
   [...options.children].forEach((b,j)=>{b.disabled=true;if(j===i)b.classList.add('is-picked');});
   const {box,header}=qModeFeedback(item,i);
   card.append(box,btn(index+1===questions.length?'See results':'Next question',()=>{index++;draw();}));
   focusHeading(header);
  },'question-option')));
  card.append(options);view.append(card);
  if(index>0)focusHeading(heading);
 }
 draw();
}
function renderArena(){
 const controls=el('div',undefined,'mode-controls');
 const label=el('label','DOK level '),select=el('select');
 select.id='arena-dok';
 for(const value of ['all','1','2','3']){
  const option=el('option',value==='all'?'All':value);option.value=value;select.append(option);
 }
 select.value=arenaDOK;
 select.addEventListener('change',()=>{arenaDOK=select.value;renderArena();$('arena-dok')?.focus();});
 label.htmlFor=select.id;label.append(select);
 const review=btn(arenaMissed?'Reviewing missed':'Review missed',()=>{arenaMissed=!arenaMissed;renderArena();$('arena-review-missed')?.focus();});
 review.id='arena-review-missed';review.setAttribute('aria-pressed',String(arenaMissed));
 controls.append(label,review);
 const missed=new Set(progress.missed??[]);
 const pool=arenaMissed?questionModesCatalog().filter(q=>missed.has(q.id)):qModeQuestions();
 const items=topicItems(pool).filter(q=>arenaDOK==='all'||qModeDOK(q.dok)===arenaDOK);
 qModePractice({title:'Arena',items,controls,onRestart:renderArena,empty:arenaMissed?'No missed questions match these filters. Miss a question in Arena, Exam Sim, or Showdown and it will appear here.':'Change the topic or DOK level to see more questions.'});
}
function renderShowdown(){
 const controls=el('div',undefined,'mode-controls');
 controls.append(el('p','Compare terms that are easy to mix up. Each explanation shows what separates the correct answer from the other choices.','mode-meta'));
 qModePractice({title:'Showdown',items:topicItems(qModeShowdowns()),controls,onRestart:renderShowdown,showTitle:true,empty:'There are no term comparisons for this topic. Try All topics.'});
}
function qModeExamSet(){
 const scenarios=qModeQuestions(),terms=qModeTerms();
 const localScenario=topicItems(scenarios),localTerms=qModeDistinctTerms(topicItems(terms));
 const useLocal=localScenario.length>=13&&localTerms.length>=12;
 const qs=shuffled(useLocal?localScenario:scenarios);
 const vocab=shuffled(useLocal?localTerms:qModeDistinctTerms(terms)).map(qModeVocab).filter(Boolean);
 const selectedScenarios=qs.slice(0,13),selectedVocab=vocab.slice(0,12);
 const first=[...selectedScenarios,...selectedVocab];
 const remainder=shuffled([...qs.slice(13),...vocab.slice(12)]).slice(0,25-first.length);
 return {questions:shuffled([...first,...remainder]).map(qModePrepare),useLocal,expanded:!useLocal&&(localScenario.length!==scenarios.length||localTerms.length!==qModeDistinctTerms(terms).length),scenarios:selectedScenarios.length+remainder.filter(q=>!q.id.startsWith('vocab:')).length,vocab:selectedVocab.length+remainder.filter(q=>q.id.startsWith('vocab:')).length};
}
function qModeRestoreExam(saved){
 if(!saved||!Array.isArray(saved.items)||saved.items.length<1||saved.items.length>25||!Array.isArray(saved.answers)||saved.answers.length!==saved.items.length||!Number.isInteger(saved.index)||saved.index<0||saved.index>=saved.items.length||!Number.isFinite(saved.startedAt)||saved.startedAt<=0)return null;
 const questionsByID=new Map(qModeQuestions().map(item=>[item.id,item]));
 const termByID=new Map(qModeTerms().map(item=>['vocab:'+item.id,item]));
 const vocab=new Set(qModeTerms().map(item=>item.term));
 const used=new Set(),questions=[];
 for(let i=0;i<saved.items.length;i++){
  const savedItem=saved.items[i];
  if(!savedItem||typeof savedItem.id!=='string'||used.has(savedItem.id)||!Array.isArray(savedItem.options)||!savedItem.options.every(s=>typeof s==='string'))return null;
  const term=termByID.get(savedItem.id),item=term?qModeVocab(term):questionsByID.get(savedItem.id);
  if(!item||savedItem.options.length<2||savedItem.options.length>6)return null;
  const correctText=item.options[item.answer];
  const originalOptions=JSON.stringify([...item.options].sort());
  if(term){
   if(savedItem.options.length!==item.options.length||new Set(savedItem.options).size!==savedItem.options.length||!savedItem.options.every(o=>vocab.has(o))||!savedItem.options.includes(correctText))return null;
  }else if(JSON.stringify([...savedItem.options].sort())!==originalOptions)return null;
  const answer=saved.answers[i];if(!Number.isInteger(answer)||answer<-1||answer>=savedItem.options.length)return null;
  const modeAnswer=savedItem.options.indexOf(correctText);
  if(modeAnswer<0)return null;
  questions.push({...item,modeAnswer,modeOptions:savedItem.options.map((text,j)=>({text,isCorrect:j===modeAnswer}))});used.add(item.id);
 }
 return {questions,answers:[...saved.answers],index:saved.index,startedAt:Math.min(Date.now(),saved.startedAt)};
}
function renderExam(retryItems=null){
 const retry=Array.isArray(retryItems)&&retryItems.length>0;
 const paused=retry?null:qModeRestoreExam(progress.exam);
 const exam=retry?{questions:shuffled(retryItems).map(qModePrepare),scenarios:retryItems.filter(q=>!q.id.startsWith('vocab:')).length,vocab:retryItems.filter(q=>q.id.startsWith('vocab:')).length}:qModeExamSet();
 let questions=exam.questions;
 view.replaceChildren();
 const heading=el('h2',retry?'Exam Sim: Retry missed':'Exam Sim');
 const intro=el('p',questions.length+' questions: '+exam.scenarios+' scenario and '+exam.vocab+' vocabulary. Review your score and rationales only after submitting.');
 view.append(heading,intro);
 if(exam.expanded)view.append(el('p','This topic does not have enough questions for the full mix, so this exam uses the whole unit.','mode-meta'));
 if(!questions.length){view.append(el('p','There are no exam questions available.'));return;}
 let answers=new Array(questions.length).fill(-1);
 let index=0,submitted=false,startedAt=0,timer=null;
 function remember(){
  progress.exam={items:questions.map(q=>({id:q.id,options:q.modeOptions.map(o=>o.text)})),answers:[...answers],index,startedAt};
  persist();
 }
 const elapsed=()=>Math.max(0,Math.floor((Date.now()-startedAt)/1000));
 const timeText=()=>{const seconds=elapsed();return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};
 function score(){
  if(submitted)return;
  submitted=true;clearInterval(timer);progress.exam=null;persist();
  const count=answers.reduce((n,a,i)=>n+Number(a===questions[i].modeAnswer),0);
  questions.forEach((item,i)=>record(item.id,answers[i]===item.modeAnswer,true));
  view.replaceChildren();
  const resultHeading=el('h3','Exam results');
  view.append(resultHeading,el('p',count+' of '+questions.length+' correct ('+Math.round(count/questions.length*100)+'%).','mode-meta'),el('p','Time: '+timeText(),'mode-meta'),resultsLine());
  const breakdown=new Map();
  questions.forEach((item,i)=>{
   const data=breakdown.get(item.topic)??{correct:0,total:0};
   data.total++;if(answers[i]===item.modeAnswer)data.correct++;
   breakdown.set(item.topic,data);
  });
  const topics=el('ul');
  for(const [topic,data] of [...breakdown.entries()].sort(([a],[b])=>String(a).localeCompare(String(b))))topics.append(el('li','Topic '+topic+': '+data.correct+' of '+data.total+' correct.'));
  if(topics.children.length)view.append(el('h4','Topic breakdown'),topics);
  const review=el('ol',undefined,'exam-review');
  for(let i=0;i<questions.length;i++){
   const item=questions[i],answer=answers[i],li=el('li',undefined,'exam-review-item');
   const {box}=qModeFeedback(item,answer);
   li.dataset.missed=String(answer!==item.modeAnswer);
   li.append(el('h4',item.question),box,el('p','Your answer: '+(answer===-1?'Not answered.':qModeText(item,answer))));
   review.append(li);
  }
  const actions=el('div',undefined,'mode-controls');
  const missed=questions.filter((item,i)=>answers[i]!==item.modeAnswer);
  if(missed.length){
   let showingMissed=false;
   const filter=btn('Show missed only',()=>{
    showingMissed=!showingMissed;filter.setAttribute('aria-pressed',String(showingMissed));
    for(const li of review.children)li.hidden=showingMissed&&li.dataset.missed!=='true';
   });
   filter.setAttribute('aria-pressed','false');actions.append(filter,btn('Retry missed',()=>renderExam(missed)));
  }
  actions.append(btn('Start a new exam',()=>renderExam()));
  view.append(actions,review);
  if(count/questions.length>=.8&&typeof celebrate==='function')celebrate();
  focusHeading(resultHeading);
 }
 function question(){
  if(submitted)return;
  if(!startedAt)startedAt=Date.now();clearInterval(timer);remember();
  view.replaceChildren();
  const item=questions[index],card=el('article',undefined,'question-card');
  const counter=el('p','Question '+(index+1)+' of '+questions.length+' · '+answers.filter(n=>n>=0).length+' answered','mode-meta');
  const prompt=el('h3',item.question);
  prompt.id='exam-question-'+(index+1);
  const clock=el('p','Time: '+timeText(),'mode-meta');
  card.append(counter,clock,prompt);
  const activeTimer=setInterval(()=>{
   if(!clock.isConnected||submitted){clearInterval(activeTimer);return;}
   clock.textContent='Time: '+timeText();
  },1000);
  timer=activeTimer;
  const set=el('fieldset',undefined,'question-options');
  set.setAttribute('aria-labelledby',prompt.id);
  item.modeOptions.forEach((option,i)=>{
   const label=el('label',undefined,'question-option'),radio=el('input');radio.type='radio';radio.name='exam-option';radio.value=String(i);radio.checked=answers[index]===i;
   radio.addEventListener('change',()=>{answers[index]=i;remember();counter.textContent='Question '+(index+1)+' of '+questions.length+' · '+answers.filter(n=>n>=0).length+' answered';});
   label.append(radio,el('span',qModeText(item,i)));set.append(label);
  });
  card.append(set);
  const nav=el('div',undefined,'mode-controls');
  const back=btn('Previous',()=>{if(index>0){index--;question();}});
  back.disabled=index===0;
  const next=btn('Next',()=>{if(index+1<questions.length){index++;question();}});
  next.disabled=index+1===questions.length;
  nav.append(back,next,btn('Submit exam',score));
  card.append(nav,el('p','Unanswered questions count as incorrect.','mode-meta'));
  view.append(card);focusHeading(prompt);
 }
 if(paused){
  view.append(el('p','Unfinished exam: '+paused.answers.filter(n=>n>=0).length+' of '+paused.questions.length+' answered.','mode-meta'),btn('Resume exam',()=>{
   ({questions,answers,index,startedAt}=paused);question();
  }),btn('Start a new exam',question));
 }else view.append(btn('Start exam',question));
}
// Term-practice modes. These use the same topic filter and progress as the quiz.
const termModeNormalize = value => String(value ?? '')
  .normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '');

function termModeAnswerMatches(value, term) {
  const answer = termModeNormalize(value);
  return Boolean(answer) && [term.term, ...(Array.isArray(term.aliases) ? term.aliases : [])]
    .some(candidate => termModeNormalize(candidate) === answer);
}

function termModeTopicLabel() {
  const topic = $('topic');
  return topic.selectedOptions[0]?.textContent ?? 'this topic';
}

function renderFill() {
  const pool = topicItems(content.terms);
  const terms = shuffled(pool).slice(0, 8);
  const heading = el('h2', 'Fill-in');
  view.replaceChildren(heading);
  if (!terms.length) {
    view.append(el('p', 'There are no terms in '+termModeTopicLabel()+'. Choose another topic.'));
    focusHeading(heading);
    return;
  }
  view.append(el('p', 'Read each definition and type the term. Capitalization and punctuation don’t matter.'));
  const form = el('form', undefined, 'fill-form');
  form.noValidate = true;
  const grid = el('div', undefined, 'fill-grid');
  const entries = terms.map((term, index) => {
    const card = el('section', undefined, 'fill-item');
    const id = 'fill-term-'+(index+1), hintID = id+'-hint', feedbackID = id+'-feedback';
    const label = el('label', (index+1)+'. '+term.definition);
    label.htmlFor = id;
    const input = el('input');
    input.id = id;
    input.name = id;
    input.type = 'text';
    input.placeholder = 'Type the term';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize','off');
    input.setAttribute('aria-describedby', hintID+' '+feedbackID);
    const hint = el('p', term.example
      ? 'Hint: '+term.example
      : 'Hint: The term starts with “'+term.term.trim()[0]+'.”', 'subtle');
    hint.id = hintID;
    hint.hidden = true;
    const hintButton = btn('Show hint', () => {
      hint.hidden = !hint.hidden;
      hintButton.textContent = hint.hidden ? 'Show hint' : 'Hide hint';
      hintButton.setAttribute('aria-expanded', String(!hint.hidden));
      hintButton.setAttribute('aria-label',hintButton.textContent+' for term '+(index+1));
    });
    hintButton.setAttribute('aria-label','Show hint for term '+(index+1));
    hintButton.setAttribute('aria-controls',hintID);
    hintButton.setAttribute('aria-expanded','false');
    const feedback = el('p', undefined, 'term-feedback');
    feedback.id = feedbackID;
    feedback.setAttribute('role','status');
    const checkItem=btn('Check',()=>gradeItem(entry,true));
    checkItem.setAttribute('aria-label','Check answer for term '+(index+1));
    const entry={term,input,feedback,checkItem,graded:false,correct:false};
    card.append(label,input,checkItem,hintButton,hint,feedback);
    grid.append(card);
    return entry;
  });
  const controls = el('div', undefined, 'actions term-controls');
  const check = el('button','Check All','primary');
  check.type='submit';
  const next = btn('New round', renderFill);
  const summary = el('p', undefined, 'term-feedback');
  summary.setAttribute('role','status');
  summary.hidden=true;
  controls.append(check,next);
  form.append(grid,controls,summary);
  function gradeItem(entry, showBlank=false) {
    if(entry.graded)return;
    const {term,input,feedback,checkItem}=entry;
    if(!input.value.trim()){
      if(showBlank){
        feedback.textContent='Enter a term before checking.';
        input.focus();
      }
      return;
    }
    const correct=termModeAnswerMatches(input.value,term);
    entry.graded=true;entry.correct=correct;
    record(null,correct);
    input.readOnly=true;
    input.setAttribute('aria-invalid',String(!correct));
    checkItem.disabled=true;
    feedback.dataset.result=correct?'correct':'wrong';
    feedback.textContent=correct?'Correct: '+term.term+'.':'Incorrect. The correct answer is '+term.term+'. '+term.definition;
    if(showBlank){feedback.tabIndex=-1;feedback.focus();}
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    entries.forEach(entry=>gradeItem(entry));
    const unanswered=entries.filter(entry=>!entry.graded).length;
    const right=entries.filter(entry=>entry.correct).length;
    check.disabled=unanswered===0;
    summary.hidden=false;
    summary.textContent='Score: '+right+' of '+terms.length+' correct. '+unanswered+' unanswered.';
    summary.tabIndex=-1;
    summary.focus();
    if(!unanswered&&!summary.dataset.stats){
      const stats=resultsLine();
      if(stats){form.append(stats);summary.dataset.stats='true';}
    }
  });
  view.append(form);
  focusHeading(heading);
}

function renderMatch() {
  const usedDefinitions = new Set();
  const pairs = shuffled(topicItems(content.terms)).filter(term => {
    const key=termModeNormalize(term.definition);
    if(usedDefinitions.has(key))return false;
    usedDefinitions.add(key);return true;
  }).slice(0,6);
  const heading=el('h2','Matching Tiles');
  view.replaceChildren(heading);
  if(!pairs.length){
    view.append(el('p','There are no terms in '+termModeTopicLabel()+'. Choose another topic.'));
    focusHeading(heading);return;
  }
  view.append(el('p','Select a term and its definition in either order. A correct pair locks in place; an incorrect pair can be tried again.'));
  const grid=el('div',undefined,'match-grid');
  const status=el('p','0 of '+pairs.length+' pairs matched.','term-feedback');
  status.setAttribute('role','status');
  const controls=el('div',undefined,'actions term-controls');
  controls.append(btn('New set',renderMatch,'primary'));
  const selected={term:null,definition:null};
  const matched=new Set();
  const buttons={term:new Map(),definition:new Map()};
  let attempts=0;

  function select(side, item, button){
    if(matched.has(item.id))return;
    const prior=selected[side];
    if(prior)prior.button.setAttribute('aria-pressed','false');
    if(prior?.item.id===item.id){
      selected[side]=null;
      status.dataset.result='';
      status.textContent='Selection cleared. '+matched.size+' of '+pairs.length+' pairs matched.';
      return;
    }
    selected[side]={item,button};
    button.setAttribute('aria-pressed','true');
    const other=side==='term'?'definition':'term';
    if(!selected[other]){
      status.dataset.result='';
      status.textContent=side==='term'
        ? 'Selected '+item.term+'. Now choose its definition.'
        : 'Definition selected. Now choose its term.';
      return;
    }
    const correct=selected.term.item.id===selected.definition.item.id;
    attempts++;
    record(null,correct);
    selected.term.button.setAttribute('aria-pressed','false');
    selected.definition.button.setAttribute('aria-pressed','false');
    selected.term=selected.definition=null;
    status.dataset.result=correct?'correct':'wrong';
    if(!correct){
      status.textContent='Not a match. Try again. '+matched.size+' of '+pairs.length+' pairs matched.';
      return;
    }
    matched.add(item.id);
    for(const key of ['term','definition']){
      const tile=buttons[key].get(item.id);
      tile.disabled=true;
      tile.dataset.result='correct';
      tile.append(el('span',' · Matched','match-tile-state'));
    }
    if(matched.size===pairs.length){
      status.textContent='All '+pairs.length+' pairs matched in '+attempts+' attempts.';
      status.tabIndex=-1;status.focus();
      const stats=resultsLine();
      if(stats)view.append(stats);
    }else{
      status.textContent='Match! '+matched.size+' of '+pairs.length+' pairs matched.';
      [...buttons[side].values()].find(tile=>!tile.disabled)?.focus();
    }
  }

  for(const [side, title] of [['term','Terms'],['definition','Definitions']]){
    const list=el('section',undefined,'match-list');
    const titleID='matching-'+side+'-heading';
    const titleElement=el('h3',title);
    titleElement.id=titleID;
    list.setAttribute('aria-labelledby',titleID);
    list.append(titleElement);
    for(const item of side==='term'?pairs:shuffled(pairs)){
      const tile=btn(item[side],()=>select(side,item,tile),'match-tile');
      tile.setAttribute('aria-pressed','false');
      buttons[side].set(item.id,tile);
      list.append(tile);
    }
    grid.append(list);
  }
  view.append(grid,status,controls);
  focusHeading(heading);
}

let termCardDeck=[], termCardIndex=0, termCardBack=false, termCardTopic=null;
function renderCards() {
  const activeTopic=$('topic').value;
  const pool=topicItems(content.terms);
  const eligible=()=>progress.hideKnown?pool.filter(term=>!progress.known.includes(term.id)):pool;
  function reset(){
    termCardDeck=shuffled(eligible());
    termCardIndex=0;
    termCardBack=false;
    termCardTopic=activeTopic;
  }
  if(termCardTopic!==activeTopic)reset();
  const heading=el('h2','Flashcards');
  const face=el('section',undefined,'flashcard-face');
  face.id='flashcard-face';
  face.setAttribute('aria-label','Flashcard');
  const controls=el('div',undefined,'actions term-controls');
  const filter=el('label',undefined,'flashcard-filter');
  const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=progress.hideKnown===true;
  filter.append(checkbox,document.createTextNode(' Hide cards marked Got it'));
  checkbox.addEventListener('change',()=>{
    progress.hideKnown=checkbox.checked;persist();
    reset();showFace(false);
  });
  view.replaceChildren(heading,filter,face,controls);

  function showFace(moveFocus){
    const item=termCardDeck[termCardIndex];
    face.replaceChildren();
    controls.replaceChildren();
    if(!item){
      const title=el('h3',pool.length?'Deck complete':'No cards for this topic');
      face.append(title);
      if(eligible().length) controls.append(btn('Restart deck',()=>{reset();showFace(true);},'primary'));
      else if(pool.length&&progress.hideKnown) face.append(el('p','All cards in this topic are marked Got it. Uncheck the filter to study them again.'));
      if(moveFocus)focusHeading(title);
      return;
    }
    const meta=el('p','Card '+(termCardIndex+1)+' of '+termCardDeck.length+' · '+(termCardBack?'Answer':'Term'),'subtle flashcard-meta');
    // The other side is not rendered, so it isn't present for sighted or screen-reader users.
    const title=el('h3',termCardBack?item.definition:item.term);
    face.append(meta,title);
    if(termCardBack&&item.example)face.append(el('p',item.example,'subtle'));
    const flip=btn(termCardBack?'Show term':'Show answer',()=>{
      termCardBack=!termCardBack;
      if(termCardBack&&!progress.seen.includes(item.id)){progress.seen.push(item.id);persist();}
      showFace(true);
    },'primary');
    flip.setAttribute('aria-controls',face.id);
    controls.append(flip);
    if(termCardBack){
      const grade=known=>{
        const [current]=termCardDeck.splice(termCardIndex,1);
        progress.known=progress.known.filter(id=>id!==current.id);
        if(known)progress.known.push(current.id);
        else termCardDeck.push(current);
        termCardIndex%=termCardDeck.length||1;
        termCardBack=false;persist();showFace(true);
      };
      controls.append(btn('Got it',()=>grade(true),'primary'),btn('Again',()=>grade(false)));
    }
    function go(step){
      termCardIndex=(termCardIndex+step+termCardDeck.length)%termCardDeck.length;
      termCardBack=false;showFace(true);
    }
    const prev=btn('Previous',()=>go(-1));
    const next=btn('Next',()=>go(1));
    prev.disabled=next.disabled=termCardDeck.length<2;
    controls.append(prev,next,btn('Shuffle deck',()=>{reset();showFace(true);}));
    if(moveFocus)focusHeading(title);
  }
  showFace(false);
  focusHeading(heading);
}

try { start(); } catch { $('loading').textContent='The study guide could not load. Check that content.js and app.js are next to index.html.'; }
