#!/usr/bin/env node
// 하루치 원고 검사: node scripts/check-edition.cjs 2026-12-04
// 그림(visual) JSON 검증, 섹션·AUTHOR 확인, 그림 설명 줄바꿈 길이, 공개 저장소에 쓰면 안 되는 낱말.
// 직전 판보다 단락이나 표가 줄었는데 정보 기준 줄에 '삭제:'가 없으면 WARN(실패 아님).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

function stripFences(md) {
  return String(md || '').replace(/```[\s\S]*?```/g, '\n');
}

function countBlocks(md) {
  const lines = stripFences(md).split('\n');
  let paragraphs = 0, tables = 0, inPara = false, inTable = false;
  const closePara = () => { if (inPara) { paragraphs++; inPara = false; } };
  for (const line of lines) {
    const t = line.trim();
    if (/^\|/.test(t)) {
      closePara();
      if (!inTable) { tables++; inTable = true; }
      continue;
    }
    inTable = false;
    if (!t || /^#{1,6}\s/.test(t) || /^>/.test(t) || /^[-*+]\s/.test(t) || /^\d+\.\s/.test(t)) {
      closePara();
      continue;
    }
    inPara = true;
  }
  closePara();
  return { paragraphs, tables };
}

function infoBasis(md) {
  const m = String(md || '').match(/^> 정보 기준:.*$/m);
  return m ? m[0] : '';
}

function shrinkWarning(prevMd, md) {
  if (prevMd == null) return '';
  const prev = countBlocks(prevMd);
  const cur = countBlocks(md);
  const paraDown = cur.paragraphs < prev.paragraphs;
  const tableDown = cur.tables < prev.tables;
  if (!(paraDown || tableDown) || infoBasis(md).includes('삭제:')) return '';
  const what = paraDown && tableDown ? '단락과 표가' : paraDown ? '단락이' : '표가';
  return '직전 판보다 ' + what + ' 줄었는데 정보 기준 줄에 삭제: 가 없음 (단락 ' + prev.paragraphs + '→' + cur.paragraphs + ', 표 ' + prev.tables + '→' + cur.tables + ')';
}

function previousPath(cat, date) {
  const dir = path.join(root, cat, 'briefings');
  if (!fs.existsSync(dir)) return '';
  const dates = fs.readdirSync(dir)
    .map(name => (name.match(/^(\d{4}-\d{2}-\d{2})\.md$/) || [])[1])
    .filter(item => item && item < date)
    .sort();
  return dates.length ? path.join(dir, dates[dates.length - 1] + '.md') : '';
}

function run(date) {
  const V = require(path.join(root, 'assets/content-visuals.js'));
  const C = require(path.join(root, 'assets/briefing-core.js'));
  const CATS = ['weather', 'financial', 'health', 'liquor', 'tech', 'medpolicy', 'realestate', 'sports', 'parenting'];
  // 공개 저장소에 쓰면 안 되는 낱말은 저장소에 적지 않고 환경변수로 받는다: EDITION_BANNED="낱말1,낱말2"
  const BANNED = (process.env.EDITION_BANNED || '').split(',').map(w => w.trim()).filter(Boolean);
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
    const d = C.parse(md);
    const items = d.sections.reduce((a, s) => a + s.items.length, 0);
    console.log(cat.padEnd(11), (md.length + '자').padStart(6), '항목 ' + items, '그림 ' + vis.length);
    const prev = previousPath(cat, date);
    const warning = shrinkWarning(prev ? fs.readFileSync(prev, 'utf8') : null, md);
    if (warning) console.log('  WARN ' + cat + ': ' + warning);
  }
  console.log(bad ? '실패 ' + bad + '건' : '통과');
  return bad;
}

if (require.main === module) {
  const date = process.argv[2];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('날짜를 YYYY-MM-DD로 주세요'); process.exit(2); }
  process.exit(run(date) ? 1 : 0);
}

module.exports = { countBlocks, infoBasis, shrinkWarning };
