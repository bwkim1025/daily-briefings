// Run from repository root with node tests/morning.browser.cjs and Playwright + local Chrome.
// Synthetic records only. Verify UI state changes without a weather service or credentials.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const day='2026-12-20', base='https://example.test/daily-briefings/';
const list={schema:'morning-closet/1',asOf:day,items:['outer','knit','top','pants','shoes'].map((kind,i)=>({id:'EX'+i,label:'테스트 '+kind,kind,owned:true,color:'네이비',season:'겨울',material:'울'}))};
const fixture='<main class="home-feed"><div class="morning-cover"></div><nav class="cat-rounds">분야</nav><section id="news-focus" hidden>기사</section><section id="sched" hidden>일정</section></main>';
const wx={utc_offset_seconds:32400,current_units:{temperature_2m:'°C',apparent_temperature:'°C'},daily_units:{precipitation_probability_max:'%'},daily:{time:[day],precipitation_probability_max:[60]},current:{time:day+'T08:00',temperature_2m:6,apparent_temperature:4,weather_code:3}};
async function check(width,b){
  const c=await b.newContext({viewport:{width,height:844},locale:'ko-KR',timezoneId:'Asia/Seoul',serviceWorkers:'block'});
  try{
    const p=await c.newPage(),errors=[],calls=[];
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3500);
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href===base)return r.fulfill({contentType:'text/html;charset=utf-8',body:fixture});
      if(u.hostname==='api.open-meteo.com'){
        calls.push([r.request().method(),u.search]);
        return r.fulfill({json:wx});
      }
      return r.abort();
    });
    await p.clock.setFixedTime(new Date(day+'T08:10:00+09:00'));
    await p.goto(base);
    await p.addStyleTag({path:'assets/edition.css'});
    await p.addScriptTag({path:'assets/briefing-core.js'});
    await p.addScriptTag({path:'assets/morning.js'});
    await p.evaluate(()=>MorningDesk.render(null,null,'',false,'',false));
    await p.locator('#am-weather').filter({hasText:'체감'}).waitFor();
    await p.locator('.am-fit>summary').click();await p.locator('.am-settings summary').click();
    const upload=async data=>p.locator('input[type=file]').setInputFiles({name:'demo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    await upload(list);await p.locator('.am-look svg').waitFor();
    await p.locator('.am-settings summary').click();await p.locator('input[name=h]').fill('180');await p.locator('input[name=w]').fill('80');await p.locator('form button').click();
    await p.locator('.am-settings summary').click();await upload(list);
    await p.locator('.am-look').getByText(/입력 체형/).waitFor();
    await p.evaluate(()=>{document.querySelector('#sched').hidden=false;document.querySelector('#news-focus').hidden=false;MorningDesk.render(null,null,'',true,'2026-12-16',true)});
    assert.equal(await p.locator('.am-look svg').count(),1);
    assert.equal(await p.locator('[data-jump=sched]').innerText(),'12.16 일정');
    await p.locator('[data-jump=sched]').click();assert.equal(await p.evaluate(()=>document.activeElement.id),'sched');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const tab=await c.newPage();await tab.route(base,r=>r.fulfill({contentType:'text/html',body:'ok'}));await tab.goto(base);
    await tab.evaluate(()=>localStorage.removeItem('daily-briefings.morningCloset.v1'));
    await p.bringToFront();await p.locator('.am-look svg').waitFor({state:'detached'});
    await p.locator('#am-weather').filter({hasText:'체감'}).waitFor();
    assert.ok(calls.every(([method,query])=>method==='GET'&&!/EX[0-9]|test|closet/.test(query)));
    const count=calls.length;await p.evaluate(()=>MorningDesk.render(null,null,'2026-12-16',false,'2026-12-16',true));
    assert.equal(calls.length,count);assert.equal(await p.locator('.am-settings input').count(),0);
    assert.deepEqual(errors,[]);console.log('PASS',width);
  }finally{await c.close()}
}
(async()=>{const b=await chromium.launch({headless:true,channel:'chrome'});try{for(const w of [320,390,768,1366,1440])await check(w,b)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
