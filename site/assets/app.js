
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
document.querySelectorAll('.recbar').forEach(r=>{
  const sec=r.closest('section.task'); const g=sec&&sec.querySelector('.spgrid');
  if(g){ g.appendChild(r); r.style.flexBasis='100%'; }
});
const ICON_PLAY='<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M8 5.14v13.72L19 12z"/></svg>';
const ICON_PAUSE='<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
const BRIDGE='http://127.0.0.1:8790/grade';
const WORKER='https://celpip-score.spicynet.workers.dev/';
const hesc=v=>String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;');
function activate(id,push){
  const ts=$$('section.task'); if(!ts.length)return;
  const t=document.getElementById(id)||ts[0];
  ts.forEach(x=>x.classList.toggle('active',x===t));
  $$('.titem').forEach(a=>a.classList.toggle('on',a.dataset.id===t.id));
  const i=ts.indexOf(t), n=t.querySelector('.nextbtn');
  if(n){n.classList.toggle('hide',i>=ts.length-1);n.dataset.goto=ts[i+1]?.id||'';}
  if(push)history.replaceState(null,'','#'+t.id);
  scrollTo(0,0);
}
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-goto], a[href^="#"]');
  if(g){const id=g.dataset.goto||(g.getAttribute('href')||'').slice(1);
    if(id&&document.getElementById(id)){e.preventDefault();activate(id,true);} return;}
  const o=e.target.closest('.opt');
  if(o){const q=o.closest('.q');q&&q.querySelectorAll('.opt').forEach(x=>x.classList.remove('sel'));o.classList.add('sel');}
  const b=e.target.closest('[data-act]');
  if(b){const t=b.closest('section.task');
    if(b.dataset.act==='reveal'){t.classList.add('revealed');b.textContent='Hide Answer Key';b.dataset.act='hide';
      t.querySelectorAll('select.gapsel').forEach(s=>{const o=s.querySelector('option[data-c]');if(o){s.value=o.value;s.classList.add('ok');}});}
    else if(b.dataset.act==='hide'){t.classList.remove('revealed');b.textContent='Answer Key & Score';b.dataset.act='reveal';
      t.querySelectorAll('.opt.sel').forEach(x=>x.classList.remove('sel'));
      t.querySelectorAll('select.gapsel').forEach(s=>{s.value='';s.classList.remove('ok');});}}
  const th=e.target.closest('.tr-h button');
  if(th)th.closest('.card').classList.toggle('open');
  const p=e.target.closest('.pill[data-s]');
  if(p){const on=p.getAttribute('aria-expanded')==='true';
    p.closest('.spcard').querySelectorAll('.pill').forEach(x=>x.setAttribute('aria-expanded','false'));
    p.closest('.spcard').querySelectorAll('.smpbody').forEach(x=>x.classList.remove('open'));
    if(!on){p.setAttribute('aria-expanded','true');const bd=p.closest('.spcard').querySelector('#s-'+p.dataset.s);bd&&bd.classList.add('open');}}
  const tm=e.target.closest('.tmpl-h button');
  if(tm){const bd=tm.closest('.spcard').querySelector('.tmplbody');bd&&bd.classList.toggle('open');}
  const cp=e.target.closest('[data-copy]');
  if(cp){const ta=cp.closest('.writer').querySelector('.wtext'); if(navigator.clipboard)navigator.clipboard.writeText(ta.value); cp.textContent='Copied';}
  const hb=e.target.closest('#hideBtn');
  if(hb){document.body.classList.toggle('tasks-hidden');hb.innerHTML=I_TASKS+' '+(document.body.classList.contains('tasks-hidden')?'Show':'Hide')+' Tasks';}
});
$$('.player').forEach(p=>{
  const a=p.querySelector('audio'),play=p.querySelector('.play'),seek=p.querySelector('.seek'),prog=p.querySelector('.prog'),knob=p.querySelector('.knob'),cur=p.querySelector('.cur'),dur=p.querySelector('.dur'),rate=p.querySelector('.rate');
  const fmt=s=>{s=Math.max(0,Math.floor(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
  const sync=()=>{const d=a.duration||0,pc=d?(a.currentTime/d*100):0;prog.style.width=pc+'%';knob.style.left=pc+'%';cur.textContent=fmt(a.currentTime);dur.textContent=fmt(d);};
  const list=(a.dataset.srcs||'').split('|').filter(Boolean);let li=0;
  a.addEventListener('timeupdate',sync);a.addEventListener('loadedmetadata',sync);
  a.addEventListener('ended',()=>{play.innerHTML=ICON_PLAY;if(li<list.length-1){li++;a.src=list[li];a.play();play.innerHTML=ICON_PAUSE;}});
  play.innerHTML=ICON_PLAY;
  play.onclick=()=>{if(a.paused){a.play();play.innerHTML=ICON_PAUSE;}else{a.pause();play.innerHTML=ICON_PLAY;}};
  seek.onclick=ev=>{const r=seek.getBoundingClientRect();if(a.duration)a.currentTime=(ev.clientX-r.left)/r.width*a.duration;sync();};
  p.querySelectorAll('.cbtn[data-skip]').forEach(btn=>btn.onclick=()=>{a.currentTime=Math.min(Math.max(0,a.currentTime+Number(btn.dataset.skip)),a.duration||0);sync();});
  if(rate)rate.onclick=()=>{const r=[1,1.25,1.5,.75];a.playbackRate=r[(r.indexOf(a.playbackRate)+1)%r.length];rate.textContent=a.playbackRate+'x';};
});
$$('.speaker').forEach(sp=>{
  const prepN=sp.querySelector('.prepnum'),mic=sp.querySelector('.micbtn'),skip=sp.querySelector('[data-skip]'),rec=sp.querySelector('.recbtn'),timeEl=sp.querySelector('.time'),audio=sp.querySelector('.recout'),hint=sp.querySelector('.hint'),scoreTxt=sp.querySelector('.scoretxt');
  const prepSecs=Number(sp.dataset.prep||30),speakSecs=Number(sp.dataset.speak||60);
  let rt=0,tmr=null,mrec=null,chunks=[],stream=null;
  const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  async function startRec(){ clearInterval(tmr);
    try{ stream=await navigator.mediaDevices.getUserMedia({audio:true}); mrec=new MediaRecorder(stream); chunks=[];
      mrec.ondataavailable=e=>chunks.push(e.data);
      mrec.onstop=()=>{ const blob=new Blob(chunks,{type:'audio/webm'}); audio.src=URL.createObjectURL(blob); audio.classList.remove('hide');
        stream.getTracks().forEach(t=>t.stop()); if(scoreTxt)scoreTxt.textContent='Recorded '+fmt(rt)+'. Listen back and compare with the samples.'; };
      mrec.start(); rt=0; timeEl.textContent=fmt(rt); rec.classList.add('rec'); hint.textContent='Recording… speak now.';
      tmr=setInterval(()=>{ rt++; timeEl.textContent=fmt(rt); if(rt>=speakSecs)stopRec(); },1000);
    }catch(err){ hint.textContent='Microphone blocked: '+err.message; } }
  function stopRec(){ clearInterval(tmr); rec.classList.remove('rec'); if(mrec&&mrec.state==='recording')mrec.stop(); }
  if(rec)rec.onclick=()=>{ if(mrec&&mrec.state==='recording')stopRec(); else startRec(); };
  if(skip)skip.onclick=()=>{ if(mrec&&mrec.state==='recording')stopRec(); else startRec(); };
  if(mic)mic.onclick=async()=>{ try{ const s=await navigator.mediaDevices.getUserMedia({audio:true}); s.getTracks().forEach(t=>t.stop()); hint.textContent='Microphone works.'; }catch(e){ hint.textContent='No microphone access: '+e.message; } };
  sp.querySelectorAll('.noise button').forEach(btn=>btn.onclick=()=>btn.setAttribute('aria-pressed',btn.getAttribute('aria-pressed')==='true'?'false':'true'));
});
/* writing */
$$('.writer').forEach(w=>{
  const mins=Number(w.dataset.mins||27), el=w.closest('section.task').querySelector('.tleft b');
  let left=mins*60;
  if(el){ const t=setInterval(()=>{ left--; if(left<0){clearInterval(t);return;}
    el.textContent=String(Math.floor(left/60)+':'+String(left%60).padStart(2,'0')); },1000); }
  const ta=w.querySelector('.wtext'), cnt=w.querySelector('.wcount b');
  ta.addEventListener('input',()=>{ const tv=ta.value.trim(); const n=tv?tv.split(/\s+/).filter(Boolean).length:0; cnt.textContent=n; cnt.style.color=n>=150&&n<=200?'#0d7a45':'inherit'; });
  w.querySelector('[data-wsubmit]').onclick=async()=>{
    const btn=w.querySelector('[data-wsubmit]'), fb=w.querySelector('.feedback'), answer=ta.value.trim();
    if(answer.split(/\s+/).filter(Boolean).length<20){ fb.className='feedback show'; fb.textContent='Write at least a few sentences first.'; return; }
    btn.disabled=true; btn.textContent='Scoring…';
    const payload={skill:'writing',source:{kind:'bank',partId:w.dataset.part==='1'?'Part1':'Part2',taskId:w.closest('section.task').id},answer};
    let data=null, via='';
    const post=url=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const timed=(p,ms)=>Promise.race([p,new Promise((_,x)=>setTimeout(()=>x(new Error('timeout')),ms))]);
    const saved=localStorage.getItem('eh_engine');
    const endpoints=[...(saved?[[saved,45000]]:[]),[WORKER,45000],[BRIDGE,45000],['https://celpip.examhero.ca/api/ai/grade',10000]];
    for(const [url,ms] of endpoints){
      try{ const r=await timed(post(url),ms);
        if(r&&r.ok){ const j=await r.json(); if(j&&j.analysis){data=j.analysis;via=url===BRIDGE?'bridge':'direct';break;} }
      }catch(e){ console.warn('grade failed via',url,e&&e.message); }
    }
    btn.disabled=false; btn.textContent='Submit to get your score';
    fb.className='feedback show';
    if(!data){
      const n=answer.split(/\s+/).filter(Boolean).length;
      const checks=[[/^dear|^hi|^hello/i.test(answer),'greeting'],[n>=150&&n<=200,'150–200 words'],[/(regards|sincerely|thank you|thanks)/i.test(answer),'closing line'],[n>=150,'3 developed points']];
      fb.innerHTML='<div class="fbrow"><b>Could not reach the scoring engine.</b> Start the bridge (the small file from chat) and press Submit again, or copy your answer to celpip.examhero.ca.</div>'+
        '<div class="fbrow"><b>Quick checklist</b><br>'+checks.map(c=>(c[0]?'✅ ':'⬜ ')+c[1]).join('<br>')+'</div>'+
        '<button class="report" type="button" data-copy>Copy my answer</button>';
    } else {
      const NAMES={'Content/Coherence':'Content / Coherence','Vocabulary':'Vocabulary','Readability':'Readability','Task Fulfillment':'Task Fulfillment'};
      const catKey={coherence:'Content/Coherence',vocabulary:'Vocabulary',language:'Readability',task:'Task Fulfillment'};
      const colour=n=>n<=4?'#c10007':n<=7?'#d97706':'#0d7a45';
      let h='<div class="fbtop"><span class="lvl">CLB '+hesc(data.Score)+'</span><span class="lvl-t">overall level · target '+(data.targetLevel||7)+'</span></div>';
      const cats=data.categories||{};
      const rows=Object.keys(catKey).filter(k=>cats[k]).map(k=>({name:catKey[k],level:cats[k].level,evidence:cats[k].evidence}));
      if(rows.length){
        h+='<div class="crits">'+rows.map(r=>'<div class="crit"><div class="crit-h"><b>'+hesc(r.name)+'</b><span style="color:'+colour(r.level)+'">'+hesc(r.level)+'</span></div><div class="cbar"><i style="width:'+Math.min(100,(r.level/12)*100)+'%;background:'+colour(r.level)+'"></i></div></div>').join('')+'</div>';
      }
      if(data.summary) h+='<p class="fbsum">'+hesc(data.summary)+'</p>';
      const pf=data.priorityFix;
      if(pf&&pf.title){
        const lvl=(pf.category&&cats[pf.category]&&cats[pf.category].level)||data.Score;
        const nm=(pf.category&&catKey[pf.category])||'Task Fulfillment';
        h+='<div class="why">';
        h+='<div class="why-h"><span class="clb">CLB '+hesc(lvl)+'</span><b>Why '+hesc(nm)+' got '+hesc(lvl)+'</b></div>';
        const ev=(pf.category&&cats[pf.category]&&cats[pf.category].evidence)||data.summary||'';
        if(ev) h+='<p>'+hesc(ev)+'</p>';
        h+='<p class="reach">↗ To reach '+hesc((data.targetLevel||7))+':</p>';
        h+='<div class="fixrow"><b>'+hesc(pf.title)+'</b><span class="fixfirst">Fix this first</span></div>';
        if(pf.why) h+='<p>'+hesc(pf.why)+'</p>';
        if(pf.before) h+='<div class="youwrote"><span>You wrote</span><mark class="red">'+hesc(pf.before)+'</mark></div>';
        if(pf.after) h+='<div class="trypane"><span>Try</span><mark class="green">'+hesc(pf.after)+'</mark></div>';
        h+='</div>';
      }
      if(Array.isArray(data.moreFixes)&&data.moreFixes.length){
        h+=data.moreFixes.map(f=>'<div class="why"><div class="fixrow"><b>'+hesc(f.title||'')+'</b></div>'+(f.why?'<p>'+hesc(f.why)+'</p>':'')+
          (f.before?'<div class="youwrote"><span>You wrote</span><mark class="red">'+hesc(f.before)+'</mark></div>':'')+
          (f.after?'<div class="trypane"><span>Try</span><mark class="green">'+hesc(f.after)+'</mark></div>':'')+'</div>').join('');
      }
      if(Array.isArray(data.checklist)&&data.checklist.length){
        h+='<div class="fbrow"><b>Task checklist</b><br>'+data.checklist.map(c=>(c.status==='met'?'✅ ':c.status==='partly'?'◐ ':'⬜ ')+hesc(c.requirement)+(c.note?' — '+hesc(c.note):'')).join('<br>')+'</div>';
      }
      if(Array.isArray(data.correctedAnswer)&&data.correctedAnswer.length){
        const fixes=data.correctedAnswer.filter(x=>x.kind==='removed').length||data.correctedAnswer.filter(x=>x.kind==='added').length;
        const seg=(mode)=>data.correctedAnswer.map(x=>{
          const t=hesc(x.text);
          if(x.kind==='same')return t;
          if(mode==='clean'){ return x.kind==='added'?t:''; }
          if(x.kind==='removed')return '<span class="wx-rem">'+t+'</span>';
          return '<span class="wx-add">'+t+'</span>';
        }).join('');
        h+='<div class="wx"><div class="wx-h"><b>Your answer with corrections</b>'+
           '<span class="wx-chip">'+fixes+' fixes</span>'+
           '<span class="wx-tg"><button class="on" data-wx="changes">Changes</button><button data-wx="clean">Clean</button></span>'+
           '<button class="wx-caret" aria-label="Toggle">⌄</button></div>'+
           '<div class="wx-body"><p class="wx-txt">'+seg('changes')+'</p></div>'+
           '<div class="wx-body wx-clean"><p class="wx-txt">'+seg('clean')+'</p></div></div>';
      }
      if(data.exampleAnswer) h+='<details class="smp" style="margin-top:10px"><summary>Model answer: how a strong answer reads</summary><div style="margin-top:10px;white-space:pre-wrap;font-size:14.5px">'+hesc(data.exampleAnswer)+'</div></details>';
      fb.innerHTML=h;
      w.querySelector('.ring').textContent=data.Score;
      w.querySelector('.ring').style.borderStyle='solid';
      w.querySelector('.scoretxt').textContent='Scored by the Exam Hero AI coach.';
    }
  };
});
document.querySelectorAll('.wR .engine').forEach(p=>{
  if(p.querySelector('[data-engine]'))return;
  const b=document.createElement('button');
  b.type='button';b.className='report';b.dataset.engine='1';b.style.marginTop='8px';b.textContent='Engine URL';
  p.appendChild(b);
});
document.addEventListener('click',e=>{
  if(!e.target.closest('[data-engine]'))return;
  const cur=localStorage.getItem('eh_engine')||'';
  const v=window.prompt('Paste your worker URL (empty = clear)',cur);
  if(v===null)return;
  if(v.trim())localStorage.setItem('eh_engine',v.trim());else localStorage.removeItem('eh_engine');
  location.reload();
});
const f=$('#filter'); if(f){const items=$$('.titem');f.oninput=()=>{const v=f.value.toLowerCase().trim();items.forEach(a=>a.classList.toggle('hide',!(a.dataset.t||'').includes(v)));};}
addEventListener('hashchange',()=>activate(location.hash.slice(1),false));
activate(location.hash.slice(1)||'',false);
setTimeout(()=>scrollTo(0,0),120);
fetch((localStorage.getItem('eh_engine')||WORKER||BRIDGE).replace('/grade','/ping')).then(r=>r.ok&&document.querySelectorAll('.engine').forEach(e=>{e.textContent='Live scoring engine connected';e.classList.add('on');})).catch(()=>{});

/* ---------- speaking: prep countdown, auto transcript, scoring ---------- */
function ehStartPrep(sp){
  if(sp.dataset.prepDone)return; sp.dataset.prepDone='1';
  const el=sp.querySelector('.prepnum'); if(!el)return;
  let n=Number(sp.dataset.prep||30); el.textContent=n;
  sp._pt=setInterval(()=>{
    n--; el.textContent=Math.max(0,n);
    if(n<=0){clearInterval(sp._pt); const sk=sp.querySelector('[data-skip]'); if(sk)sk.click();}
  },1000);
}
document.addEventListener('click',e=>{
  const sp0=e.target.closest('.speaker');
  if(sp0&&(e.target.closest('[data-skip]')||e.target.closest('.recbtn'))) clearInterval(sp0._pt);
});
const _act2=activate;
activate=function(id,push){
  _act2(id,push);
  const a=document.querySelector('section.task.active');
  const sp=a&&a.querySelector('.speaker');
  if(sp) ehStartPrep(sp);
};
(function initSpeakers(){
  document.querySelectorAll('.speaker').forEach(sp=>{
    const bar=sp.querySelector('.recbar'); if(!bar||bar.querySelector('.sunwrap'))return;
    const wrap=document.createElement('div');
    wrap.className='sunwrap';
    wrap.innerHTML='<textarea class="stext" placeholder="Your answer as text — auto-transcribed in Chrome, otherwise type or paste it"></textarea>'+
      '<button class="wsubmit" data-ssubmit>Submit to get your score</button>';
    bar.appendChild(wrap);
    const ta=wrap.querySelector('.stext');
    const btn=wrap.querySelector('[data-ssubmit]');
    const sec=sp.closest('section.task');
    const ring=sp.querySelector('.ring'), scoreTxt=sp.querySelector('.scoretxt');const sc=sp.querySelector('.scores');const fb=sc?sc.appendChild(Object.assign(document.createElement('div'),{className:'sfb feedback'})):null;
    btn.onclick=async()=>{
      const answer=ta.value.trim();
      if(answer.split(/\s+/).filter(Boolean).length<10){ if(fb){fb.className='feedback show';fb.textContent='Speak or type at least a couple of sentences first.';} return; }
      btn.disabled=true; btn.textContent='Scoring…';
      const payload={skill:'speaking',source:{kind:'bank',partId:(location.pathname.match(/Part(\d+)/)||[,'1'])[1].replace(/^/,'Part'),taskId:sec.id},answer};
      const saved=localStorage.getItem('eh_engine');
      const eps=[...(saved?[[saved,45000]]:[]),[WORKER,45000],['https://celpip.examhero.ca/api/ai/grade',10000]];
      let data=null;
      for(const [url,ms] of eps){
        try{
          const r=await Promise.race([fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),
            new Promise((_,x)=>setTimeout(()=>x(new Error('t')),ms))]);
          if(r&&r.ok){ const j=await r.json(); if(j&&j.analysis){data=j.analysis;break;} }
        }catch(e){}
      }
      btn.disabled=false; btn.textContent='Submit to get your score';
      if(!fb)return;
      fb.className='feedback show';
      if(!data){ fb.textContent='Could not reach the scoring engine.'; return; }
      const rows=Object.keys(data).filter(k=>k!=='Score'&&data[k]&&typeof data[k]==='object'&&!Array.isArray(data[k])&&data[k].score!=null);
      let h='<div class="fbscore">Score '+hesc(data.Score)+'</div>';
      if(data.summary)h+='<div class="fbrow">'+hesc(data.summary)+'</div>';
      h+=rows.map(k=>'<div class="fbrow"><b>'+hesc(k)+'</b> — '+hesc(data[k].score)+'<br>'+hesc(data[k].comment||'')+'</div>').join('');
      fb.innerHTML=h;
      if(ring){ring.textContent=data.Score;ring.style.borderStyle='solid';}
      if(scoreTxt)scoreTxt.textContent='Scored by the Exam Hero AI coach.';
    };
    // live transcription while recording
    const rec=sp.querySelector('.recbtn');
    if(rec){
      rec.addEventListener('click',()=>{
        const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
        if(!SR)return;
        if(sp._sr){ try{sp._sr.stop();}catch(e){} sp._sr=null; return; }
        const r=new SR(); r.lang='en-CA'; r.continuous=true; r.interimResults=false;
        r.onresult=ev=>{ for(let i=ev.resultIndex;i<ev.results.length;i++){ ta.value=(ta.value+' '+ev.results[i][0].transcript).trim(); } };
        r.onend=()=>{ sp._sr=null; };
        try{ r.start(); sp._sr=r; }catch(e){}
      });
    }
  });
  const first=document.querySelector('section.task.active .speaker');
  if(first) ehStartPrep(first);
})();

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-wx]');
  if(b){
    const wrap=b.closest('.wx');
    wrap.querySelectorAll('[data-wx]').forEach(x=>x.classList.toggle('on',x===b));
    wrap.classList.toggle('clean', b.dataset.wx==='clean');
    return;
  }
  const c=e.target.closest('.wx-caret');
  if(c){ c.closest('.wx').classList.toggle('closed'); }
});
