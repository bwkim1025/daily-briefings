'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const { CATEGORY_ORDER, orderByCategory } = require('../assets/podcast-listen.js');

const DAILY_LABELS = {
  weather: '날씨',
  financial: '경제',
  health: '건강',
  liquor: '리쿼',
  tech: '기술',
  medpolicy: '의료',
  realestate: '부동산',
  sports: '스포츠',
  parenting: '육아',
};

function configKeys() {
  const source = fs.readFileSync(path.join(root, 'assets/briefings.js'), 'utf8');
  const start = source.indexOf('const config={');
  const end = source.indexOf('\n  };', start);
  const literal = source.slice(start + 'const config='.length, end + '\n  };'.length - 1);
  return Object.keys(vm.runInNewContext('(' + literal + ')'));
}

test('listen order uses the same category source as briefings.js config', () => {
  assert.deepEqual(CATEGORY_ORDER, configKeys());
  const source = fs.readFileSync(path.join(root, 'assets/podcast-listen.js'), 'utf8');
  assert.match(source, /return orderByCategory\(out, \(g\) => g\.key, \(g\) => g\.start\)/);
  assert.match(source, /orderByCategory\(clips\.filter\(\(c\) => c\.kind === 'group' && c\.audio\), \(g\) => g\.group \|\| g\.key\)/);
});

test('today\'s episode chips follow category order even when the audio groups arrive shuffled', () => {
  const shuffled = [
    { key: 'sports', start: 10, label: '스포츠' },
    { key: 'parenting', start: 40, label: '육아' },
    { key: 'weather', start: 90, label: '날씨' },
    { key: 'tech', start: 20, label: '기술' },
    { key: 'quiz', start: 1, label: '공부' },
    { key: 'notes', start: 5, label: '메모' },
  ];
  const ordered = orderByCategory(shuffled, (g) => g.key, (g) => g.start);
  assert.deepEqual(ordered.map((g) => g.key), ['weather', 'tech', 'sports', 'parenting', 'quiz', 'notes']);
  const clips = orderByCategory([
    { key: 'all-sports', group: 'sports', kind: 'group', audio: 's.mp3' },
    { key: 'all-weather', group: 'weather', kind: 'group', audio: 'w.mp3' },
  ], (g) => g.group || g.key);
  assert.deepEqual(clips.map((g) => g.key), ['all-weather', 'all-sports']);
});

test('the edition guide describes the same audio chapter order', () => {
  const doc = fs.readFileSync(path.join(root, 'docs/DAILY-EDITION.md'), 'utf8');
  const daily = CATEGORY_ORDER.filter((key) => Object.hasOwn(DAILY_LABELS, key)).map((key) => DAILY_LABELS[key]);
  assert.match(doc, /음원 장 순서\(오늘 회차 듣기와 같다\): /);
  assert.match(doc, new RegExp(daily.join(' → ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(doc, /assets\/briefings\.js/);
  assert.match(doc, /tests\/category-order\.test\.cjs/);
  assert.match(doc, /## 오후판[\s\S]*담당은 Claude/);
  assert.match(doc, /삭제: <내용>/);
  assert.match(doc, /삭제: 없음/);
});
