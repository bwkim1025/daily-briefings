const test=require('node:test'),assert=require('node:assert/strict');
const {selection,closet,forecast,evidence,figures,issueWeather}=require('../assets/morning.js');
const visual=require('../assets/content-visuals.js');
const date='2026-12-20';
const wx={date,temp:7,feels:5,sky:'비',pop:70};
const bag={schema:'morning-closet/1',asOf:date,items:['outer','top','knit','pants','shoes'].map((kind,i)=>({id:'demo'+i,label:'겨울 '+kind,kind,color:'남색',material:'울',season:'겨울',owned:true}))};
test('approved items only, duplicates, ambiguous status and sold examples excluded',()=>{
 const a=bag.items[0],items=[...bag.items,{...a,id:'ou02'},{...a,id:'z',label:'오피서 코트'},{...a,id:'ret',returned:true},{...a,id:'lost',owned:undefined},{...a,id:'xx',status:'sold'},{...a,id:'dup'},{...a,id:'DUP'}];
 assert.deepEqual(closet({...bag,items},date).items.map(o=>o.id),bag.items.map(o=>o.id.toUpperCase()));
 assert.throws(()=>closet({...bag,asOf:'2026-02-31'},date));
 assert.throws(()=>closet({...bag,asOf:'2026-12-21'},date));
});
test('cold and rain select a complete set without suede, skip old wardrobes or mismatched weather',()=>{
 const kept=selection({...bag,items:bag.items.concat({...bag.items[4],id:'S2',material:'스웨이드'})},wx,date);
 assert.equal(kept.picks.length,5);assert(!kept.picks.find(x=>x.id==='S2'));
 assert.equal(selection({...bag,asOf:'2026-12-18'},wx,date).picks,undefined);
 assert.equal(selection(bag,{...wx,date:'2026-12-19'},date).picks,undefined);
 assert.equal(selection({...bag,items:bag.items.slice(1)},wx,date).picks,undefined);
 assert.equal(selection(bag,null,date).picks,undefined);
});
test('reject stale/absent forecasts and sample weather including mixed dates',()=>{
 const raw={utc_offset_seconds:32400,current_units:{temperature_2m:'°C',apparent_temperature:'°C'},daily_units:{precipitation_probability_max:'%'},daily:{time:[date],precipitation_probability_max:[0]},current:{time:date+'T08:00',temperature_2m:4,apparent_temperature:0,weather_code:1}};
 const now=Date.parse(date+'T08:10:00+09:00');
 assert.equal(forecast(raw,date,now).feels,0);
 assert.equal(forecast(raw,date,now+3*3600000),null);
 assert.equal(forecast(raw,date,now-3600000),null);
 assert.equal(forecast({...raw,current_units:{}},date,now),null);
 assert.equal(forecast(raw,'2026-12-21',now),null);
 const w={location:'부산',asOf:date+'T06:00:00+09:00',now:{temp:5,feels:1},today:{pop:0}};
 assert.equal(issueWeather(w,date).pop,0);assert.equal(issueWeather({...w,sample:true},date),null);
 assert.equal(issueWeather(w,'2026-12-19'),null);
});
test('structured, attributed figures only, strict source validation and HTML escaping',()=>{
 const block=data=>'\x60\x60\x60visual\n'+JSON.stringify(data)+'\n\x60\x60\x60';
 const v={version:1,type:'key-figures',title:'테스트 자료',description:'모의 자료입니다.',topic:'예시',source:{label:'예시 출처',url:'https://example.org/report',asOf:date,locator:'1페이지'},timeframe:'12월',items:[{label:'지수',value:'100',note:'−1.2%',tone:'down'},{label:'표본',value:'50명',note:'전월 동일',tone:'neutral'}]};
 const a=evidence(block(v),visual);assert.ok(a,JSON.stringify(visual.validate(v)));assert.match(figures(a),/−1.2%/);assert.match(figures(a),/example\.org\/report/);
 assert.equal(evidence(block({...v,source:{...v.source,url:'javascript:alert(0)'}}),visual),null);
 assert.equal(evidence('no facts',visual),null);
 assert.doesNotMatch(figures({...a,caption:'<script>'}),/<script>/);
});
