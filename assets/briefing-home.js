/* 첫 화면·목차에 쓰는 계산만 모은 파일. 화면(DOM)을 건드리지 않아 node 테스트로 바로 확인할 수 있다.
   모든 문장은 원고(md)나 날씨 블록의 값에서만 만든다. 여기서 새 문장을 지어내지 않는다. */
(function (scope) {
  'use strict';
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const num = v => { if (v === null || v === undefined || v === '' || v === '-') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
  const plain = text => String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();

  // '제목 — 부제' 한 줄을 둘로 나눈다(원고 규칙: 긴 줄표 양옆에 빈칸).
  function splitHeadline(text) { const h = String(text || ''), i = h.indexOf(' — '); return i > 0 ? [h.slice(0, i), h.slice(i + 3)] : [h, '']; }

  // '## TODAYS_STORY' 원문 → 제목, 부제, 본문(첫 #### 앞), 소제목 블록들.
  function storyParts(story) {
    const text = String(story || '').replace(/\r/g, '');
    const out = { headline: '', sub: '', body: '', blocks: [] };
    if (!text.trim()) return out;
    const lines = text.split('\n');
    let i = 0, fence = false;
    const body = [];
    let block = null;
    for (; i < lines.length; i++) {
      const line = lines[i];
      const wasFence = fence;
      if (/^\s*```/.test(line)) fence = !fence;
      const free = !wasFence && !fence;
      const h3 = free && !out.headline && !block && !body.join('').trim() && line.match(/^###\s+(.+)/);
      const h4 = free && line.match(/^####\s+(.+)/);
      if (h3) { const p = splitHeadline(h3[1].trim()); out.headline = p[0]; out.sub = p[1]; continue; }
      if (h4) { block = { title: h4[1].trim(), body: '' }; out.blocks.push(block); continue; }
      if (block) block.body += line + '\n'; else body.push(line);
    }
    out.body = body.join('\n').trim();
    return out;
  }

  // 소식이 없다고 적은 항목(제목에 '새 소식 없음')은 목차의 안 읽은 건수에서 뺀다.
  const isQuiet = title => /새 소식 없음/.test(String(title || ''));

  /* 날씨 한 줄: 그날 날씨 원고 머리기사 제목을 규칙으로만 줄인다.
     1) 맨 앞 지역 이름을 뗀다  2) '…'·' — ' 앞 첫 마디만 쓴다  3) 길면 쉼표 단위로 앞에서부터 담는다.
     제목이 없으면 날씨 블록 숫자만으로 만든다(wxFallbackLine). */
  function wxHeadline(headline, w, max) {
    const limit = max || 34;
    let h = plain(headline);
    const loc = w && w.location ? String(w.location) : '';
    if (loc && h.startsWith(loc + ' ')) h = h.slice(loc.length + 1);
    h = h.split(/…|\.{3}| — | – /)[0].trim();
    if (!h) return wxFallbackLine(w);
    if (h.length > limit) {
      const parts = h.split(/,\s*/);
      let out = parts[0];
      for (let i = 1; i < parts.length; i++) { const next = out + ', ' + parts[i]; if (next.length > limit) break; out = next; }
      h = out;
    }
    return h.replace(/\s*예보$/, '').trim() || wxFallbackLine(w);
  }
  function wxFallbackLine(w) {
    if (!w || typeof w !== 'object') return '';
    const today = w.today || {}, now = w.now || {}, mx = num(today.max), mn = num(today.min);
    const deg = v => { const r = Math.round(v); return (r < 0 ? '영하 ' : '') + Math.abs(r) + '도'; };
    const bits = [];
    if (now.sky) bits.push(String(now.sky));
    if (mn !== null && mx !== null) bits.push('최저 ' + deg(mn) + ' · 최고 ' + deg(mx));
    else if (mx !== null) bits.push('최고 ' + deg(mx));
    return bits.join(', ');
  }

  // 출처 블록이 '- [이름](주소)' 줄로만 되어 있으면 링크 목록으로 돌려준다(아니면 null → 글로 그대로 보여 줌).
  function sourceLinks(body) {
    const lines = String(body || '').split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return null;
    const out = [];
    for (const line of lines) {
      const m = line.match(/^[-*+]\s+\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)\s*$/);
      if (!m) return null;
      let host = ''; try { host = new URL(m[2]).hostname.replace(/^www\./, ''); } catch (e) { return null; }
      out.push({ text: m[1], url: m[2], host });
    }
    return out;
  }

  // 원고 안 첫 key-figures 도표(```visual JSON)의 항목. 오늘 숫자 자료가 없는 날에 그대로 옮겨 쓴다.
  function firstKeyFigures(md) {
    const re = /^[ \t]*```visual[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t]*$/gm;
    let m;
    while ((m = re.exec(String(md || '')))) {
      try {
        const v = JSON.parse(m[1]);
        if (v && v.type === 'key-figures' && Array.isArray(v.items) && v.items.length) {
          return v.items.filter(x => x && x.label && x.value !== undefined && x.value !== null).map(x => ({ label: String(x.label), value: String(x.value), note: x.note ? String(x.note) : '', tone: x.tone === 'up' || x.tone === 'down' ? x.tone : '' }));
        }
      } catch (e) { /* 다음 도표를 본다 */ }
    }
    return [];
  }

  /* 읽은 글 기록. 저장 모양: { "YYYY-MM-DD": ["분야|항목id", …] } — 날짜별로 따로, 최근 날짜만 남긴다. */
  const READ_KEEP = 45;
  function parseRead(json) {
    const out = {};
    try {
      const raw = JSON.parse(json || '{}');
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        for (const d of Object.keys(raw)) if (DATE.test(d) && Array.isArray(raw[d])) out[d] = raw[d].filter(k => typeof k === 'string' && k.length < 80);
      }
    } catch (e) { /* 깨진 값은 빈 기록으로 */ }
    return out;
  }
  const readKey = (cat, id) => cat + '|' + id;
  function isRead(state, date, cat, id) { const l = state[date]; return !!l && l.indexOf(readKey(cat, id)) >= 0; }
  function addRead(state, date, cat, id) {
    if (!DATE.test(date || '') || !cat || !id) return false;
    const k = readKey(cat, id);
    if (!state[date]) state[date] = [];
    if (state[date].indexOf(k) >= 0) return false;
    state[date].push(k);
    const dates = Object.keys(state).sort();
    while (dates.length > READ_KEEP) delete state[dates.shift()];
    return true;
  }
  const serializeRead = state => JSON.stringify(state);

  /* 오늘 목차 한 칸의 상태. item = { key, date(그 분야에 보이는 호 날짜 또는 ''), ids(읽을 글 id 목록), weather }.
     shown = 지금 화면이 보여 주는 날짜. 그날 호가 아니면 'old', 호가 없으면 'none', 다 읽으면 'done'. */
  function contentsInfo(item, shown, state) {
    if (item.unknown) return { key: item.key, state: 'idle', unread: 0, total: 0, date: '' }; // 아직 받아 보지 않은 분야
    if (!item.date) return { key: item.key, state: 'none', unread: 0, total: 0, date: '' };
    if (item.weather) return { key: item.key, state: item.date !== shown ? 'old' : 'wx', unread: 0, total: 0, date: item.date };
    const ids = item.ids || [];
    const unread = ids.filter(id => !isRead(state, item.date, item.key, id)).length;
    const st = item.date !== shown ? 'old' : unread ? 'new' : 'done';
    return { key: item.key, state: st, unread, total: ids.length, date: item.date };
  }
  // 줄 순서: 원래 분야 순서를 지키되, 그날 호가 없는 분야(지난 호·발행 없음)는 뒤로 보낸다.
  function contentsOrder(infos) {
    const rank = s => (s === 'old' ? 1 : s === 'none' ? 2 : 0);
    return infos.map((x, i) => [x, i]).sort((a, b) => rank(a[0].state) - rank(b[0].state) || a[1] - b[1]).map(x => x[0]);
  }

  // 날씨 원고에 '## FOR_ME'가 있으면(앞으로 생길 수 있는 선택 섹션) '- 꼬리표: 글' 줄을 읽는다. 없으면 빈 목록.
  function forMeLines(intro) {
    const out = [];
    for (const line of String(intro || '').split('\n')) {
      const m = line.match(/^\s*[-*+]\s+([^:：]{1,12})[:：]\s*(.+?)\s*$/);
      if (m) out.push({ tag: m[1].trim(), text: plain(m[2]) });
    }
    return out.slice(0, 3);
  }

  /* 여러 단 나누기: 카드 높이 목록을 n단에 나눠 담을 때 가장 긴 단이 가장 짧아지는 배치(카드마다 단 번호)를 돌려준다.
     · 각 단 안에서는 원래 순서를 지킨다(앞 카드가 위). 빈 단은 만들지 않고, 단 번호는 그 단의 첫 카드 순서대로 왼쪽부터 붙는다.
     · topRow가 참이면(기본) 맨 앞 n장이 왼쪽부터 한 장씩 맨 윗줄에 선다(홈: 파이낸셜·헬스가 늘 맨 위).
       거짓이면 앞 카드들이 한 단에 쌓여도 된다(분야 화면: 짧은 섹션 둘을 한 단에 쌓고 긴 칸을 옆 단에).
     · 가장 긴 단이 같으면 가장 짧은 단이 더 긴 쪽(더 고른 쪽), 그것도 같으면 먼저 찾은 쪽.
     카드 수가 적어(홈 10여 장) 모든 경우를 따져 보고, 아주 많으면 짧은 단부터 채운다. */
  function assignColumns(heights, n, topRow) {
    const h = (heights || []).map(v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)), k = h.length;
    n = Math.max(1, Math.min(Math.floor(Number(n)) || 1, k));
    if (n < 2) return h.map(() => 0);
    const top = topRow !== false, out = new Array(k).fill(0), sums = new Array(n).fill(0);
    const fixed = top ? n : 1; // 자리가 정해진 앞 카드 수
    for (let i = 0; i < fixed; i++) { out[i] = i; sums[i] = h[i]; }
    if (Math.pow(n, k - fixed) > 200000) { // 너무 많으면: 맨 윗줄을 채운 뒤 짧은 단부터
      for (let i = fixed; i < k; i++) { let c = i < n ? i : 0; if (i >= n) for (let x = 1; x < n; x++) if (sums[x] < sums[c] - 0.5) c = x; out[i] = c; sums[c] += h[i]; }
      return out;
    }
    let best = null, bestMax = Infinity, bestMin = -1;
    const pick = new Array(k).fill(0);
    (function walk(i, used) { // used = 지금까지 쓴 단 수(새 단은 왼쪽부터 차례로만 연다)
      if (k - i < n - used) return; // 남은 카드로 빈 단을 다 채울 수 없다
      if (i === k) {
        const mx = Math.max.apply(null, sums), mn = Math.min.apply(null, sums);
        if (mx < bestMax - 0.5 || (Math.abs(mx - bestMax) <= 0.5 && mn > bestMin + 0.5)) { bestMax = mx; bestMin = mn; best = pick.slice(); }
        return;
      }
      for (let c = 0; c < Math.min(n, used + 1); c++) {
        if (sums[c] + h[i] > bestMax + 0.5) continue; // 이미 더 나쁜 가지
        sums[c] += h[i]; pick[i] = c; walk(i + 1, Math.max(used, c + 1)); sums[c] -= h[i];
      }
    })(fixed, fixed);
    if (best) for (let i = fixed; i < k; i++) out[i] = best[i];
    return out;
  }
  // 그 배치에서 가장 긴 단과 가장 짧은 단의 차이(단 끝이 얼마나 어긋나는지).
  function columnGap(heights, at, n) {
    const sums = new Array(Math.max(1, n)).fill(0);
    (heights || []).forEach((v, i) => { sums[at[i] || 0] += Number(v) > 0 ? Number(v) : 0; });
    const mx = Math.max.apply(null, sums);
    return { gap: mx - Math.min.apply(null, sums), max: mx };
  }

  // 'YYYY-MM-DD' 모양이고 달력에 실제로 있는 날짜인가(13월, 2월 30일은 아니다).
  function validDate(date) {
    if (!DATE.test(date || '')) return false;
    const d = new Date(date + 'T12:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
  }

  const api = { validDate, assignColumns, columnGap, splitHeadline, storyParts, isQuiet, wxHeadline, wxFallbackLine, sourceLinks, firstKeyFigures, parseRead, isRead, addRead, serializeRead, contentsInfo, contentsOrder, forMeLines, plain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else scope.BriefingHome = api;
})(typeof window !== 'undefined' ? window : globalThis);
