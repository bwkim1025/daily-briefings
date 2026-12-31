#!/usr/bin/env python3
"""날씨 원고의 오늘 코디를 옷장 자료와 잇는다. 옷장 자료는 이 저장소에 없고, 원고를 만드는 컴퓨터에서 읽기만 한다.

  python3 scripts/outfit/link_outfit.py 2027-01-01 --wardrobe 옷장.json --people 남편=주인코드 --people 아내=주인코드 [--assets 사진폴더] [--dry]

하는 일
1) 원고에 outfit 블록이 있으면 옷마다 옷장 번호를 찾고, 지금 가진 옷인지 확인한 뒤 이름·브랜드·사진 파일 이름을 옷장 것으로 채운다.
2) 팔았거나 반품했거나 옷장에 없는 옷은 같은 자리의 가진 옷으로 바꾼다. 바꿀 옷이 없으면 '추천'으로 표시한다(mine: false).
3) outfit 블록이 없으면 기온에 맞춰 새로 만든다. 그래서 코디가 빠지는 날이 없다.
원고에는 옷 번호·이름·색·사진 파일 이름만 쓴다. 값, 산 곳, 메모, 앱 주소는 쓰지 않는다. 같은 날 다시 돌려도 결과가 같다.
"""
import argparse, hashlib, itertools, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BLOCK = re.compile(r"^```outfit[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$", re.M)
WX = re.compile(r"^```weather[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$", re.M)
PHOTO = re.compile(r"^(?:cut-)?ph-[0-9a-z]+\.(?:jpg|webp|png)$")
SLOTS = ("outer", "knit", "shirt", "pants", "shoes", "scarf")
LABEL = {"outer": "아우터", "knit": "니트", "shirt": "셔츠", "pants": "바지", "shoes": "신발", "scarf": "소품"}
CAT = {"outer": ("아우터",), "knit": ("니트",), "shirt": ("셔츠", "티셔츠"), "pants": ("바지",), "shoes": ("신발",), "scarf": ("액세서리",)}
HEX = {"네이비": "#1F2A44", "블랙": "#1F1F21", "차콜": "#4B4E54", "그레이": "#8B8E93", "브라운": "#6B4A33", "베이지·카키": "#C9B48E", "베이지": "#D8C3A5",
       "블루": "#7FA3D6", "화이트": "#FAFAF7", "그린·올리브": "#5F6846", "핑크·레드": "#8E3B47", "퍼플": "#6E5F96"}
ACCENT = {"블루", "그린·올리브", "핑크·레드", "퍼플"}
DARK = {"네이비", "블랙", "차콜"}
WARM = {"브라운", "베이지·카키", "베이지"}


def s(v):
    return "" if v is None else str(v).strip()


def owned(i):
    return s(i.get("보유")) == "예" and s(i.get("반품상태")) in ("", "보유")


def slot_of(i):
    c, k = s(i.get("카테고리")), s(i.get("세부종류"))
    if c == "액세서리":
        return "scarf" if "머플러" in k or "스카프" in k else ""
    if c == "티셔츠" and "풀오버" in k:
        return "knit"
    return next((sl for sl, cs in CAT.items() if c in cs), "")


def color_name(i):
    c = re.sub(r"\(.*?\)", "", s(i.get("색상"))).strip()
    return c or s(i.get("색계열")) or "색 기록 없음"


def clean(t):
    t = re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", t)
    return re.sub(r"\s{2,}", " ", t).strip(" -/")


def photo_of(i, assets):
    """오려 둔 사진이 있으면 그것, 없으면 원래 사진. 색이 다른 사진은 쓰지 않는다."""
    p = s(i.get("사진"))
    if not PHOTO.match(p) or s(i.get("사진색")) == "다름":
        return ""
    cut = "cut-" + p.rsplit(".", 1)[0] + ".webp"
    if assets:
        if (assets / cut).is_file():
            return cut
        return p if (assets / p).is_file() else ""
    return p


def borrow(mineall, i):
    """같은 옷을 사이즈만 바꿔 다시 산 경우: 사진은 먼저 산 쪽에만 있을 때가 있어 그 사진을 같이 쓴다."""
    if s(i.get("사진")):
        return i
    key = lambda x: (norm(x.get("브랜드")), s(x.get("색계열")), norm(clean(s(x.get("상품명")))))
    b, c, n = key(i)
    for x in mineall:
        xb, xc, xn = key(x)
        if s(x.get("사진")) and c and (xb, xc) == (b, c) and n and xn and (xn.startswith(n) or n.startswith(xn)) and min(len(n), len(xn)) >= 8:
            return dict(i, 사진=x["사진"], 사진색=x.get("사진색"))
    return i


def norm(t):
    return re.sub(r"[^0-9a-z가-힣]", "", s(t).lower())


def words(t):
    return [w for w in re.split(r"[^0-9A-Za-z가-힣]+", s(t).lower()) if len(w) > 1]


def match(it, pool):
    """번호 없는 옷을 이름으로 찾는다. 브랜드가 같고 색이나 이름이 가장 많이 겹치는 한 벌만, 헷갈리면 찾지 않은 것으로 둔다."""
    b = norm(it.get("brand"))
    if not b:
        return None
    want = [w for w in words(it.get("name")) + words(it.get("short")) + words(it.get("colorName")) if norm(w) not in b]
    best = []
    for i in pool:
        if slot_of(i) != it.get("slot"):
            continue
        ib = norm(re.sub(r"\(.*?\)", "", s(i.get("브랜드"))))
        if not ib or not (b in ib or ib in b):
            continue
        hay = norm(s(i.get("상품명")) + s(i.get("세부종류")) + s(i.get("색상")))
        best.append((sum(norm(w) in hay for w in want) + (norm(it.get("colorName")) == norm(color_name(i))), owned(i), i))
    best.sort(key=lambda t: (-t[0], not t[1]))
    if not best or best[0][0] == 0 and len(best) > 1:
        return None
    if len(best) > 1 and best[0][:2] == best[1][:2]:
        return None
    return best[0][2]


def band(feels):
    return "겨울" if feels <= 0 else "쌀쌀" if feels <= 8 else "선선" if feels <= 15 else "따뜻"


def season_ok(i, b, sl):
    se, k = s(i.get("시즌")) or "사계절", s(i.get("세부종류"))
    if re.search(r"린넨|반팔|반바지", k):
        return b == "따뜻"
    if sl == "outer":
        if b == "겨울":
            return se == "가을겨울" and any(w in k for w in ("코트", "패딩", "파카"))
        if b == "쌀쌀":
            return se == "가을겨울" and "패딩" not in k
        return b == "선선" and se == "간절기"
    if sl == "knit":
        return b in ("겨울", "쌀쌀") and se in ("가을겨울", "사계절") and "재킷" not in k
    if sl == "scarf":
        return b == "겨울"
    return se != ("봄여름" if b in ("겨울", "쌀쌀") else "가을겨울")


def everyday(i, f):
    k = s(i.get("세부종류"))
    return abs(int(i.get("격식") or 3) - f) <= 1 and not re.search(r"트레이닝|러닝|클로그|오버셔츠|타이|벨트", k)


def pool(items, owner, sl, b, f, recent):
    out = [i for i in items if s(i.get("owner")) == owner and owned(i) and slot_of(i) == sl and s(i.get("색계열")) and season_ok(i, b, sl) and everyday(i, f)]
    return [i for i in out if i["id"] not in recent] or out


def jitter(day, i):
    return int(hashlib.md5((day + i["id"]).encode()).hexdigest()[:4], 16) / 65535


def harmony(ls, f):
    fam = [s(x.get("색계열")) for x in ls]
    sc = 10 - 4 * max(0, sum(c in ACCENT for c in fam) - 1) - 2.0 * (len(fam) - len(set(fam)))
    if "블랙" in fam and any(c in WARM for c in fam):
        sc -= 2.5
    if fam and fam[0] in DARK and any(c in DARK and c != fam[0] for c in fam[1:]):
        sc -= 1.5
    return sc - sum(abs(int(x.get("격식") or 3) - f) for x in ls) * .4 + sum(bool(s(x.get("사진"))) for x in ls) * .8


def pick(items, owner, day, b, f, recent):
    """가진 옷으로 한 벌. 자리마다 후보를 날짜로 섞어 열 벌까지만 보고 색 조합 점수가 가장 높은 것을 고른다."""
    use = [x for x in ("outer", "knit", "shirt", "pants", "shoes") if not (b == "따뜻" and x in ("outer", "knit")) and not (b == "선선" and x == "knit")]
    cand = {x: sorted(pool(items, owner, x, b, f, recent), key=lambda i: jitter(day, i))[:9] for x in use}
    if any(not v for v in cand.values()):
        cand = {k: v for k, v in cand.items() if v}
    if not cand:
        return {}
    best = max(itertools.product(*cand.values()), key=lambda c: harmony(c, f) + sum(jitter(day, i) for i in c) * .3)
    out = dict(zip(cand, best))
    sc = pool(items, owner, "scarf", b, f, recent) if b == "겨울" else []
    if sc:
        out["scarf"] = max(sc, key=lambda i: harmony([*best, i], f) + jitter(day, i) * .3)
    return out


SUGGEST = {  # 옷장에 없을 때만 쓰는 날씨 기준 추천: (짧은 이름, 색 이름, 색)
    "겨울": {"outer": ("롱 패딩", "아이보리", "#EFE9DC"), "knit": ("터틀넥 니트", "네이비", "#1F2A44"), "shirt": ("보온 이너", "화이트", "#FAFAF7"), "pants": ("기모 슬랙스", "차콜", "#4B4E54"), "shoes": ("앵클부츠", "블랙", "#1F1F21"), "scarf": ("울 머플러", "그레이", "#8B8E93")},
    "쌀쌀": {"outer": ("울 코트", "차콜", "#4B4E54"), "knit": ("라운드 니트", "아이보리", "#EFE9DC"), "shirt": ("긴팔 이너", "화이트", "#FAFAF7"), "pants": ("울 슬랙스", "네이비", "#1F2A44"), "shoes": ("로퍼", "블랙", "#1F1F21"), "scarf": ("얇은 스카프", "그레이", "#8B8E93")},
    "선선": {"outer": ("얇은 재킷", "베이지", "#D8C3A5"), "knit": ("얇은 가디건", "그레이", "#8B8E93"), "shirt": ("코튼 셔츠", "화이트", "#FAFAF7"), "pants": ("슬랙스", "네이비", "#1F2A44"), "shoes": ("로퍼", "브라운", "#6B4A33")},
    "따뜻": {"shirt": ("얇은 셔츠", "화이트", "#FAFAF7"), "pants": ("면 바지", "베이지", "#D8C3A5"), "shoes": ("스니커즈", "화이트", "#FAFAF7")},
}


def entry(sl, i, assets, base=None):
    """옷장 옷 한 벌을 원고 항목으로. 같은 옷을 그대로 쓸 때만 원고가 붙인 짧은 이름을 살린다."""
    base = base or {}
    brand = clean(s(i.get("브랜드")))
    e = {"slot": sl, "label": s(base.get("label")) or LABEL[sl], "id": i["id"], "mine": True,
         "short": s(base.get("short")) or clean(s(i.get("세부종류"))), "colorName": color_name(i)}
    hx = s(base.get("color")) or HEX.get(s(i.get("색계열")), "")
    if hx:
        e["color"] = hx
    e.update(brand=brand, name=s(base.get("name")) or (brand + " " + clean(s(i.get("상품명")))).strip())
    ph = photo_of(i, assets)
    if ph:
        e["photo"] = ph
    return e


def link_person(p, items, owner, day, b, f, recent, assets, log):
    who, mineall = s(p.get("who")), [i for i in items if s(i.get("owner")) == owner]
    mineall = [borrow(mineall, i) for i in mineall]
    byid = {i["id"]: i for i in mineall}
    rich = all(any(owned(i) and slot_of(i) == sl for i in mineall) for sl in ("outer", "pants", "shoes"))  # 한 벌을 다 꾸릴 수 있는 옷장인가
    fresh, out, used = None, [], set()
    for it in p.get("items") or []:
        sl = it.get("slot")
        if sl not in SLOTS:
            continue
        i = byid.get(s(it.get("id"))) or match(it, mineall)
        if i and owned(i):
            out.append(entry(sl, i, assets, it)); used.add(i["id"]); continue
        if i:
            log.append(f"{who} {it.get('name') or it.get('short')}({i['id']}): {s(i.get('보유'))}")
        if rich and (i or s(it.get("name")) or s(it.get("id"))):
            fresh = fresh if fresh is not None else pick(items, owner, day, b, f, recent)
            r = fresh.get(sl) or (min(pool(items, owner, sl, "겨울", f, recent), key=lambda x: jitter(day, x), default=None) if sl == "scarf" else None)
            if r and r["id"] not in used:
                log.append(f"  → {r['id']} {color_name(r)}로 바꿈"); out.append(entry(sl, r, assets)); used.add(r["id"]); continue
        if not rich:  # 옷장이 작은 사람: 오늘 날씨에 입을 만한 가진 옷이 있으면 그것부터
            c = [x for x in mineall if owned(x) and slot_of(x) == sl and season_ok(x, b, sl) and x["id"] not in used]
            c = [x for x in c if x["id"] not in recent] or c
            if c:
                r = min(c, key=lambda x: (not s(x.get("색계열")), jitter(day, x))); out.append(entry(sl, r, assets)); used.add(r["id"]); continue
        e = {k: it[k] for k in ("slot", "label", "short", "colorName", "color") if it.get(k)}
        e["mine"] = False
        if sl == "scarf" and re.search(r"우산|마스크|선글라스|장갑|모자", s(it.get("short"))):
            e["mine"] = None  # 옷이 아닌 챙길 것
        out.append({k: v for k, v in e.items() if v is not None})
    n = sum(bool(x.get("mine")) for x in out)
    total = sum(owned(i) for i in mineall)
    p = dict(p, items=out)
    p["from"] = "옷장에 있는 옷으로 골랐어요" if n and all(x.get("mine") is not False for x in out) else f"옷장 {n}벌 + 날씨에 맞춘 추천" if n else "옷장에 맞는 옷이 없어 날씨로 추천했어요" if total else "옷장 자료 없음 · 날씨 기준"
    return p


def recent_ids(day, days=3):
    out = set()
    fs = sorted(f for f in (ROOT / "weather/briefings").glob("20??-??-??.md") if f.stem < day)[-days:]
    for f in fs:
        m = BLOCK.search(f.read_text(encoding="utf-8"))
        if m:
            try:
                out |= {s(i.get("id")) for p in json.loads(m[1]).get("people", []) for i in p.get("items", []) if i.get("slot") != "scarf"}
            except ValueError:
                pass
    return out - {""}


def deg(v):
    v = round(float(v)); return f"영하 {-v}도" if v < 0 else f"{v}도"


def main(argv=None):
    a = argparse.ArgumentParser(description="오늘 코디를 옷장 자료와 잇기")
    a.add_argument("date"); a.add_argument("--wardrobe", required=True, type=Path); a.add_argument("--assets", type=Path)
    a.add_argument("--people", action="append", default=[], metavar="호칭=주인코드"); a.add_argument("--dry", action="store_true")
    a = a.parse_args(argv)
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", a.date):
        sys.exit("날짜를 YYYY-MM-DD로 주세요")
    path = ROOT / "weather/briefings" / (a.date + ".md")
    md = path.read_text(encoding="utf-8")
    items = json.loads(a.wardrobe.read_text(encoding="utf-8"))
    items = items if isinstance(items, list) else items.get("items") or items.get("옷") or []
    owners = dict(x.split("=", 1) for x in a.people)
    if not items or not owners:
        sys.exit("옷장 자료나 --people이 비어 있습니다")
    wx = WX.search(md); w = json.loads(wx[1]) if wx else {}
    now, today = w.get("now") or {}, w.get("today") or {}
    temps = [v for v in (now.get("feels"), today.get("min")) if isinstance(v, (int, float))]
    if not temps:
        sys.exit("weather 블록에 기온이 없습니다")
    feels, b = temps[0], band(temps[0])
    from datetime import date
    f = 2 if date.fromisoformat(a.date).weekday() >= 5 else 3
    recent, log = recent_ids(a.date), []
    m = BLOCK.search(md)
    if m:
        o = json.loads(m[1])
    else:
        log.append("outfit 블록이 없어 새로 만듦")
        lo, hi = today.get("min"), today.get("max")
        o = {"version": 2, "title": {"겨울": "머플러까지 챙기는 추운 날", "쌀쌀": "겉옷 안에 니트 한 겹", "선선": "겉옷 하나면 충분한 날", "따뜻": "얇게 입는 날"}[b],
             "basis": f"아침 체감 {deg(feels)} · 최저 {deg(lo)} · 최고 {deg(hi)}" if None not in (lo, hi) else f"아침 체감 {deg(feels)}", "people": []}
        for who, owner in owners.items():
            got = pick(items, owner, a.date, b, f, recent)
            rich = len(got) >= 4
            base = [entry(sl, got[sl], a.assets) for sl in SLOTS if sl in got] if rich else [dict(slot=sl, label=LABEL[sl], short=v[0], colorName=v[1], color=v[2]) for sl, v in SUGGEST[b].items()]
            o["people"].append({"who": who, "items": base})
    o["people"] = [link_person(p, items, owners[s(p.get("who"))], a.date, b, f, recent, a.assets, log) if s(p.get("who")) in owners else p for p in o.get("people", [])]
    block = "```outfit\n" + json.dumps(o, ensure_ascii=False, indent=1) + "\n```"
    if m:
        new = md[:m.start()] + block + md[m.end():]
    else:
        at = wx.end(); new = md[:at] + "\n\n## OUTFIT\n" + block + md[at:]
    for x in log:
        print(x)
    for p in o["people"]:
        print(p.get("who"), "·", p.get("from"), "·", " / ".join(f"{i.get('id') or '추천'} {i.get('short')}{'' if i.get('photo') or not i.get('mine') else '(사진 없음)'}" for i in p["items"]))
    if a.dry:
        return new
    if new != md:
        path.write_text(new, encoding="utf-8")
    return new


if __name__ == "__main__":
    main()
