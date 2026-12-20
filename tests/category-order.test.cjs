'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const ORDER = ['weather', 'financial', 'health', 'liquor', 'tech', 'medpolicy', 'realestate', 'sports', 'parenting', 'fashion', 'international', 'medical'];
const LISTED_ORDER = ORDER.filter(key => !['medical', 'international', 'fashion'].includes(key));
const STORY_ORDER = LISTED_ORDER.filter(key => key !== 'weather');

const VALUES = {
  financial: {name:'파이낸셜 브리핑', short:'파이낸셜', en:'Financial', subtitle:'시장과 숫자, 그 뒤에 있는 맥락. 해외 거시·증시도 여기서.', icon:'chart', art:'fin'},
  tech: {name:'테크·AI 브리핑', short:'테크·AI', en:'Tech · AI', subtitle:'꼭 알아야 할 기술과 AI 소식.', icon:'chart', art:'tech'},
  health: {name:'헬스 브리핑', short:'헬스', en:'Health', subtitle:'일상에 닿는 건강 연구와 생활의 발견.', icon:'heart', art:'health'},
  realestate: {name:'부동산·이사 브리핑', short:'부동산', en:'Real estate', subtitle:'부산·김해·양산 집값과 남천 분양·입주 소식.', icon:'chart', art:'home'},
  weather: {name:'웨더 · 부산', short:'웨더', en:'Weather', subtitle:'부산의 기온·비·바람·미세먼지와 오늘 코디.', icon:'chart', art:'weather'},
  international: {name:'인터내셔널 브리핑', short:'인터내셔널', en:'International', subtitle:'세계를 읽는 네 개의 시선.', icon:'globe', art:'globe', hidden:true},
  fashion: {name:'패션 브리핑', short:'패션', en:'Fashion', subtitle:'코디는 웨더에서 봅니다.', icon:'chart', art:'fashion', hidden:true},
  medpolicy: {name:'의료 정책 브리핑', short:'의료', en:'Medical policy', subtitle:'수가·급여·적정성 평가, 병원 진료에 닿는 제도.', icon:'cross', art:'med'},
  liquor: {name:'리쿼 브리핑', short:'리쿼', en:'Liquor', subtitle:'와인·위스키·사케 신상과 평론가 점수, 하루 지식 하나.', icon:'chart', art:'liquor'},
  sports: {name:'스포츠 브리핑', short:'스포츠', en:'Sports', subtitle:'삼성·다저스·양키스, 손흥민·메시, NBA 관심 팀.', icon:'chart', art:'sport'},
  parenting: {name:'육아·교육 브리핑', short:'육아', en:'Parenting', subtitle:'초등 입학 준비와 영유아·아동 정책.', icon:'chart', art:'family'},
  medical: {name:'메디컬 브리핑', short:'메디컬', en:'Medical', subtitle:'연구의 결과와 한계를 함께 읽습니다.', icon:'cross', art:'', hidden:true},
};

function appSource() {
  return fs.readFileSync(path.join(root, 'assets/briefings.js'), 'utf8');
}

function configFrom(source) {
  const start = source.indexOf('const config={');
  const end = source.indexOf('\n  };', start);
  assert.ok(start >= 0 && end > start, 'config object not found');
  const literal = source.slice(start + 'const config='.length, end + '\n  };'.length - 1);
  return vm.runInNewContext('(' + literal + ')');
}

function between(source, from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start + from.length);
  assert.ok(start >= 0 && end > start, from);
  return source.slice(start, end);
}

test('section cards read the editorial takeaway and never expose chart markup', () => {
  const source = appSource();
  const summary = vm.runInNewContext(between(source, 'const plain=', '// Lead summary') + '\ncardSummary;');
  const figure = '\n\n```visual\n{"items":[{"value":530}]}\n```\n';
  assert.equal(summary('### 제목\n> **오늘** 확인할 수치입니다.\n본문' + figure), '오늘 확인할 수치입니다.');
  assert.equal(summary('### 제목\n' + figure + '지난주보다 1.4% 내렸습니다. 두 번째 문장입니다.'), '지난주보다 1.4% 내렸습니다.');
  assert.equal(summary('### 제목\n```visual\n{"items":'), '');
  assert.equal(summary('### 제목\n#### 출처\n- [원문](https://example.org)'), '');
  assert.match(source, /excerpt=parts\[1\]\|\|cardSummary\(data.story\)/);
});

test('config keys follow the reading order and medical stays hidden', () => {
  const config = JSON.parse(JSON.stringify(configFrom(appSource())));
  assert.deepEqual(Object.keys(config), ORDER);
  assert.deepEqual(config, VALUES);
  assert.equal(config.medical.hidden, true);
  for (const key of LISTED_ORDER) assert.equal(Object.hasOwn(config[key], 'hidden'), false);
});

test('home cards follow the listed order, with weather first', () => {
  const source = appSource();
  const config = configFrom(source);
  const LISTED = Object.keys(config).filter(key => !config[key].hidden);
  const STORIES = LISTED.filter(key => key !== 'weather');
  const line = source.split('\n').find(item => item.includes('const homeCards='));
  assert.ok(line, 'homeCards not found');
  const cards = vm.runInNewContext(line.trim() + '\nhomeCards()', {LISTED, STORIES});
  assert.deepEqual(cards, LISTED_ORDER);
  assert.equal(cards[0], 'weather');
  assert.deepEqual(STORIES, STORY_ORDER);
  assert.deepEqual(LISTED, LISTED_ORDER);
});

test('rounds follows LISTED, starts with 전체, and shows weather on mobile too (v5 5×2 grid)', () => {
  const rounds = between(appSource(), 'function rounds()', 'function tabbar()');
  assert.match(rounds, /\+LISTED\.map\(key=>/);
  assert.doesNotMatch(rounds, /STORIES\.concat|LISTED\.includes\('weather'\)/);
  assert.doesNotMatch(rounds, /pc-only/);
  assert.match(rounds, /<span class="lbl">전체<\/span>/);
});

test('nav, sheet, flow, and schedule follow config order', () => {
  const source = appSource();
  assert.match(between(source, 'function navigation()', 'function rounds()'), /LISTED\.map\(key=>/);
  assert.match(between(source, 'function sheetLinks()', 'function refreshNav()'), /LISTED\.map\(key=>/);
  assert.match(between(source, 'function flow(', 'function balance('), /STORIES\.map\(cat=>/);
  assert.match(between(source, 'function schedules(', 'function syncHomeDates('), /STORIES\.map\(cat=>/);
  assert.match(source, /let LISTED=Object\.keys\(config\)\.filter\(key=>!config\[key\]\.hidden\), STORIES=LISTED\.filter\(key=>key!=='weather'\);/);
  assert.match(source, /LISTED=Object\.keys\(config\)\.filter\(key=>!config\[key\]\.hidden&&!PENDING\.has\(key\)\);STORIES=LISTED\.filter\(key=>key!=='weather'\);/);
});

test('the home meta description lists categories in the same order', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /content="땡이네 뉴스 — 웨더·파이낸셜·헬스·리쿼·테크·의료 정책·부동산·스포츠·육아 브리핑\./);
});

test('briefings.js cache query and the service worker cache version moved forward', () => {
  const files = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === 'tests') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(html|js|cjs|yml|json|md)$/.test(entry.name)) files.push(full);
    }
  };
  walk(root);
  const hits = [];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    const versions = text.match(/briefings\.js\?v=\d+/g);
    if (versions) hits.push(path.relative(root, file) + '\n' + versions.join(','));
    assert.equal(text.includes('briefings.js?v=34'), false, path.relative(root, file));
  }
  assert.ok(hits.length >= 10, 'expected a briefings.js query in the shells and sw.js');
  for (const cat of ['home', ...LISTED_ORDER]) {
    const file = cat === 'home' ? 'index.html' : cat + '/index.html';
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    for (const asset of ['briefings.js?v=44', 'edition.css?v=2', 'sections.css?v=1',
                         'edition.js?v=3', 'podcast-listen.js?v=27', 'reading.js?v=4']) {
      assert.ok(html.includes('assets/' + asset + '"'), file + ' missing ' + asset);
    }
    assert.ok(html.indexOf('edition.css') < html.indexOf('sections.css'));
    assert.ok(html.indexOf('podcast-listen.js') < html.indexOf('edition.js'));
  }
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(sw, /const CACHE_VERSION = CACHE_PREFIX \+ 'v59';/);
  for (const asset of ['morning.js?v=1','briefings.js?v=44','briefings.js?v=40','edition.js?v=3','sections.css?v=1']) {
    assert.equal(sw.split("'assets/" + asset + "'").length - 1, 2, asset);
  }
});
