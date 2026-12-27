'use strict';
// 일정 줄 읽기(assets/briefing-core.js schedule)와 섹션 이름. 2026-12-27 재점검에서 추가.
const assert = require('node:assert/strict');
const test = require('node:test');
const C = require('../assets/briefing-core.js');

test('schedule: 표준 줄(HH:MM · 종일 · 메모)', () => {
  const out = C.schedule({ intro: '- 03:00 NBA 포틀랜드–워싱턴 — 종료, 워싱턴 123–113 승\n- 종일 MLB 오프시즌 — 경기 없음\n- 9:05 한 자리 시각' });
  assert.deepEqual(out, [
    { time: '03:00', title: 'NBA 포틀랜드–워싱턴', note: '종료, 워싱턴 123–113 승' },
    { time: '종일', title: 'MLB 오프시즌', note: '경기 없음' },
    { time: '09:05', title: '한 자리 시각', note: '' },
  ]);
});
test('schedule: 예전 원고 줄(오늘 HH:MM, 날짜가 붙은 줄, 시각 없는 줄)이 사라지지 않는다', () => {
  const out = C.schedule({ intro: '- 오늘 09:00 NBA 필라델피아–올랜도(원정)\n- 28일 09:30 NBA 레이커스–샌안토니오\n- 오늘 관심 팀 경기 없음\n목록 표시가 없는 줄\n\n-붙여 쓴 줄' });
  assert.deepEqual(out.map(x => x.time), ['09:00', '', '']);
  assert.deepEqual(out.map(x => x.title), ['NBA 필라델피아–올랜도(원정)', '28일 09:30 NBA 레이커스–샌안토니오', '오늘 관심 팀 경기 없음']);
});
test('schedule: 빈 섹션', () => {
  assert.deepEqual(C.schedule(null), []);
  assert.deepEqual(C.schedule({ intro: '' }), []);
});
test('sectionLabel: 원고에 실제로 나온 파이낸셜 섹션 이름이 영어 그대로 보이지 않는다', () => {
  for (const key of ['FX', 'POLICY', 'EARNINGS', 'MARKETS', 'MACRO', 'CAPITAL']) assert.notEqual(C.sectionLabel('financial', key), key, key);
});
