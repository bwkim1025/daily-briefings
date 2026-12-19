'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const core = require('../assets/briefing-core.js');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const sample = read('docs/financial-illustrations.md').split('\x60\x60\x60')[1].slice(3);
const files = ['nasdaq-2026-12-24-v1.svg', 'usd-krw-valuation-v1.svg'];

test('both reviewed diagrams render only when explicitly referenced in a body', () => {
  const article = core.parse('## FX\n### 거래 시간과 환율\n' + sample).sections[0].items[0];
  assert.equal(article.blocks.length, 2);
  article.blocks.forEach(({body}, i) => {
    const html = core.markdown(body);
    assert.ok(html.includes('src="assets/illustrations/' + files[i] + '"'));
    assert.match(html, /<figure class="briefing-plate"><img [^>]+alt="[^"]+"[^>]*><figcaption>[^<]+<\/figcaption><\/figure>/);
    const svg = read('assets/illustrations/' + files[i]);
    assert.match(svg, /<title id="title">.+<\/title>/);
    assert.match(svg, /<desc id="desc">.+<\/desc>/);
    assert.doesNotMatch(svg, /<script|foreignObject|\bon\w+=|href=|url\(/i);
  });
  assert.doesNotMatch(core.markdown('기존 원고'), /<figure/);
  assert.match(core.markdown(article.blocks[0].body), /www\.nasdaqtrader\.com\/TraderNews\.aspx\?id=ETA2026-79/);
});

test('file paths stay local and alt and caption stay plain text', () => {
  for (const file of ['../outside.png','a/../b.png','unsafe%2fimg.svg','x.png?test=1','x.png#detail','private.html']) {
    assert.doesNotMatch(core.markdown('![설명](assets/illustrations/' + file + ')'), /<img/);
  }
  assert.doesNotMatch(core.markdown('![설명](https://example.org/image.png)'), /<img/);
  const html = core.markdown('![<b>설명</b>](assets/illustrations/ok.png "<b>캡션</b>")');
  assert.doesNotMatch(html, /<b>/);
  assert.match(html, /&lt;b&gt;캡션/);
});

test('financial shell and service worker agree on the viewer bundle', () => {
  const shell = read('financial/index.html');
  const sw = read('sw.js');
  for (const file of ['assets/plate-viewer.js?v=1','assets/plate-viewer.css?v=1']) {
    assert.ok(shell.includes('../' + file));
    assert.equal(sw.split(file).length - 1, 2);
  }
  for (const file of files) {
    assert.ok(!shell.includes(file));
    assert.ok(!sw.includes(file));
  }
});
