#!/usr/bin/env node
// 하루치 원고 검사: node scripts/check-edition.cjs 2026-12-04
// 그림(visual) JSON 검증, 섹션·AUTHOR 확인, 그림 설명 줄바꿈 길이, 공개 저장소에 쓰면 안 되는 낱말.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const V = require(path.join(root, 'assets/content-visuals.js'));
const C = require(path.join(root, 'assets/briefing-core.js'));
const date = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('날짜를 YYYY-MM-DD로 주세요'); process.exit(2); }
const CATS = ['weather', 'financial', 'health', 'liquor', 'tech', 'medpolicy', 'realestate', 'sports', 'parenting'];
// 공개 저장소에 쓰면 안 되는 낱말은 저장소에 적지 않고 환경변수로 받는다: EDITION_BANNED="낱말1,낱말2"
const BANNED = (process.env.EDITION_BANNED || '').split(',').map(w => w.trim()).filter(Boolean);
const { outfitProblems } = require('./outfit/check.cjs');
let bad = 0;
const fail = (f, m) => { console.log('  ✗ ' + f + ': ' + m); bad++; };
for (const cat of CATS) {
  const f = path.join(root, cat, 'briefings', date + '.md');
  if (!fs.existsSync(f)) { fail(cat, '파일 없음'); continue; }
  const md = fs.readFileSync(f, 'utf8');
  if (!md.startsWith('# ' + date + '\n')) fail(cat, '첫 줄이 "# ' + date + '"가 아님');
  if (!/^> 정보 기준: /m.test(md)) fail(cat, '"> 정보 기준:" 줄 없음');
  if (!/^## TODAYS_STORY$/m.test(md)) fail(cat, 'TODAYS_STORY 없음');
  if (!/^## ONE_LINER\n.+/m.test(md)) fail(cat, 'ONE_LINER 없음');
  if (!/^## AUTHOR\n.+/m.test(md)) fail(cat, 'AUTHOR 없음');
  if (/^## MARKETS$/m.test(md)) fail(cat, 'MARKETS 섹션은 앱이 숨긴다 — 다른 항목 안으로');
  for (const w of BANNED) if (md.includes(w)) fail(cat, '공개 저장소에 쓰면 안 되는 낱말이 들어 있음');
  const vis = [...md.matchAll(/```visual\n([\s\S]*?)\n```/g)].map(m => m[1]);
  vis.forEach((j, i) => {
    let o; try { o = JSON.parse(j); } catch (e) { return fail(cat, '그림 ' + (i + 1) + ' JSON 오류 ' + e.message); }
    const r = V.validate(o);
    if (!r.ok) fail(cat, '그림 ' + (i + 1) + ' ' + JSON.stringify(r.errors));
    // 360px에서 설명은 24자쯤에 줄이 바뀐다. 문장(또는 쉼표로 나뉜 마디) 하나가 그보다 길면 어정쩡하게 끊긴다.
    for (const s of String(o.description || '').split(/(?<=[.,])\s+/)) if (s.length > 24) console.log('  · ' + cat + ' 그림 ' + (i + 1) + ' 설명이 한 줄(24자)을 넘어 어정쩡하게 끊길 수 있음: ' + s);
  });
  for (const k of ['weather', 'outfit']) for (const m of md.matchAll(new RegExp('```' + k + '\\n([\\s\\S]*?)\\n```', 'g'))) { try { JSON.parse(m[1]); } catch (e) { fail(cat, k + ' JSON 오류 ' + e.message); } }
  // 코디: 날마다 있어야 하고, 가진 옷은 옷장 번호로 이어져 있어야 한다. 값·메모·앱 주소는 공개 저장소에 두지 않는다.
  if (cat === 'weather') {
    const m = md.match(/^```outfit[ \t]*\n([\s\S]*?)\n```/m);
    if (!m) fail(cat, '오늘 코디(outfit)가 없음 — scripts/outfit/link_outfit.py 를 돌리면 만들어진다');
    else for (const x of outfitProblems(m[1])) fail(cat, '코디: ' + x);
  }
  const d = C.parse(md);
  const items = d.sections.reduce((a, s) => a + s.items.length, 0);
  console.log(cat.padEnd(11), (md.length + '자').padStart(6), '항목 ' + items, '그림 ' + vis.length);
}
console.log(bad ? '실패 ' + bad + '건' : '통과');
process.exit(bad ? 1 : 0);
