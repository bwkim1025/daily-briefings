'use strict';
// 코디 블록 검사: 옷마다 '가진 옷(mine: true, 번호 있음)'인지 '추천(mine: false)'인지 정해져 있고, 공개해도 되는 칸만 있는지 본다.
const KEYS = new Set(['slot', 'label', 'id', 'mine', 'short', 'colorName', 'color', 'brand', 'name', 'photo']);
const ID = /^[A-Z]{2}(?:-[A-Z]{2})?\d{1,4}$/, PHOTO = /^(?:cut-)?ph-[0-9a-z]+\.(?:jpg|webp|png)$/;
const CARRY = /우산|마스크|선글라스|장갑|모자/;
function outfitProblems(text) {
  let o; try { o = JSON.parse(text); } catch { return ['JSON 오류']; }
  const out = [], people = Array.isArray(o && o.people) ? o.people : [];
  if (!people.length) out.push('사람이 없음');
  if (/https?:|\/p\//.test(text)) out.push('주소가 들어 있음(옷 번호와 사진 파일 이름만 쓴다)');
  for (const p of people) for (const it of (Array.isArray(p.items) ? p.items : [])) {
    const at = `${p.who} ${it.label || it.slot} ${it.short || ''}`.trim();
    for (const k of Object.keys(it)) if (!KEYS.has(k)) out.push(`${at}: 쓰지 않는 칸 ${k}`);
    if (it.mine === true && !ID.test(it.id || '')) out.push(`${at}: 옷장 번호 없음`);
    if (typeof it.mine !== 'boolean' && !CARRY.test(it.short || '')) out.push(`${at}: 옷장과 이어지지 않음`);
    if (it.photo != null && !PHOTO.test(it.photo)) out.push(`${at}: 사진 파일 이름이 다름`);
  }
  return out;
}
module.exports = { outfitProblems };
