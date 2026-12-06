'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const { countBlocks, infoBasis, shrinkWarning } = require('../scripts/check-edition.cjs');

const prev = `# 2026-12-05

> 정보 기준: 예시.

## TODAYS_STORY
### 제목
첫 단락입니다.

둘째 단락입니다.

| 항목 | 값 |
| --- | --- |
| 가 | 1 |

## ONE_LINER
한 줄.

## AUTHOR
테스트
`;

test('prose paragraphs and markdown tables are counted, and fences are not', () => {
  const counted = countBlocks([
    '# 2026-12-05',
    '',
    '> 정보 기준: 인용만.',
    '',
    '첫 단락입니다.',
    '',
    '- 목록은 단락이 아니다',
    '',
    '| 항목 | 값 |',
    '| --- | --- |',
    '| 가 | 1 |',
    '',
    '```visual',
    '{"a":1}',
    '```',
    '',
    '둘째 단락입니다.',
  ].join('\n'));
  assert.deepEqual(counted, { paragraphs: 2, tables: 1 });
  assert.equal(countBlocks('> 정보 기준: 인용\n\n- 목록\n').paragraphs, 0);
});

test('a shorter edition without 삭제: warns and does not fail the checker', () => {
  const shorter = prev.replace('둘째 단락입니다.\n\n', '');
  const warning = shrinkWarning(prev, shorter);
  assert.match(warning, /단락/);
  assert.match(warning, /삭제:/);
  assert.equal(shrinkWarning(prev, shorter.replace('정보 기준: 예시.', '정보 기준: 예시. 삭제: 둘째 단락')), '');
  assert.equal(shrinkWarning(prev, shorter.replace('정보 기준: 예시.', '정보 기준: 예시. 삭제: 없음')), '');
  assert.equal(infoBasis(shorter).includes('삭제:'), false);
});

test('a dropped table warns, and added prose does not', () => {
  const noTable = prev.replace('| 항목 | 값 |\n| --- | --- |\n| 가 | 1 |\n\n', '');
  assert.match(shrinkWarning(prev, noTable), /표/);
  const longer = prev.replace('첫 단락입니다.', '첫 단락입니다.\n\n보탠 단락입니다.');
  assert.equal(shrinkWarning(prev, longer), '');
  assert.equal(shrinkWarning(null, noTable), '');
});

test('check-edition still exits 0 when a real edition only warns', () => {
  const run = spawnSync(process.execPath, ['scripts/check-edition.cjs', '2026-12-06'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /통과/);
  assert.doesNotMatch(run.stdout, /실패 /);
});
