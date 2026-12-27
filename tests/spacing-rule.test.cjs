'use strict';
// 간격 규칙(assets/briefings.css): 칸 사이·화면 가장자리·칸 안쪽 여백은 :root의 --gap / --edge / --pad 만 쓰고,
// 칸을 담는 틀이 간격을 정한다. 카드에 따로 위아래 바깥 여백을 주면(칸마다 간격이 달라지는 원인) 여기서 걸린다.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'assets', 'briefings.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// @media·@container 안까지 펼쳐 [선택자, 선언] 목록을 만든다.
function rules(text) {
  const out = [];
  let depth = 0, start = 0, sel = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') {
      const head = text.slice(start, i).trim();
      if (head.startsWith('@') && !/^@(font-face|keyframes|view-transition)/.test(head)) { start = i + 1; continue; }
      if (depth === 0) sel = head;
      depth++;
      if (depth === 1) start = i + 1;
    } else if (ch === '}') {
      if (depth === 0) { start = i + 1; continue; }
      depth--;
      if (depth === 0) { out.push([sel, text.slice(start, i)]); start = i + 1; }
    }
  }
  return out;
}
const all = rules(css);
const decl = (body, prop) => body.split(';').map(d => d.trim()).filter(d => d.startsWith(prop + ':')).map(d => d.slice(prop.length + 1).trim());

test('간격 자: --gap·--edge·--pad가 :root에 있고 760px부터 한 단계 넓어진다', () => {
  const root = all.filter(([s]) => s === ':root').map(([, b]) => b).join(';');
  for (const v of ['--gap', '--edge', '--pad', '--bar-pad']) assert.ok(decl(root, v).length, v + ' 없음');
  assert.match(css, /@media \(min-width:760px\)\{:root\{--gap:var\(--sp-4\);--edge:var\(--sp-4\)\}\}/);
});

test('칸을 담는 틀은 gap:var(--gap)으로 간격을 정한다', () => {
  for (const name of ['.stack', '.top-row', '.feed', '.pair', '.cat-cols', '.wx-view', '.duo']) {
    const own = all.filter(([s]) => s.split(',').map(x => x.trim()).includes(name));
    const gaps = own.flatMap(([, b]) => decl(b, 'gap').concat(decl(b, 'column-gap')));
    assert.ok(gaps.length, name + '에 gap이 없음');
    for (const g of gaps) assert.match(g, /var\(--gap\)/, name + ' gap:' + g + ' (자에 없는 값)');
  }
});

test('카드에 따로 위아래 바깥 여백을 주지 않는다', () => {
  const card = /(^|[\s>+~])(\.card|\.sec|\.cb|\.category|\.empty|\.follow-card|\.podcast-listen)(\.[\w-]+)*$/;
  const bad = [];
  for (const [sel, body] of all) {
    for (const one of sel.split(',').map(x => x.trim())) {
      if (!card.test(one)) continue;
      for (const prop of ['margin', 'margin-top', 'margin-bottom', 'margin-block']) {
        for (const v of decl(body, prop)) if (!/^0(\s|$)|^0$/.test(v) && !/^0 /.test(v)) bad.push(one + '{' + prop + ':' + v + '}');
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('목차 줄 위아래는 칸 사이 간격과 같다(붙은 줄의 안쪽 여백을 뺀 만큼만 더한다)', () => {
  const cats = all.find(([s]) => s === '.cats');
  assert.ok(cats && /margin:calc\(var\(--gap\) - var\(--bar-pad\)\) 0 0/.test(cats[1]));
  assert.match(css, /\.cats~\.stack,\.cats~#home-empty-slot:not\(:empty\)\{padding-top:calc\(var\(--gap\) - var\(--bar-pad\)\)\}/);
});
