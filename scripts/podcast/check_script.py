#!/usr/bin/env python3
"""낭독 대본 검사 — 숫자 읽기, 기호, 인사·선정 이유 같은 군더더기, 반복 문장, 장 길이.

사용: python3 check_script.py 대본.md [--strict]
오류가 있으면 종료 코드 1. --strict이면 경고도 오류로 본다.
"""
import re
import sys
import difflib

from episode_script import parse_script, sentences

CHARS_PER_SEC = 5.2          # ko-KR-SunHiNeural 1.0배, 공백 제외 글자 기준 실측(2026-11-30 회차: 3,058자 → 590초)
ITEM_WARN_SEC = {"news": 150, "study": 360}
SENT_WARN_CHARS = 80

BANNED = [
    (r"안녕하(세요|십니까)|반갑습니다|좋은 아침", "인사말"),
    (r"(이|오늘|이번) 주제를 (고른|선정한|다루는) 이유|골랐습니다|선정했습니다|선정 이유", "주제를 고른 이유"),
    (r"전해 ?드리겠습니다|살펴보겠습니다|알아보겠습니다|시작하겠습니다|말씀드리겠습니다", "진행 멘트"),
    (r"이상으로|마치겠습니다|들어 주셔서|다음 시간에|내일 (또|다시) 뵙", "마무리 인사"),
    (r"(앞서|위에서|아까) (말씀드린|말한|설명한) (것처럼|대로)", "앞 내용 되풀이 예고"),
]
NATIVE_STANDALONE = r"(?<![가-힣])(열하나|열둘|열셋|열넷|스물하나|스물둘|서른하나)(?![가-힣])"


def check(path, strict=False):
    meta, groups = parse_script(open(path, encoding="utf-8").read())
    kind = meta.get("kind", "news")
    errors, warns = [], []

    def where(g, c):
        return f"[{g['label']} · {c['title'][:24]}]"

    all_sents = []
    total_chars = 0
    for g in groups:
        for c in g["chapters"]:
            body = c["text"]
            chars = len(re.sub(r"\s", "", body))
            total_chars += chars
            sec = chars / CHARS_PER_SEC
            if sec > ITEM_WARN_SEC.get(kind, 150):
                warns.append(f"{where(g, c)} 장 길이 약 {sec/60:.1f}분 — 화면에 맡길 세부를 덜어낼 것")
            for ln in body.split("\n"):
                if re.search(r"[0-9]", ln):
                    errors.append(f"{where(g, c)} 아라비아 숫자: {ln.strip()[:60]}")
                if re.search(r"[A-Za-z]", ln):
                    errors.append(f"{where(g, c)} 로마자(한글로 읽는 대로 적기): {ln.strip()[:60]}")
                m = re.findall(r"[%~/°±×÷=+&@#$^*<>\[\]{}|\\–—·]", ln)
                if m:
                    errors.append(f"{where(g, c)} 기호 {''.join(sorted(set(m)))} — 말로 풀어 적기: {ln.strip()[:60]}")
                for mm in re.finditer(r"점 ([영일이삼사오육칠팔구]{2,})", ln):
                    errors.append(f"{where(g, c)} 소수점 아래는 한 자씩 띄어 적기('점 {' '.join(mm.group(1))}'): …{ln[max(0, mm.start()-8):mm.end()+4]}…")
                if re.search(NATIVE_STANDALONE, ln):
                    warns.append(f"{where(g, c)} 고유어 수(열하나 등) 단독 사용 — 숫자 값이면 한자어(십일)로: {ln.strip()[:60]}")
                for pat, why in BANNED:
                    if re.search(pat, ln):
                        errors.append(f"{where(g, c)} {why}: {ln.strip()[:60]}")
            for s in sentences(body):
                if len(s) > SENT_WARN_CHARS:
                    warns.append(f"{where(g, c)} 긴 문장({len(s)}자) — 듣기 쉽게 둘로: {s[:50]}…")
                all_sents.append((s, where(g, c)))

    norm = lambda s: re.sub(r"[\s.,?!]", "", s)
    seen = {}
    for s, w in all_sents:
        k = norm(s)
        if len(k) < 8:
            continue
        if k in seen:
            errors.append(f"{w} 같은 문장 반복(처음: {seen[k]}): {s[:50]}")
        else:
            seen[k] = w
    keys = [(norm(s), s, w) for s, w in all_sents if len(norm(s)) >= 20]
    for i in range(len(keys)):
        for j in range(i + 1, min(len(keys), i + 60)):
            if keys[i][0] != keys[j][0] and difflib.SequenceMatcher(None, keys[i][0], keys[j][0]).ratio() > 0.85:
                warns.append(f"{keys[j][2]} 거의 같은 문장 반복({keys[i][2]}): {keys[j][1][:50]}")

    est = total_chars / CHARS_PER_SEC
    print(f"검사: {path}")
    print(f"  분류 {len(groups)}개 · 장 {sum(len(g['chapters']) for g in groups)}개 · 공백 제외 {total_chars:,}자 · 예상 길이 약 {est/60:.1f}분(1.0배)")
    for e in errors:
        print("  오류 " + e)
    for w in warns:
        print("  경고 " + w)
    if not errors and not warns:
        print("  통과")
    return 1 if errors or (strict and warns) else 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    sys.exit(check(sys.argv[1], "--strict" in sys.argv))
