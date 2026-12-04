/* ContentVisuals v1 (+paper-glance, +one-picture types: decision-brief, before-after, decision-flow, trial-summary). Fixed, dependency-free SVG templates; data is never executable. */
(function (scope) {
  'use strict';
  const MAX_BYTES = 12000, MAX_NUMBER = 1e9;
  const TYPES = ['research-design', 'event-bars', 'effect-ci', 'comparison-bars', 'paper-glance', 'key-figures', 'timeline', 'decision-brief', 'before-after', 'decision-flow', 'trial-summary'];
  const DESIGNS = {'rct':'무작위 대조시험','cluster-rct':'군집 무작위시험','crossover-rct':'교차 무작위시험','nonrandomized-trial':'비무작위 중재연구','single-arm':'단일군 연구','cohort':'코호트 연구','case-control':'환자-대조군 연구','cross-sectional':'단면 연구','meta-analysis':'메타분석','systematic-review':'체계적 문헌고찰','diagnostic':'진단·예측 정확도','mendelian-randomization':'멘델 무작위분석','target-trial':'표적시험 모사','registry':'레지스트리 분석','modeling':'모델링 연구','qualitative':'질적 연구','narrative-review':'서술 리뷰·토론','other':'기타 설계'};
  const TRIALS = ['rct','cluster-rct','crossover-rct','nonrandomized-trial','single-arm'];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const bytes = text => { let n=0; for(const c of text) { const p=c.codePointAt(0); n+=p<128?1:p<2048?2:p<65536?3:4; } return n; };
  const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o);
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const dateOK = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d+'T00:00:00Z')) && new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
  function urlOK(value) { try { const u=new URL(value); return typeof value==='string' && value.length<=2000 && !/[\u0000-\u0020\u007f]/.test(value) && /^https?:$/.test(u.protocol) && !u.username && !u.password; } catch { return false; } }
  function validate(data) {
    const errors=[];
    const fail=(p,s)=>errors.push(p+': '+s);
    const keys=(o,allowed,p)=>{if(!plain(o)){fail(p,'object required');return false;}for(const k of Object.keys(o))if(!allowed.includes(k))fail(p+'.'+k,'unknown field');return true;};
    const str=(v,p,max=160)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))fail(p,'nonempty bounded text required');};
    const num=(v,p,min=-MAX_NUMBER,max=MAX_NUMBER)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail(p,'finite number in range required');};
    const integer=(v,p,min=1)=>{num(v,p,min);if(!Number.isInteger(v))fail(p,'integer required');};
    if(!plain(data))return {ok:false,errors:['visual: object required']};
    // Fail closed on unknown types and keys, including __proto__/constructor payloads.
    const extra={
      'research-design':['population','allocation','arms','followUp','outcome'],
      'event-bars':['measure','timeframe','unit','rows'],
      'comparison-bars':['measure','timeframe','unit','rows'],
      'effect-ci':['metric','measure','comparison','basis','unit','estimate','interval','pValue','lowerLabel','upperLabel'],
      'paper-glance':['design','setting','population','exposure','comparator','outcome','followUp','effects','conclusion','caveats'],
      'key-figures':['timeframe','items'],
      'timeline':['steps'],
      'decision-brief':['items','shift','steps'],
      'before-after':['changes','rates','notes'],
      'decision-flow':['checks','branches','otherwise','results','highlight','conclusion'],
      'trial-summary':['kicker','question','population','arms','outcome','unit','effect','secondary','conclusion']
    };
    keys(data,['version','type','title','description','topic','source',...(typeof data.type==='string'&&own(extra,data.type)?extra[data.type]:[])],'visual');
    if(data.version!==1)fail('version','must be 1');
    if(!TYPES.includes(data.type))fail('type','unsupported visual type');
    str(data.title,'title');str(data.description,'description',600);str(data.topic,'topic',100);
    if(keys(data.source,['label','url','asOf','locator'],'source')) {
      str(data.source.label,'source.label',160);str(data.source.locator,'source.locator',240);
      if(!urlOK(data.source.url))fail('source.url','HTTP(S) source URL without credentials required');
      if(!dateOK(data.source.asOf))fail('source.asOf','real YYYY-MM-DD date required');
    }
    if(data.type==='research-design') {
      const node=(o,p)=>{if(keys(o,['label','n','detail'],p)){str(o.label,p+'.label',100);str(o.detail,p+'.detail',240);if(own(o,'n'))integer(o.n,p+'.n');}};
      node(data.population,'population');str(data.allocation,'allocation',180);str(data.followUp,'followUp',180);str(data.outcome,'outcome',240);
      if(!Array.isArray(data.arms)||data.arms.length<2||data.arms.length>4)fail('arms','2–4 groups required');
      else {data.arms.forEach((r,i)=>node(r,'arms['+i+']'));if(plain(data.population)&&Number.isInteger(data.population.n)&&data.arms.every(r=>plain(r)&&Number.isInteger(r.n))&&data.arms.reduce((s,r)=>s+r.n,0)!==data.population.n)fail('arms','group counts must equal supplied population count');}
    }
    if(data.type==='event-bars'||data.type==='comparison-bars') {
      str(data.measure,'measure',180);str(data.timeframe,'timeframe',160);str(data.unit,'unit',40);
      const events=data.type==='event-bars';
      if(events&&data.unit!=='%')fail('unit','event-bars must use %');
      if(!Array.isArray(data.rows)||data.rows.length<2||data.rows.length>6)fail('rows','2–6 rows required');
      else data.rows.forEach((r,i)=>{const p='rows['+i+']';if(!keys(r,events?['label','value','events','denominator']:['label','value'],p))return;str(r.label,p+'.label',100);num(r.value,p+'.value',events?0:-MAX_NUMBER,events?100:MAX_NUMBER);if(events){integer(r.events,p+'.events',0);integer(r.denominator,p+'.denominator');if(r.events>r.denominator)fail(p,'events exceed denominator');if(Number.isFinite(r.value)&&Number.isInteger(r.events)&&Number.isInteger(r.denominator)&&r.denominator>0){const decimals=(String(r.value).split('.')[1]||'').length;const tolerance=0.5*Math.pow(10,-decimals)+1e-8;if(Math.abs(100*r.events/r.denominator-r.value)>tolerance)fail(p+'.value','reported percentage inconsistent with counts at its precision');}}});
    }
    if(data.type==='effect-ci') {
      if(!['difference','ratio'].includes(data.metric))fail('metric','difference or ratio required');
      if(!['adjusted','unadjusted'].includes(data.basis))fail('basis','adjusted or unadjusted required');
      str(data.measure,'measure',180);str(data.comparison,'comparison',180);str(data.unit,'unit',40);
      if(data.metric==='ratio'&&data.unit!=='ratio')fail('unit','ratio effect must use ratio');
      if(data.metric==='difference'&&['ratio','%'].includes(data.unit))fail('unit','difference needs absolute units, e.g. %p, not % or ratio');
      num(data.estimate,'estimate',data.metric==='ratio'?Number.MIN_VALUE:-MAX_NUMBER);
      if(keys(data.interval,['low','high','level'],'interval')) {
        num(data.interval.low,'interval.low',data.metric==='ratio'?Number.MIN_VALUE:-MAX_NUMBER);
        num(data.interval.high,'interval.high',data.metric==='ratio'?Number.MIN_VALUE:-MAX_NUMBER);
        num(data.interval.level,'interval.level',0.01,99.99);
        if(data.interval.low>data.interval.high)fail('interval','low must not exceed high');
        if(data.estimate<data.interval.low||data.estimate>data.interval.high)fail('estimate','must be within supplied interval');
      }
      if(own(data,'pValue'))num(data.pValue,'pValue',0,1);
      if(own(data,'lowerLabel'))str(data.lowerLabel,'lowerLabel',120);
      if(own(data,'upperLabel'))str(data.upperLabel,'upperLabel',120);
      if(own(data,'lowerLabel')!==own(data,'upperLabel'))fail('direction','supply both source-backed direction labels or neither');
    }
    if(data.type==='key-figures') {
      str(data.timeframe,'timeframe',160);
      if(!Array.isArray(data.items)||data.items.length<2||data.items.length>6)fail('items','2-6 items required');
      else data.items.forEach((r,i)=>{if(keys(r,['label','value','note','tone'],'items.'+i)){str(r.label,'items.'+i+'.label',60);str(r.value,'items.'+i+'.value',24);if(own(r,'note'))str(r.note,'items.'+i+'.note',80);if(own(r,'tone')&&!['up','down','neutral'].includes(r.tone))fail('items.'+i+'.tone','up, down or neutral');}});
    }
    if(data.type==='timeline') {
      if(!Array.isArray(data.steps)||data.steps.length<2||data.steps.length>8)fail('steps','2-8 steps required');
      else data.steps.forEach((r,i)=>{if(keys(r,['when','label','detail','state'],'steps.'+i)){str(r.when,'steps.'+i+'.when',24);str(r.label,'steps.'+i+'.label',100);if(own(r,'detail'))str(r.detail,'steps.'+i+'.detail',160);if(own(r,'state')&&!['done','today','next'].includes(r.state))fail('steps.'+i+'.state','done, today or next');}});
    }
    // One-picture types. Short bounded strings keep every line on one row at phone width.
    const lines=(v,p,max,len)=>{if(!Array.isArray(v)||v.length<1||v.length>max)fail(p,'1–'+max+' lines required');else v.forEach((t,i)=>str(t,p+'['+i+']',len));};
    const pctCounts=(r,p)=>{if(own(r,'events')!==own(r,'denominator'))fail(p,'supply events and denominator together');if(own(r,'events')){integer(r.events,p+'.events',0);integer(r.denominator,p+'.denominator');if(r.events>r.denominator)fail(p,'events exceed denominator');if(Number.isFinite(r.value)&&Number.isInteger(r.events)&&Number.isInteger(r.denominator)&&r.denominator>0){const decimals=(String(r.value).split('.')[1]||'').length;if(Math.abs(100*r.events/r.denominator-r.value)>0.5*Math.pow(10,-decimals)+1e-8)fail(p+'.value','reported percentage inconsistent with counts at its precision');}}};
    const stepList=(v,p,max)=>{if(!Array.isArray(v)||v.length<2||v.length>max)fail(p,'2–'+max+' steps required');else v.forEach((r,i)=>{if(keys(r,['when','label','state'],p+'.'+i)){str(r.when,p+'.'+i+'.when',10);str(r.label,p+'.'+i+'.label',24);if(own(r,'state')&&!['done','today','next'].includes(r.state))fail(p+'.'+i+'.state','done, today or next');}});};
    if(data.type==='decision-brief') {
      if(!Array.isArray(data.items)||data.items.length<2||data.items.length>5)fail('items','2–5 items required');
      else data.items.forEach((r,i)=>{const p='items['+i+']';if(!keys(r,['label','lines','figure'],p))return;str(r.label,p+'.label',28);lines(r.lines,p+'.lines',2,36);if(own(r,'figure')&&keys(r.figure,['value','label'],p+'.figure')){str(r.figure.value,p+'.figure.value',12);str(r.figure.label,p+'.figure.label',14);}});
      if(own(data,'shift')&&keys(data.shift,['label','before','after'],'shift')){str(data.shift.label,'shift.label',60);for(const k of ['before','after'])if(keys(data.shift[k],['label','value'],'shift.'+k)){str(data.shift[k].label,'shift.'+k+'.label',14);num(data.shift[k].value,'shift.'+k+'.value',0,100);}}
      if(own(data,'steps'))stepList(data.steps,'steps',5);
    }
    if(data.type==='before-after') {
      if(!Array.isArray(data.changes)||data.changes.length<1||data.changes.length>5)fail('changes','1–5 changes required');
      else data.changes.forEach((r,i)=>{const p='changes['+i+']';if(!keys(r,['label','before','after','delta'],p))return;str(r.label,p+'.label',32);str(r.before,p+'.before',12);str(r.after,p+'.after',12);if(own(r,'delta'))str(r.delta,p+'.delta',10);});
      if(own(data,'rates')&&keys(data.rates,['label','unit','rows'],'rates')){str(data.rates.label,'rates.label',24);str(data.rates.unit,'rates.unit',8);
        if(!Array.isArray(data.rates.rows)||data.rates.rows.length<2||data.rates.rows.length>6)fail('rates.rows','2–6 rows required');
        else data.rates.rows.forEach((r,i)=>{const p='rates.rows['+i+']';if(!keys(r,['label','value','note'],p))return;str(r.label,p+'.label',24);num(r.value,p+'.value',0);if(own(r,'note'))str(r.note,p+'.note',30);});}
      if(own(data,'notes')){if(!Array.isArray(data.notes)||data.notes.length>2)fail('notes','0–2 notes');else data.notes.forEach((t,i)=>str(t,'notes['+i+']',60));}
    }
    if(data.type==='decision-flow') {
      if(keys(data.checks,['label','items'],'checks')){str(data.checks.label,'checks.label',40);if(!Array.isArray(data.checks.items)||data.checks.items.length<1||data.checks.items.length>4)fail('checks.items','1–4 items required');else data.checks.items.forEach((t,i)=>str(t,'checks.items['+i+']',16));}
      if(!Array.isArray(data.branches)||data.branches.length<2||data.branches.length>3)fail('branches','2–3 branches required');
      else data.branches.forEach((r,i)=>{const p='branches['+i+']';if(!keys(r,['label','condition','metric','cut','result'],p))return;str(r.label,p+'.label',14);str(r.condition,p+'.condition',16);str(r.metric,p+'.metric',16);str(r.cut,p+'.cut',12);str(r.result,p+'.result',14);});
      if(keys(data.otherwise,['label','action'],'otherwise')){str(data.otherwise.label,'otherwise.label',16);str(data.otherwise.action,'otherwise.action',20);}
      if(own(data,'results')&&keys(data.results,['measure','rows'],'results')){str(data.results.measure,'results.measure',60);
        if(!Array.isArray(data.results.rows)||data.results.rows.length<2||data.results.rows.length>3)fail('results.rows','2–3 rows required');
        else data.results.rows.forEach((r,i)=>{const p='results.rows['+i+']';if(!keys(r,['label','value','events','denominator'],p))return;str(r.label,p+'.label',16);num(r.value,p+'.value',0,100);pctCounts(r,p);});}
      if(own(data,'highlight')&&keys(data.highlight,['label','value'],'highlight')){str(data.highlight.label,'highlight.label',28);str(data.highlight.value,'highlight.value',10);}
      if(own(data,'conclusion'))lines(data.conclusion,'conclusion',2,32);
    }
    if(data.type==='trial-summary') {
      str(data.kicker,'kicker',40);str(data.question,'question',60);str(data.outcome,'outcome',20);if(data.unit!=='%')fail('unit','trial-summary arms use %');
      if(keys(data.population,['n','lines','detail'],'population')){if(own(data.population,'n'))integer(data.population.n,'population.n');lines(data.population.lines,'population.lines',2,24);if(own(data.population,'detail'))str(data.population.detail,'population.detail',30);}
      if(!Array.isArray(data.arms)||data.arms.length!==2)fail('arms','exactly 2 arms required');
      else data.arms.forEach((r,i)=>{const p='arms['+i+']';if(!keys(r,['label','detail','n','value','events','denominator'],p))return;str(r.label,p+'.label',14);if(own(r,'detail'))str(r.detail,p+'.detail',12);if(own(r,'n'))integer(r.n,p+'.n');num(r.value,p+'.value',0,100);pctCounts(r,p);});
      if(Array.isArray(data.arms)&&plain(data.population)&&Number.isInteger(data.population.n)&&data.arms.every(r=>plain(r)&&Number.isInteger(r.n))&&data.arms.reduce((t,r)=>t+r.n,0)!==data.population.n)fail('arms','group counts must equal supplied population count');
      if(own(data,'effect')&&keys(data.effect,['label','kind','estimate','interval','unit','lowerLabel','upperLabel'],'effect')){const e=data.effect;str(e.label,'effect.label',20);if(!['ratio','difference'].includes(e.kind))fail('effect.kind','ratio or difference required');
        const pos=e.kind==='ratio'?Number.MIN_VALUE:-MAX_NUMBER;num(e.estimate,'effect.estimate',pos);
        if(e.kind==='difference'&&(!own(e,'unit')||['%','ratio'].includes(e.unit)))fail('effect.unit','difference needs absolute unit such as %p');if(e.kind==='ratio'&&own(e,'unit'))fail('effect.unit','ratio takes no unit');if(own(e,'unit'))str(e.unit,'effect.unit',8);
        if(keys(e.interval,['low','high','level'],'effect.interval')){num(e.interval.low,'effect.interval.low',pos);num(e.interval.high,'effect.interval.high',pos);num(e.interval.level,'effect.interval.level',0.01,99.99);if(e.interval.low>e.interval.high)fail('effect.interval','low must not exceed high');if(e.estimate<e.interval.low||e.estimate>e.interval.high)fail('effect.estimate','must be within interval');}
        if(own(e,'lowerLabel'))str(e.lowerLabel,'effect.lowerLabel',8);if(own(e,'upperLabel'))str(e.upperLabel,'effect.upperLabel',8);if(own(e,'lowerLabel')!==own(e,'upperLabel'))fail('effect','supply both direction labels or neither');}
      if(own(data,'secondary')&&keys(data.secondary,['label','lines'],'secondary')){str(data.secondary.label,'secondary.label',40);lines(data.secondary.lines,'secondary.lines',3,44);}
      lines(data.conclusion,'conclusion',2,32);
    }
    if(data.type==='paper-glance') {
      if(keys(data.design,['kind','label','registration'],'design')){if(!own(DESIGNS,data.design.kind))fail('design.kind','supported design kind required');str(data.design.label,'design.label',80);if(own(data.design,'registration'))str(data.design.registration,'design.registration',60);}
      if(own(data,'setting'))str(data.setting,'setting',200);
      const group=(o,p)=>{if(keys(o,['label','detail','n'],p)){str(o.label,p+'.label',160);if(own(o,'detail'))str(o.detail,p+'.detail',240);if(own(o,'n'))integer(o.n,p+'.n');}};
      group(data.population,'population');group(data.exposure,'exposure');if(own(data,'comparator'))group(data.comparator,'comparator');
      for(const k of ['exposure','comparator'])if(plain(data[k])&&plain(data.population)&&Number.isInteger(data[k].n)&&Number.isInteger(data.population.n)&&data[k].n>data.population.n)fail(k+'.n','group count cannot exceed population count');
      str(data.outcome,'outcome',240);if(own(data,'followUp'))str(data.followUp,'followUp',160);str(data.conclusion,'conclusion',320);
      if(own(data,'caveats')){if(!Array.isArray(data.caveats)||data.caveats.length>3)fail('caveats','0–3 items');else data.caveats.forEach((c,i)=>str(c,'caveats['+i+']',140));}
      if(!Array.isArray(data.effects)||data.effects.length>6)fail('effects','0–6 rows required (empty only when no quantitative effect is reported)');
      else data.effects.forEach((e,i)=>{const p='effects['+i+']';if(!keys(e,['label','kind','measure','estimate','interval','unit','basis','primary','note'],p))return;
        str(e.label,p+'.label',100);str(e.measure,p+'.measure',24);if(!['ratio','difference','value'].includes(e.kind))fail(p+'.kind','ratio, difference or value required');
        const pos=e.kind==='ratio'?Number.MIN_VALUE:-MAX_NUMBER;num(e.estimate,p+'.estimate',pos);
        if(own(e,'unit'))str(e.unit,p+'.unit',24);if(e.kind==='difference'&&(!own(e,'unit')||['%','ratio'].includes(e.unit)))fail(p+'.unit','difference needs absolute unit such as %p');
        if(e.kind==='ratio'&&own(e,'unit'))fail(p+'.unit','ratio rows take no unit');
        if(own(e,'basis')&&!['adjusted','unadjusted'].includes(e.basis))fail(p+'.basis','adjusted or unadjusted');
        if(own(e,'primary')&&typeof e.primary!=='boolean')fail(p+'.primary','boolean');if(own(e,'note'))str(e.note,p+'.note',100);
        if(own(e,'interval')&&keys(e.interval,['low','high','level'],p+'.interval')){num(e.interval.low,p+'.interval.low',pos);num(e.interval.high,p+'.interval.high',pos);num(e.interval.level,p+'.interval.level',0.01,99.99);if(e.interval.low>e.interval.high)fail(p+'.interval','low must not exceed high');if(e.estimate<e.interval.low||e.estimate>e.interval.high)fail(p+'.estimate','must be within interval');}
      });
    }
    return {ok:errors.length===0,errors};
  }
  const fmt=n=>String(Object.is(n,-0)?0:n).replace('-', '−');
  const signed=n=>n>0?'+'+fmt(n):fmt(n);
  const coord=n=>Number(n.toFixed(4));
  const line=(x,y1,y2,cls='cv-grid')=>'<line class="'+cls+'" x1="'+coord(x)+'" x2="'+coord(x)+'" y1="'+y1+'" y2="'+y2+'" vector-effect="non-scaling-stroke"/>';
  const svg=(body,label,view='0 0 600 32')=>'<svg class="cv-plot" viewBox="'+view+'" preserveAspectRatio="none" role="img" aria-label="'+esc(label)+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
  const axis=(min,max,zero)=>'<div class="cv-axis" aria-hidden="true"><span>'+esc(fmt(min))+'</span>'+(zero>10&&zero<90?'<span class="cv-axis-zero" style="left:'+coord(zero)+'%">0</span>':'')+'<span>'+esc(fmt(max))+'</span></div>';
  function design(d) {
    const node=(r,cls)=>'<div class="cv-node '+cls+'"><strong>'+esc(r.label)+'</strong>'+(own(r,'n')?'<span class="cv-count">n = '+fmt(r.n)+'</span>':'')+'<p>'+esc(r.detail)+'</p></div>';
    const n=d.arms.length, mid=i=>600*(i+0.5)/n;
    const connectors='<path d="M300 0 V12 H'+coord(mid(0))+' M300 12 H'+coord(mid(n-1))+' '+d.arms.map((_,i)=>'M'+coord(mid(i))+' 12 V28').join(' ')+'"/>';
    return '<div class="cv-design">'+node(d.population,'cv-population')+'<p class="cv-allocation">'+esc(d.allocation)+'</p><svg class="cv-connectors" viewBox="0 0 600 30" preserveAspectRatio="none" aria-hidden="true">'+connectors+'</svg><div class="cv-arms cv-arms-'+n+'">'+d.arms.map(r=>node(r,'cv-arm')).join('')+'</div><div class="cv-follow"><span>'+esc(d.followUp)+'</span><strong>'+esc(d.outcome)+'</strong></div></div>';
  }
  function bars(d) {
    const events=d.type==='event-bars', values=d.rows.map(r=>r.value);
    let min=events?0:Math.min(0,...values), max=events?100:Math.max(0,...values);
    if(min===max){min=0;max=1;} // Explicit all-zero data, with a stable non-degenerate zero baseline.
    const x=v=>600*(v-min)/(max-min), zero=x(0), summary=events?'관찰 사건 비율 · '+d.timeframe:'보고된 값 · '+d.timeframe;
    const unit=events?'%':d.unit;
    const rows=d.rows.map((r,i)=>{
      const from=Math.min(zero,x(r.value)),width=Math.abs(x(r.value)-zero);
      let grid='';for(let tick=0;tick<=4;tick++)grid+=line(150*tick,0,32);
      const label=r.label+': '+fmt(r.value)+' '+unit+(events?' ('+r.events+'/'+r.denominator+')':'');
      return '<div class="cv-bar-row"><div class="cv-data-line"><strong>'+esc(r.label)+'</strong><span><b>'+esc(fmt(r.value))+'</b> '+esc(unit)+(events?'<small>'+r.events+' / '+r.denominator+'명</small>':'')+'</span></div>'+svg(grid+'<rect class="cv-bar" x="'+coord(from)+'" y="9" width="'+coord(Math.max(width,3))+'" height="14" rx="4"/>'+line(zero,0,32,'cv-zero'),label)+'</div>';
    }).join('');
    return '<p class="cv-measure">'+esc(d.measure)+'<span>'+esc(summary)+'</span></p><div class="cv-bars">'+rows+axis(min,max,zero/6)+'</div><p class="cv-stat-note">'+(events?'막대는 관찰 비율입니다. 분모는 각 결과의 분석 대상이며, 보정 효과값과 다를 수 있습니다.':'공통 축 · 단위: '+esc(unit)+' · 기준선 0')+'</p>';
  }
  function effect(d) {
    const ratio=d.metric==='ratio', reference=ratio?1:0, trans=ratio?Math.log:v=>v;
    let low=Math.min(trans(d.interval.low),trans(reference)),high=Math.max(trans(d.interval.high),trans(reference));
    const span=high-low||1, padding=span*0.12;low-=padding;high+=padding;
    const x=v=>20+560*(trans(v)-low)/(high-low), ref=x(reference), a=x(d.interval.low), b=x(d.interval.high), point=x(d.estimate);
    const value=ratio?fmt:signed, unit=ratio?'':d.unit;
    const basis=d.basis==='adjusted'?'보정':'비보정';
    const label=basis+' '+d.measure+': '+value(d.estimate)+' '+unit+', '+d.interval.level+'% CI '+value(d.interval.low)+' ~ '+value(d.interval.high)+', 기준값 '+reference;
    const plot=line(ref,4,62,'cv-null')+'<line class="cv-interval" x1="'+coord(a)+'" x2="'+coord(b)+'" y1="33" y2="33" vector-effect="non-scaling-stroke"/>'+line(a,24,42,'cv-cap')+line(b,24,42,'cv-cap')+'<circle class="cv-point" cx="'+coord(point)+'" cy="33" r="6" vector-effect="non-scaling-stroke"/>';
    const ticks=[{v:d.interval.low,x:a},{v:reference,x:ref},{v:d.interval.high,x:b}].sort((a,b)=>a.x-b.x).filter((t,i,arr)=>!i||Math.abs(t.x-arr[i-1].x)>42);
    return '<p class="cv-measure">'+esc(basis+' '+d.measure)+'<span>'+esc(d.comparison)+'</span></p><div class="cv-effect-value">'+esc(value(d.estimate))+' <span>'+esc(unit)+'</span></div><p class="cv-ci-detail">'+d.interval.level+'% CI '+esc(value(d.interval.low))+' ~ '+esc(value(d.interval.high))+' '+esc(unit)+(own(d,'pValue')?' · P = '+fmt(d.pValue):'')+'</p><div class="cv-effect-plot">'+svg(plot,label,'0 0 600 66')+'<div class="cv-effect-ticks" aria-hidden="true">'+ticks.map(t=>'<span style="left:'+coord(t.x/6)+'%">'+esc(value(t.v))+'</span>').join('')+'</div></div>'+(own(d,'lowerLabel')?'<div class="cv-directions"><span>← '+esc(d.lowerLabel)+'</span><span>'+esc(d.upperLabel)+' →</span></div>':'')+'<p class="cv-stat-note">기준값 '+reference+' ('+(ratio?'비율 1, 로그 축':'차이 없음')+'). 신뢰구간이 기준값을 포함해도 동등성을 입증한 것은 아닙니다.</p>';
  }
  function glance(d) {
    const trial=TRIALS.includes(d.design.kind), tone=trial?'trial':['meta-analysis','systematic-review','narrative-review'].includes(d.design.kind)?'review':'obs';
    const chip=t=>'<span class="cv-pg-chip">'+esc(t)+'</span>';
    const n=r=>own(r,'n')?'<span class="cv-pg-n">n = '+esc(Number(r.n).toLocaleString('en-US'))+'</span>':'';
    const cell=(letter,name,r)=>'<div class="cv-pg-cell"><dt><b>'+letter+'</b>'+esc(name)+'</dt><dd><strong>'+esc(r.label)+'</strong>'+n(r)+(own(r,'detail')?'<span>'+esc(r.detail)+'</span>':'')+'</dd></div>';
    const iName=d.design.kind==='diagnostic'?'검사·지표':trial?'중재':'노출·요인';
    let html='<div class="cv-pg cv-pg-'+tone+'"><div class="cv-pg-tags"><span class="cv-pg-badge">'+esc(DESIGNS[d.design.kind])+'</span>'+chip(d.design.label)+(own(d.population,'n')?chip('n = '+Number(d.population.n).toLocaleString('en-US')):'')+(own(d,'followUp')?chip('추적 '+d.followUp):'')+(own(d.design,'registration')?chip(d.design.registration):'')+'</div>';
    if(own(d,'setting'))html+='<p class="cv-pg-setting">'+esc(d.setting)+'</p>';
    html+='<dl class="cv-pg-pico">'+cell('P','대상',d.population)+cell(d.design.kind==='diagnostic'?'I':trial?'I':'E',iName,d.exposure)+(own(d,'comparator')?cell('C','비교',d.comparator):'')+'<div class="cv-pg-cell"><dt><b>O</b>결과</dt><dd><strong>'+esc(d.outcome)+'</strong></dd></div></dl>';
    // Shared log axis for all ratio rows; shared linear axis per difference unit. Value rows are printed without a plot.
    const doms={};const add=(key,vals)=>{const v=vals.filter(Number.isFinite);doms[key]=doms[key]?[Math.min(doms[key][0],...v),Math.max(doms[key][1],...v)]:[Math.min(...v),Math.max(...v)];};
    d.effects.forEach(e=>{if(e.kind==='value')return;const ratio=e.kind==='ratio',t=ratio?Math.log:v=>v,key=ratio?'ratio':'diff:'+e.unit;add(key,[t(e.estimate),t(ratio?1:0)].concat(e.interval?[t(e.interval.low),t(e.interval.high)]:[]));});
    const dec=v=>(String(v).split('.')[1]||'').length;
    // Print estimate and CI at the same precision (1.3 with CI 1.04–1.63 is shown as 1.30).
    const val=(e,v)=>{const dp=Math.min(4,Math.max(dec(e.estimate),...(e.interval?[dec(e.interval.low),dec(e.interval.high)]:[])));const t=Number(v).toFixed(dp),n=Number(t);return (e.kind==='difference'&&n>0?'+':'')+String(Object.is(n,-0)||n===0?t.replace('-',''):t).replace('-','−');};
    const rows=d.effects.map(e=>{
      const ci=e.interval?' ('+e.interval.level+'% CI '+val(e,e.interval.low)+' ~ '+val(e,e.interval.high)+')':'';
      const unit=own(e,'unit')?' '+e.unit:'';
      const txt=e.measure+' '+val(e,e.estimate)+unit+ci;
      let plot='';
      if(e.kind!=='value'){
        const ratio=e.kind==='ratio',t=ratio?Math.log:v=>v,key=ratio?'ratio':'diff:'+e.unit;let [lo,hi]=doms[key];const pad=(hi-lo||1)*0.1;lo-=pad;hi+=pad;
        const x=v=>10+580*(t(v)-lo)/(hi-lo),ref=x(ratio?1:0),pt=x(e.estimate);
        let body=line(ref,2,26,'cv-null');
        if(e.interval){const a=x(e.interval.low),b=x(e.interval.high);body+='<line class="cv-interval" x1="'+coord(a)+'" x2="'+coord(b)+'" y1="14" y2="14" vector-effect="non-scaling-stroke"/>'+line(a,8,20,'cv-cap')+line(b,8,20,'cv-cap');}
        // Zero-length round-capped strokes stay circular even though the plot stretches horizontally.
        const dot=(cls,w)=>'<line class="'+cls+'" x1="'+coord(pt)+'" x2="'+coord(pt)+'" y1="14" y2="14" stroke-width="'+w+'" stroke-linecap="round" vector-effect="non-scaling-stroke"/>';
        body+=dot('cv-pg-dot',11)+(e.interval?'':dot('cv-pg-dot-hole',6));
        plot=svg(body,e.label+': '+txt+(ratio?' · 기준값 1':' · 기준값 0'),'0 0 600 28');
      }
      const tags=(e.primary?'<em class="cv-pg-primary">1차</em>':'')+(own(e,'basis')?'<em>'+(e.basis==='adjusted'?'보정':'비보정')+'</em>':'')+(e.kind!=='value'&&!e.interval?'<em>CI 미보고</em>':'');
      return '<div class="cv-pg-effect"><div class="cv-pg-eline"><span class="cv-pg-elabel">'+esc(e.label)+tags+'</span><b>'+esc(txt)+'</b></div>'+plot+(own(e,'note')?'<p class="cv-pg-note">'+esc(e.note)+'</p>':'')+'</div>';
    }).join('');
    const hasRatio=d.effects.some(e=>e.kind==='ratio'),hasDiff=d.effects.some(e=>e.kind==='difference');
    html+='<div class="cv-pg-effects"><p class="cv-pg-h">핵심 수치</p>'+(d.effects.length?rows:'<p class="cv-pg-note">이 요약에 수록된 정량 효과 수치가 없습니다. 수치는 원문에서 확인하세요.</p>')+((hasRatio||hasDiff)?'<p class="cv-stat-note">점선 = 기준값('+(hasRatio?'비율 1, 같은 로그 축':'')+(hasRatio&&hasDiff?' · ':'')+(hasDiff?'차이 0, 단위별 같은 축':'')+'). 속이 빈 점은 신뢰구간이 보고되지 않은 값입니다.</p>':'')+'</div>';
    html+='<div class="cv-pg-bottom"><p class="cv-pg-h">저자 결론</p><p>'+esc(d.conclusion)+'</p></div>';
    if(own(d,'caveats')&&d.caveats.length)html+='<ul class="cv-pg-caveats">'+d.caveats.map(c=>'<li>'+esc(c)+'</li>').join('')+'</ul>';
    return html+'</div>';
  }
  function figures(d) {
    const n=d.items.length;
    return '<p class="cv-measure"><span>'+esc(d.timeframe)+'</span></p><div class="cv-kf cv-kf-'+(n>4?3:n)+'">'+d.items.map(r=>'<div class="cv-kf-item'+(own(r,'tone')?' cv-kf-'+r.tone:'')+'"><span class="cv-kf-label">'+esc(r.label)+'</span><b class="cv-kf-value">'+(r.tone==='up'?'<i class="cv-kf-arrow" aria-label="상승">▲</i>':r.tone==='down'?'<i class="cv-kf-arrow" aria-label="하락">▼</i>':'')+esc(r.value)+'</b>'+(own(r,'note')?'<span class="cv-kf-note">'+esc(r.note)+'</span>':'')+'</div>').join('')+'</div>';
  }
  function timeline(d) {
    return '<ol class="cv-tl">'+d.steps.map(r=>'<li class="cv-tl-step'+(own(r,'state')?' cv-tl-'+r.state:'')+'"><span class="cv-tl-when">'+esc(r.when)+'</span><div class="cv-tl-body"><strong>'+(r.state==='today'?'<em class="cv-tl-pill">오늘</em>':'')+esc(r.label)+'</strong>'+(own(r,'detail')?'<p>'+esc(r.detail)+'</p>':'')+'</div></li>').join('')+'</ol>';
  }
  // ---- One-picture figures ----
  const nfmt=n=>Number(n).toLocaleString('en-US');
  const chev='<svg class="cv1-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l5 5-5 5"/></svg>';
  const down='<svg class="cv1-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>';
  const brs=a=>a.map(esc).join('<br>');
  const steps1=a=>'<ol class="cv1-steps">'+a.map(r=>'<li class="'+(r.state==='done'?'is-done':r.state==='today'?'is-today':'')+'"><i aria-hidden="true"></i><b>'+esc(r.when)+'</b><span>'+esc(r.label)+'</span></li>').join('')+'</ol>';
  const pctRow=(r,cls,max)=>'<div class="cv1-bar '+cls+'"><div class="cv1-bar-line"><span>'+esc(r.label)+(own(r,'events')?'<small>'+nfmt(r.events)+'/'+nfmt(r.denominator)+'</small>':'')+(own(r,'note')?'<small>'+esc(r.note)+'</small>':'')+'</span><b>'+esc(r.text)+'</b></div><div class="cv1-track" role="img" aria-label="'+esc(r.label+' '+r.text)+'"><i style="width:'+coord(Math.max(2,100*r.value/max))+'%"></i></div></div>';
  // Rough printed width in Korean-character units, used only to choose between two layouts.
  const units=t=>[...String(t)].reduce((s,c)=>s+(/[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3\u3400-\u9FFF]/.test(c)?1:/[ ·,.:;'"()\-–~\/]/.test(c)?0.3:0.56),0);
  function brief(d) {
    // Short lines sit beside the figure tile; longer ones keep the stacked layout so nothing wraps mid-phrase.
    const side=d.items.some(r=>own(r,'figure'))&&d.items.every(r=>r.lines.every(t=>units(t)<=14.5)&&units(r.label)<=11.5&&(!own(r,'figure')||(units(r.figure.value)<=7.5&&units(r.figure.label)<=8.5)));
    let h='<ol class="cv1-items'+(side?' is-side':'')+'">'+d.items.map((r,i)=>'<li'+(own(r,'figure')?'':' class="no-fig"')+'><span class="cv1-no" aria-hidden="true">'+(i+1)+'</span><strong>'+esc(r.label)+'</strong>'+(own(r,'figure')?'<span class="cv1-fig'+(units(r.figure.value)>5.6?' is-sm':'')+'"><b>'+esc(r.figure.value)+'</b><small>'+esc(r.figure.label)+'</small></span>':'')+'<div class="cv1-lines">'+brs(r.lines)+'</div></li>').join('')+'</ol>';
    if(own(d,'shift')){const half=k=>'<div class="cv1-half cv1-'+k+'"><div class="cv1-track" role="img" aria-label="'+esc(d.shift[k].label+' '+fmt(d.shift[k].value)+'%')+'"><i style="width:'+coord(Math.max(2,d.shift[k].value))+'%"></i></div><span>'+esc(d.shift[k].label)+' <b>'+esc(fmt(d.shift[k].value))+'%</b></span></div>';h+='<div class="cv1-panel"><div class="cv1-h">'+esc(d.shift.label)+'</div><div class="cv1-shift">'+half('before')+chev+half('after')+'</div></div>';}
    if(own(d,'steps'))h+='<div class="cv1-h">언제부터</div>'+steps1(d.steps);
    return h;
  }
  function beforeAfter(d) {
    let h='<div class="cv1-h">전 → 후</div><ul class="cv1-changes">'+d.changes.map(r=>'<li><span class="cv1-clabel">'+esc(r.label)+'</span><span class="cv1-cvals"><s>'+esc(r.before)+'</s>'+chev+'<b>'+esc(r.after)+'</b></span>'+(own(r,'delta')?'<em>'+esc(r.delta)+'</em>':'')+'</li>').join('')+'</ul>';
    if(own(d,'rates')){const max=Math.max(...d.rates.rows.map(r=>r.value))||1,inline=d.rates.rows.every(r=>units(r.label)<=9&&(!own(r,'note')||units(r.note)<=10.5));
      h+='<div class="cv1-panel"><div class="cv1-h">'+esc(d.rates.label)+'</div>'+(inline?'<div class="cv1-rates">'+d.rates.rows.map(r=>{const text='+'+fmt(r.value)+d.rates.unit;return '<div class="cv1-rate"><span>'+esc(r.label)+(own(r,'note')?'<small>'+esc(r.note)+'</small>':'')+'</span><div class="cv1-track" role="img" aria-label="'+esc(r.label+' '+text)+'"><i style="width:'+coord(Math.max(4,100*r.value/max))+'%"></i></div><b>'+esc(text)+'</b></div>';}).join('')+'</div>':d.rates.rows.map(r=>pctRow(Object.assign({},r,{text:'+'+fmt(r.value)+d.rates.unit}),'is-main',max)).join(''))+'</div>';}
    if(own(d,'notes')&&d.notes.length)h+='<ul class="cv1-notes">'+d.notes.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
    return h;
  }
  function flow(d) {
    let h='<div class="cv1-h">1 · '+esc(d.checks.label)+'</div><ul class="cv1-checks">'+d.checks.items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
    h+='<div class="cv1-h">2 · 갈림길</div><div class="cv1-branches cv1-b'+d.branches.length+'">'+d.branches.map(r=>'<div class="cv1-branch"><div class="cv1-cond"><strong>'+esc(r.label)+'</strong><span>'+esc(r.condition)+'</span></div>'+down+'<div class="cv1-cut"><span>'+esc(r.metric)+'</span><b>'+esc(r.cut)+'</b><span>'+esc(r.result)+'</span></div></div>').join('')+'</div>';
    h+='<div class="cv1-else"><strong>3 · '+esc(d.otherwise.label)+'</strong>'+chev+'<span>'+esc(d.otherwise.action)+'</span></div>';
    if(own(d,'results')||own(d,'highlight')){h+='<div class="cv1-panel">';
      if(own(d,'results')){const max=Math.max(...d.results.rows.map(r=>r.value))*1.6||1;const rdp=Math.max(...d.results.rows.map(r=>(String(r.value).split('.')[1]||'').length));const top=Math.min(100,max),inline=d.results.rows.every(r=>units(r.label)<=9);
        h+='<div class="cv1-h">결과 · '+esc(d.results.measure)+'</div>'+(inline?'<div class="cv1-rates">'+d.results.rows.map((r,i)=>{const text=Number(r.value).toFixed(rdp)+'%';return '<div class="cv1-rate '+(i?'is-ref':'is-main')+'"><span>'+esc(r.label)+(own(r,'events')?'<small>'+nfmt(r.events)+'/'+nfmt(r.denominator)+'</small>':'')+'</span><div class="cv1-track" role="img" aria-label="'+esc(r.label+' '+text)+'"><i style="width:'+coord(Math.max(4,100*r.value/top))+'%"></i></div><b>'+esc(text)+'</b></div>';}).join('')+'</div>':d.results.rows.map((r,i)=>pctRow(Object.assign({},r,{text:Number(r.value).toFixed(rdp)+'%'}),i?'is-ref':'is-main',top)).join(''));}
      if(own(d,'highlight'))h+='<div class="cv1-hl"><span>'+esc(d.highlight.label)+'</span><b>'+esc(d.highlight.value)+'</b></div>';
      h+='</div>';}
    if(own(d,'conclusion'))h+='<div class="cv1-concl"><small>한 줄 결론</small><strong>'+brs(d.conclusion)+'</strong></div>';
    return h;
  }
  function trial(d) {
    let h='<div class="cv1-kicker">'+esc(d.kicker)+'</div><div class="cv1-q">'+esc(d.question)+'</div>';
    h+='<div class="cv1-pop">'+(own(d.population,'n')?'<b>'+nfmt(d.population.n)+'명</b>':'')+'<div><strong>'+brs(d.population.lines)+'</strong>'+(own(d.population,'detail')?'<span>'+esc(d.population.detail)+'</span>':'')+'</div></div><div class="cv1-down">'+down+'</div>';
    const adp=Math.max(...d.arms.map(r=>(String(r.value).split('.')[1]||'').length)),av=n=>Number(n).toFixed(adp);
    h+='<div class="cv1-arms">'+d.arms.map((r,i)=>'<div class="cv1-arm '+(i?'is-ref':'is-main')+'"><strong>'+esc(r.label)+'</strong><span>'+[own(r,'detail')?esc(r.detail):'',own(r,'n')?nfmt(r.n)+'명':''].filter(Boolean).join(' · ')+'</span><b>'+esc(av(r.value))+'%</b><span>'+esc(d.outcome)+(own(r,'events')?' <em>'+nfmt(r.events)+'/'+nfmt(r.denominator)+'</em>':'')+'</span></div>').join('<span class="cv1-vs" aria-hidden="true">vs</span>')+'</div>';
    if(own(d,'effect')){const e=d.effect,ratio=e.kind==='ratio',t=ratio?Math.log:v=>v,ref=t(ratio?1:0);
      const m=Math.max(Math.abs(t(e.interval.low)-ref),Math.abs(t(e.interval.high)-ref),1e-9)*1.35,x=v=>coord(100*(t(v)-(ref-m))/(2*m));
      const dp=Math.max(...[e.estimate,e.interval.low,e.interval.high].map(v=>(String(v).split('.')[1]||'').length)),v=n=>(!ratio&&n>0?'+':'')+Number(n).toFixed(dp).replace('-','−'),unit=own(e,'unit')?(e.unit.charAt(0)==='%'?'':' ')+e.unit:'';
      h+='<div class="cv1-effect"><div class="cv1-eline"><span>'+esc(e.label)+'</span><b>'+esc(v(e.estimate)+unit)+' <small>('+esc(v(e.interval.low))+'–'+esc(v(e.interval.high))+')</small></b></div><div class="cv1-forest" role="img" aria-label="'+esc(e.label+' '+v(e.estimate)+unit+', '+e.interval.level+'% 신뢰구간 '+v(e.interval.low)+'~'+v(e.interval.high)+', 기준값 '+(ratio?1:0))+'"><i class="cv1-f-axis"></i><i class="cv1-f-ci" style="left:'+x(e.interval.low)+'%;width:'+coord(x(e.interval.high)-x(e.interval.low))+'%"></i><i class="cv1-f-ref"></i><i class="cv1-f-pt" style="left:'+x(e.estimate)+'%"></i></div><div class="cv1-faxis" aria-hidden="true"><span>'+(own(e,'lowerLabel')?'← '+esc(e.lowerLabel):'')+'</span><b>'+(ratio?'1':'0')+' · 차이 없음</b><span>'+(own(e,'upperLabel')?esc(e.upperLabel)+' →':'')+'</span></div></div>';}
    if(own(d,'secondary'))h+='<div class="cv1-panel"><div class="cv1-h">'+esc(d.secondary.label)+'</div><div class="cv1-sec">'+brs(d.secondary.lines)+'</div></div>';
    return h+'<div class="cv1-concl"><small>한 줄 결론</small><strong>'+brs(d.conclusion)+'</strong></div>';
  }
  function fallback(raw,message='시각자료 형식을 확인할 수 없어 원문 데이터로 표시합니다.') {
    const text=typeof raw==='string'?raw:'';return '<aside class="cv-fallback"><p>'+esc(message)+'</p><pre><code>'+esc(text.slice(0,MAX_BYTES))+(text.length>MAX_BYTES?'\n… (표시 한도 초과)':'')+'</code></pre></aside>';
  }
  function renderJSON(raw) {
    if(typeof raw!=='string'||raw.length>MAX_BYTES||bytes(raw)>MAX_BYTES)return fallback(raw,'시각자료가 크기 한도를 넘어 원문 데이터로 표시합니다.');
    let d;try{d=JSON.parse(raw);}catch{return fallback(raw);}
    const checked=validate(d);if(!checked.ok)return fallback(raw);
    const body=d.type==='research-design'?design(d):d.type==='effect-ci'?effect(d):d.type==='paper-glance'?glance(d):d.type==='key-figures'?figures(d):d.type==='timeline'?timeline(d):d.type==='decision-brief'?brief(d):d.type==='before-after'?beforeAfter(d):d.type==='decision-flow'?flow(d):d.type==='trial-summary'?trial(d):bars(d);
    const nb=t=>esc(t).replace(/-/g,'\u2011');
    const source='<a href="'+esc(d.source.url)+'" target="_blank" rel="noopener noreferrer">'+nb(d.source.label)+'\u00A0↗</a>';
    return '<figure class="content-visual" data-visual-type="'+d.type+'"><figcaption><strong>'+esc(d.title)+'</strong><p>'+esc(d.description)+'</p></figcaption>'+body+'<footer class="cv-source">출처 '+source+'<br>'+esc(d.source.locator)+'<br>확인 기준 '+nb(d.source.asOf)+' · '+((['key-figures','timeline','comparison-bars','decision-brief','before-after'].includes(d.type))?'원문 수치·일정 그대로':'원문 집계값·라벨의 학습용 재구성')+'</footer></figure>';
  }
  const api=Object.freeze({version:1,MAX_BYTES,TYPES:Object.freeze(TYPES),validate,renderJSON,fallback});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else scope.ContentVisuals=api;
})(typeof window!=='undefined'?window:globalThis);
