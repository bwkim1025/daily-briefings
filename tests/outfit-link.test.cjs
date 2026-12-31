'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const { outfitProblems } = require('../scripts/outfit/check.cjs');
// 시험은 지어낸 옷장으로만 한다. 진짜 옷장 자료는 이 저장소에 두지 않는다.
const it = (id, c, k, n, col, own = '예', extra = {}) => ({ id, owner: 'aa', 카테고리: c, 세부종류: k, 브랜드: '가상', 상품명: n, 색상: col, 색계열: col, 시즌: '가을겨울', 격식: 3, 보유: own, 반품상태: own === '예' ? '' : '판매', 가격: 1000, 메모: '비밀 메모', 사진: `ph-${id.toLowerCase()}.jpg`, ...extra });
const CLOSET = [it('OU01', '아우터', '코트', '하나 코트', '네이비'), it('OU02', '아우터', '코트', '둘 코트', '베이지', '아니오(판매)'), it('KN01', '니트', '크루넥 니트', '하나 니트', '그레이'), it('SH01', '셔츠', '셔츠', '하나 셔츠', '화이트'),
  it('PT01', '바지', '슬랙스', '하나 바지', '차콜'), it('SO01', '신발', '구두·더비', '하나 구두', '블랙'), it('AC01', '액세서리', '머플러', '하나 머플러', '브라운'), it('KN90', '니트', '가디건', '작은 가디건', '', '예', { owner: 'bb', 사진: '' })];
const WX = '# 2030-01-02\n\n## WEATHER\n```weather\n{"now":{"feels":-4},"today":{"min":-3,"max":5}}\n```\n';
function run(md) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'of-'));
  fs.mkdirSync(path.join(d, 'scripts/outfit'), { recursive: true }); fs.mkdirSync(path.join(d, 'weather/briefings'), { recursive: true });
  fs.copyFileSync(path.join(root, 'scripts/outfit/link_outfit.py'), path.join(d, 'scripts/outfit/link_outfit.py'));
  const f = path.join(d, 'weather/briefings/2030-01-02.md'), w = path.join(d, 'w.json');
  fs.writeFileSync(f, md); fs.writeFileSync(w, JSON.stringify(CLOSET));
  const go = () => execFileSync('python3', [path.join(d, 'scripts/outfit/link_outfit.py'), '2030-01-02', '--wardrobe', w, '--people', '남편=aa', '--people', '아내=bb'], { encoding: 'utf8' });
  go(); const once = fs.readFileSync(f, 'utf8'); go();
  assert.equal(fs.readFileSync(f, 'utf8'), once, '두 번 돌려도 같다');
  return { md: once, o: JSON.parse(/```outfit\n([\s\S]*?)\n```/.exec(once)[1]), raw: /```outfit\n([\s\S]*?)\n```/.exec(once)[1] };
}
test('코디가 빠진 날은 가진 옷으로 만들고, 값과 메모는 옮기지 않는다', () => {
  const r = run(WX); const [m, w] = r.o.people;
  assert.deepEqual(m.items.map(x => x.id), ['OU01', 'KN01', 'SH01', 'PT01', 'SO01', 'AC01']);
  assert.ok(w.items.some(x => x.id === 'KN90' && x.mine)); assert.ok(w.items.some(x => x.mine === false && !x.id));
  assert.ok(!/비밀|1000|OU02/.test(r.raw)); assert.deepEqual(outfitProblems(r.raw), []);
});
test('팔린 옷은 가진 옷으로 바꾸고, 이름만 있는 옷은 번호를 찾는다', () => {
  const o = { version: 2, people: [{ who: '남편', items: [{ slot: 'outer', label: '아우터', short: '둘 코트', colorName: '베이지', brand: '가상', name: '가상 둘 코트' }, { slot: 'knit', label: '니트', short: '하나 니트', colorName: '그레이', brand: '가상', name: '가상 하나 니트' }, { slot: 'scarf', label: '소품', short: '장우산', colorName: '튼튼한 것' }] }] };
  const r = run(WX + '\n## OUTFIT\n```outfit\n' + JSON.stringify(o) + '\n```\n'); const x = r.o.people[0].items;
  assert.equal(x[0].id, 'OU01'); assert.equal(x[1].id, 'KN01'); assert.equal(x[1].photo, 'ph-kn01.jpg'); assert.ok(!('mine' in x[2]));
  assert.deepEqual(outfitProblems(r.raw), []);
});
test('검사: 이어지지 않은 옷, 쓰지 않는 칸, 주소를 잡는다', () => {
  assert.equal(outfitProblems('{').length, 1);
  assert.equal(outfitProblems(JSON.stringify({ people: [{ who: '남편', items: [{ slot: 'knit', short: '니트' }] }] })).length, 1);
  assert.equal(outfitProblems(JSON.stringify({ people: [{ who: '남편', items: [{ mine: true, id: 'KN01', 가격: 1 }] }] })).length, 1);
  assert.ok(outfitProblems(JSON.stringify({ people: [{ who: '남편', items: [{ mine: true, id: 'KN01', photo: 'https://x.test/p/abc/ph-1.jpg' }] }] })).length >= 2);
});
test('화면: 패션 앱 주소는 저장소에 없고, 정해진 주소만 받아 기기에 저장한다', () => {
  const js = fs.readFileSync(path.join(root, 'assets/briefings.js'), 'utf8');
  const re = new RegExp(/CLOSET_OK=\/(.+?)\/;/.exec(js)[1]);
  assert.ok(re.test('https://ddaengine-fashion.bwkim1025.workers.dev/p/' + 'a'.repeat(20) + '/'));
  for (const bad of ['http://ddaengine-fashion.bwkim1025.workers.dev/p/' + 'a'.repeat(20) + '/', 'https://evil.test/p/' + 'a'.repeat(20) + '/', 'https://ddaengine-fashion.bwkim1025.workers.dev.evil.test/p/' + 'a'.repeat(20) + '/', 'https://ddaengine-fashion.bwkim1025.workers.dev/p/' + 'a'.repeat(20) + '/"x']) assert.ok(!re.test(bad), bad);
  assert.ok(!/workers\.dev\/p\/[A-Za-z0-9_-]{16,}/.test(js));
});
