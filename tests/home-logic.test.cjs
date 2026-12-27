'use strict';

// 2026-12-25 새 화면 틀: 첫 화면·오늘 목차 계산(assets/briefing-home.js)과 셸·서비스워커 목록의 일치.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const H = require('../assets/briefing-home.js');
const C = require('../assets/briefing-core.js');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('story parts: headline, subtitle, body before the first block, and blocks', () => {
  const p = H.storyParts('### 제목 — 부제\n본문 첫 문단.\n\n```visual\n{"type":"key-figures"}\n#### 도표 안 줄은 블록이 아니다\n```\n\n#### Why it matters\n이유.\n#### Source\n- [가](https://a.example/x)\n');
  assert.equal(p.headline, '제목');
  assert.equal(p.sub, '부제');
  assert.match(p.body, /^본문 첫 문단\./);
  assert.match(p.body, /도표 안 줄은 블록이 아니다/);
  assert.deepEqual(p.blocks.map(b => b.title), ['Why it matters', 'Source']);
  assert.deepEqual(H.storyParts(''), { headline: '', sub: '', body: '', blocks: [] });
  const plainStory = H.storyParts('제목 없는 글.\n둘째 줄.');
  assert.equal(plainStory.headline, '');
  assert.equal(plainStory.body, '제목 없는 글.\n둘째 줄.');
});

test('story parts read every published weather and financial issue without losing the headline', () => {
  for (const cat of ['weather', 'financial', 'sports']) {
    const dir = path.join(root, cat, 'briefings');
    for (const name of fs.readdirSync(dir).filter(n => /^\d{4}-\d{2}-\d{2}\.md$/.test(n)).sort().slice(-20)) {
      const data = C.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
      const lead = C.lead(data.story).headline;
      const parts = H.storyParts(data.story);
      if (lead) assert.equal(parts.headline + (parts.sub ? ' — ' + parts.sub : ''), lead, cat + '/' + name);
    }
  }
});

test('weather line comes only from the manuscript headline or the weather block', () => {
  const w = { location: '부산', now: { sky: '비' }, today: { max: 8.2, min: -3.2 } };
  assert.equal(H.wxHeadline('부산 크리스마스 아침 비, 오전 늦게 그치고 오후는 맑음 예보…밤 영하로 떨어지고 내일(26일)은 영하 8.6도 한파', w), '크리스마스 아침 비, 오전 늦게 그치고 오후는 맑음');
  assert.equal(H.wxHeadline('부산 아침 체감 영하 2.7도…오전부터 차차 맑아지지만 젖은 노면·찬 바람 대비', w), '아침 체감 영하 2.7도');
  assert.equal(H.wxHeadline('부산 아침 7도, 낮 12도 — 우산 챙기기', w), '아침 7도, 낮 12도');
  assert.equal(H.wxHeadline('', w), '비, 최저 영하 3도 · 최고 8도');
  assert.equal(H.wxFallbackLine({ now: {}, today: { max: 0.2, min: -0.3 } }), '최저 0도 · 최고 0도');
  assert.equal(H.wxFallbackLine(null), '');
  // 긴 제목은 쉼표 단위로 앞에서부터만 담는다(글자를 중간에서 자르지 않는다).
  const long = H.wxHeadline('부산 하나둘셋넷다섯여섯일곱여덟아홉열, 하나둘셋넷다섯여섯일곱여덟아홉열, 하나둘셋넷다섯여섯일곱여덟아홉열, 끝', w);
  assert.equal(long, '하나둘셋넷다섯여섯일곱여덟아홉열, 하나둘셋넷다섯여섯일곱여덟아홉열');
});

test('source blocks made only of links become a link list; anything else stays prose', () => {
  assert.deepEqual(H.sourceLinks('- [조선비즈 · 환율](https://biz.example.com/a)\n- [CNBC](https://www.cnbc.com/b)\n'), [
    { text: '조선비즈 · 환율', url: 'https://biz.example.com/a', host: 'biz.example.com' },
    { text: 'CNBC', url: 'https://www.cnbc.com/b', host: 'cnbc.com' },
  ]);
  assert.equal(H.sourceLinks('- [가](https://a.example/x) 그리고 설명'), null);
  assert.equal(H.sourceLinks('출처 없음'), null);
  assert.equal(H.sourceLinks(''), null);
  assert.equal(H.sourceLinks('- [위험](javascript:alert(1))'), null);
});

test('today numbers fall back to the first key-figures visual of the manuscript', () => {
  const md = '## TODAYS_STORY\n### 제목\n```visual\n{"type":"timeline","steps":[]}\n```\n```visual\n{"type":"key-figures","items":[{"label":"원·달러","value":"1,335.4원","note":"3.5원 하락","tone":"down"},{"label":"금리","value":"5.032%","tone":"flat"}]}\n```\n';
  assert.deepEqual(H.firstKeyFigures(md), [
    { label: '원·달러', value: '1,335.4원', note: '3.5원 하락', tone: 'down' },
    { label: '금리', value: '5.032%', note: '', tone: '' },
  ]);
  assert.deepEqual(H.firstKeyFigures('```visual\n{깨진\n```\n'), []);
  assert.deepEqual(H.firstKeyFigures(''), []);
});

test('read state is kept per date, survives broken storage, and is pruned', () => {
  assert.deepEqual(H.parseRead('{깨짐'), {});
  assert.deepEqual(H.parseRead('["a"]'), {});
  assert.deepEqual(H.parseRead('{"2026-12-25":["financial|item-0-0",3],"bad":["x"]}'), { '2026-12-25': ['financial|item-0-0'] });
  const state = {};
  assert.equal(H.addRead(state, '2026-12-25', 'financial', 'todays-story'), true);
  assert.equal(H.addRead(state, '2026-12-25', 'financial', 'todays-story'), false);
  assert.equal(H.addRead(state, 'not-a-date', 'financial', 'x'), false);
  assert.equal(H.isRead(state, '2026-12-25', 'financial', 'todays-story'), true);
  assert.equal(H.isRead(state, '2026-12-24', 'financial', 'todays-story'), false); // 날짜별로 따로
  for (let i = 0; i < 80; i++) H.addRead(state, new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), 'tech', 'item-0-0');
  assert.equal(Object.keys(state).length, 45);
  assert.equal(H.isRead(state, '2026-12-25', 'financial', 'todays-story'), true); // 가장 새 날짜는 남는다
  assert.deepEqual(H.parseRead(H.serializeRead(state)), state);
});

test('today contents: unread counts, check when all read, issues of another day go to the back', () => {
  const state = { '2026-12-25': ['financial|todays-story', 'financial|item-0-0', 'health|todays-story'] };
  const items = [
    { key: 'weather', date: '2026-12-25', ids: [], weather: true },
    { key: 'financial', date: '2026-12-25', ids: ['todays-story', 'item-0-0'] },
    { key: 'health', date: '2026-12-25', ids: ['todays-story', 'item-0-0', 'item-1-0'] },
    { key: 'liquor', date: '2026-12-20', ids: ['todays-story'] },
    { key: 'tech', date: '', ids: [] },
    { key: 'sports', date: '2026-12-25', ids: ['todays-story'] },
    { key: 'parenting', unknown: true },
  ];
  const infos = items.map(x => H.contentsInfo(x, '2026-12-25', state));
  assert.deepEqual(infos.map(x => x.state), ['wx', 'done', 'new', 'old', 'none', 'new', 'idle']);
  assert.deepEqual(infos.map(x => x.unread), [0, 0, 2, 1, 0, 1, 0]);
  assert.deepEqual(H.contentsOrder(infos).map(x => x.key), ['weather', 'financial', 'health', 'sports', 'parenting', 'liquor', 'tech']);
  assert.equal(H.isQuiet('돌봄·방과후 — 오늘 새 소식 없음(확인 범위: …)'), true);
  assert.equal(H.isQuiet('부산 분양 소식'), false);
});

test('optional FOR_ME lines are read only when the manuscript has them', () => {
  assert.deepEqual(H.forMeLines('- 날씨: 비는 오전에 **그쳐요**.\n설명 줄\n- 일정：새벽 2시 NBA\n'), [{ tag: '날씨', text: '비는 오전에 그쳐요.' }, { tag: '일정', text: '새벽 2시 NBA' }]);
  assert.deepEqual(H.forMeLines(undefined), []);
});

test('every shell loads the same asset versions that the service worker precaches', () => {
  const sw = read('sw.js');
  const list = name => { const m = sw.match(new RegExp('const ' + name + ' = \\[([^\\]]+)\\]')); assert.ok(m, name); return m[1].split(',').map(s => s.trim().replace(/^'|'$/g, '')); };
  const precache = list('PRECACHE'), required = list('REQUIRED');
  for (const item of required) assert.ok(precache.includes(item), 'REQUIRED entry missing from PRECACHE: ' + item);
  for (const item of precache) { // 목록의 파일은 모두 저장소에 있어야 한다(없는 파일 하나가 새 서비스워커 설치를 막는다)
    const file = item.split('?')[0];
    const target = file === '' || file.endsWith('/') ? path.join(root, file, 'index.html') : path.join(root, file);
    assert.ok(fs.existsSync(target), 'precache target missing: ' + item);
  }
  const shells = ['index.html', 'collab.html', ...fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'index.html'))).map(d => d + '/index.html')];
  assert.ok(shells.length >= 14);
  const wanted = ['assets/briefings.css', 'assets/podcast-listen.css', 'assets/follow.css', 'assets/content-visuals.css', 'assets/reading.css', 'assets/content-visuals.js', 'assets/briefing-core.js', 'assets/briefing-home.js', 'assets/briefings.js', 'assets/podcast-listen.js', 'assets/reading.js', 'assets/follow.js'];
  for (const shell of shells) {
    const html = read(shell);
    for (const asset of wanted) {
      const versioned = precache.find(item => item.startsWith(asset + '?v='));
      assert.ok(versioned, 'not precached: ' + asset);
      const prefix = shell.includes('/') ? '../' : '';
      assert.ok(html.includes('"' + prefix + versioned + '"'), shell + ' must load ' + versioned);
    }
  }
  for (const art of ['weather', 'financial', 'health', 'liquor', 'tech', 'medpolicy', 'realestate', 'sports', 'parenting']) assert.ok(precache.includes('assets/art/' + art + '.webp'));
});

test('the app keeps the old addresses and storage keys, and adds only one namespaced key', () => {
  const app = read('assets/briefings.js');
  // 주소: /, /분야/, ?date=, #항목, collab.html
  assert.match(app, /r\.page==='home'\?'\.\/':r\.page==='collab'\?'collab\.html':r\.page\+'\/'/);
  assert.match(app, /searchParams\.set\('date',r\.date\)/);
  // 저장 키: 예전 키는 이름·모양 그대로
  for (const key of ["'eb-theme'", "'eb-outfit-who'", "'daily-briefings-dates-'", "'daily-briefings-probe-'", "'daily-briefings-article-'"]) assert.ok(app.includes(key), key);
  assert.match(read('assets/reading.js'), /'ddang-text-large'[\s\S]*'ddang-show-scores'/);
  assert.match(read('assets/podcast-listen.js'), /'ddang-podcast-rate'[\s\S]*'ddang-podcast-group-only'[\s\S]*'ddang-pos:'/);
  const keys = new Set([...app.matchAll(/(?:localStorage|storage)\.(?:get|set|getItem|setItem)\('([^']+)'/g)].map(m => m[1]));
  const added = [...keys].filter(k => !['eb-theme', 'daily-briefings-dates-', 'daily-briefings-probe-'].includes(k));
  assert.deepEqual(added, []);
  assert.match(app, /const READ_KEY='daily-briefings-read-v1';/);
});

// ───────── 여러 단 나누기(assignColumns) ─────────
test('assignColumns: 맨 앞 카드들이 맨 윗줄, 가장 긴 단이 가장 짧게', () => {
  const colSums = (h, at, n) => { const s = new Array(n).fill(0); h.forEach((v, i) => { s[at[i]] += v; }); return s; };
  const h = [400, 300, 300, 200, 500, 100];
  const two = H.assignColumns(h, 2);
  assert.equal(two[0], 0); assert.equal(two[1], 1);
  assert.deepEqual(colSums(h, two, 2).sort(), [900, 900]);
  const three = H.assignColumns(h, 3);
  assert.deepEqual(three.slice(0, 3), [0, 1, 2]);
  // 맨 윗줄(400·300·300)을 지키면 500짜리가 어디에 놓여도 800이 가장 짧은 '가장 긴 단'이고, 나머지 두 단은 500·500으로 고르게
  assert.deepEqual(colSums(h, three, 3).sort((a, b) => a - b), [500, 500, 800]);
});
test('assignColumns: 카드가 단 수보다 적거나 없을 때, 이상한 값', () => {
  assert.deepEqual(H.assignColumns([], 3), []);
  assert.deepEqual(H.assignColumns([120], 3), [0]);
  assert.deepEqual(H.assignColumns([100, 900], 3), [0, 1]);
  assert.deepEqual(H.assignColumns([100, 200, 300], 1), [0, 0, 0]);
  assert.deepEqual(H.assignColumns([100, NaN, -5, 'x'], 2).length, 4);
  assert.deepEqual(H.assignColumns([100, 200], 0), [0, 0]);
});
test('assignColumns: topRow=false면 짧은 카드들을 한 단에 쌓고 긴 카드를 옆 단에 둔다(분야 화면)', () => {
  // 짧은 섹션 둘 + 한 줄 + 긴 듣기 칸
  const h = [90, 90, 110, 300];
  assert.deepEqual(H.assignColumns(h, 2, false), [0, 0, 0, 1]);
  assert.equal(H.columnGap(h, H.assignColumns(h, 2, false), 2).gap, 10);
  // 맨 윗줄을 지키면(홈) 이만큼 고르게는 못 놓는다
  assert.ok(H.columnGap(h, H.assignColumns(h, 2), 2).gap > 10);
  // 빈 단은 만들지 않고, 단 번호는 첫 카드 순서대로 왼쪽부터
  const at = H.assignColumns([500, 100, 100, 100, 100], 3, false);
  assert.equal(at[0], 0); assert.deepEqual([...new Set(at)].sort(), [0, 1, 2]);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] <= Math.max(...at.slice(0, i)) + 1);
});
test('columnGap: 단 끝 차이', () => {
  assert.deepEqual(H.columnGap([100, 200, 50], [0, 1, 0], 2), { gap: 50, max: 200 });
  assert.deepEqual(H.columnGap([], [], 2), { gap: 0, max: 0 });
});
test('assignColumns: 카드가 아주 많아도 끝난다(짧은 단부터 채움)', () => {
  const h = Array.from({ length: 40 }, (_, i) => 100 + (i * 37) % 90);
  const at = H.assignColumns(h, 3);
  assert.equal(at.length, 40);
  const s = [0, 0, 0]; h.forEach((v, i) => { s[at[i]] += v; });
  assert.ok(Math.max(...s) - Math.min(...s) < 200, String(s));
});

test('validDate: 모양이 맞아도 달력에 없는 날짜는 날짜가 아니다', () => {
  for (const d of ['2026-12-27', '2027-01-01', '2028-02-29', '2026-12-31']) assert.equal(H.validDate(d), true, d);
  for (const d of ['2026-13-45', '2026-02-30', '2027-02-29', '2026-00-10', '2026-12-32', '2026-1-5', '', null, undefined, '2026-12-27T00:00', 'abcd-ef-gh']) assert.equal(H.validDate(d), false, String(d));
});
