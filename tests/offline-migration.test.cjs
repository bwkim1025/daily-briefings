'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
const scope = 'https://fixture.example/daily-briefings/';
const article = scope + 'health/briefings/2026-01-01.md';
const picture = scope + 'assets/illustrations/figure.svg';
const raw = 'https://raw.githubusercontent.com/bwkim1025/daily-briefings/main/health/briefings/2026-01-01.md';
const script = scope + 'assets/briefings.js';
const prefix = 'daily-briefings-';
const current = prefix + source.match(/CACHE_VERSION = CACHE_PREFIX \+ '(v\d+)'/)[1];
const old = prefix + 'v52';
const older = prefix + 'v51';
const sibling = 'study-v3';
const custom = prefix + 'notes';

function worker({fail, status, existing} = {}) {
  const db = new Map([
    [sibling, new Map([[article, 'other app']])],
    [custom, new Map([[picture, 'unrelated']])],
    [older, new Map([[picture, 'outdated']])],
    [old, new Map([[article, 'story'], [picture, 'figure'], [raw, 'raw'], [script, 'old script']])],
    [current, new Map(existing || [])],
  ]);
  const handlers = {};
  let claimed = false;
  let writes = 0;
  const self = {
    location:new URL(scope + 'sw.js'), registration:{scope},
    addEventListener(name, handler) { handlers[name] = handler; },
    clients:{async claim(){ claimed = true; }},
  };
  const lookup = (name, request) => {
    const item = db.get(name)?.get(request.url);
    return item === undefined ? undefined : new Response(item);
  };
  const caches = {
    async keys(){ return [...db.keys()]; },
    async delete(name){ return db.delete(name); },
    async match(request, {cacheName}) { return lookup(cacheName, request); },
    async open(name){
      if (name === current && fail === 'open') throw new Error('unavailable');
      const rows = db.get(name);
      return {
        async keys(){
          if (name === old && fail === 'keys') throw new Error('no listing');
          return [...rows.keys()].map(url => new Request(url));
        },
        async match(request){
          if (name === old && fail === 'missing' && request.url === picture) return;
          return lookup(name, request);
        },
        async put(request, response){
          assert.equal(name, current);
          writes++;
          if (writes === 2 && fail === 'quota') throw new Error('quota');
          if (writes === 2 && fail === 'silent') return;
          rows.set(request.url, await response.text());
          if (writes === 2 && fail === 'late') db.get(old).set(scope+'tech/briefings/2026-01-02.md','late story');
        },
      };
    },
  };
  const fetch = async () => {
    if (status) return new Response('explicit reply', {status});
    throw new Error('offline');
  };
  vm.runInNewContext(source, {self, caches, URL, Request, Response, fetch});
  return {
    db,
    async activate(){
      let task;
      handlers.activate({waitUntil(value){ task = value; }});
      await task;
      assert.equal(claimed, true);
      assert.ok(db.has(sibling));
    },
    read(url){
      let response;
      handlers.fetch({request:new Request(url), respondWith(value){ response = value; }});
      return response;
    },
  };
}

test('migrate only article and illustration data, newest first, before retiring old versions', async () => {
  const w = worker();
  await w.activate();
  assert.ok(w.db.has(custom));
  assert.equal(w.db.has(old), false);
  assert.equal(w.db.has(older), false);
  assert.equal(w.db.get(current).size, 3);
  for (const [url, expected] of [[article,'story'], [picture,'figure'], [raw,'raw']]) {
    assert.equal(await (await w.read(url)).text(), expected);
  }
  assert.equal((await w.read(script)).status, 503);
});

test('an existing newer article is not overwritten by migration', async () => {
  const w = worker({existing:[[article,'updated']]});
  await w.activate();
  assert.equal(await (await w.read(article)).text(), 'updated');
});

for (const fail of ['quota','silent','open','keys','missing','late']) {
  test('activation preserves the source and serves retained reading data on ' + fail, async () => {
    const w = worker({fail});
    await w.activate();
    assert.ok(w.db.has(old) && w.db.has(older));
    for (const [url, expected] of [[article,'story'], [picture,'figure'], [raw,'raw']]) {
      assert.equal(await (await w.read(url)).text(), expected);
    }
    assert.equal((await w.read(script)).status, 503);
    assert.equal(w.read('https://fixture.example/study/briefings/2026-01-01.md'), undefined);
    if (fail === 'late') assert.equal(await (await w.read(scope+'tech/briefings/2026-01-02.md')).text(), 'late story');
  });
}

test('do not mask an explicit 404 with a retained article or illustration', async () => {
  const w = worker({fail:'quota',status:404});
  await w.activate();
  for (const url of [article,picture,raw]) assert.equal((await w.read(url)).status, 404);
});
