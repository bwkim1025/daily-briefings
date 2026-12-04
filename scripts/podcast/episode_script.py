"""회차 대본(.md) 읽기.

형식
---
kind: news            # news 또는 study
date: 2026-11-30
title: 땡이네 뉴스 — 2026년 11월 30일
---
# weather | 날씨                       ← 분류(뉴스=분야 키, 공부=과목 키) | 화면·목차에 보일 이름
## todays-story | 부산 아침 6도·낮 19도   ← 앱 화면 항목 id | 목차 제목(화면 제목을 줄인 것)
읽을 본문…

- 뉴스의 항목 id는 분야 화면의 id(todays-story, item-0-0 …), 공부는 item-<과목키>-<번호>.
- '>'로 시작하는 줄은 메모로 보고 읽지 않는다.
"""
import re


def parse_script(text):
    meta = {}
    body = text
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if m:
        for ln in m.group(1).splitlines():
            if ":" in ln:
                k, v = ln.split(":", 1)
                meta[k.strip()] = v.split("#", 1)[0].strip()
        body = text[m.end():]
    groups = []
    g = c = None
    for ln in body.splitlines():
        if ln.startswith("# "):
            key, _, label = ln[2:].partition("|")
            g = {"key": key.strip(), "label": (label or key).strip(), "chapters": []}
            groups.append(g)
            c = None
        elif ln.startswith("## "):
            if g is None:
                raise ValueError("'## 장' 앞에 '# 분류' 줄이 필요합니다: " + ln)
            cid, _, title = ln[3:].partition("|")
            c = {"id": cid.strip(), "title": (title or cid).strip(), "text": ""}
            g["chapters"].append(c)
        elif ln.startswith(">"):
            continue
        elif c is not None:
            c["text"] += ln + "\n"
    for g in groups:
        for c in g["chapters"]:
            c["text"] = re.sub(r"\n{3,}", "\n\n", c["text"]).strip()
        g["chapters"] = [c for c in g["chapters"] if c["text"]]
    groups = [g for g in groups if g["chapters"]]
    return meta, groups


def sentences(text):
    parts = re.split(r"(?<=[.?!])\s+", text.replace("\n", " "))
    return [p.strip() for p in parts if p.strip()]
