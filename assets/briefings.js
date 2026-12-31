/* Static PWA: original Markdown remains the source of truth. No build step.
   2026-12-25 화면 틀을 '뉴스 시안 페이블 1.2'로 바꿈: 날씨 하늘 → 오늘 목차 줄 → 분야 묶음 → (넓은 PC) 오른쪽 읽는 자리.
   원고 읽기·날짜 찾기·오프라인 사본·분야 숨김 규칙은 그대로이고, 화면을 그리는 부분만 새로 썼다.
   홈과 분야 화면은 같은 문서 안에서 바뀐다(주소는 예전과 같은 /, /분야/?date=…#item-…, collab.html). */
(function () {
  'use strict';
  const C=window.BriefingCore, H=window.BriefingHome;
  const base=new URL('..', document.currentScript.src); // 앱 뿌리: 어느 셸에서 열어도 같다
  let page=document.body.dataset.page||'home', HOME=page==='home';
  // 패션 앱과 잇기: 패션 앱의 '뉴스에 사진 보이기'가 자기 주소를 # 뒤에 붙여 이 앱을 연다. # 뒤는 서버로 가지 않고, 읽자마자 주소에서 지운다.
  // 그 주소는 이 기기에만 저장한다. 공개 저장소의 원고에는 옷 번호와 사진 파일 이름만 있다.
  const CLOSET_KEY='eb-closet', CLOSET_OK=/^https:\/\/ddaengine-fashion\.bwkim1025\.workers\.dev\/p\/[A-Za-z0-9_-]{16,}\/$/;
  let closetNew=false;
  (()=>{const m=/^#closet=([^&]+)$/.exec(location.hash||'');if(!m)return;let v='';try{v=decodeURIComponent(m[1]);}catch{}
    if(CLOSET_OK.test(v))try{localStorage.setItem(CLOSET_KEY,v);closetNew=true;}catch{}
    try{history.replaceState(history.state,'',location.pathname+location.search);}catch{}})();
  const closet=()=>{try{const v=localStorage.getItem(CLOSET_KEY)||'';return CLOSET_OK.test(v)?v:'';}catch{return '';}};
  // v3: one blue tone for every category — categories are told apart by their illustrated icon (art) and label only.
  // hidden: the route stays readable for old links but is not listed in navigation or on home.
  const config={
    weather:{name:'웨더 · 부산',short:'웨더',en:'Weather',subtitle:'부산의 기온·비·바람·미세먼지와 오늘 코디.',icon:'chart',art:'weather'},
    financial:{name:'파이낸셜 브리핑',short:'파이낸셜',en:'Financial',subtitle:'시장과 숫자, 그 뒤에 있는 맥락. 해외 거시·증시도 여기서.',icon:'chart',art:'fin'},
    health:{name:'헬스 브리핑',short:'헬스',en:'Health',subtitle:'일상에 닿는 건강 연구와 생활의 발견.',icon:'heart',art:'health'},
    liquor:{name:'리쿼 브리핑',short:'리쿼',en:'Liquor',subtitle:'와인·위스키·사케 신상과 평론가 점수, 하루 지식 하나.',icon:'chart',art:'liquor'},
    tech:{name:'테크·AI 브리핑',short:'테크·AI',en:'Tech · AI',subtitle:'꼭 알아야 할 기술과 AI 소식.',icon:'chart',art:'tech'},
    medpolicy:{name:'의료 정책 브리핑',short:'의료',en:'Medical policy',subtitle:'수가·급여·적정성 평가, 병원 진료에 닿는 제도.',icon:'cross',art:'med'},
    realestate:{name:'부동산·이사 브리핑',short:'부동산',en:'Real estate',subtitle:'부산·김해·양산 집값과 남천 분양·입주 소식.',icon:'chart',art:'home'},
    sports:{name:'스포츠 브리핑',short:'스포츠',en:'Sports',subtitle:'삼성·다저스·양키스, 손흥민·메시, NBA 관심 팀.',icon:'chart',art:'sport'},
    parenting:{name:'육아·교육 브리핑',short:'육아',en:'Parenting',subtitle:'초등 입학 준비와 영유아·아동 정책.',icon:'chart',art:'family'},
    fashion:{name:'패션 브리핑',short:'패션',en:'Fashion',subtitle:'코디는 웨더에서 봅니다.',icon:'chart',art:'fashion',hidden:true},
    international:{name:'인터내셔널 브리핑',short:'인터내셔널',en:'International',subtitle:'세계를 읽는 네 개의 시선.',icon:'globe',art:'globe',hidden:true},
    medical:{name:'메디컬 브리핑',short:'메디컬',en:'Medical',subtitle:'연구의 결과와 한계를 함께 읽습니다.',icon:'cross',art:'',hidden:true}
  };
  // 분야 삽화(assets/art/*.webp)와 그 삽화 왼쪽 바탕색. 삽화가 없는 숨은 분야는 예전 그림 아이콘을 쓴다.
  const TINT={weather:'#3187ef',financial:'#429d79',health:'#f06682',liquor:'#751d38',tech:'#7455dd',medpolicy:'#25a5a5',realestate:'#3d5bd8',sports:'#e76526',parenting:'#ee8db4'};

  // New categories stay off every menu/home card until a briefing for them is known to exist
  // (assets/briefing-index.json entry or a saved GitHub date list). Their routes still open and show a 'preparing' note.
  const GATED=['sports','tech','weather','realestate','parenting','liquor','medpolicy'], PENDING=new Set();
  let LISTED=Object.keys(config).filter(key=>!config[key].hidden), STORIES=LISTED.filter(key=>key!=='weather');
  const blockLabels={'why it matters':'왜 중요한가','context':'배경','market implication':'시장 영향','source':'출처','sources':'출처','why':'어떤 연구','abstract':'초록','results':'주요 결과','clinical application':'임상 적용','limitations':'주의할 점','takeaway':'핵심 정리'};
  const icons={moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10.5h17"/>',
    left:'<path d="m14.5 6-6 6 6 6"/>',right:'<path d="m9.5 6 6 6-6 6"/>',down:'<path d="m6 9.5 6 6 6-6"/>',ext:'<path d="M9 6h9v9M18 6 7 17"/>',
    home:'<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10v9.5h11V10"/>',grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
    info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.6v.2"/>',chat:'<path d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 16V8A1.5 1.5 0 0 1 5 6.5z"/>',
    check:'<path d="m5.5 12.5 4.2 4.2 8.8-9.4"/>',book:'<path d="M12 6v15M3 4h4a5 5 0 0 1 5 2 5 5 0 0 1 5-2h4v15h-4a5 5 0 0 0-5 2 5 5 0 0 0-5-2H3Z"/>'};
  const svg=(name,cls='')=>'<svg class="'+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.book)+'</svg>';
  const PLAY='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>';
  const PAUSE='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>';
  const asset=path=>new URL(path,base).href;
  // 분야 그림: 삽화가 있으면 삽화(네모 썸네일), 없으면 예전 색 아이콘(assets/icons/*.svg).
  const art=(name,size)=>name?'<img class="art" src="'+asset('assets/icons/'+name+'.svg')+'" alt="" width="'+size+'" height="'+size+'" decoding="async">':svg('book','art');
  const catArt=(cat,size)=>TINT[cat]?'<img class="art th" src="'+asset('assets/art/'+cat+'.webp')+'" alt="" width="'+size+'" height="'+size+'" decoding="async">':art(config[cat]&&config[cat].art,size);
  const storage={get(key){try{return localStorage.getItem(key);}catch{return null;}},set(key,value){try{localStorage.setItem(key,value);}catch{}}};
  // H1 이관: 예전 버전이 쌓아 둔 본문 사본(daily-briefings-article-*)을 한 번 지운다. 다른 앱·다른 키는 건드리지 않는다.
  setTimeout(()=>{try{const old=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';if(k.startsWith('daily-briefings-article-'))old.push(k);}old.forEach(k=>localStorage.removeItem(k));}catch{}},3000);
  let requestId=0, selected='', available=[], view=new Date(C.kstDate()+'T12:00:00Z'), lastResult=null, homeId=0;
  let wantDate=null, homeResults={}, homeLoaded=false, pendingHash='', selectedKey='';
  const homeDates=new Set(), parsed=new WeakMap();
  const $=selector=>document.querySelector(selector), $$=selector=>[...document.querySelectorAll(selector)];
  const WIDE=matchMedia('(min-width:1500px)'), DESK=matchMedia('(min-width:1100px)');
  const mobile=()=>!DESK.matches;
  const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
  const P=result=>{if(!parsed.has(result))parsed.set(result,C.parse(result.md));return parsed.get(result);};
  const DOW='일월화수목금토';
  const valid=H.validDate; // 모양만이 아니라 달력에 실제로 있는 날짜인지까지 본다(?date=2026-13-45, 2026-02-30은 날짜가 아니다)
  const shiftDate=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  const shortDate=date=>{if(!valid(date))return '';const d=new Date(date+'T12:00:00Z');return (d.getUTCMonth()+1)+'월 '+d.getUTCDate()+'일 '+DOW[d.getUTCDay()]+'요일';};
  const dotDate=date=>valid(date)?date.slice(5).replace('-','.'):'';
  const nb=text=>C.esc(text).replace(/ · /g,'\u00a0· '); // 가운뎃점 앞에서 줄이 갈리지 않게
  // 제목·부제: 가운뎃점(·) 바로 앞뒤에서 줄이 갈려 점만 줄 머리에 남지 않게 한다. 태그 안(주소 등)은 건드리지 않는다.
  const title=text=>C.inline(text).split(/(<[^>]+>)/).map(part=>part.charAt(0)==='<'?part:part.replace(/·/g,'\u2060·\u2060')).join('');
  // 날씨 한 줄처럼 쉼표로 이어진 짧은 글: 쉼표 뒤에서만 줄이 갈리게 마디마다 묶는다.
  const clauses=text=>String(text).split(/(?<=,)\s+/).map(part=>'<span class="cl-part">'+C.esc(part)+'</span>').join(' ');
  function setTheme(dark){document.documentElement.classList.toggle('dark',dark);$$('[data-act=theme]').forEach(b=>{b.setAttribute('aria-pressed',String(dark));b.setAttribute('aria-label',dark?'밝은 테마로 전환':'어두운 테마로 전환');const lab=b.querySelector('[data-lab]');if(lab)lab.textContent=dark?'밝게':'어둡게';});const m=$('meta[name=theme-color]');if(m)m.content=dark?'#08111E':'#EDF3FA';}
  // 도표(content-visuals.css)는 px로 그려져 있어, PC에서 글자 크기가 화면 폭을 따라 커질 때 같은 비율로 키운다.
  function syncScale(){const fs=parseFloat(getComputedStyle(document.documentElement).fontSize)||16;document.documentElement.style.setProperty('--rs',String(Math.round(fs/16*1000)/1000));}
  async function request(url,type='text',timeout=5500){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);try{const response=await fetch(url,{cache:'no-cache',signal:controller.signal});if(!response.ok)throw Error(String(response.status));return type==='json'?await response.json():await response.text();}finally{clearTimeout(timer);}}
  let issueIndex;
  function readIssueIndex(){
    if(!issueIndex){
      issueIndex=request(new URL('assets/briefing-index.json',base),'json',4000).catch(error=>{
        issueIndex=null;
        throw error;
      });
    }
    return issueIndex;
  }
  function publishReadingDate(date){
    const main=$('#main');
    main.dataset.briefingDate=date||'';
    if(date)$$('[data-date-label]').forEach(el=>{el.textContent=shortDate(date);});
    $$('[data-act=d-next]').forEach(b=>{b.disabled=!!date&&date>=C.kstDate();});
    main.dispatchEvent(new CustomEvent('briefing-date-change',{bubbles:true}));
  }
  const listed={}; // 이번 방문에서 GitHub 목록을 이미 물어본 분야
  async function dateIndex(cat){
    let dates=[],savedAt=0;try{const saved=JSON.parse(storage.get('daily-briefings-dates-'+cat)||'null');if(saved&&Array.isArray(saved.dates)){dates=saved.dates;savedAt=Number(saved.at)||0;}}catch{}
    try{const index=await readIssueIndex();dates=[...new Set([...dates,...(index.categories[cat]||[])])];}catch{}
    // Refresh without delaying today's reading. A snapshot/cache never prevents probing today's file.
    // [검토 제안 P2] 목록 API는 분야마다 30분에 한 번만(비로그인 한도: IP당 시간 60회, 가족이 같은 와이파이를 쓰면 함께 소진).
    if(Date.now()-savedAt>30*60000&&!listed[cat]){listed[cat]=1;request('https://api.github.com/repos/bwkim1025/daily-briefings/contents/'+cat+'/briefings','json',4500).then(items=>{
      if(!Array.isArray(items))return;const fresh=[...new Set(items.map(i=>(i.name||'').match(/^(\d{4}-\d{2}-\d{2})(?:-[a-z]+)?\.md$/)).filter(Boolean).map(m=>m[1]))].sort().reverse();
      storage.set('daily-briefings-dates-'+cat,JSON.stringify({dates:fresh,at:Date.now()}));
      if(page===cat){available=fresh.filter(d=>valid(d)&&d<=C.kstDate());renderCalendar();renderArchiveList();updateControls();}
      else if(HOME){fresh.forEach(d=>homeDates.add(d));syncHomeDates();}
    }).catch(()=>{});}
    return dates.filter(d=>valid(d)&&d<=C.kstDate()).sort().reverse(); // 한국 날짜로 오늘 이후 파일 이름은 목록·달력에 올리지 않는다(홈과 같은 규칙)
  }
  // 2026-11-05 검토(H1): 본문을 localStorage에 쌓지 않는다(지우는 경로가 없어 약 100일이면 같은 주소의 스터디 앱 저장까지 막음).
  // 읽은 본문은 서비스워커가 이미 Cache Storage에 저장하므로, 네트워크가 안 되거나 느리면 그 사본을 직접 읽는다.
  const articleUrls=(cat,date)=>(cat==='medical'?['.md','-journal.md','-policy.md']:['.md']).flatMap(suffix=>{const path=cat+'/briefings/'+date+suffix;return [[path,new URL(path,base).href],[path,'https://raw.githubusercontent.com/bwkim1025/daily-briefings/main/'+path]];});
  async function fromCache(cat,date){
    if(!('caches' in window))return null;
    for(const [path,url] of articleUrls(cat,date)){try{const hit=await caches.match(url,{ignoreSearch:true});if(!hit||!hit.ok)continue;const md=await hit.text();if(/^#\s+\d{4}-\d{2}-\d{2}/m.test(md))return{date,md,path,cached:true};}catch{}}
    return null;
  }
  // 같은 방문 안에서 이미 받은 호는 다시 받지 않는다(홈 ↔ 분야 화면을 오갈 때). 못 받았거나 저장본으로 보여 준 결과는 담아 두지 않는다.
  const issues=new Map();
  async function fetchDate(cat,date){
    if(!valid(date))return null;
    const key=cat+'|'+date;
    if(issues.has(key))return issues.get(key);
    if(!navigator.onLine)return fromCache(cat,date);
    for(const [path,url] of articleUrls(cat,date)){
      try{const md=await request(url);if(!/^#\s+\d{4}-\d{2}-\d{2}/m.test(md))continue;const result={date,md,path,cached:false};issues.set(key,result);return result;}catch{}
    }
    return fromCache(cat,date);
  }
  async function latest(cat,dates){
    const today=C.kstDate(),known=dates.filter(d=>valid(d)&&d<=today).sort().reverse(),newest=known[0]||'';
    // A stale index must never hide newer files: recent days newer than the newest listed date are probed too.
    // 며칠째 새 호가 없는 분야(예: 일주일 쉰 리쿼)에서 하루씩 차례로 묻고 기다리면 홈 전체가 그만큼 늦게 그려지므로,
    // 목록의 가장 새 호와 그보다 새로울 수 있는 최근 14일을 한꺼번에 묻고 가장 새 것을 쓴다(묻는 주소와 횟수는 예전과 같다).
    const recent=[...new Set([today,...Array.from({length:14},(_,i)=>C.kstDate(i))])].filter(d=>d>newest);
    const hits=(await Promise.all([...recent,newest].filter(Boolean).map(d=>fetchDate(cat,d)))).filter(Boolean).sort((a,b)=>a.date<b.date?1:-1);
    if(hits[0])return hits[0];
    for(const ds of known.slice(1)){const result=await fetchDate(cat,ds);if(result)return result;} // 가장 새 호를 못 받았을 때만 그 앞 호로
    return null;
  }

  // ───────── 주소 ↔ 화면 ─────────
  // 주소 모양은 예전 그대로: / (홈), /분야/ , ?date=YYYY-MM-DD, #item-0-1 · #todays-story · #archive, collab.html.
  // window.DDANG_NAV가 있으면(주소를 바꿀 수 없는 미리보기 틀) 주소 대신 그쪽에 상태를 맡긴다. 운영 앱에는 없다.
  const Nav=window.DDANG_NAV||null;
  const safeHash=h=>{try{return decodeURIComponent(String(h||'').replace(/^#/,''));}catch{return '';}};
  function parseUrl(href){
    let u;try{u=new URL(href,location.href);}catch{return null;}
    if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return null;
    const rest=u.pathname.slice(base.pathname.length);let pg;
    if(rest===''||rest==='index.html')pg='home';
    else if(rest==='collab.html')pg='collab';
    else{const m=rest.match(/^([a-z]+)\/(?:index\.html)?$/);if(m&&config[m[1]])pg=m[1];else return null;}
    const date=u.searchParams.get('date');
    return {page:pg,date:valid(date)?date:null,hash:safeHash(u.hash)};
  }
  function routeUrl(r){const u=new URL(r.page==='home'?'./':r.page==='collab'?'collab.html':r.page+'/',base);if(r.date)u.searchParams.set('date',r.date);if(r.hash)u.hash=r.hash;return u.href;}
  const readRoute=()=>(Nav&&Nav.read&&Nav.read())||parseUrl(location.href)||{page:document.body.dataset.page||'home',date:null,hash:''};
  function writeRoute(r,push){if(Nav&&Nav.write){Nav.write(r,push);return;}try{history[push?'pushState':'replaceState']({},'',routeUrl(r));}catch{}}
  const catUrl=(cat,date,hash)=>routeUrl({page:cat,date:date||null,hash:hash||''});
  const homeUrl=date=>routeUrl({page:'home',date:date||null});

  // ───────── 읽은 글(날짜별로 따로 적는다) ─────────
  const READ_KEY='daily-briefings-read-v1';
  const readState=H.parseRead(storage.get(READ_KEY));
  function markRead(cat,date,id,quiet){
    if(!H.addRead(readState,date,cat,id))return;
    storage.set(READ_KEY,H.serializeRead(readState));
    $$('.article[data-key="'+cat+'|'+date+'|'+id+'"]').forEach(el=>el.classList.add('read'));
    if(!quiet)refreshNav();
  }
  // 한 분야에서 '읽을 글' 목록: 머리기사(있으면) + 보이는 섹션의 항목 중 '새 소식 없음'이 아닌 것.
  function readableIds(cat,result){
    if(!result||cat==='weather')return [];
    const data=P(result),ids=[];
    if(H.storyParts(data.story).headline)ids.push('todays-story');
    shownSections(cat,data).forEach((s,si)=>s.items.forEach((it,i)=>{if(!H.isQuiet(it.headline))ids.push('item-'+si+'-'+i);}));
    return ids;
  }
  const shownDate=()=>selected||wantDate||C.kstDate();
  // 오늘 목차의 재료. 홈에서는 화면에 보이는 호, 분야 화면에서는 이미 받아 둔 같은 날짜 호(아직 안 받은 분야는 건수 없이 이름만).
  function contents(){
    const infos=LISTED.map(key=>{
      const r=HOME?homeResults[key]:(key===page?lastResult:issues.get(key+'|'+selected));
      const unknown=HOME?!homeLoaded:(!r&&key!==page);
      return H.contentsInfo({key,date:r?r.date:'',ids:readableIds(key,r),weather:key==='weather',unknown},shownDate(),readState);
    });
    return H.contentsOrder(infos);
  }
  const ixSay=x=>x.state==='idle'?'':x.state==='none'?'발행 없음':x.state==='old'?dotDate(x.date)+' 지난 호':x.state==='wx'?'오늘 날씨':x.unread?'안 읽은 글 '+x.unread+'건':'다 읽음';
  const ixNum=x=>x.state==='idle'||x.state==='none'||x.state==='wx'?'':x.state==='old'?dotDate(x.date):x.unread?String(x.unread):svg('check');
  const unreadTotal=list=>list.reduce((n,x)=>n+(x.state==='new'?x.unread:0),0);

  // 꾸밈: 분야를 다 읽은 순간. 목차는 읽을 때마다 다시 그려지므로, 방금 '남은 글 0'이 된 분야의 시작 시각을 기억해 0.9초 동안은 다시 그려져도 이어서 보이게 한다.
  const fxState={},fxAt={};
  function fxScan(list){const now=performance.now();list.forEach(x=>{const k=(wantDate||'')+'|'+x.key,was=fxState[k];fxState[k]=x.state;
    if(was==='new'&&x.state==='done')fxAt[k]=now;else if(fxAt[k]!==undefined&&(now-fxAt[k]>900||x.state!=='done'))delete fxAt[k];});}
  const fxOn=key=>{const t=fxAt[(wantDate||'')+'|'+key];return t===undefined?['','']:[' fx-done',' style="--fx-d:'+Math.round(t-performance.now())+'ms"'];};
  // ───────── 길잡이: 왼쪽 차례(PC) · 오늘 목차 줄 · 아래 탭 · 목차 창 ─────────
  // PC 왼쪽 차례. 지금 분야는 강조하고, 홈에서는 누르면 그 분야 묶음으로 내려간다.
  function navigation(){
    const list=contents(),info=Object.fromEntries(list.map(x=>[x.key,x])),order=list.map(x=>x.key),un=unreadTotal(list);fxScan(list);
    return '<nav class="r-cats nav" aria-label="브리핑 카테고리"><a href="'+homeUrl(wantDate)+'" data-ix="all"'+(HOME?' aria-current="page"':'')+'><i>'+svg('home')+'</i><span>전체</span><small class="num">'+(un?'안 읽음 '+un:'')+'</small></a>'
      +LISTED.map(key=>{const x=info[key],fx=fxOn(key);return [order.indexOf(key),'<a href="'+catUrl(key,wantDate)+'" data-ix="'+key+'" class="is-'+x.state+fx[0]+'"'+fx[1]+(ixSay(x)?' title="'+ixSay(x)+'"':'')+(page===key?' aria-current="page"':'')+'>'+catArt(key,29)+'<span>'+config[key].short+'</span><small class="num">'+ixNum(x)+'</small></a>'];}).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('')+'</nav>';
  }
  // 오늘 목차 줄(모바일·좁은 창): '전체'와 분야 단추. 단추마다 안 읽은 건수, 다 읽으면 체크, 그날 호가 없는 분야는 뒤로 가고 흐려진다.
  // 홈에서는 화면을 바꾸지 않고 그 분야 묶음으로 내려가고, 분야 화면에서는 그 분야로 간다(지금 분야를 다시 누르면 전체로).
  function rounds(){
    const list=contents(),info=Object.fromEntries(list.map(x=>[x.key,x])),order=list.map(x=>x.key);fxScan(list);
    const chip=key=>{const x=info[key],c=config[key],cur=page===key,say=ixSay(x),fx=fxOn(key);
      return '<a class="cat-chip tap is-'+x.state+fx[0]+'"'+fx[1]+' href="'+(cur?homeUrl(wantDate):catUrl(key,wantDate))+'" data-ix="'+key+'" data-cat="'+key+'"'+(cur?' aria-current="page" title="다시 누르면 전체로"':'')+' aria-label="'+c.short+(say?', '+say:'')+(cur?' (지금 보는 분야) · 누르면 전체 브리핑으로':'')+'"><span class="lbl">'+c.short+'</span><small class="num">'+ixNum(x)+'</small></a>';};
    return '<nav class="cats cat-rounds" id="ix" aria-label="오늘 목차"><a class="cat-chip all tap" href="'+homeUrl(wantDate)+'" data-ix="all"'+(HOME?' aria-current="page"':'')+'>'+svg('home')+'<span class="lbl">전체</span></a>'+LISTED.map(key=>[order.indexOf(key),chip(key)]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('')+'</nav>';
  }
  // 아래 탭(폭 1100px 미만): 오늘 / 목차(창) / 지난 호(달력). 협의실 화면에서는 협의실 칸이 하나 더 붙는다.
  function tabbar(){
    const here=!HOME&&!!config[page];
    return '<nav class="tabbar" id="tabbar" aria-label="빠른 이동"><a class="tab tap" id="tab-home" href="'+homeUrl()+'"'+(HOME?' aria-current="page"':'')+'>'+svg('home')+'<span>오늘</span></a>'
      +'<button class="tab tap'+(here?' is-here':'')+'" id="tab-cats" type="button" data-act="cats"'+(here?' aria-current="page"':'')+'>'+svg('grid')+'<span>목차</span></button>'
      +'<a class="tab tap" id="tab-archive" href="'+homeUrl()+'#archive" data-act="cal">'+svg('calendar')+'<span>지난 호</span></a>'
      +(page==='collab'?'<a class="tab tap" href="'+routeUrl({page:'collab'})+'" aria-current="page">'+svg('chat')+'<span>협의실</span></a>':'')+'</nav>';
  }
  // 목차 창: 모든 분야를 한눈에. 그림, 이름, 남은 건수.
  function sheetLinks(){
    const list=contents(),info=Object.fromEntries(list.map(x=>[x.key,x])),order=list.map(x=>x.key);
    return LISTED.map(key=>{const x=info[key];return [order.indexOf(key),'<a class="tap is-'+x.state+'" href="'+catUrl(key,wantDate)+'" data-ix="'+key+'"'+(page===key?' aria-current="page"':'')+'><span class="th">'+catArt(key,51)+'</span><b>'+config[key].short+'</b><small class="num">'+(x.state==='new'?x.unread+'건 남음':ixSay(x))+'</small></a>'];}).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('');
  }
  // Gate resolved after the first paint, or read state changed: redraw only the category menus.
  function refreshNav(){
    const railCats=$('.r-cats');if(railCats)railCats.outerHTML=navigation();
    const row=$('#ix');if(row){const x=row.scrollLeft;row.outerHTML=rounds();const now=$('#ix');if(now)now.scrollLeft=x;}
    const grid=$('#catgrid');if(grid)grid.innerHTML=sheetLinks();
    const sum=$('#ix-sum');if(sum){const list=contents(),un=unreadTotal(list);sum.textContent=un?'안 읽은 글 '+un+'건':list.some(x=>x.state==='done')?'오늘 글을 다 읽었어요':'';}
    spyCur=null;spy();
  }
  // 꾸밈 움직임은 화면이 보일 때만 돈다
  document.addEventListener('visibilitychange',()=>document.documentElement.classList.toggle('fx-pause',document.hidden));
  function savedDates(cat){try{const saved=JSON.parse(localStorage.getItem('daily-briefings-dates-'+cat)||'null');return saved&&Array.isArray(saved.dates)?saved.dates:[];}catch{return [];}}
  async function gate(){
    let index=null;try{index=await readIssueIndex();}catch{}
    GATED.forEach(cat=>{const known=(index&&index.categories&&index.categories[cat]||[]).length||savedDates(cat).length;if(!known)PENDING.add(cat);});
    LISTED=Object.keys(config).filter(key=>!config[key].hidden&&!PENDING.has(key));STORIES=LISTED.filter(key=>key!=='weather');
  }
  // Pending categories: at most one GitHub listing per 6 h, so a newly published category appears on the next visit.
  function probePending(){
    PENDING.forEach(cat=>{const k='daily-briefings-probe-'+cat;let last=0;try{last=Number(localStorage.getItem(k)||0);}catch{}if(Date.now()-last<6*3600000)return;storage.set(k,String(Date.now()));
      request('https://api.github.com/repos/bwkim1025/daily-briefings/contents/'+cat+'/briefings','json',4500).then(items=>{if(!Array.isArray(items))return;const fresh=[...new Set(items.map(i=>(i.name||'').match(/^(\d{4}-\d{2}-\d{2})(?:-[a-z]+)?\.md$/)).filter(Boolean).map(m=>m[1]))].sort().reverse();if(fresh.length)storage.set('daily-briefings-dates-'+cat,JSON.stringify({dates:fresh,at:Date.now()}));}).catch(()=>{});});
  }
  // 위쪽 단추 줄(모바일·좁은 창): 앱 이름 또는 '오늘'로 돌아가기, 듣기, 글자 크게, 테마.
  function topButtons(back){
    const large=document.documentElement.classList.contains('text-l'),dark=document.documentElement.classList.contains('dark');
    return '<div class="hbar">'+(back?'<a class="back tap" href="'+homeUrl(wantDate)+'" aria-label="전체 브리핑으로">'+svg('left')+'오늘</a>':'<a class="brand" href="'+homeUrl()+'"><img src="'+asset('icon-v3-192.png?v=30')+'" alt="" width="30" height="30">땡이네 뉴스</a>')
      +'<div class="tools"><button class="hb tap" type="button" data-act="listen" hidden><span data-pl-ico>'+PLAY+'</span><span data-pl-lab>듣기</span></button>'
      +'<button class="hb tap text-btn" type="button" data-act="big" aria-pressed="'+large+'" aria-label="'+(large?'글자 원래 크기로':'글자 크게')+'"><span data-lab>'+(large?'가−':'가+')+'</span></button>'
      +'<button class="hb tap" type="button" data-act="theme" aria-pressed="'+dark+'" aria-label="'+(dark?'밝은 테마로 전환':'어두운 테마로 전환')+'">'+svg('moon')+'</button></div></div>';
  }
  function dateBar(){
    const cur=shownDate(),old=!!wantDate&&wantDate<C.kstDate();
    return '<div class="dbar datebar" id="datebar"><button class="ar tap" type="button" data-act="d-prev" aria-label="전날 브리핑">'+svg('left')+'</button>'
      +'<button class="dt tap" type="button" data-act="cal" aria-label="달력 · 지난 호">'+svg('calendar')+'<span data-date-label>'+shortDate(cur)+'</span>'+svg('down')+'</button>'
      +'<button class="ar tap" type="button" data-act="d-next" aria-label="다음 날 브리핑"'+(cur>=C.kstDate()?' disabled':'')+'>'+svg('right')+'</button>'
      +(old?'<button class="old tap" type="button" data-act="d-latest">최신 호로</button>':'')+'</div>';
  }
  function shell(){
    $('#app').innerHTML='<a class="skip" href="#main">본문으로 건너뛰기</a><div class="app"><aside class="rail" id="rail" aria-label="날짜와 분야"></aside><main class="main" id="main" tabindex="-1"></main><aside class="reader" id="reader" aria-label="기사 읽는 자리"></aside></div>'
      +'<div id="tabbar-slot">'+tabbar()+'</div><div class="scrim" id="scrim"></div>'
      +'<section class="sheet" id="sheet-cal" aria-label="날짜 고르기"><h2>날짜 고르기</h2><div class="cal-box"></div><p class="cal-n cal-note">● 발행된 브리핑 · 날짜는 한국 시간 기준</p><details class="cal-all archive-all"><summary>지난 호 전체 보기</summary><div class="cal-list archive-list"></div></details><button class="sheet-x tap" type="button" data-act="close">달력 닫기</button></section>'
      +'<section class="sheet" id="sheet-cats" aria-label="오늘 목차"><h2>오늘 목차</h2><p class="ix-sum" id="ix-sum"></p><div class="catgrid cat-sheet" id="catgrid">'+sheetLinks()+'</div><button class="sheet-x tap" type="button" data-act="close">닫기</button></section>'
      +'<div class="toast" id="toast" role="status"></div>';
    rail();
    setTheme(document.documentElement.classList.contains('dark'));syncScale();
  }
  // PC 왼쪽 길잡이: 앱 이름, 날짜(전날·다음 날), 늘 떠 있는 달력, 분야 차례, 듣기·글자·테마·협의실.
  // PC 옆줄 날짜 아래: 지난 호를 볼 때는 '최신 호로' 단추를 함께 둔다
  const railStatus=()=>wantDate&&wantDate<C.kstDate()?'보관된 브리핑 · <button type="button" class="r-latest" data-act="d-latest">최신 호로</button>':'최신 호';
  function rail(){
    const el=$('#rail');if(!el)return;
    const large=document.documentElement.classList.contains('text-l'),dark=document.documentElement.classList.contains('dark'),cur=shownDate();
    el.innerHTML='<a class="brand" href="'+homeUrl()+'"><img src="'+asset('icon-v3-192.png?v=30')+'" alt="" width="35" height="35"><span><span class="brand-name">땡이네 뉴스</span><span class="brand-caption">'+LISTED.length+'개 분야 데일리 브리핑</span></span></a>'
      +'<div class="r-date"><button class="tap" type="button" data-act="d-prev" aria-label="전날 브리핑">'+svg('left')+'</button><b class="num"><span data-date-label>'+shortDate(cur)+'</span><small id="rail-status">'+railStatus()+'</small></b><button class="tap" type="button" data-act="d-next" aria-label="다음 날 브리핑"'+(cur>=C.kstDate()?' disabled':'')+'>'+svg('right')+'</button></div>'
      +'<section class="r-cal home-cal" id="home-archive" aria-label="지난 호 달력"><div class="cal-box"></div><details class="cal-all archive-all"><summary>지난 호 전체 보기</summary><div class="cal-list archive-list"></div></details></section>'
      +navigation()
      +'<div class="r-tools"><button class="tap" type="button" data-act="listen" hidden><span data-pl-ico>'+PLAY+'</span><span data-pl-lab>듣기</span></button>'
      +'<button class="tap text-btn" type="button" data-act="big" aria-pressed="'+large+'"><span data-lab>'+(large?'가− 원래대로':'가+ 크게')+'</span></button>'
      +'<button class="tap" type="button" data-act="theme" aria-pressed="'+dark+'">'+svg('moon')+'<span data-lab>'+(dark?'밝게':'어둡게')+'</span></button>'
      +'<a class="tap" href="'+routeUrl({page:'collab'})+'"'+(page==='collab'?' aria-current="page"':'')+'>'+svg('chat')+'협의실</a></div>';
    renderCalendar();renderArchiveList();syncListen();
  }
  function toast(text){const el=$('#toast');if(!el||!text)return;el.textContent=text;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('on'),2200);}
  function closeSheets(){$$('.sheet.open,.scrim.open').forEach(x=>x.classList.remove('open'));document.body.classList.remove('cal-open');}
  function openSheet(id){closeSheets();$('#scrim').classList.add('open');const el=$(id);el.classList.add('open');return el;}
  // 지난 호: 좁은 화면은 달력 창, PC는 왼쪽에 늘 떠 있는 달력으로 초점을 옮긴다.
  function openArchive(event){
    if(event){event.preventDefault();event.stopPropagation();}
    renderCalendar();renderArchiveList();
    const host=mobile()?openSheet('#sheet-cal'):$('#home-archive');if(!host)return;
    if(mobile())document.body.classList.add('cal-open');else host.scrollIntoView({block:'nearest'});
    const target=host.querySelector('.cal-day[aria-pressed="true"]')||host.querySelector('.cal-day:not(:disabled)')||host.querySelector('[data-act=cal-m]');
    if(target)target.focus({preventScroll:mobile()});
  }
  const plain=H.plain;
  // 첫 문장. 'U.S.'·'H.R.'처럼 한 글자씩 점을 찍은 약어의 점에서는 끊지 않는다.
  const firstSentence=text=>{const s=plain(text),m=s.match(/^(.+?(?<!(?:^|[\s(.])[A-Za-z])[.!?])(?=\s|$)/);return m?m[1]:s;};
  // Lead summary = the first sentence of the story's own "Why it matters" and implication/takeaway blocks. Nothing is written here.
  function storyPoints(story){
    const blocks=String(story||'').split(/^####\s+/m).slice(1).map(b=>{const nl=b.indexOf('\n');return {title:(nl<0?b:b.slice(0,nl)).trim().toLowerCase(),body:nl<0?'':b.slice(nl+1)};});
    const out=[];
    for(const re of [/^(why it matters|왜 중요한가)/,/^(market implication|takeaway|시장 영향|핵심 정리|우리 가족에 적용|임상 적용)/]){
      const b=blocks.find(x=>re.test(x.title));if(!b)continue;
      const lines=b.body.split('\n').filter(l=>l.trim()&&!/^\s*(\||>|#|-{3,})/.test(l)),bullet=lines.length&&lines[0].match(/^\s*(?:[-*+]|\d+[.)])\s+(.+)/);
      const s=bullet?plain(bullet[1]):firstSentence(lines.join('\n'));if(s)out.push(s);
    }
    return out;
  }
  // Sections hidden at render time for every date (md files untouched). financial MARKETS = '미국 · 한국 증시' (1103).
  const HIDE_SECTIONS={financial:['MARKETS']};
  const visible=(cat,sections)=>sections.filter(s=>s.key!=='SCHEDULE'&&s.key!=='FOR_ME'&&!(HIDE_SECTIONS[cat]||[]).includes(s.key));
  // 분야 화면에 번호를 달고 나오는 섹션(#item-섹션번호-기사번호의 '섹션번호'는 이 목록의 순서다).
  const shownSections=(cat,data)=>visible(cat,data.sections).filter(s=>(cat!=='weather'||(s.key!=='WEATHER'&&s.key!=='OUTFIT'))&&(s.items.length||s.intro.trim()));
  const schedOf=data=>C.schedule(data.sections.find(s=>s.key==='SCHEDULE'));
  const schedList=items=>'<ul class="sched-list">'+items.map(x=>'<li class="sch"><time class="sched-t num">'+C.esc(x.time)+'</time><span class="sched-b"><b>'+C.inline(x.title)+'</b>'+(x.note?'<small>'+C.inline(x.note)+'</small>':'')+'</span></li>').join('')+'</ul>';
  const countLine=(cat,result)=>{const secs=visible(cat,P(result).sections);return secs.reduce((n,s)=>n+s.items.length,0)+'개 이슈 · '+C.sourceCount(result.md)+'개 출처 도메인';};

  // ───────── 기사 한 건 ─────────
  const articles=new Map(); // data-key → 읽는 자리(넓은 PC)에 다시 그릴 재료
  function blockHtml(block){
    const title=blockLabels[block.title.toLowerCase()]||block.title;
    const cls=/^나에게|for me/i.test(title)?' mine':/결과|result/i.test(title)?' results':/주의|한계|limitation/i.test(title)?' caution':/출처|source/i.test(title)?' sources':'';
    const links=cls===' sources'?H.sourceLinks(block.body):null;
    if(links)return '<section class="block blk sources"><h4>'+C.esc(title)+'</h4><div class="srcs">'+links.map(l=>'<a href="'+C.esc(l.url)+'" target="_blank" rel="noopener noreferrer" title="'+C.esc(l.host)+'"><span>'+C.esc(l.text)+'</span>'+svg('ext')+'</a>').join('')+'</div></section>';
    return '<section class="block blk'+cls+'"><h4>'+C.esc(title)+'</h4><div class="prose">'+C.markdown(block.body)+'</div></section>';
  }
  const bodyHtml=(summary,blocks)=>(summary&&summary.trim()?'<div class="article-summary prose">'+C.markdown(summary)+'</div>':'')+blocks.map(blockHtml).join('')+(blocks.length?'':'<p class="source-note">원문에 추가 세부 항목이 없습니다.</p>');
  // 기사 한 줄: 제목만 보이고, 누르면 제자리에서 펼쳐진다(아코디언). 넓은 PC에서는 오른쪽 읽는 자리에 열린다.
  function articleRow(o){
    const key=o.cat+'|'+o.date+'|'+o.id,parts=H.splitHeadline(o.title),read=H.isRead(readState,o.date,o.cat,o.id);
    articles.set(key,o);
    return '<details class="article art'+(o.lead?' lead':'')+(read?' read':'')+(H.isQuiet(o.title)?' quiet':'')+'" id="'+(o.home?'a-'+o.cat+'-':'')+o.id+'" data-key="'+key+'" data-cat="'+o.cat+'"><summary class="art-h"><div class="article-heading"><h3>'+title(parts[0])+'</h3>'
      +(parts[1]?'<p class="art-sub">'+title(parts[1])+'</p>':o.excerpt?'<p class="art-sub">'+C.esc(o.excerpt)+'</p>':'')+(o.points&&o.points.length?'<ol class="lead-points">'+o.points.map(p=>'<li>'+C.esc(p)+'</li>').join('')+'</ol>':'')+'</div><span class="toggle" aria-hidden="true">'+svg('down')+'</span></summary>'
      +'<div class="article-body art-b">'+bodyHtml(o.summary,o.blocks)+'</div></details>';
  }
  function rowsOf(cat,result,home){
    const data=P(result),story=H.storyParts(data.story),out={lead:null,items:[],quiet:[]};
    if(story.headline)out.lead={cat,date:result.date,id:'todays-story',title:story.headline+(story.sub?' — '+story.sub:''),summary:story.body,blocks:story.blocks,lead:true,home,label:'오늘의 흐름',
      excerpt:story.sub||cat==='financial'?'':firstSentence(story.body),points:cat==='financial'?storyPoints(data.story):[]};
    shownSections(cat,data).forEach((s,si)=>s.items.forEach((it,i)=>{
      const o={cat,date:result.date,id:'item-'+si+'-'+i,title:it.headline,summary:it.summary,blocks:it.blocks,home,label:C.sectionLabel(cat,s.key)};
      (H.isQuiet(it.headline)?out.quiet:out.items).push(o);
    }));
    return out;
  }
  function openArticle(el,scroll){
    if(!el)return;
    if(WIDE.matches&&articles.has(el.dataset.key)){selectArticle(el.dataset.key);if(scroll)el.scrollIntoView({block:'center'});return;}
    const fold=el.closest('details.rest');if(fold)fold.open=true;
    if(el.tagName==='DETAILS')el.open=true;
    if(scroll)el.scrollIntoView({block:'start'});
  }
  function selectArticle(key){
    const o=articles.get(key);if(!o)return;
    selectedKey=key;markRead(o.cat,o.date,o.id);
    reader();
  }
  // 오른쪽 읽는 자리(폭 1500px 이상). 고른 기사가 없으면 홈에서는 파이낸셜(없으면 첫 분야) 머리기사를 보여 준다.
  // 분야 화면에서는 머리기사가 가운데에 이미 통째로 펼쳐져 있으므로 같은 글을 두 번 보여 주지 않고 첫 기사를 연다(읽음 표시는 하지 않는다).
  function reader(){
    const el=$('#reader');if(!el)return;
    if(!WIDE.matches||page==='collab'){el.innerHTML='';return;}
    let o=articles.get(selectedKey);
    if(!o){
      o=HOME?(['financial',...STORIES].map(cat=>{const r=homeResults[cat];return r&&articles.get(cat+'|'+r.date+'|todays-story');}).find(Boolean)||[...articles.values()][0]||null)
        :([...articles.values()].find(x=>x.cat===page&&x.id!=='todays-story'&&!H.isQuiet(x.title))||null);
      selectedKey=o?o.cat+'|'+o.date+'|'+o.id:'';
    }
    if(!o){el.innerHTML='';return;}
    const parts=H.splitHeadline(o.title),c=config[o.cat];
    el.innerHTML='<article class="card reader-art" data-key="'+selectedKey+'" data-cat="'+o.cat+'"><div class="rd-cat">'+catArt(o.cat,32)+'<span>'+C.esc(c.short)+' · '+C.esc(o.label||'')+' · <span class="num">'+dotDate(o.date)+'</span></span>'+(HOME?'<a class="rd-go" href="'+catUrl(o.cat,o.date,o.id)+'">'+C.esc(c.short)+'에서 보기'+svg('right')+'</a>':'')+'</div>'
      +'<h2 class="rd-t">'+title(parts[0])+'</h2>'+(parts[1]?'<p class="rd-s">'+title(parts[1])+'</p>':'')+'<div class="article-body">'+bodyHtml(o.summary,o.blocks)+'</div></article>';
    el.scrollTop=0;
    $$('.article').forEach(x=>x.classList.toggle('sel',x.dataset.key===selectedKey));
    document.dispatchEvent(new CustomEvent('briefing-content-change'));
  }

  // ---- 웨더: the generation pipeline writes one ```weather JSON block into weather/briefings/YYYY-MM-DD.md ----
  const num=v=>{if(v===null||v===undefined||v===''||v==='-')return null;const n=Number(v);return Number.isFinite(n)?n:null;};
  const fmt=(v,unit,decimal)=>{const n=num(v);return n===null?'–':(n<0?'−':'')+(decimal?String(Math.round(Math.abs(n)*10)/10):String(Math.round(Math.abs(n))))+unit;};
  const deg=v=>{const n=num(v);return n===null?'–':(n<0?'−':'')+(Math.round(Math.abs(n)*10)/10).toFixed(1)+'°';};
  const rainText=v=>{const n=num(v);return n===null?(v?C.esc(v):''):(Math.round(n*10)/10)+' mm';};
  // 환경부 예보 등급: PM10 좋음 0–30 · 보통 31–80 · 나쁨 81–150 · 매우나쁨 151+ / PM2.5 좋음 0–15 · 보통 16–35 · 나쁨 36–75 · 매우나쁨 76+
  const AIR={pm10:{name:'미세먼지',short:'미세',cut:[30,80,150],top:300,art:'pm10'},pm25:{name:'초미세먼지',short:'초미세',cut:[15,35,75],top:150,art:'pm25'}};
  const GRADES=['좋음','보통','나쁨','매우나쁨'];
  function airGrade(kind,v){const n=num(v);if(n===null)return null;const c=AIR[kind].cut,i=n<=c[0]?0:n<=c[1]?1:n<=c[2]?2:3,lo=i?c[i-1]:0,hi=i<3?c[i]:AIR[kind].top,f=Math.min(1,Math.max(0,(n-lo)/(hi-lo)));return {i,label:GRADES[i],cls:' g'+i,pos:Math.round(Math.min(98,Math.max(2,(i+f)*25)))};}
  function wxData(md){const m=String(md||'').match(/^```weather[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/m);if(!m)return null;try{const d=JSON.parse(m[1]);return d&&typeof d==='object'?d:null;}catch{return null;}}
  // 하늘 글자 → 그림. 비·소나기 / 눈 / 흐림 / 구름 / 맑음(밤이면 달).
  const skyArt=sky=>{const s=String(sky||'');return /비|소나기/.test(s)?'rain':/눈/.test(s)?'snow':/흐림/.test(s)?'cloud':/구름/.test(s)?'part':/맑/.test(s)?'sun':'cloud';};
  const WX={
    sun:'<svg class="wxi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6" fill="#FFF6E4"/><g stroke="#FFF6E4" stroke-width="2" stroke-linecap="round"><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M5.4 18.6l1.5-1.5M17.1 6.9l1.5-1.5"/></g></svg>',
    moon:'<svg class="wxi" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" fill="#FFF6E4"/></svg>',
    cloud:'<svg class="wxi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7 9.6 4.5 4.5 0 0 0 7 18.5z" fill="#fff"/></svg>',
    part:'<svg class="wxi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="9" r="4" fill="#FFF6E4"/><path d="M9 20h8.5a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 9 12.2 3.9 3.9 0 0 0 9 20z" fill="#fff"/></svg>',
    rain:'<svg class="wxi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 15h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7 6.1 4.5 4.5 0 0 0 7 15z" fill="#fff"/><path d="M9 17.5l-1 3M13 17.5l-1 3M17 17.5l-1 3" stroke="#FFF6E4" stroke-width="1.8" stroke-linecap="round"/></svg>',
    snow:'<svg class="wxi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 15h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7 6.1 4.5 4.5 0 0 0 7 15z" fill="#fff"/><g fill="#FFF6E4"><circle cx="8.5" cy="19" r="1.2"/><circle cx="12.5" cy="20.5" r="1.2"/><circle cx="16.5" cy="19" r="1.2"/></g></svg>'
  };
  const wxIcon=(sky,hour)=>{const k=skyArt(sky);return k==='sun'&&hour!=null&&(hour>=19||hour<6)?WX.moon:WX[k];};
  const hourOf=t=>{const m=String(t||'').match(/(\d{1,2})/);return m?Number(m[1]):null;};
  const staleTag=d=>'<span class="stale-tag stale" title="'+C.esc(d)+' 발행분">지난 정보</span>';
  // 하늘 그림: 수평선에 걸린 해(밤이면 달), 광안대교, 구름.
  function scene(kind,night){
    const cx=332,cy=160,rays=[-158,-124,-90,-56,-22].map(a=>{const r=a*Math.PI/180;return '<path d="M'+(cx+62*Math.cos(r)).toFixed(1)+' '+(cy+62*Math.sin(r)).toFixed(1)+'L'+(cx+78*Math.cos(r)).toFixed(1)+' '+(cy+78*Math.sin(r)).toFixed(1)+'"/>';}).join('');
    const cloud=(x,y,s,o,c)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><g class="cl '+(c||'')+'" fill="#fff" opacity="'+o+'"><ellipse cx="0" cy="12" rx="54" ry="15"/><circle cx="-24" cy="2" r="17"/><circle cx="4" cy="-9" r="23"/><circle cx="31" cy="4" r="15"/></g></g>';
    const heavy=kind==='rain'||kind==='snow';
    const sky=night?'<circle class="fx-halo" cx="318" cy="62" r="60" fill="url(#gl)"/><circle class="fx-ring" cx="318" cy="62" r="24" fill="none" stroke="#F3EBD6" stroke-width="1"/><circle cx="318" cy="62" r="24" fill="#F3EBD6"/><g fill="#fff" opacity=".7"><circle cx="60" cy="40" r="1.4"/><circle cx="140" cy="22" r="1.1"/><circle cx="210" cy="58" r="1.3"/><circle cx="262" cy="18" r="1"/><circle cx="380" cy="30" r="1.2"/></g>'
      :'<circle class="fx-halo" cx="'+cx+'" cy="'+cy+'" r="118" fill="url(#gl)"/><circle class="fx-ring" cx="'+cx+'" cy="'+cy+'" r="47" fill="none" stroke="#FFF6E4" stroke-width="1.5"/>'+(kind==='sun'?'<g stroke="#FFF6E4" stroke-width="7" stroke-linecap="round" opacity=".92">'+rays+'</g>':'')+'<circle cx="'+cx+'" cy="'+cy+'" r="47" fill="#FFF6E4" opacity="'+(heavy?.9:1)+'"/>';
    const clouds=kind==='sun'?cloud(236,104,.5,.34):kind==='cloud'||kind==='part'?cloud(300,118,.95,.93)+cloud(378,84,.6,.5,'b'):cloud(296,118,1.05,.95)+cloud(380,92,.66,.62,'b')+cloud(228,128,.5,.4);
    const snow=kind==='snow'?'<g fill="#fff" opacity=".85">'+Array.from({length:16},(_,i)=>'<circle cx="'+((i*53)%400)+'" cy="'+(20+(i*37)%130)+'" r="'+(1.4+(i%3)*.6)+'"/>').join('')+'</g>':'';
    return '<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><radialGradient id="gl"><stop offset="0" stop-color="#FFF6E4" stop-opacity=".5"/><stop offset="1" stop-color="#FFF6E4" stop-opacity="0"/></radialGradient></defs>'+sky
      +'<path d="M0 160v-13c26-9 44-12 70-7 22 4 40 9 62 7 28-3 44-13 74-11 22 1 34 8 54 11h140v13z" fill="#fff" opacity=".13"/>'
      +'<g stroke="#fff" fill="none" stroke-width="1.5" opacity=".55" stroke-linecap="round"><path d="M0 151.5h248"/><path d="M64 151V116M156 151V116"/><path d="M8 151c26-3 44-14 56-34 22 40 70 40 92 0 12 20 30 31 56 34"/><path d="M78 133v18M92 142v9M110 146.5v4.5M128 142v9M142 133v18M38 143v8M50 134v17M170 134v17M182 143v8" stroke-width="1" opacity=".8"/></g>'
      +clouds+snow+'</svg>';
  }
  // 시간별 예보(최대 12칸): 시각, 하늘 그림, 기온 곡선, 강수확률.
  function hours(w){
    const h=(Array.isArray(w.hourly)?w.hourly:[]).slice(0,12).filter(x=>num(x.temp)!==null);if(!h.length)return '';
    const ts=h.map(x=>num(x.temp)),lo=Math.min(...ts),hi=Math.max(...ts),n=h.length,y=t=>hi===lo?50:8+(1-(t-lo)/(hi-lo))*84,x=i=>(i+.5)/n*100;
    let d='';h.forEach((p,i)=>{const X0=x(i),Y0=y(ts[i]);if(!i)d+='M'+X0+' '+Y0;else{const px=x(i-1),py=y(ts[i-1]),mx=(px+X0)/2;d+='C'+mx+' '+py+' '+mx+' '+Y0+' '+X0+' '+Y0;}});
    return '<section class="hrs wx-hourly" aria-label="시간별 예보"><div class="hrs-in" style="--n:'+n+'"><svg class="curve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>'
      +h.map((p,i)=>'<div class="hr"><span class="t num">'+(hourOf(p.time)===null?'':hourOf(p.time)+'시')+'</span>'+wxIcon(p.sky,hourOf(p.time))+'<span class="sr-only">'+C.esc(p.sky||'')+'</span><span class="gap"></span><b class="num">'+deg(p.temp)+'</b><span class="p num">'+(num(p.pop)?fmt(p.pop,'%'):'')+'</span><i class="dot" style="left:'+x(i)+'%;top:calc(var(--ct) + var(--ch) * '+(y(ts[i])/100).toFixed(4)+')"></i></div>').join('')+'</div></section>';
  }
  // 하늘 아래 세 줄. 날씨 원고에 '## FOR_ME'가 있으면 그 줄('오늘 나에게'), 없으면 그날 발행된 분야의 머리기사 제목(분야 순서대로 세 건).
  function seaLines(results){
    if(!results)return '';
    const wx=results.weather,mine=wx?H.forMeLines((P(wx).sections.find(s=>s.key==='FOR_ME')||{}).intro):[];
    if(mine.length)return '<div class="forme"><h2>오늘 나에게</h2>'+mine.map(m=>'<div class="fm"><i></i><span><b>'+C.esc(m.tag)+'</b>'+C.esc(m.text)+'</span></div>').join('')+'</div>';
    const rows=STORIES.map(cat=>{const r=results[cat];if(!r||r.date!==selected)return null;const s=H.storyParts(P(r).story);return s.headline?{cat,date:r.date,text:s.headline}:null;}).filter(Boolean).slice(0,3);
    if(!rows.length)return '';
    return '<div class="forme"><h2>오늘의 머리기사</h2>'+rows.map(m=>'<a class="fm tap" href="'+catUrl(m.cat,m.date,'todays-story')+'" data-open="'+m.cat+'|'+m.date+'|todays-story"><i></i><span><b>'+C.esc(config[m.cat].short)+'</b>'+title(m.text)+'</span></a>').join('')+'</div>';
  }
  // 맨 위 하늘 = 그날 날씨. o.back: 웨더 화면(돌아가기 단추, 자료 출처 줄). 숫자는 모두 weather 블록 값이고, 한 줄은 날씨 원고 제목에서 온다.
  function hero(result,missing,o){
    o=o||{};
    const w=result?wxData(result.md):null,head='<div class="sky">'+topButtons(o.back)+dateBar();
    const url=catUrl('weather',result?result.date:missing),open='<section class="hero digest-card wx-card'+(o.back?' is-page':'');
    if(!w)return open+' s-cloud" id="wx-top" data-category="weather">'+head+'<a class="wx wx-link" href="'+url+'" aria-label="웨더 · 부산 자세히 보기"><div class="wx-where card-top"><span class="where">웨더 · 부산</span></div><p class="wx-line">'+(o.loading?'날씨 확인 중…':missing?'이 날짜의 날씨 정보가 없습니다':result?'날씨 데이터가 없습니다':'날씨 정보를 확인해 주세요')+'</p></a><div class="scene">'+scene('cloud',false)+'</div></div><div class="sea">'+seaLines(o.results)+'</div></section>';
    const now=w.now||{},today=w.today||{},wind=w.wind||{},air=w.air||{},tm=w.tomorrow||{},loc=C.esc(w.location||'부산'),g10=airGrade('pm10',air.pm10),g25=airGrade('pm25',air.pm25);
    const hh=(String(w.asOf||'').match(/T(\d{2}):/)||[])[1],night=hh!=null&&(Number(hh)>=19||Number(hh)<6),kind=skyArt(now.sky);
    const stale=!o.dated&&result.date<C.kstDate();
    const where='<div class="wx-where card-top"><span class="where">'+loc+' · '+(w.sample===true?'샘플':dotDate(result.date)+(hh?' '+hh+'시':'')+' 기준')+'</span>'+(stale?staleTag(result.date):'')+'</div>';
    if(w.headline&&w.summary){ // 제목형: 숫자 대신 제목과 요약 글
      return open+' s-'+(night?'night':kind)+'" id="wx-top" data-category="weather">'+head+'<a class="wx wx-link" href="'+url+'" aria-label="웨더 · '+loc+' 자세히 보기">'+where+'<p class="wx-line card-headline">'+C.esc(w.headline)+'</p><p class="wx-sum card-excerpt">'+C.esc(w.summary)+'</p></a><div class="scene">'+scene(kind,night)+'</div></div><div class="sea">'+seaLines(o.results)+'</div></section>';
    }
    const story=H.storyParts(P(result).story);
    const tmDate=valid(tm.date)?tm.date:shiftDate(result.date,1),diff=num(tm.min)!==null&&num(today.min)!==null?Math.round(num(today.min)-num(tm.min)):0;
    const src=(Array.isArray(w.sources)?w.sources:[]).map(s=>C.esc([s.name,s.base&&'발표 '+s.base,s.station&&'측정소 '+s.station,s.dataTime&&'측정 '+s.dataTime].filter(Boolean).join(' · '))).join(' / ');
    const met=(label,value,small,width)=>'<div class="met"><span>'+label+'</span><b class="num">'+value+(small?'<small>'+small+'</small>':'')+'</b><i style="--w:'+Math.max(0,Math.min(100,width))+'%"></i></div>';
    const temp=num(now.temp);
    return open+' s-'+(night?'night':kind)+'" id="wx-top" data-category="weather" aria-label="'+(o.back?'지금 날씨':'오늘 날씨')+'">'+head
      +'<a class="wx wx-link tap" href="'+url+'" aria-label="웨더 · '+loc+' 자세히 보기">'+where
      +'<div class="wx-now"><div class="wx-temp num">'+(temp===null?'–':(temp<0?'−':'')+(Math.round(Math.abs(temp)*10)/10).toFixed(1))+'<sup>°</sup></div><div class="wx-sky"><strong>'+C.esc(now.sky||'')+'</strong><small class="num">체감 '+deg(now.feels)+' · 습도 '+fmt(now.humidity,'%')+'</small><small class="num">최고 '+deg(today.max)+' · 최저 '+deg(today.min)+'</small></div></div>'
      +'<p class="wx-line">'+clauses(H.wxHeadline(story.headline,w))+'</p></a>'
      +'<div class="scene">'+scene(kind,night)+'</div>'+(kind==='rain'?'<div class="rain" aria-hidden="true"></div>':'')+'</div>'
      +'<div class="sea">'+seaLines(o.results)+'<div class="day">'+hours(w)
      +'<div class="mets wx-tiles">'+met('강수',fmt(today.pop,'%'),rainText(today.rain_mm),num(today.pop)||0)+met('바람 '+C.esc(wind.dir||''),fmt(wind.speed_ms,'',true),num(wind.speed_ms)===null?'':'m/s',(num(wind.speed_ms)||0)*10)
      +met('미세먼지',g10?g10.label:'–',g10?fmt(air.pm10,''):'',g10?g10.pos:0)+met('초미세먼지',g25?g25.label:'–',g25?fmt(air.pm25,''):'',g25?g25.pos:0)+'</div>'
      +(num(tm.max)!==null||tm.sky?'<div class="tmr wx-tomorrow">'+wxIcon(tm.sky)+'<span>내일 '+DOW[new Date(tmDate+'T12:00:00Z').getUTCDay()]+'요일 <b>'+C.esc(tm.sky||'')+'</b> <b class="num">최고 '+deg(tm.max)+' · 최저 '+deg(tm.min)+'</b></span>'+(Math.abs(diff)>=5?'<span class="cold num">오늘보다 최저 '+Math.abs(diff)+'° '+(diff>0?'낮음':'높음')+'</span>':'')+'</div>':'')
      +'</div>'+(o.back&&src?'<p class="wx-src wx-source">자료 '+src+'</p>':'')+'</div></section>';
  }
  // ---- 오늘 코디: weather 파일의 ```outfit JSON 블록(추천하는 옷 종류와 색) ----
  function outfitData(md){const m=String(md||'').match(/^```outfit[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/m);if(!m)return null;try{const d=JSON.parse(m[1]);if(!d)return null;
    // v2: people[{who,from,items,tips,swap}] — 예전 형식(items만)은 한 사람으로 읽는다.
    const people=(Array.isArray(d.people)?d.people:[{who:'',from:d.from,items:d.items,tips:d.tips,swap:d.swap}]).filter(x=>x&&Array.isArray(x.items)&&x.items.length);
    return people.length?Object.assign({},d,{people}):null;}catch{return null;}}
  const SLOT_ART={outer:'outer',knit:'knit',shirt:'shirt',pants:'pants',shoes:'shoes',scarf:'scarf'};
  const OF_KEY='eb-outfit-who';
  const hexOf=v=>/^#[0-9a-fA-F]{6}$/.test(v||'')?v:'';
  // 그림 마네킹: 사진이 아니라, 원고가 적어 준 옷 색을 부위에 입힌 그림.
  function mannequin(items){
    const c={};items.forEach(it=>{const hex=hexOf(it.color);if(hex&&!c[it.slot])c[it.slot]=hex;});
    return '<svg class="lk-fig" viewBox="0 0 120 260" role="img" aria-label="추천 색을 입힌 그림 마네킹"><ellipse cx="60" cy="250" rx="34" ry="5" fill="rgba(20,40,80,.12)"/>'
      +'<path d="M47 158h12l-1 78H46zM61 158h12l1 78H62z" fill="'+(c.pants||'#8b8e95')+'"/><path d="M42 236h17v8H40c0-4 0-6 2-8zM61 236h17c2 2 2 4 2 8H61z" fill="'+(c.shoes||'#3a2a22')+'"/>'
      +'<path d="M52 44h16l4 10-12 8-12-8z" fill="'+(c.shirt||'#f3f1ea')+'"/><path d="M44 52h32l3 70H41z" fill="'+(c.knit||c.shirt||'#ece3d0')+'"/>'
      +'<path d="M40 50c-9 3-14 8-15 18l-5 70h11l4-52 1 84h20l4-96-12-24zM80 50c9 3 14 8 15 18l5 70H89l-4-52-1 84H64l-4-96 12-24z" fill="'+(c.outer||c.knit||'#8B8E93')+'"/>'
      +'<path d="M60 74l-4 96M60 74l4 96" stroke="rgba(0,0,0,.14)" stroke-width="1" fill="none"/>'
      +(c.scarf?'<path d="M45 46q15 10 30 0l2 9q-17 12-34 0z" fill="'+c.scarf+'"/><path d="M64 54h9v40h-9z" fill="'+c.scarf+'"/>':'')
      +'<circle cx="60" cy="24" r="15" fill="#EFE7DC"/><path d="M54 37h12v9H54z" fill="#E6DCCD"/></svg>';
  }
  // 옷장과 이어진 코디(항목에 mine이 있는 원고): 옷을 펼쳐 놓은 판. 가진 옷은 사진, 사진이 없으면 색을 입힌 그림, 옷장에 없는 것은 '추천'이라고 적는다.
  const OF_ID=/^[A-Z]{2}(?:-[A-Z]{2})?\d{1,4}$/, OF_PH=/^(cut-)?ph-[0-9a-z]+\.(?:jpg|webp|png)$/;
  const linked=p=>p.items.some(it=>typeof it.mine==='boolean');
  function flatlay(p){
    const link=closet(),items=p.items.slice(0,6);
    const cell=it=>{const hex=hexOf(it.color),mine=it.mine===true&&OF_ID.test(it.id||''),ph=mine&&OF_PH.exec(it.photo||''),shot=!!(link&&ph);
      const shape='<span class="of-shape" style="--m:url('+asset('assets/icons/'+(SLOT_ART[it.slot]||'shirt')+'.svg')+')'+(hex?';--c:'+hex:'')+'"></span>';
      const pic='<span class="fl-pic'+(shot?ph[1]?' cut':' shot':'')+'">'+shape+(shot?'<img src="'+C.esc(link+'assets/'+it.photo)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'')
        +(it.mine===false?'<i class="fl-tag">추천</i>':mine&&!ph?'<i class="fl-tag no">사진 없음</i>':'')+'</span>';
      const txt='<span class="fl-txt"><small>'+C.esc(it.label||'')+'</small><strong>'+C.esc(it.short||it.name||'')+'</strong><span class="fl-sub">'+(hex?'<i style="background:'+hex+'"></i>':'')+'<span>'+C.esc(it.colorName||'')+'</span></span>'+(it.brand?'<span class="fl-sub b"><span>'+C.esc(it.brand)+'</span></span>':'')+'</span>';
      const cls='fl-c s-'+(SLOT_ART[it.slot]||'etc')+(it.mine===false?' rec':'');
      return '<li class="'+cls+'"'+(it.name?' title="'+C.esc(it.name)+'"':'')+'>'+(link&&mine?'<a class="fl-a tap" href="'+C.esc(link+'#item='+it.id)+'" target="_blank" rel="noopener noreferrer" aria-label="'+C.esc((it.label||'')+' '+(it.name||it.short||'')+', 패션 앱에서 보기')+'">'+pic+txt+'</a>':'<span class="fl-a">'+pic+txt+'</span>')+'</li>';};
    const wait=!link&&items.some(it=>it.mine===true&&it.photo);
    return '<div class="fl-w"><p class="fl-from">'+C.esc(p.from||'')+(link&&items.some(it=>it.mine===true)?'<span>누르면 패션 앱에서 열려요</span>':'')+'</p><ul class="fl" data-n="'+items.length+'">'+items.map(cell).join('')+'</ul>'
      +(wait?'<p class="fl-hint">'+svg('info')+'<span>패션 앱에서 <b>뉴스에 사진 보이기</b>를 한 번 누르면 내 옷 사진이 나와요.</span></p>':'')+'</div>';
  }
  // 사진을 못 불러오면(주소가 바뀌었거나 연결이 없을 때) 색을 입힌 그림으로 되돌린다.
  document.addEventListener('error',e=>{const im=e.target;if(im&&im.tagName==='IMG'&&im.closest('.fl-pic')){im.closest('.fl-pic').classList.remove('cut','shot');im.remove();}},true);
  function outfitPerson(p,i,on,full){
    // 한 사람 = 그림 마네킹 + 옷 최대 6줄(부위 그림에 추천 색, 짧은 이름, 색 이름·브랜드).
    const items=p.items.slice(0,6).map(it=>{const hex=hexOf(it.color);
      return '<li class="of-cell"'+(it.name?' title="'+C.esc(it.name)+'"':'')+'><span class="of-art"><span class="of-shape" style="--m:url('+asset('assets/icons/'+(SLOT_ART[it.slot]||'shirt')+'.svg')+')'+(hex?';--c:'+hex:'')+'"></span></span>'
        +'<span class="of-txt"><small>'+C.esc(it.label||'')+'</small><strong>'+C.esc(it.short||it.name||'')+'</strong><span class="of-color'+(hex?'':' is-none')+'"><span>'+(hex?'<i style="background:'+hex+'"></i>':'')+C.esc(it.colorName||'')+'</span>'+(it.brand?'<span class="of-brand"><span class="sr-only"> · </span>'+C.esc(it.brand)+'</span>':'')+'</span></span></li>';}).join('');
    const tips=(Array.isArray(p.tips)?p.tips:[]).slice(0,2).map(t=>'<li>'+C.esc(t)+'</li>').join('');
    const names=full?p.items.slice(0,6).filter(it=>it.name).map(it=>'<li><span>'+C.esc(it.label||'')+'</span>'+C.esc(it.name)+'</li>').join(''):'';
    const foot=tips||p.swap||names?'<div class="lk-foot">'+(tips||p.swap?'<ul class="of-tips">'+tips+(p.swap?'<li class="of-swap swap">'+C.esc(p.swap)+'</li>':'')+'</ul>':'')+(names?'<ul class="of-names of-full">'+names+'</ul>':'')+'</div>':'';
    if(linked(p))return '<div class="of-person fl-p" data-of-person="'+i+'"'+(on?'':' hidden')+'>'+flatlay(p)+foot+'</div>';
    return '<div class="of-person lk draw" data-of-person="'+i+'"'+(on?'':' hidden')+'><div class="lk-ph">'+mannequin(p.items)+'</div><div class="lk-main">'+(p.from?'<p class="of-from">'+C.esc(p.from)+'</p>':'')+'<ul class="of-grid lk-l">'+items+'</ul></div>'
      +foot+'</div>';
  }
  function outfitBody(o,stacked){
    const ps=o.people;let on=0;try{const w=localStorage.getItem(OF_KEY);const k=ps.findIndex(p=>p.who===w);if(k>=0)on=k;}catch{}
    const seg=!stacked&&ps.length>1?'<div class="of-seg seg" role="group" aria-label="누구 옷차림">'+ps.map((p,i)=>'<button type="button" data-of-who="'+i+'" aria-pressed="'+(i===on)+'">'+C.esc(p.who||String(i+1))+'</button>').join('')+'</div>':'';
    return '<div class="of-head sec-h"><h2><span class="of-chip">오늘 뭐 입지</span></h2>'+seg+'</div><p class="of-title">'+C.esc(o.title||'오늘 코디')+'</p>'+(o.basis?'<p class="of-basis">'+C.esc(o.basis)+'</p>':'')
      +(stacked?'<div class="of-ps" data-n="'+ps.length+'">'+ps.map((p,i)=>'<div class="of-p">'+(p.who?'<h3 class="of-who">'+C.esc(p.who)+'</h3>':'')+outfitPerson(p,i,true,true)+'</div>').join('')+'</div>'
        :ps.map((p,i)=>outfitPerson(p,i,i===on,false)).join(''));
  }
  // 부부 코디 전환 — 고른 사람은 기기에 기억한다.
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-of-who]');if(!b)return;const card=b.closest('.of-card');if(!card)return;const i=b.getAttribute('data-of-who');
    card.querySelectorAll('[data-of-who]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));card.querySelectorAll('[data-of-person]').forEach(x=>{x.hidden=x.getAttribute('data-of-person')!==i;});
    try{localStorage.setItem(OF_KEY,b.textContent.trim());}catch{}});
  function outfitCard(result){const o=result?outfitData(result.md):null;return o?'<article class="card sec look of-card" data-category="weather" aria-label="오늘 코디">'+outfitBody(o)+'</article>':'';}
  // 웨더 화면의 숫자 칸: 강수·바람, 대기질(등급 막대).
  function weatherView(w){
    const today=w.today||{},wind=w.wind||{},air=w.air||{};
    if(w.headline && w.summary)return '';
    const airRow=kind=>{const v=air[kind],g=airGrade(kind,v);return '<div class="air-r wx-box"><div><span>'+AIR[kind].name+'</span><b class="num">'+fmt(v,'')+'</b>'+(num(v)===null?'':'<small>㎍/㎥</small>')+'<em class="'+(g?g.cls.trim():'')+'">'+(g?g.label:'정보 없음')+'</em></div>'+(g?'<i class="g-scale" role="img" aria-label="'+AIR[kind].name+' 등급 '+g.label+'" style="--x:'+g.pos+'%"><u></u><u></u><u></u><u></u></i>':'')+'</div>';};
    return '<div class="wx-view wide"><div class="duo wx-grid"><div class="card"><span>강수확률</span><b class="num">'+fmt(today.pop,'%')+'</b><small class="num">'+(rainText(today.rain_mm)?'예상 '+rainText(today.rain_mm):'')+'</small></div><div class="card"><span>바람</span><b class="num">'+fmt(wind.speed_ms,' m/s',true)+'</b><small>'+C.esc(wind.dir||'')+'</small></div></div>'
      +'<section class="card sec" aria-label="대기질"><div class="sec-h"><h2>대기질</h2><small>환경부 예보 등급</small></div><div class="air">'+airRow('pm10')+airRow('pm25')+'</div></section></div>';
  }

  // ───────── 홈 ─────────
  const homeCards=()=>LISTED.slice();
  function blockHead(cat,meta,date){
    const c=config[cat];
    return '<div class="cb-h" style="--c:'+(TINT[cat]||'#2f7fe0')+'">'+(TINT[cat]?'<img src="'+asset('assets/art/'+cat+'.webp')+'" alt="" decoding="async">':'')+'<div class="cb-t"><h2><a href="'+catUrl(cat,date)+'">'+C.esc(c.short)+svg('right')+'</a></h2><p class="num">'+meta+'</p></div><div class="card-top"></div></div>';
  }
  const skeletons=CARDS=>CARDS.map(cat=>'<section id="card-'+cat+'" class="card cb digest-card is-loading" data-category="'+cat+'" data-cat="'+cat+'">'+blockHead(cat,'')+'<div class="card-main"><div class="skeleton title"></div><div class="skeleton short"></div><p class="card-excerpt">최신 브리핑 확인 중…</p></div></section>').join('');
  // 분야 묶음 하나: 그림 띠(이름·이슈 수·발행일·듣기) → 머리기사 → 기사 3건 → 나머지 접어 두기 → 전체 보기.
  function card(cat,result,missing,isLead){
    const c=config[cat];
    if(!result)return '<section id="card-'+cat+'" class="card cb digest-card is-none" data-category="'+cat+'" data-cat="'+cat+'">'+blockHead(cat,missing?'발행 없음':'',missing)+'<div class="card-main"><h3 class="card-headline">'+(missing?'이 날짜의 브리핑이 없습니다':'새 브리핑을 확인해 주세요')+'</h3>'+(missing?'':'<p class="card-excerpt">'+C.esc(c.subtitle)+'</p>')+'</div><div class="cb-f card-foot"><a href="'+catUrl(cat,missing)+'">'+C.esc(c.short)+' 화면 열기'+svg('right')+'</a></div></section>';
    const rows=rowsOf(cat,result,true),stale=!missing&&result.date<C.kstDate();
    const meta=countLine(cat,result)+'<br>'+(stale?'<span class="stale-tag stale" title="'+result.date+' 발행분">'+dotDate(result.date)+' 지난 정보</span>':'<span class="card-date">'+dotDate(result.date)+' 발행</span>');
    const show=rows.items.slice(0,3),rest=rows.items.slice(3);
    const none=!rows.lead&&!rows.items.length?'<div class="card-main"><h3 class="card-headline">'+C.esc(c.name)+'</h3><p class="card-excerpt">'+C.esc(firstSentence(C.lead(P(result).story).paragraph)||c.subtitle)+'</p></div>':'';
    return '<section id="card-'+cat+'" class="card cb digest-card'+(isLead?' lead-card':'')+'" data-category="'+cat+'" data-cat="'+cat+'">'+blockHead(cat,meta,result.date)
      +(rows.lead?articleRow(rows.lead):'')+none+show.map(articleRow).join('')
      +(rest.length?'<details class="rest"><summary class="quiet-row">다른 소식 '+rest.length+'건'+svg('down')+'</summary>'+rest.map(articleRow).join('')+'</details>':'')
      +(rows.quiet.length?'<details class="rest quiet-box"><summary class="quiet-row">새 소식 없음 '+rows.quiet.length+'건'+svg('down')+'</summary>'+rows.quiet.map(articleRow).join('')+'</details>':'')
      +'<div class="cb-f card-foot"><a href="'+catUrl(cat,result.date)+'">'+C.esc(c.short)+' 전체 보기'+svg('right')+'</a><button class="nx tap" type="button" data-ix-next="top">맨 위로</button></div></section>';
  }
  // 오늘 숫자: assets/key-numbers.json에 그 날짜가 있으면 그대로, 없으면 그날 날씨 블록과 파이낸셜 원고의 첫 '핵심 수치' 도표에서 옮겨 온다.
  let keyNumbers=null;
  const keyNumbersReady=request(new URL('assets/key-numbers.json',base),'json',4000).then(d=>{keyNumbers=d&&typeof d==='object'?d:null;}).catch(()=>{});
  function numbersCard(results){
    const date=selected;let list=((keyNumbers&&keyNumbers[date])||[]).slice(0,4),derived=false;
    if(!list.length){
      derived=true;const wx=results.weather,fin=results.financial,w=wx&&wx.date===date?wxData(wx.md):null;
      if(w&&!(w.headline&&w.summary)&&w.today&&num(w.today.min)!==null&&num(w.today.max)!==null)list.push({label:(w.location||'부산')+' 오늘',value:fmt(w.today.min,'')+'~'+fmt(w.today.max,'°'),note:[w.now&&w.now.sky,num(w.today.pop)!==null?'강수 '+fmt(w.today.pop,'%'):''].filter(Boolean).join(' · '),cat:'weather',id:''});
      if(fin&&fin.date===date){const inStory=H.firstKeyFigures(P(fin).story);H.firstKeyFigures(fin.md).slice(0,3).forEach(x=>list.push(Object.assign({cat:'financial',id:inStory.length?'todays-story':''},x)));}
      list=list.slice(0,4);
    }
    if(!list.length)return '';
    const tile=x=>'<a class="nm kn-tile tap'+(x.tone?' kn-'+C.esc(x.tone):'')+'"'+(x.cat?' data-cat="'+C.esc(x.cat)+'"':'')+' href="'+(config[x.cat]?catUrl(x.cat,date,x.id||''):homeUrl(date))+'"><span class="kn-label">'+C.esc(x.label)+'</span><b class="kn-value num">'+C.esc(x.value)+(x.tone==='up'?'<i class="up" aria-label="상승">▲</i>':x.tone==='down'?'<i class="dn" aria-label="하락">▼</i>':'')+'</b>'+(x.note?'<small class="kn-note">'+C.esc(x.note)+'</small>':'')+'</a>';
    return '<section id="key-numbers" class="card sec key-numbers" data-date="'+C.esc(date)+'" aria-labelledby="kn-title"><div class="sec-h"><h2 id="kn-title" class="kn-title">오늘 숫자</h2><small>'+(derived?'날씨·파이낸셜 원고에서 · ':'')+'누르면 그 기사로</small></div><div class="nums kn-grid" data-n="'+list.length+'">'+list.map(tile).join('')+'</div></section>';
  }
  const footer=()=>'<footer class="foot footer wide"><span>땡이네 뉴스 · bwkim1025</span> · <span>Personal use only · 원문을 함께 확인하세요</span><br><a href="'+routeUrl({page:'collab'})+'">LLM 협의실</a></footer>';
  const homeFrame=CARDS=>'<h1 class="sr-only">땡이네 뉴스</h1><div class="home-layout home-feed">'+hero(null,null,{loading:true})+rounds()+'<div id="home-empty-slot"></div><div class="stack" id="home-stack"><div class="top-row wide" id="home-top" hidden></div><div class="feed" id="feed">'+skeletons(CARDS.filter(c=>c!=='weather'))+'</div>'
    +'<div class="pair wide"><div id="follow-slot"></div><div id="listen-slot"></div></div>'+footer()+'</div></div>';
  async function home(ready){
    homeLoaded=false;homeResults={};
    $('#main').innerHTML=homeFrame(homeCards());
    await ready;probePending();
    // [검토 제안 P4] ?date= 로 바로 열어도 달력 점·'지난 호 전체 보기'가 채워지게 날짜 목록을 따로 받는다.
    if(valid(wantDate))Promise.all(homeCards().map(cat=>dateIndex(cat))).then(all=>{all.flat().forEach(d=>homeDates.add(d));syncHomeDates();}).catch(()=>{});
    await loadHome(valid(wantDate)?wantDate:null);
  }
  async function loadHome(date,push=false){
    const id=++homeId,held=holdListen(date);
    selected=date||'';wantDate=date||null;homeLoaded=false;homeResults={};if(date)view=new Date(date.slice(0,7)+'-01T12:00:00Z');
    if(push)writeRoute({page:'home',date:wantDate,hash:''},true);
    const CARDS=homeCards();articles.clear();
    $('#main').innerHTML=homeFrame(CARDS);putListen(held,true);
    renderCalendar();renderArchiveList();updateControls();
    const results={};
    await Promise.all(CARDS.map(async cat=>{
      let result;
      if(date)result=await fetchDate(cat,date);
      else{const dates=await dateIndex(cat);dates.forEach(d=>homeDates.add(d));result=await latest(cat,dates);}
      if(id!==homeId)return;
      results[cat]=result;if(result)homeDates.add(result.date);
      if(cat!=='weather'){const slot=$('#card-'+cat);if(slot)slot.outerHTML=card(cat,result,date,cat==='financial');}
      else if(result){const top=$('#wx-top');if(top)top.outerHTML=hero(result,date,{dated:!!date});updateControls();syncListen();} // 날씨는 오는 대로 먼저 그린다(머리기사 세 줄은 모든 분야가 온 뒤에 붙는다)
    }));
    if(id!==homeId)return;
    if(!date){const days=Object.values(results).filter(Boolean).map(r=>r.date).sort();selected=days[days.length-1]||'';if(selected)view=new Date(selected.slice(0,7)+'-01T12:00:00Z');}
    await keyNumbersReady;if(id!==homeId)return;
    homeResults=results;homeLoaded=true;
    // 하늘(날씨)·오늘 목차·코디·오늘 숫자는 모든 분야가 온 뒤 한 번에 그린다(머리기사 세 줄과 안 읽은 건수가 다른 분야 원고에서 오기 때문).
    {const top=$('#wx-top');if(top)top.outerHTML=hero(results.weather,date,{results,dated:!!date});}
    {const top=$('#home-top');if(top){const of=outfitCard(results.weather),nums=numbersCard(results);top.innerHTML=of+nums;top.dataset.n=String((of?1:0)+(nums?1:0));top.hidden=!of&&!nums;}}
    order(results);flow(results);schedules(results);syncHomeDates();
    putListen(held,false);
    refreshNav();rail();reader();
    // [M7] 아무 분야도 없는 날짜(?date=로 연 경우): 분야마다 '없습니다' 대신 안내 하나 + 최신 호·다시 시도 버튼
    if(Object.values(results).some(Boolean))publishReadingDate(selected);
    if(date&&!Object.values(results).some(Boolean)){
      $('#home-empty-slot').innerHTML='<section class="card empty" id="home-empty"><h2>'+C.esc(shortDate(date))+'에는 발행된 브리핑이 없습니다</h2><p>달력에서 점이 있는 날을 고르거나 최신 호를 보세요.</p><div class="empty-btns"><button type="button" id="home-latest" data-act="d-latest">최신 호 보기</button> <button type="button" id="home-retry" data-act="retry">다시 시도</button></div></section>';
      $('#home-stack').hidden=true; // 빈 묶음들은 숨기고 안내 하나만
    }
    document.dispatchEvent(new CustomEvent('briefing-content-change'));
    afterRender();
    if(pendingHash){const h=pendingHash;pendingHash='';openHash(h);}
  }
  // 분야 묶음 순서: 그날 호가 있는 분야 먼저(원래 순서대로), 지난 호만 있는 분야·발행 없는 분야는 뒤로. '다음 분야' 단추도 이 순서를 따른다.
  function order(results){
    const feed=$('#feed');if(!feed)return;
    const keys=contents().map(x=>x.key).filter(k=>k!=='weather');
    keys.forEach(k=>{const el=$('#card-'+k);if(el)feed.appendChild(el);});
    keys.forEach((k,i)=>{const b=$('#card-'+k+' [data-ix-next]');if(!b)return;const nx=keys[i+1];if(nx&&results[nx]){b.dataset.ixNext=nx;b.innerHTML='다음 · '+C.esc(config[nx].short)+svg('down');}});
  }
  function flow(results){
    const feed=$('#feed');if(!feed)return;$('#flow-card')?.remove();
    const items=STORIES.map(cat=>{const r=results[cat];if(!r)return '';const one=P(r).oneLiner.trim().split(/\n\s*\n/)[0].replace(/\s+/g,' ');const old=!!selected&&r.date!==selected;return one?'<li class="flow-item'+(old?' is-old':'')+'" data-cat="'+cat+'"><b class="flow-k">'+config[cat].short+(old?'<small class="num" title="'+r.date+' 발행분">'+dotDate(r.date)+'</small>':'')+'</b><span class="flow-v">'+C.inline(one)+'</span></li>':'';}).join('');
    feed.insertAdjacentHTML('beforeend','<section class="card sec flow-card" id="flow-card" aria-labelledby="flow-title"><div class="sec-h"><h2 id="flow-title">오늘의 흐름</h2><small>분야별 한 줄</small></div><div id="flow-list">'+(items?'<ul class="flow">'+items+'</ul>':'<p class="flow-wait">'+(selected&&selected<C.kstDate()?'이 날짜의 한 줄 요약이 없습니다':'한 줄 요약이 아직 없습니다')+'</p>')+'</div></section>');
  }
  // 여러 단(홈 분야 묶음, 분야 화면 섹션): 카드 높이를 재서 단 끝이 가장 고르게 맞도록 카드를 단에 나눠 담는다(H.assignColumns).
  // 카드를 옆 카드 높이에 맞춰 늘이지 않으므로 카드 안에 흰 빈칸이 생기지 않는다. 단마다 위에서 아래로 원래 순서를 지키고, 맨 앞 카드들이 맨 윗줄에 선다.
  // 단은 CSS columns가 만들고, 여기서는 카드를 '1단 카드들, 2단 카드들…' 순서로 놓고 단이 바뀌는 카드에 .brk를 붙인다.
  // 기사를 펼칠 때는 다시 나누지 않는다(읽던 카드가 옆 단으로 옮겨 가지 않게). 한 단짜리 화면에서는 원래 순서로 되돌린다.
  function colOrd(el,keys){
    if(el.id==='listen-slot')return 990;if(el.id==='listen-hold')return 991;
    if(el.id==='flow-card')return 901;if(el.id==='sched'||el.classList.contains('sched-page'))return 900;if(el.classList.contains('one-liner'))return 902;
    const m=(el.id||'').match(/^section-(\d+)$/);if(m)return Number(m[1]);
    const i=keys.indexOf(el.dataset.cat||'');return i<0?800:i;
  }
  function cols(grid){
    if(!grid)return;
    const home=grid.id==='feed',keys=home?contents().map(x=>x.key):[];
    const all=[...grid.children].map((el,i)=>[colOrd(el,keys),i,el]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
    all.forEach(k=>k.classList.remove('brk'));grid.style.removeProperty('--n');
    const place=list=>list.forEach((el,i)=>{if(grid.children[i]!==el)grid.insertBefore(el,grid.children[i]||null);});
    const want=parseInt(getComputedStyle(grid).getPropertyValue('--cols'),10)||1;
    const kids=all.filter(k=>k.offsetHeight>0);
    if(want<2||kids.length<2){place(all);if(want>1)grid.style.setProperty('--n','1');return;}
    // 단 수: 넓은 화면이 주는 단 수(want)부터 줄여 가며, 단 끝이 거의 맞는(차이가 가장 긴 단의 1/5 또는 6rem 이하) 가장 많은 단 수를 고른다.
    // 맞는 것이 없으면 차이가 가장 작은 단 수. 카드가 두세 장뿐이고 길이가 들쭉날쭉할 때 한쪽 단 아래가 크게 비는 것을 막는다.
    const rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16;let best=null;
    for(let n=Math.min(want,kids.length);n>=2;n--){
      grid.style.setProperty('--n',String(n));
      const h=kids.map(k=>k.getBoundingClientRect().height+rem),at=H.assignColumns(h,n,home),g=H.columnGap(h,at,n);
      if(!best||g.gap<best.gap-1)best={n,at,gap:g.gap};
      if(g.gap<=Math.max(g.max*.2,6*rem)){best={n,at,gap:g.gap};break;}
    }
    if(best.n===want)grid.style.removeProperty('--n');else grid.style.setProperty('--n',String(best.n));
    const col=new Map(kids.map((k,i)=>[k,best.at[i]]));
    // 보이지 않는 칸(빈 듣기 자리 등)은 맨 뒤 단 끝에 둔다
    const sorted=all.map((el,i)=>[col.has(el)?col.get(el):best.n-1,i,el]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    place(sorted.map(x=>x[2]));
    let prev=0;sorted.forEach(x=>{if(col.has(x[2])&&x[0]!==prev){x[2].classList.add('brk');prev=x[0];}});
  }
  // 카드 높이가 나중에 바뀌면(스포츠 결과 가림 단추, 듣기 칸, 글꼴·그림이 늦게 옴) 다시 나눈다. 사람이 펼친 것이 있는 동안은 그대로 둔다.
  let colsQ=0;
  const colsRO=typeof ResizeObserver==='function'?new ResizeObserver(list=>{
    const grids=new Set(list.map(e=>e.target.matches('#feed,.cat-cols')?e.target:e.target.parentElement).filter(g=>g&&g.matches('#feed,.cat-cols')));
    if(!grids.size||colsQ)return;
    colsQ=requestAnimationFrame(()=>{colsQ=0;grids.forEach(g=>{if(g.isConnected&&!g.querySelector('details.article[open],details.rest[open],details.sched-more[open],details.story-more[open],details.fw-more[open]'))watchCols(g);});});
  }):null;
  function watchCols(g){cols(g);if(colsRO){colsRO.observe(g);[...g.children].forEach(k=>colsRO.observe(k));}}
  const colsAll=()=>{[$('#feed'),$('.cat-cols')].forEach(g=>{if(g)watchCols(g);});};
  // [검토 제안 P5] 홈에서는 NBA 경기를 한 줄 요약 + '전체 보기'로 접는다. 지난 경기(오늘 날짜, 지금보다 이른 시각)는 흐리게.
  function compactSched(items,date){
    const isNba=x=>/^NBA\s/.test(x.title),nba=items.filter(isNba),rest=items.filter(x=>!isNba(x));
    if(nba.length<4)return schedList(items);
    const t=nba.map(x=>x.time).filter(v=>/^\d/.test(v)),now=new Date(Date.now()+9*3600000).toISOString().slice(11,16),past=x=>date===C.kstDate()&&/^\d/.test(x.time)&&x.time<now;
    return (rest.length?schedList(rest):'')+'<details class="sched-more"><summary class="sch"><span class="sched-t">NBA</span><span class="sched-b"><b>'+nba.length+'경기 · '+C.esc(t[0]||'')+(t.length>1?'–'+C.esc(t[t.length-1]):'')+'</b><small class="more">전체 경기 보기</small></span></summary>'
      +'<ul class="sched-list sched-compact">'+nba.map(x=>'<li class="sch'+(past(x)?' is-past':'')+'"><time class="sched-t num">'+C.esc(x.time)+'</time><span class="sched-b"><b>'+C.inline(x.title.replace(/^NBA\s+/,''))+'</b></span></li>').join('')+'</ul></details>';
  }
  // 오늘의 주요 일정: '## SCHEDULE' of each story category's issue for the shown date, grouped by topic (weather has none).
  function schedules(results){
    const feed=$('#feed');if(!feed)return;$('#sched')?.remove();
    const groups=STORIES.map(cat=>{const r=results[cat];if(!r||(selected&&r.date!==selected))return '';const items=schedOf(P(r));return items.length?'<div class="sched-group sch-g" data-category="'+cat+'"><h3>'+C.esc(config[cat].short)+'</h3>'+(cat==='sports'?compactSched(items,r.date):schedList(items))+'</div>':'';}).join('');
    if(!groups)return;
    const html='<section class="card sec sched-card" id="sched" aria-labelledby="sched-title"><div class="sec-h"><h2 id="sched-title">오늘의 주요 일정</h2><small class="num">'+C.esc(dotDate(selected))+' · 한국 시간</small></div>'+groups+'</section>';
    const flowCard=$('#flow-card');if(flowCard)flowCard.insertAdjacentHTML('beforebegin',html);else feed.insertAdjacentHTML('beforeend',html);
  }
  function syncHomeDates(){if(!HOME)return;available=[...homeDates].filter(d=>valid(d)&&d<=C.kstDate()).sort().reverse();renderCalendar();renderArchiveList();}
  function renderArchiveList(){
    $$('.cal-list').forEach(list=>{
      list.innerHTML=available.length?available.map(d=>'<button type="button" class="archive-item tap" data-pick="'+d+'"'+(d===selected?' aria-current="true"':'')+'>'+C.formatDate(d)+'</button>').join(''):'<p class="archive-empty">발행 기록을 확인하는 중입니다</p>';
    });
  }
  function updateControls(){
    const status=$('#read-status');
    if(status&&!status.dataset.busy){status.textContent=selected===C.kstDate()?'오늘 발행':selected?'보관된 브리핑':'';status.hidden=!status.textContent;}
    const rs=$('#rail-status');if(rs)rs.innerHTML=railStatus();
  }
  function setStatus(text,busy){const el=$('#read-status');if(!el)return;el.textContent=text;if(busy)el.dataset.busy='1';else delete el.dataset.busy;el.hidden=!text;}
  // 달력: 발행된 날은 점, 고른 날은 강조. 지난 날짜는 목록이 낡았어도 모두 누를 수 있다(미래만 막는다).
  function renderCalendar(){
    const boxes=$$('.cal-box');if(!boxes.length)return;
    const y=view.getUTCFullYear(),m=view.getUTCMonth(),today=C.kstDate(),cur=selected||wantDate||'';
    let grid=[...DOW].map(d=>'<span class="cal-wd">'+d+'</span>').join('')+'<i></i>'.repeat(new Date(Date.UTC(y,m,1)).getUTCDay());
    for(let d=1;d<=new Date(Date.UTC(y,m+1,0)).getUTCDate();d++){
      const date=y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0'),exists=available.includes(date),canSelect=exists||date<=today; // past days stay clickable even when the date list is stale or the API is rate-limited
      grid+='<button type="button" class="cal-day num tap'+(exists?' has-brief pub':'')+(date===today?' tdy':'')+(date===cur?' sel':'')+'" data-date="'+date+'" aria-label="'+(m+1)+'월 '+d+'일'+(exists?', 브리핑 있음':'')+'" aria-pressed="'+(date===cur)+'"'+(!canSelect?' disabled':'')+'>'+d+'</button>';
    }
    const html='<div class="cal-h cal-head"><button class="tap" type="button" data-act="cal-m" data-d="-1" aria-label="이전 달">'+svg('left')+'</button><b class="num cal-title">'+y+'년 '+(m+1)+'월</b><button class="tap" type="button" data-act="cal-m" data-d="1" aria-label="다음 달">'+svg('right')+'</button></div><div class="cal-g cal-grid">'+grid+'</div>';
    boxes.forEach(b=>{b.innerHTML=html;});
  }
  // 날짜 바: 전날·다음 날로 한 칸씩. 발행된 가까운 날로 건너뛰고, 목록에 없으면 하루씩. 오늘 이후로는 못 간다.
  function stepDate(n){
    const cur=$('#main').dataset.briefingDate||wantDate||selected||C.kstDate(),list=available.slice().sort();
    const to=(n<0?list.filter(d=>d<cur).pop():list.find(d=>d>cur))||shiftDate(cur,n);
    if(to>C.kstDate())return;
    $$('[data-date-label]').forEach(el=>{el.textContent=shortDate(to);});
    if(HOME)loadHome(to,true);else if(config[page])load(to,true);else go({page:'home',date:to,hash:''},true);
  }
  function pickDate(date){
    closeSheets();
    if(HOME)loadHome(date,true);else if(config[page])load(date,true);else go({page:'home',date,hash:''},true);
  }

  // ───────── 분야 화면 ─────────
  function story(cat,result,data){
    if(!data.story)return '';
    const parts=H.storyParts(data.story),key=cat+'|'+result.date+'|todays-story';
    if(parts.headline)articles.set(key,{cat,date:result.date,id:'todays-story',title:parts.headline+(parts.sub?' — '+parts.sub:''),summary:parts.body,blocks:parts.blocks,lead:true,label:'오늘의 흐름'});
    return '<section class="card sec wide story'+(cat==='weather'?' wx-note':'')+'" id="todays-story" data-key="'+key+'" data-cat="'+cat+'"><div class="kick kicker"><b>오늘의 흐름</b></div>'
      +(parts.headline?'<h2 class="lead-t">'+title(parts.headline)+'</h2>'+(parts.sub?'<p class="lead-s">'+title(parts.sub)+'</p>':''):'')
      +'<div class="prose lead-body">'+C.markdown(parts.body)+'</div>'
      +(parts.blocks.length?'<details class="story-more more-d"><summary>배경과 해석 더 읽기'+svg('down')+'</summary>'+parts.blocks.map(blockHtml).join('')+'</details>':'')
      +(data.preamble?'<div class="source-note pre prose">'+C.markdown(data.preamble)+'</div>':'')+'</section>';
  }
  const note=html=>'<p class="note offline-note wide" role="status">'+svg('info')+'<span>'+html+'</span></p>';
  function render(result){
    const data=P(result),wx=page==='weather',sections=shownSections(page,data);
    const total=sections.reduce((n,s)=>n+s.items.length,0);
    let html=(result.cached?note('연결을 확인할 수 없어 저장해 둔 브리핑을 표시합니다.'):'');
    if(data.date && data.date!==result.date)html+=note('선택한 발행일 '+C.esc(result.date)+' · 원문 표기일 '+C.esc(data.date));
    if(wx){const w=wxData(result.md),of=outfitData(result.md);html+=w?weatherView(w)+(of?'<section class="card sec look of-card of-page wide" aria-label="오늘 코디">'+outfitBody(of,true)+'</section>':''):'<section class="card empty wide"><h2>날씨 데이터가 없습니다</h2><p>이 날짜 파일에 weather 블록이 없습니다.</p></section>';}
    html+=story(page,result,data);
    if(!data.story&&data.preamble)html+='<div class="card sec wide source-note pre prose">'+C.markdown(data.preamble)+'</div>';
    html+='<div id="spoil-slot" class="wide"></div>';
    if(!wx||sections.length)html+='<div class="reading-tools tools wide"><small class="num">'+total+'개 이슈 · '+C.sourceCount(result.md)+'개 출처 도메인</small><button class="pill tap" type="button" id="expand-all" aria-expanded="false">모두 펼치기</button></div>';
    // '한눈에 보는 이슈' overview removed (1103): sections render directly below.
    html+='<div class="cat-cols wide">'+sections.map((section,index)=>'<section class="card category" id="section-'+index+'"><header class="category-header sec-n"><i class="number num">'+String(index+1).padStart(2,'0')+'</i><h2>'+C.esc(C.sectionLabel(page,section.key))+'</h2><small class="count num">'+section.items.length+'건</small></header>'+(section.intro.trim()?'<div class="prose sec-intro">'+C.markdown(section.intro)+'</div>':'')
      +section.items.map((item,i)=>articleRow({cat:page,date:result.date,id:'item-'+index+'-'+i,title:item.headline,summary:item.summary,blocks:item.blocks,label:C.sectionLabel(page,section.key)})).join('')+'</section>').join('');
    const sched=schedOf(data);if(sched.length)html+='<section class="card sec sched-card sched-page" aria-label="오늘의 일정"><div class="sec-h"><h2>오늘의 일정</h2><small>한국 시간</small></div>'+schedList(sched)+'</section>';
    if(data.oneLiner)html+='<aside class="card sec one-liner" data-cat="'+page+'"><div class="kick kicker"><b>마지막 한 줄</b></div><div class="prose one">'+C.markdown(data.oneLiner)+'</div></aside>';
    html+='<div id="listen-slot"></div></div>';
    html+='<section class="card sec wide cat-side" id="cat-side" data-date="" aria-labelledby="cat-side-title" hidden></section>';
    html+='<p class="author auth wide"><span>'+(data.author?'작성 · '+C.inline(data.author):'작성자 정보가 원문에 기록되지 않았습니다.')+'</span><a href="'+new URL(result.path,base).href+'">Markdown 원문 보기</a></p>'+footer();
    return html;
  }
  async function load(date,push=false){
    const id=++requestId,held=holdListen(date);
    $('#content').setAttribute('aria-busy','true');setStatus('브리핑 확인 중…',true);
    if(date){selected=date;wantDate=date;renderCalendar();}else wantDate=null;
    const result=date?await fetchDate(page,date):await latest(page,available);
    if(id!==requestId)return;
    $('#content').setAttribute('aria-busy','false');setStatus('',false);
    if(!result){
      $('#content').innerHTML='<section class="card empty wide"><h2>브리핑을 불러오지 못했습니다</h2><p>'+C.esc(date?shortDate(date):'최신 호')+'의 발행 여부와 인터넷 연결을 확인해 주세요.<br>다른 날짜를 선택하거나 다시 시도할 수 있습니다.</p><div class="empty-btns"><button type="button" id="retry" data-act="retry">다시 시도</button>'+(date?' <button type="button" id="go-latest" data-act="d-latest">최신 호 보기</button>':'')+'</div></section>'+footer();
      // [GPT] 실패해도 주소·머리줄·제목이 요청한 날짜와 맞게
      const hd=$('#hero-date');if(hd)hd.textContent=date?dotDate(date)+' 발행 없음':'발행 없음';const hc=$('#hero-count');if(hc)hc.hidden=true;
      if(date){writeRoute({page,date,hash:''},push);document.title=config[page].name+' · '+date;}
      lastResult=null;articles.clear();setStatus('불러오기 실패',true);refreshNav();rail();reader();afterRender();return;}
    lastResult=result;selected=result.date;view=new Date(selected.slice(0,7)+'-01T12:00:00Z');if(!available.includes(selected))available.push(selected);available.sort().reverse();
    articles.clear();
    if(page==='weather'){const top=$('#wx-top');if(top)top.outerHTML=hero(result,date,{back:true,dated:!!date});}
    $('#content').innerHTML=(!date&&result.date<C.kstDate()&&!result.cached?note(staleTag(result.date)+' 오늘 브리핑이 아직 없어 '+C.esc(shortDate(result.date))+' 호를 표시합니다.'):'')+render(result);
    putListen(held,false);
    const hd=$('#hero-date');if(hd)hd.textContent=dotDate(selected)+' 발행';
    const hc=$('#hero-count');if(hc){hc.hidden=false;hc.textContent=countLine(page,result);}
    const old=$('#datebar .old');if(old)old.hidden=!wantDate||wantDate>=C.kstDate();else if(wantDate&&wantDate<C.kstDate())$('#datebar')?.insertAdjacentHTML('beforeend','<button class="old tap" type="button" data-act="d-latest">최신 호로</button>');
    updateControls();renderCalendar();renderArchiveList();
    const hash=pendingHash;pendingHash='';
    writeRoute({page,date:selected,hash},push);
    document.title=config[page].name+' · '+selected;
    if(H.storyParts(P(result).story).headline)markRead(page,result.date,'todays-story',true);
    publishReadingDate(selected);
    refreshNav();rail();
    if(hash)openHash(hash);
    reader();
    sideRail();
    document.dispatchEvent(new CustomEvent('briefing-content-change'));
    afterRender();
  }
  // 주소 끝의 #todays-story · #item-섹션-기사: 그 기사를 펼치고 그 자리로 간다(넓은 PC는 읽는 자리에 연다).
  function openHash(hash){
    if(!hash)return;
    const el=document.getElementById(hash)||document.getElementById('a-'+page+'-'+hash);if(!el)return;
    if(el.classList.contains('article'))openArticle(el,true);
    else el.scrollIntoView({block:'start'}); // 분야 화면 머리기사: 가운데에 통째로 있으니 그 자리로만 간다
    if(el.dataset.key){const p=el.dataset.key.split('|');markRead(p[0],p[1],p[2]);}
  }
  // 같은 날 다른 분야: 분야 화면 아래 카드. 이미 받아 둔 호는 바로 보여 주고, 넓은 화면(1100px 이상)에서만 나머지를 더 받아 온다.
  let sideId=0;
  async function sideRail(){
    if(HOME||!config[page])return;
    const side=$('#cat-side');if(!side||!selected)return;
    if(side.dataset.date===selected)return;
    const id=++sideId,date=selected,cats=homeCards().filter(cat=>cat!==page);
    side.dataset.date=date;
    const results=await Promise.all(cats.map(cat=>issues.has(cat+'|'+date)?issues.get(cat+'|'+date):DESK.matches?fetchDate(cat,date).catch(()=>null):null));
    if(id!==sideId||!side.isConnected)return;
    const rows=cats.map((cat,i)=>{const r=results[i];if(!r)return '';let line='';
      if(cat==='weather'){const w=wxData(r.md);line=w?(w.headline&&w.summary?w.headline:H.wxHeadline(H.storyParts(P(r).story).headline,w)):'';}
      else{const s=H.storyParts(P(r).story);line=s.headline||firstSentence(s.body);}
      return '<a class="tap" href="'+catUrl(cat,date)+'">'+catArt(cat,48)+'<span><b>'+C.esc(config[cat].short)+'</b><small>'+C.esc(plain(line))+'</small></span></a>';}).join('');
    side.hidden=!rows;
    side.innerHTML=rows?'<div class="sec-h"><h2 class="cat-side-title" id="cat-side-title">'+C.esc(dotDate(date))+' · 다른 분야</h2><small>같은 날 발행</small></div><div class="oth">'+rows+'</div>':'';
    refreshNav();
  }
  // Category top = the home block 'opened': same illustration, name and subtitle.
  function catHero(cat){
    const c=config[cat];
    if(cat==='weather')return hero(null,null,{back:true,loading:true});
    return '<header class="ch cat-hero" data-category="'+cat+'" style="--c:'+(TINT[cat]||'#2f6fc8')+'">'+(TINT[cat]?'<img src="'+asset('assets/art/'+cat+'.webp')+'" alt="" decoding="async">':'')+topButtons(true)+dateBar()
      +'<div class="ch-body"><div class="card-top">'+(TINT[cat]?'':art(c.art,28))+'<span class="category-name">'+C.esc(c.short)+'</span></div><h1>'+C.esc(c.name)+'</h1><p>'+nb(c.subtitle)+'</p>'
      +'<div class="meta"><span class="card-date num" id="hero-date">확인 중</span><span class="num" id="hero-count" hidden></span><span class="status" id="read-status" role="status" hidden></span></div></div></header>';
  }
  async function category(ready){
    const c=config[page],held=holdListen(wantDate);
    $('#main').innerHTML=catHero(page)+rounds()+'<div class="stack" id="content" aria-busy="true"><div class="loading-note wide" role="status"><div class="skel"></div><p>브리핑을 불러오는 중입니다…</p></div><div id="listen-hold" hidden></div></div>';
    putListen(held,true);
    await ready;
    if(PENDING.has(page)&&!valid(wantDate)){$('#content').setAttribute('aria-busy','false');$('#content').innerHTML='<section class="card empty wide"><h2>'+C.esc(c.short)+' 브리핑은 준비 중입니다</h2><p>첫 브리핑이 발행되면 여기와 홈에 나타납니다.</p></section>'+footer();setStatus('',false);probePending();afterRender();return;}
    available=await dateIndex(page);renderCalendar();renderArchiveList();await load(valid(wantDate)?wantDate:null);
  }

  // ───────── 협의실(같은 틀 안에서. 자료와 판별은 assets/collab-core.js, 그리기는 assets/collab.js) ─────────
  let collabLoad=null;
  function collab(){
    document.title='LLM 협의실 · 땡이네 뉴스';
    publishReadingDate('');
    $('#main').innerHTML='<header class="ch cat-hero" data-category="collab" style="--c:#2f6fc8">'+topButtons(true)+'<div class="ch-body"><h1>LLM 협의실</h1><p>Grok Bot과 다른 LLM이 브리핑 관리에 대해 나눈 대화를 그대로 보여 줍니다. 변경은 운영자 승인 뒤에만 적용돼요.</p><div class="meta"><span>공개 저장소 · 대화 내용은 누구나 볼 수 있어요</span></div></div></header>'
      +'<div class="stack" id="content"><section class="card sec wide"><div class="sec-h"><h2 class="collab-h">주제</h2><button class="pill tap collab-btn" type="button" id="collab-refresh">새로고침</button></div><div id="topics" class="collab-topics"></div>'
      +'<p class="collab-guide"><strong>참여 방법</strong> GitHub 이슈(라벨 <code>llm-collab</code>)에 댓글을 달거나, <code>collab/threads/</code>의 파일에 메시지를 덧붙이면 여기에 나타나요. 첫 줄은 <code>[LLM이름 · 역할]</code>로 시작합니다. 자세한 규칙은 <a href="https://github.com/bwkim1025/daily-briefings/blob/main/collab/CONTEXT.md" target="_blank" rel="noopener noreferrer">CONTEXT.md ↗</a></p></section>'
      +'<section class="card sec wide"><div class="sec-h collab-h-row"><h2 class="collab-h">대화</h2><small id="collab-updated" class="status num"></small></div><div id="collab-status" role="status"></div><div id="timeline" class="timeline msgs"></div></section>'
      +'<footer class="foot footer wide"><span>땡이네 뉴스 · bwkim1025</span> · <span>공개 저장소 · 대화 내용은 누구나 볼 수 있어요</span></footer></div>';
    window.COLLAB_CONFIG=window.COLLAB_CONFIG||{repo:'bwkim1025/daily-briefings',label:'llm-collab',cacheKey:'daily-briefings-collab-v2',ownerLogin:'bwkim1025'};
    const add=src=>new Promise((ok,bad)=>{const s=document.createElement('script');s.src=asset(src);s.onload=ok;s.onerror=bad;document.head.appendChild(s);});
    if(!collabLoad)collabLoad=add('assets/collab-core.js?v=29').then(()=>add('assets/collab.js?v=30'));
    collabLoad.then(()=>{if(page==='collab'&&window.DdangCollab)window.DdangCollab.mount();}).catch(()=>{const st=$('#collab-status');if(st)st.innerHTML=note('협의실 화면을 불러오지 못했습니다. 연결을 확인하고 새로고침해 주세요.');collabLoad=null;});
    refreshNav();rail();reader();afterRender();
  }

  // ───────── 듣기 칸(assets/podcast-listen.js가 만든다)과 화면 사이 ─────────
  // 재생 중인 칸은 화면을 다시 그려도 떼었다가 새 자리(#listen-slot)에 그대로 붙인다: 같은 날짜 안에서 홈과 분야 화면을 오가도 소리가 끊기지 않는다.
  // 날짜가 바뀌면 붙잡지 않고 날짜 표시를 비워, 듣기 쪽이 예전 회차를 멈추고 치우게 한다.
  const listenBox=()=>document.getElementById('podcast-listen');
  const playing=()=>{const a=listenBox()?.querySelector('audio');return !!a&&!a.paused;};
  function holdListen(date){
    const box=listenBox(),cur=$('#main')?.dataset.briefingDate||'';
    if(box&&playing()&&(!date||date===cur))return box;
    publishReadingDate('');
    return null;
  }
  function putListen(box,loading){
    if(!box)return;
    const slot=$('#listen-slot')||$('#listen-hold');
    if(slot&&(loading||box.dataset.epKey==='news:'+selected)){if(box.parentNode!==slot)slot.appendChild(box);}
  }
  function syncListen(){
    const box=listenBox(),a=box&&box.querySelector('audio'),on=!!a&&!a.paused;
    $$('[data-act=listen]').forEach(b=>{b.hidden=!box;b.classList.toggle('is-playing',on);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'일시정지':box?(box.querySelector('h2')?.textContent||'듣기'):'듣기');
      const ico=b.querySelector('[data-pl-ico]'),lab=b.querySelector('[data-pl-lab]');if(ico)ico.innerHTML=on?PAUSE:PLAY;if(lab)lab.textContent=on?'멈춤':'듣기';});
  }
  // 위쪽 '듣기' 단추: 누르면 재생(이어 듣기 위치가 있으면 거기부터), 재생 중에는 멈춤.
  function toggleListen(){
    const box=listenBox();if(!box){toast('이 날짜는 들을 회차가 없어요');return;}
    const a=box.querySelector('audio');if(a&&!a.paused){a.pause();return;}
    const r=box.querySelector('[data-pl-resume]');if(r&&!r.hidden){r.click();return;}
    const t=box.querySelector('[data-pl-act="toggle"]')||box.querySelector('[data-pl-key]');if(t)t.click();else if(a)a.play().catch(()=>{});
  }
  document.addEventListener('ddang-listen-change',()=>{syncListen();colsAll();});
  ['play','pause','ended'].forEach(type=>document.addEventListener(type,e=>{if(e.target&&e.target.tagName==='AUDIO')syncListen();},true));
  // 듣기를 누른 직후에 음원을 받지 못하면(연결 끊김·아직 올라오지 않은 회차) 조용히 멈추지 않고 한 줄로 알린다.
  // 화면을 열 때 미리 읽다가 실패한 것은 알리지 않는다.
  let listenTap=0;
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#podcast-listen,[data-act="listen"],.pl-item-btn,.pl-mini'))listenTap=Date.now();},true);
  document.addEventListener('error',e=>{const a=e.target;if(a&&a.tagName==='AUDIO'){syncListen();if(Date.now()-listenTap<20000){listenTap=0;toast((Nav&&Nav.audioNote)||'음원을 불러오지 못했어요. 연결을 확인해 주세요');}}},true);

  // ───────── 읽는 위치 따라가기(홈): 지금 보고 있는 분야 단추를 진하게 ─────────
  let spyCur=null,spyT=0,spyPin=null;
  function ixMark(center){
    const row=$('#ix');
    if(row){let on=null;row.querySelectorAll('.cat-chip[data-cat]').forEach(b=>{const y=b.dataset.cat===spyCur;b.classList.toggle('now',y);if(y)on=b;});
      if(on&&center!==false&&row.scrollWidth>row.clientWidth)row.scrollTo({left:on.offsetLeft-(row.clientWidth-on.offsetWidth)/2,behavior:calm()?'auto':'smooth'});}
    $$('.r-cats a[data-ix]').forEach(a=>a.classList.toggle('now',a.dataset.ix===spyCur));
  }
  function spy(){
    if(!HOME){if(spyCur){spyCur=null;ixMark();}return;}
    const line=(DESK.matches?0:($('#ix')?.offsetHeight||0))+innerHeight*.3;let cur=null,best=-1e9,pin=false;
    $$('.cb[data-cat]').forEach(c=>{const r=c.getBoundingClientRect();if(r.top<=line&&r.bottom>90){if(spyPin&&c.dataset.cat===spyPin.k)pin=true;if(r.top>best){best=r.top;cur=c.dataset.cat;}}});
    // 여러 단으로 놓인 화면에서는 옆 단 카드가 끼어들 수 있어, 방금 누른 분야를 화면에 있는 동안 붙잡아 둔다
    if(spyPin&&spyPin.seen&&Math.abs(scrollY-spyPin.y)>innerHeight*.4)spyPin=null;
    if(spyPin){if(pin){spyPin.seen=true;cur=spyPin.k;}else if(spyPin.seen||performance.now()-spyPin.t>1500)spyPin=null;else cur=spyPin.k;}
    if(cur!==spyCur){spyCur=cur;ixMark();}
  }
  addEventListener('scroll',()=>{if(!spyT)spyT=requestAnimationFrame(()=>{spyT=0;spy();});},{passive:true});
  function ixGo(card){
    const off=DESK.matches?14:($('#ix')?.offsetHeight||0)+6;
    const y=Math.max(0,scrollY+card.getBoundingClientRect().top-off);scrollTo({top:y,behavior:calm()?'auto':'smooth'});
    spyPin={k:card.dataset.cat,y,t:performance.now(),seen:false};spyCur=card.dataset.cat;ixMark();card.classList.remove('hit');void card.offsetWidth;card.classList.add('hit');
  }
  function afterRender(){
    syncListen();syncScale();colsAll();
    const slot=$('#tabbar-slot');if(slot)slot.innerHTML=tabbar();
    spyCur=null;spyPin=null;requestAnimationFrame(spy);
  }

  // ───────── 화면 바꾸기 ─────────
  const viewReady=()=>HOME?homeLoaded:page==='collab'?true:!!lastResult;
  function go(r,push){
    closeSheets();
    if(r.page===page&&viewReady()){
      const sameDate=page==='collab'||(r.date?r.date===selected:!wantDate);
      if(sameDate){
        if(r.hash==='archive')openArchive();
        else if(r.hash){openHash(r.hash);if(push&&!HOME)writeRoute({page,date:selected,hash:r.hash},false);}
        else if(push)scrollTo({top:0,behavior:calm()?'auto':'smooth'});
        return;
      }
      pendingHash=r.hash&&r.hash!=='archive'?r.hash:'';
      if(HOME){loadHome(r.date,push);return;}
      if(config[page]){load(r.date,push);return;}
    }
    const run=()=>{
      page=r.page;HOME=page==='home';document.body.dataset.page=page;wantDate=r.date||null;pendingHash=r.hash&&r.hash!=='archive'?r.hash:'';selectedKey='';
      lastResult=null;homeLoaded=false;selected=wantDate||'';available=HOME?[...homeDates].filter(d=>valid(d)&&d<=C.kstDate()).sort().reverse():[];
      if(push)writeRoute({page,date:wantDate,hash:r.hash||''},true);
      scrollTo(0,0);
      const done=HOME?(document.title='땡이네 뉴스',home(Promise.resolve())):page==='collab'?collab():category(Promise.resolve());
      Promise.resolve(done).then(()=>{if(r.hash==='archive')openArchive();}).catch(()=>fail());
    };
    if(document.startViewTransition&&!calm())document.startViewTransition(run);else run();
  }
  function fail(){const m=$('#main');if(m)m.innerHTML='<section class="card empty"><h2>화면을 불러오지 못했습니다</h2><p>잠시 후 새로고침해 주세요.</p></section>';}
  window.addEventListener('popstate',()=>go(readRoute(),false));

  // ───────── 누르기 ─────────
  document.addEventListener('click',e=>{
    if(e.defaultPrevented)return;
    if(e.target.id==='scrim'){closeSheets();return;}
    const t=e.target.closest('[data-act],[data-pick],[data-date],[data-ix],[data-ix-next],[data-open],#expand-all,summary.art-h,a[href]');
    if(!t)return;
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
    // 기사 줄: 넓은 PC에서는 제자리에서 펼치지 않고 오른쪽 읽는 자리에 연다
    if(t.matches('summary.art-h')){
      const el=t.parentNode;
      if(WIDE.matches&&articles.has(el.dataset.key)){e.preventDefault();selectArticle(el.dataset.key);}
      return; // 좁은 화면: 펼침은 브라우저가 하고, 읽음 표시는 toggle에서
    }
    if(t.dataset.pick||t.dataset.date){e.preventDefault();pickDate(t.dataset.pick||t.dataset.date);return;}
    if(t.dataset.ixNext){e.preventDefault();const k=t.dataset.ixNext;if(k==='top')scrollTo({top:0,behavior:calm()?'auto':'smooth'});else{const c=$('#card-'+k);if(c)ixGo(c);}return;}
    if(t.dataset.ix&&HOME){ // 오늘 목차: 홈에서는 화면을 바꾸지 않고 그 분야 묶음으로 내려간다
      const k=t.dataset.ix,box=k!=='all'&&k!=='weather'&&$('#card-'+k);
      if(k==='all'){e.preventDefault();closeSheets();scrollTo({top:0,behavior:calm()?'auto':'smooth'});return;}
      if(box&&!box.classList.contains('is-loading')){e.preventDefault();closeSheets();ixGo(box);return;}
    }
    if(t.dataset.open&&HOME){ // 하늘 아래 머리기사 줄: 그 분야 묶음의 머리기사를 그 자리에서 연다
      const p=t.dataset.open.split('|'),el=document.getElementById('a-'+p[0]+'-'+p[2]);
      if(el){e.preventDefault();openArticle(el,!WIDE.matches);if(WIDE.matches){const box=$('#card-'+p[0]);if(box)ixGo(box);}return;}
    }
    if(t.id==='expand-all'){const open=t.getAttribute('aria-expanded')!=='true';$$('#content .article').forEach(el=>{el.open=open;});$$('#content .story-more').forEach(el=>{el.open=open;});t.setAttribute('aria-expanded',String(open));t.textContent=open?'모두 접기':'모두 펼치기';return;}
    const act=t.dataset.act;
    if(act==='theme'){const dark=!document.documentElement.classList.contains('dark');setTheme(dark);storage.set('eb-theme',dark?'dark':'light');return;}
    if(act==='big')return; // 글자 크게는 assets/reading.js가 맡는다
    if(act==='cal'){openArchive(e);return;}
    if(act==='cats'){e.preventDefault();refreshNav();openSheet('#sheet-cats');return;}
    if(act==='close'){closeSheets();return;}
    if(act==='cal-m'){const host=t.closest('.cal-box'),d=t.dataset.d;view=new Date(Date.UTC(view.getUTCFullYear(),view.getUTCMonth()+Number(d),1,12));renderCalendar();host&&host.querySelector('[data-act=cal-m][data-d="'+d+'"]')?.focus();return;}
    if(act==='d-prev'){stepDate(-1);return;}
    if(act==='d-next'){stepDate(1);return;}
    if(act==='d-latest'){if(HOME)loadHome(null,true);else if(config[page])load(null,true);return;}
    if(act==='retry'){if(HOME)loadHome(wantDate);else if(config[page])load(wantDate);return;}
    if(act==='listen'){toggleListen();return;}
    // 앱 안 링크는 문서를 새로 받지 않고 화면만 바꾼다(주소는 예전과 같은 모양으로 바뀐다)
    if(t.tagName==='A'&&t.getAttribute('href')&&t.target!=='_blank'&&!t.hasAttribute('download')){
      const href=t.getAttribute('href');
      if(href.charAt(0)==='#'){const h=safeHash(href);if(h==='main')return;if(h==='archive'){e.preventDefault();openArchive();return;}if(document.getElementById(h)||document.getElementById('a-'+page+'-'+h)){e.preventDefault();openHash(h);}return;}
      const r=parseUrl(t.href);if(!r)return;
      e.preventDefault();go(r,true);
    }
  });
  // 제자리에서 펼친 기사는 읽은 것으로 적는다
  document.addEventListener('toggle',e=>{const el=e.target;if(el&&el.classList&&el.classList.contains('article')&&el.open&&el.dataset.key){const p=el.dataset.key.split('|');markRead(p[0],p[1],p[2]);}},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheets();});
  // 인쇄: 접힌 기사도 모두 펼쳐서 찍고, 끝나면 되돌린다
  let printed=[];
  addEventListener('beforeprint',()=>{printed=$$('details:not([open])');printed.forEach(d=>{d.open=true;});});
  addEventListener('afterprint',()=>{printed.forEach(d=>{d.open=false;});printed=[];});
  const relayout=()=>{rail();reader();afterRender();};
  WIDE.addEventListener('change',relayout);DESK.addEventListener('change',relayout);
  let colsT=0;
  addEventListener('resize',()=>{syncScale();clearTimeout(colsT);colsT=setTimeout(colsAll,150);});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(colsAll).catch(()=>{});
  document.addEventListener('ddang-text-change',()=>{syncScale();requestAnimationFrame(colsAll);const on=document.documentElement.classList.contains('text-l');
    $$('.hbar [data-act=big]').forEach(b=>{b.setAttribute('aria-label',on?'글자 원래 크기로':'글자 크게');const lab=b.querySelector('[data-lab]');if(lab)lab.textContent=on?'가−':'가+';});
    $$('.r-tools [data-act=big] [data-lab]').forEach(lab=>{lab.textContent=on?'가− 원래대로':'가+ 크게';});});

  // First paint is synchronous (shell + home skeleton cards / category hero);
  // the published-category gate resolves afterwards and only redraws menus if it hides something.
  const before=LISTED.join(),ready=gate().then(()=>{if(LISTED.join()!==before)refreshNav();}).catch(()=>{});
  Promise.resolve().then(()=>{
    const r=readRoute();page=r.page;HOME=page==='home';document.body.dataset.page=page;wantDate=r.date||null;pendingHash=r.hash&&r.hash!=='archive'?r.hash:'';
    shell();
    const done=HOME?home(ready):page==='collab'?collab():category(ready);
    return Promise.resolve(done).then(()=>{if(r.hash==='archive'){if(!Nav)try{history.replaceState(history.state,'',location.pathname+location.search);}catch{}openArchive();}});
  }).catch(()=>fail());
  if(closetNew)setTimeout(()=>toast('패션 앱과 이었어요. 이제 코디에 내 옷 사진이 나와요'),600);
  if('serviceWorker' in navigator)window.addEventListener('load',()=>{navigator.serviceWorker.register(new URL('sw.js',base),{scope:base.pathname,updateViaCache:'none'}).then(registration=>registration.update()).catch(()=>{});});
})();
