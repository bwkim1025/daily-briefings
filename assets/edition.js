// The header is a second control surface for the existing date-bound player.
(() => {
  'use strict';
  const q = selector => document.querySelector(selector);
  const home = document.body.dataset.page === 'home';
  const feed = q(home ? '.home-feed' : '#main');
  const bar = q('#datebar');
  const main = q('#main');
  if (!feed || !bar || !main || !q('.topbar .tools') || (!home && !q('.cat-hero'))) return;

  const icon = (d, fill='none') => '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" fill="'+fill+'"><path d="'+d+'"/></svg>';
  const play = icon('M6 4 20 12 6 20Z','currentColor');
  const pause = icon('M6 4H9V20H6ZM15 4H18V20H15Z','currentColor');
  const list = icon('M9 6H21M9 12H21M9 18H21M3 6H4M3 12H4M3 18H4');
  const dateButton = q('#db-open');
  const hero = home ? document.createElement('section') : q('.cat-hero');
  hero.classList.add('morning-cover');
  if (home) {
    hero.setAttribute('aria-label','뉴스 브리핑');
    hero.innerHTML='<h2>오늘의 브리핑</h2>';
    feed.prepend(hero);
  } else {
    document.body.classList.add('section-edition');
    hero.after(q('.cat-rounds'));
  }
  hero.insertAdjacentHTML('beforeend','<div class="morning-actions"><button type="button" id="morning-play" hidden></button><button type="button" id="morning-contents" hidden>'+list+'챕터</button></div>');
  hero.prepend(bar);
  q('#db-prev').innerHTML = icon('M15 5 8 12 15 19');
  q('#db-next').innerHTML = icon('M9 5 16 12 9 19');
  q('.brand img').src = (home?'':'../')+'assets/edition/news.png';

  const button = q('#morning-play'), chapters = q('#morning-contents');
  const heading = hero.querySelector('h2');
  const label = document.createElement('span');
  label.id = 'morning-date';
  dateButton.append(label);

  function updateDate() {
    const date = main.dataset.briefingDate;
    const valid = /^\d{4}-\d\d-\d\d$/.test(date);
    const current = date === window.BriefingCore.kstDate();
    hero.classList.toggle('is-ready', valid);
    const hour = Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'Asia/Seoul'}).format(new Date()));
    if (home) heading.textContent = !valid ? '뉴스 브리핑' : hour >= 15 ? '퇴근길 브리핑' : '출근길 브리핑';
    if (valid) {
      const dt = new Date(date+'T12:00:00+09:00');
      const stamp = new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Seoul'}).format(dt);
      label.textContent = stamp + (home ? ' · 부산' : '') + (current ? '' : ' · 지난 호');
      dateButton.setAttribute('aria-label',date+' 달력 · 지난 호');
    } else label.textContent = '';
    sync();
  }
  function player() {
    const box = q('#podcast-listen');
    if (!box || box.dataset.epKey !== 'news:'+main.dataset.briefingDate) return null;
    return box;
  }
  function sync() {
    const box = player(), audio = box?.querySelector('audio');
    const toc = box?.querySelector('.pl-toc');
    const listening = audio && !audio.paused;
    const missing = q('.podcast-no');
    const valid = !!(audio && q('.pl-top'));
    const error = box?.querySelector('.podcast-no');
    const duration = box?.querySelector('.pl-total')?.textContent.match(/\d+:\d{2}/)?.[0];
    const markup = valid && !error
      ? (listening ? pause+'일시정지' : play+(home||!box?.querySelector('.pl-all')?'브리핑 듣기':'이 분야 듣기')) + (duration ? '<span>'+duration+'</span>' : '')
      : (error || missing) ? '음원 재시도' : '';
    if (button.dataset.view !== markup) {
      button.innerHTML = markup;
      button.dataset.view = markup;
    }
    button.hidden = !markup || !main.dataset.briefingDate;
    chapters.hidden = !toc;
    document.body.classList.toggle('has-cover-player', valid);
  }
  function showPanel(el) {
    if (!el) return;
    el.scrollIntoView({block:'center'});
    el.querySelector('button,summary')?.focus({preventScroll:true});
  }
  button.addEventListener('click', () => {
    const box = player();
    if (!box || box.querySelector('.podcast-no')) {
      const retry=q('.podcast-no button');
      if(retry)retry.click();else showPanel(q('.podcast-no'));
      return;
    }
    q('.pl-top')?.click();
  });
  chapters.addEventListener('click', () => {
    const toc = player()?.querySelector('.pl-toc');
    if (toc) { toc.open=true; toc.querySelector('summary')?.focus({preventScroll:true}); toc.scrollIntoView({block:'start'}); }
  });
  const onMedia = e => { if (e.target.matches('#podcast-listen audio')) sync(); };
  for (const key of ['play','pause','ended','error']) document.addEventListener(key,onMedia,true);
  document.addEventListener('briefing-date-change',updateDate);
  function compactFocus() {
    if (!window.matchMedia('(max-width:760px)').matches) return;
    for (const details of document.querySelectorAll('#news-focus details:not([data-edited])')) {
      details.open = false;
      const note = details.previousElementSibling;
      if (note?.matches('small')) details.append(note);
    }
  }
  const watch = new MutationObserver(changes => {
    if (home && changes.some(m => m.target.id === 'news-focus')) compactFocus();
    if (changes.some(m => m.target === feed || m.target.matches?.('.tools,#podcast-listen'))) sync();
  });
  watch.observe(feed,{childList:true,subtree:true});
  watch.observe(q('.topbar .tools'),{childList:true});
  const search = document.createElement('button');
  search.type = 'button';
  search.className = 'icon-btn morning-search';
  search.setAttribute('aria-label','이 호에서 찾기');
  search.innerHTML = icon('M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 16 22 22');
  q('.topbar .tools').prepend(search);
  const panel = document.createElement('dialog');
  panel.className='morning-dialog';
  panel.setAttribute('aria-label','이 호에서 찾기');
  panel.innerHTML='<form method="dialog"><input type="search" aria-label="기사 또는 분야" placeholder="기사 또는 분야로 검색"><button type="submit" value="close">닫기</button></form><div></div>';
  document.body.append(panel);
  const input = panel.querySelector('input'), results = panel.querySelector('div');
  function draw() {
    results.replaceChildren();
    const query = input.value.trim().toLocaleLowerCase('ko');
    const seen = new Set();
    if (!home) {
      for (const article of main.querySelectorAll('#todays-story,.article')) {
        const title=article.querySelector('h3')?.textContent?.trim();
        if (!title || !article.textContent.toLocaleLowerCase('ko').includes(query)) continue;
        const link=document.createElement('a');
        link.textContent=title;
        link.href='#'+article.id;
        link.addEventListener('click', () => {
          if(article.tagName==='DETAILS') article.open=true;
          panel.close();
        });
        results.append(link);
        seen.add(link.href);
      }
    }
    for (const a of document.querySelectorAll('#news-focus h3 a,.card-headline a,.wx-card a.wx-link,.cat-rounds a[data-cat]:not([aria-current])')) {
      const title = a.textContent.trim() || a.getAttribute('aria-label');
      if (!title || seen.has(a.href) || !title.toLocaleLowerCase('ko').includes(query)) continue;
      const el = document.createElement('a');
      el.href = a.href;
      el.textContent = title;
      results.append(el);
      seen.add(a.href);
    }
    if (!seen.size) results.textContent = '표시된 기사와 분야에서 찾지 못했어요.';
  }
  search.addEventListener('click',()=>{input.value='';draw();panel.showModal();input.focus();});
  input.addEventListener('input',draw);
  document.addEventListener('briefing-date-change',()=>{ if (panel.open) panel.close(); });
  document.body.classList.add('morning-edition');
  if (home) compactFocus();
  updateDate();
})();
