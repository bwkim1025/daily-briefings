/* Morning data stays on this device. Weather requests contain a fixed city only. */
(function (root) {
  'use strict';
  const safe = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const day = s => typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
  const kinds = ['outer','knit','top','pants','shoes'];
  const clean=s=>typeof s==='string'?s.trim().slice(0,72):'';
  const num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
  function closet(raw,today){
    if(raw?.schema!=='morning-closet/1'||!day(raw.asOf)||!day(today)||raw.asOf>today||!Array.isArray(raw.items)||raw.items.length>2000)throw Error('옷장 파일의 형식과 기준일을 확인해 주세요.');
    const counts=new Map();
    for(const o of raw.items){const id=clean(o?.id).toUpperCase();counts.set(id,(counts.get(id)||0)+1);}
    const items=[];
    for(const o of raw.items){
      const id=clean(o?.id).toUpperCase(),label=clean(o?.label);
      if(!/^[A-Z0-9_-]{1,32}$/.test(id)||counts.get(id)!==1||!label||o.owned!==true||!kinds.includes(o.kind))continue;
      if(id==='OU02'||/오피서\s*코트|officer\s*coat|판매|반품|수선중|세탁중/i.test(label)||o.sold||o.returned||o.unavailable)continue;
      if(Object.keys(o).some(k=>!['id','kind','label','color','season','material','owned'].includes(k)))continue;
      items.push({id,label,kind:o.kind,color:clean(o.color),season:clean(o.season),material:clean(o.material),owned:true});
    }
    const fit=raw.fit;
    return {schema:raw.schema,asOf:raw.asOf,items,...(num(fit?.height,120,230)&&num(fit?.weight,35,200)?{fit:{height:fit.height,weight:fit.weight}}:{})};
  }
  function selection(data,wx,today){
    if(!wx||wx.date!==today||!num(wx.feels,-60,60))return {reason:'오늘 날씨를 확인한 뒤 추천합니다.'};
    if(!data)return {reason:'패션 앱의 보유 목록을 가져오면 날씨에 맞춰 골라 드립니다.'};
    const bag=closet(data,today);
    if(Date.parse(today)-Date.parse(bag.asOf)>86400000)return {reason:'이틀 이상 지난 목록입니다. 최신 보유 목록을 가져와 주세요.'};
    const t=wx.feels,wet=wx.pop>=50||/비|눈|소나기|뇌우/.test(wx.sky);
    const need=[...(t<16?['outer']:[]),...(t<9?['knit']:[]),'top','pants','shoes'];
    const matches=o=>{
      const text=o.label+' '+o.material;
      if(wet&&/스웨이드|누벅|세무|쎄무|샌들|슬리퍼/.test(text))return false;
      if(t<12&&/반팔|반바지|샌들|린넨|슬리퍼|민소매/.test(text))return false;
      if(t>20&&/기모|캐시미어|패딩|플리스|울팬츠/.test(text))return false;
      if(t<12&&/봄여름|여름용|^여름$/.test(o.season))return false;
      if(t>19&&/가을겨울|겨울용|^겨울$/.test(o.season))return false;
      return true;
    };
    const score=o=>Number((t<12?/겨울/:t<21?/간절기|사계절/:/여름/).test(o.season))*4+
      Number(wet&&/방수|발수|레인|고어텍스/.test(o.label+' '+o.material))*5+
      Number(t<9&&/울|패딩|다운/.test(o.material+' '+o.label))*2+
      Number(/네이비|그레이|차콜|베이지|블랙|화이트/.test(o.color));
    const picks=need.map(k=>{
      const a=bag.items.filter(o=>o.kind===k&&matches(o)).sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
      const best=a.filter(o=>score(o)===score(a[0]));
      return best.length?best[(Date.parse(today)/86400000)%best.length]:null;
    }).filter(Boolean);
    if(!['top','pants','shoes',...(t<12?['outer']:[])].every(k=>picks.some(o=>o.kind===k)))return {reason:'날씨에 맞는 필수 품목이 부족해 완성된 착장으로 추천하지 않습니다.'};
    const layers=picks.some(x=>x.kind==='knit')?'니트와 겉옷을 겹쳤습니다.':picks.some(x=>x.kind==='outer')?'벗기 쉬운 겉옷을 골랐습니다.':'겉옷 없이 가볍게 구성했습니다.';
    return {picks,fit:bag.fit,reason:'체감 '+t+'°에 맞춰 '+layers+(wet?' 비나 눈에 대비해 스웨이드와 누벅은 뺐습니다. 방수 여부는 별도 확인하세요.':'')};
  }
  function forecast(payload,today,now=Date.now()){
    const c=payload?.current,d=payload?.daily,stamp=c?.time;
    if(!day(today)||payload?.utc_offset_seconds!==32400||d?.time?.[0]!==today||typeof stamp!=='string'||!stamp.startsWith(today+'T')||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(stamp)||!num(now-Date.parse(stamp+':00+09:00'),0,7200000))return null;
    if(payload.current_units?.temperature_2m!=='°C'||payload.current_units?.apparent_temperature!=='°C'||payload.daily_units?.precipitation_probability_max!=='%')return null;
    const temp=c.temperature_2m,feels=c.apparent_temperature,pop=d.precipitation_probability_max?.[0],code=c.weather_code;
    if(!num(temp,-60,60)||!num(feels,-60,60)||!num(pop,0,100)||!Number.isInteger(code)||code<0||code>99)return null;
    const sky=code===0?'맑음':code<4?'구름':code<50?'안개':code>=95?'뇌우':code>=71&&code<80||code===85||code===86?'눈':'비';
    return {date:today,time:stamp.slice(11),temp,feels,pop,sky,origin:'Open-Meteo'};
  }
  function issueWeather(w,date){
    if(!day(date)||!w||w.sample||typeof w.asOf!=='string'||!w.asOf.startsWith(date+'T')||!w.asOf.endsWith('+09:00')||!Number.isFinite(Date.parse(w.asOf))||!/^부산/.test(w.location))return null;
    const {temp,feels,sky}=w.now||{},pop=w.today?.pop;
    if(!num(temp,-60,60)||!num(pop,0,100))return null;
    return {date,time:w.asOf.slice(11,16),temp,feels:num(feels,-60,60)?feels:null,sky:clean(sky),pop,origin:'웨더 원문'};
  }
  function evidence(story,validator){
    const m=String(story).match(/^\x60{3}visual[ \t]*\r?\n([\s\S]*?)\r?\n\x60{3}/m);
    if(!m||m[1].length>32000)return null;
    try{
      const v=JSON.parse(m[1]);if(!validator?.validate(v)?.ok)return null;
      const url=new URL(v.source.url);
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
      let rows=v.type==='key-figures'?v.items:v.type==='comparison-bars'?v.rows.map(r=>({label:r.label,value:r.value+v.unit})):[];
      if(!rows.length)return null;
      return {rows:rows.slice(0,3),caption:(v.measure||v.title),timeframe:v.timeframe,source:v.source};
    }catch{return null;}
  }
  function figures(v){
    if(!v)return '';
    return '<section class="am-metrics"><div>'+safe(v.caption)+'</div><dl>'+v.rows.map(r=>'<div><dt>'+safe(r.label)+'</dt><dd>'+safe(r.value)+(r.note?'<span>'+safe(r.note)+'</span>':'')+'</dd></div>').join('')+'</dl><small>'+safe(v.timeframe)+' · <a rel="noreferrer noopener" target="_blank" href="'+safe(v.source.url)+'">'+safe(v.source.label)+' ↗</a><br>자료 확인 '+safe(v.source.asOf)+' · '+safe(v.source.locator)+'</small></section>';
  }
  const api={closet,selection,forecast,issueWeather,evidence,figures};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  const key='daily-briefings.morningCloset.v1';
  const today=()=>root.BriefingCore.kstDate();
  const query='https://api.open-meteo.com/v1/forecast?latitude=35.18&longitude=129.08&current=temperature_2m,apparent_temperature,weather_code&daily=precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=1';
  let serial=0,request,desk,refreshTimer,issue,activeDay,nextCheck,updateLinks;
  function reset(){serial++;request?.abort();clearTimeout(refreshTimer);desk?.remove();desk=null;updateLinks=null;}
  const tones=[[/블랙|검정|검은/,'#252832'],[/네이비|남색/,'#2e4162'],[/아이보리|흰|화이트/,'#eee9df'],[/카키|올리브|그린/,'#737b58'],[/차콜/,'#494e59'],[/브라운|갈색/,'#86614d'],[/베이지|크림/,'#d1b798'],[/그레이|회색/,'#979da7'],[/블루|청색/,'#607fa2'],[/레드|핑크/,'#aa5960']];
  function mannequin({picks,fit}){
    const get=k=>picks.find(o=>o.kind===k);
    const paint=k=>tones.find(([re])=>re.test(get(k)?.color||''))?.[1]||'#929eab';
    const width=fit?Math.min(1.19,Math.max(.88,1+(fit.weight/(fit.height/100)**2-23)*.012)):1;
    const coat=get('outer'),long=coat&&/코트|롱/.test(coat.label);
    const cloth=(k,d,op=1)=>'<path fill="'+paint(k)+'" opacity="'+op+'" d="'+d+'"/>';
    return '<svg aria-label="추천 품목의 색상과 비율을 나타낸 착장 도식" role="img" viewBox="0 0 140 276"><ellipse cx="70" cy="264" rx="44" ry="5" fill="#20283a" opacity=".11"/><g transform="translate(70 0) scale('+width.toFixed(2)+' 1) translate(-70 0)" stroke="#14243a" stroke-opacity=".19" stroke-linejoin="round">'+
      '<g fill="#d3baa0"><ellipse cx="70" cy="25" rx="13" ry="17"/><path d="M62 34v15l8 9 8-9V34"/><rect x="21" y="130" width="10" height="21" rx="5"/><rect x="109" y="130" width="10" height="21" rx="5"/></g>'+
      cloth('shoes','M46 243h19v18H31q-2-6 15-11ZM75 243h19l1 7q17 5 15 11H75Z')+
      cloth('pants','M42 116h56l-1 133H74l-4-100-4 100H43Z')+
      cloth('top','M61 44 34 54l-15 83 14 2 10-54-1 34h56l-1-34 10 54 14-2-15-83-27-10-9 10Z')+
      (get('knit')?cloth('knit','M60 44 35 54l-16 83 14 2 10-54-2 39h58l-2-39 10 54 14-2-16-83-25-10-10 17Z'):'')+
      (coat?cloth('outer','M60 44 33 53 18 136l16 2 7-47-5 '+(long?'87':'46')+'h27l2-'+(long?'72':'31')+'ZM80 44l27 9 15 83-16 2-7-47 5 '+(long?'87':'46')+'H77l-2-'+(long?'72':'31')+'Z')+'<path d="M60 44 48 59l7 4-5 6 15 37M80 44l12 15-7 4 5 6-15 37" fill="#fff" fill-opacity=".14"/>':'')+
      '<path d="M55 149v91M85 149v91" stroke-opacity=".14" fill="none"/></g></svg>';
  }
  function render(w,date,archive,hasSchedule,articleDay,ready=true,forced=false){
    const prev=desk?.querySelector('.am-fit'),remember=prev?.dataset.touched?prev.open:null;
    if(!forced&&desk&&archive===issue?.[2]&&(!w||w.asOf===issue?.[0]?.asOf||date!==(archive||activeDay))){
      issue=[w,date,archive,hasSchedule,articleDay,ready];
      updateLinks?.(hasSchedule,articleDay,ready);
      return;
    }
    reset();const seq=serial;
    const parent=document.querySelector('.home-feed');
    if(!parent)return;
    const todayDate=today(),target=archive||todayDate;
    activeDay=todayDate;issue=[w,date,archive,hasSchedule,articleDay,ready];
    desk=document.createElement('section');
    desk.className='am-desk';
    desk.setAttribute('aria-label','아침 준비');
    desk.innerHTML='<div class="am-line"><strong>부산 · '+safe(target.slice(5).replace('-','.'))+'</strong><span id="am-weather" aria-live="polite">날씨 확인 중</span></div>'+
      '<div class="am-meta"></div><div class="am-actions"><button type="button" data-jump="sched" '+(!hasSchedule?'disabled':'')+'>'+(hasSchedule?'기사 일정':'기사 일정 없음')+'</button><button type="button" data-jump="news-focus">핵심 뉴스</button><button type="button" data-jump="cat-rounds">분야 선택</button></div>'+
      '<details class="am-fit"><summary>출근 코디</summary><div class="am-look"></div><div class="am-settings"></div></details>';
    const here=desk;
    parent.querySelector('.morning-cover')?.after(here);
    if(!here.isConnected)parent.prepend(here);
    const q=s=>here.querySelector(s);
    for(const btn of here.querySelectorAll('[data-jump]')){
      const target=btn.dataset.jump,el=parent.querySelector(target==='cat-rounds'?'.cat-rounds':'#'+target);
      if(!el||el.hidden||!el.getClientRects().length)btn.disabled=true;
      btn.addEventListener('click',()=>{
        const dest=parent.querySelector(target==='cat-rounds'?'.cat-rounds':'#'+target);
        if(!dest)return;
        dest.setAttribute('tabindex','-1');dest.focus({preventScroll:true});dest.scrollIntoView({block:'start'});
      });
    }
    const settings=q('.am-settings'),look=q('.am-look'),panel=q('.am-fit');
    let bag,wx;
    if(remember!=null){panel.dataset.touched='1';panel.open=remember;}
    function readBag(){try{return closet(JSON.parse(localStorage.getItem(key)),today());}catch{return null;}}
    bag=readBag();
    function describe(){
      if(archive&&archive!==today()){
        q('summary').textContent='지난 호 · 현재 옷장 추천 제외';
        look.textContent='선택한 날의 날씨입니다. 오늘 코디는 최신 화면에서 확인하세요.';
        settings.replaceChildren();return;
      }
      const output=selection(bag,wx,today());
      const picks=output.picks,stamp=bag?' · 옷장 '+bag.asOf.slice(5).replace('-','.'):'';
      q('summary').textContent=picks?'출근 코디 · '+picks.map(x=>x.label).slice(0,2).join(' + '):'출근 코디'+(bag?stamp:' · 보유 옷 연결');
      const body=picks?'<div class="am-outfit">'+mannequin(output)+'<div><strong>'+(output.fit?'입력 체형 비율':'기본 비율')+' · 색상 예시</strong>'+picks.map(o=>'<p>'+safe(o.label)+' <small>'+safe(o.color)+' · '+safe(o.id)+'</small></p>').join('')+'</div></div>':'';
      look.innerHTML=body+'<p>'+safe(output.reason)+'</p>';
      if(picks&&!panel.dataset.touched)panel.open=true;
      if(archive&&archive!==today())return;
      settings.innerHTML='<div>'+(bag?safe(bag.asOf)+' 기준 · 대상 '+bag.items.length+'점 · 자동 동기화 안 됨':'패션 앱에서 내보낸 뉴스용 JSON만 사용합니다.')+'</div>'+
       '<details><summary>옷장과 체형 설정</summary><p>가져온 목록과 선택 입력한 체형은 이 브라우저의 같은 사이트에 저장됩니다. 판매·반품 후에는 새 목록으로 교체하세요. 어제와 오늘 기준만 추천합니다.</p>'+
       '<label>뉴스용 옷장 가져오기<input type="file" accept=".json,application/json"></label>'+
       (bag?'<form><label>키(cm)<input name="h" type="number" min="120" max="230" step=".1" value="'+(bag.fit?.height||'')+'" required></label><label>체중(kg)<input name="w" type="number" min="35" max="200" step=".1" value="'+(bag.fit?.weight||'')+'" required></label><button>비율 적용</button></form><button type="button" class="am-forget">이 기기의 추천 목록 비우기</button>':'')+
       '</details><span role="status"></span>';
      const status=settings.querySelector('[role=status]');
      function save(newBag){
        try{if(newBag)localStorage.setItem(key,JSON.stringify(newBag));else localStorage.removeItem(key);}
        catch{status.textContent='기기 저장 실패 · 브라우저의 저장 설정을 확인해 주세요.';return;}
        bag=newBag;describe();
        settings.querySelector('[role=status]').textContent=bag?'저장했습니다.':'이 기기에서 추천 목록을 비웠습니다.';
      }
      settings.querySelector('input[type=file]').onchange=async e=>{
        const f=e.target.files?.[0];if(!f)return;
        try{
          if(f.size>500000)throw Error();
          const data=closet(JSON.parse(await f.text()),today());
          if(seq!==serial)return;
          if(bag&&data.asOf<bag.asOf)throw Error();
          if(!data.fit&&bag?.fit)data.fit=bag.fit;
          save(data);
        }catch{status.textContent='불러올 수 없습니다. 파일 형식과 최신 기준일을 확인하세요.';}
      };
      const form=settings.querySelector('form');
      if(form)form.onsubmit=e=>{e.preventDefault();save({...bag,fit:{height:Number(form.elements.h.value),weight:Number(form.elements.w.value)}});};
      settings.querySelector('.am-forget')?.addEventListener('click',()=>save(null));
    }
    q('summary').addEventListener('click',()=>panel.dataset.touched='1');
    updateLinks=(scheduled,stamp,complete)=>{
      const sched=q('[data-jump="sched"]'),focus=q('[data-jump="news-focus"]');
      sched.disabled=!scheduled;
      sched.textContent=scheduled?(stamp&&stamp!==target?stamp.slice(5).replace('-','.')+' 일정':'기사 일정'):(complete?'기사 일정 없음':'일정 확인 중');
      focus.disabled=!!parent.querySelector('#news-focus')?.hidden;
      const label=stamp?'뉴스 '+safe(stamp)+' 발행분':(complete?'기사 미발행':'기사 확인 중');
      const url=wx?.origin==='Open-Meteo'?'https://open-meteo.com/':'weather/?date='+target;
      q('.am-meta').innerHTML=(wx?'<a href="'+url+'" referrerpolicy="no-referrer">'+safe(wx.origin)+' ↗</a> · '+safe(wx.time)+' KST · ':'')+label;
    };
    updateLinks(hasSchedule,articleDay,ready);
    function show(data){
      if(seq!==serial)return;wx=data;
      q('#am-weather').textContent=wx?[wx.sky,wx.temp+'°',wx.feels!=null?'체감 '+wx.feels+'°':'','강수 '+wx.pop+'%'].filter(Boolean).join('  '):'해당 날짜 날씨 미확인';
      updateLinks(issue[3],issue[4],issue[5]);
      describe();
    }
    const onFile=date===target?issueWeather(w,date):null;
    const historic=target!==todayDate;
    const age=onFile?Date.now()-Date.parse(w.asOf):Infinity;
    if(historic||(onFile&&onFile.feels!=null&&age>=0&&age<3*3600000))show(onFile);
    else{
      const abort=new AbortController();request=abort;
      const timeout=setTimeout(()=>abort.abort(),4500);
      fetch(query,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
       .then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>show(forecast(data,todayDate)))
       .catch(()=>show(null)).finally(()=>clearTimeout(timeout));
    }
    nextCheck=historic?Infinity:Date.now()+3600000;
    if(!historic){const midnight=Date.parse(activeDay+'T00:00:00+09:00')+86400000;refreshTimer=setTimeout(check,Math.max(100,Math.min(3600000,midnight-Date.now()+100)));}
  }
  function check(){
    if(!desk||document.hidden)return;
    if(activeDay===today()&&Date.now()<nextCheck)return;
    if(activeDay===today()&&desk.querySelector('input:focus')){
      clearTimeout(refreshTimer);refreshTimer=setTimeout(check,30000);return;
    }
    render(...issue,true);
  }
  document.addEventListener('visibilitychange',check);
  root.addEventListener('pageshow',check);
  root.addEventListener('storage',e=>{if(desk&&(!e.key||e.key===key))render(...issue,true);});
  root.MorningDesk=Object.freeze({...api,render,reset});
})(globalThis);
