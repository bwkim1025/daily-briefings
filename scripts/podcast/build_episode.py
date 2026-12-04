#!/usr/bin/env python3
"""회차 음원 만들기 — 대본(.md) 하나로 장(챕터)이 들어간 MP3와 앱·팟캐스트용 목차를 만든다.

사용
  python3 build_episode.py 대본.md --out 출력폴더 \
      [--base-url https://ddang-podcast.bwkim1025.workers.dev/listen] \
      [--app-url https://bwkim1025.github.io/daily-briefings] \
      [--cover 표지.jpg] [--clips] [--voice ko-KR-SunHiNeural] [--rate +0%]

만드는 파일(출력폴더/<날짜>…)
  <날짜>.mp3            한 파일 음원. ID3 장(CHAP/CTOC) 포함 — 애플 팟캐스트·포켓캐스트·오버캐스트·안테나팟 등에서 장 이동
  <날짜>.json           앱 재생기용(podcast-listen.json 형식, episode.chapters 포함)
  <날짜>.chapters.json  팟캐스팅 2.0 장 파일(<podcast:chapters>로 연결)
  <날짜>.rss-item.xml   RSS <item> 견본(설명란에 시각 목차 포함)
  <날짜>.notes.txt      시각 목차 글(팟캐스트 설명란 붙여넣기용)
  <날짜>/all-<분류>.mp3 --clips일 때만. 예전 앱(분야별 클립 방식)과 호환용

필요: edge-tts(pip install edge-tts), ffmpeg
"""
import argparse
import asyncio
import email.utils
import datetime
import json
import os
import shutil
import ssl
import subprocess
import sys
import tempfile
import wave
from xml.sax.saxutils import escape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from episode_script import parse_script  # noqa: E402

SR = 24000
GAP_CHAPTER = 0.7   # 장 사이 쉼(초)
GAP_GROUP = 1.4     # 분류 사이 쉼(초)


def tts(text, out_mp3, voice, rate):
    import edge_tts
    ca = os.environ.get("SSL_CERT_FILE") or (os.path.expanduser("~/.ccr/ca-bundle.crt") if os.path.exists(os.path.expanduser("~/.ccr/ca-bundle.crt")) else None)
    if ca:
        ctx = ssl.create_default_context(cafile=ca)
        for mod in ("edge_tts.communicate", "edge_tts.network"):
            try:
                m = __import__(mod, fromlist=["x"])
                m.SSL_CTX = ctx
            except Exception:
                pass
    for attempt in range(3):
        try:
            asyncio.run(edge_tts.Communicate(text, voice, rate=rate).save(out_mp3))
            return
        except Exception:
            if attempt == 2:
                raise


def to_wav(src, dst):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", str(SR), "-sample_fmt", "s16", dst], check=True)


def read_pcm(path):
    with wave.open(path, "rb") as w:
        return w.readframes(w.getnframes())


def silence(sec):
    return b"\x00\x00" * int(SR * sec)


def write_wav(path, pcm):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm)


def _ffesc(v):
    return "".join("\\" + ch if ch in "=;#\\\n" else ch for ch in str(v))


def encode_tagged_mp3(wav, mp3, meta, chapters, total, cover=None, kbps=64):
    """인코딩과 태그를 ffmpeg 한 번에 — 장(CHAP)·목차(CTOC) 프레임이 시간 순서대로 기록된다."""
    lines = [";FFMETADATA1",
             "title=" + _ffesc(meta["title"]),
             "artist=" + _ffesc(meta.get("artist", "땡이네 " + ("공부" if meta.get("kind") == "study" else "뉴스"))),
             "album=" + _ffesc("땡이네 팟캐스트"),
             "genre=Podcast",
             "date=" + _ffesc(meta["date"]),
             "language=kor",
             "comment=" + _ffesc(notes_text(chapters))]
    for i, c in enumerate(chapters):
        end = chapters[i + 1]["start"] if i + 1 < len(chapters) else total
        lines += ["[CHAPTER]", "TIMEBASE=1/1000", f"START={int(c['start'] * 1000)}", f"END={int(end * 1000)}",
                  "title=" + _ffesc(c["label"] + " · " + c["title"])]
    metaf = wav + ".ffmeta"
    open(metaf, "w", encoding="utf-8").write("\n".join(lines) + "\n")
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", wav, "-i", metaf]
    if cover:
        cmd += ["-i", cover]
    cmd += ["-map", "0:a", "-map_metadata", "1", "-map_chapters", "1"]
    if cover:
        cmd += ["-map", "2:v", "-c:v", "mjpeg" if not cover.lower().endswith(".png") else "png", "-disposition:v", "attached_pic",
                "-metadata:s:v", "title=cover", "-metadata:s:v", "comment=Cover (front)"]
    cmd += ["-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-ac", "1", "-ar", str(SR), "-id3v2_version", "3", "-write_id3v1", "0", mp3]
    subprocess.run(cmd, check=True)


def hms(sec):
    s = int(sec)
    return f"{s//3600:d}:{s%3600//60:02d}:{s%60:02d}" if s >= 3600 else f"{s//60:02d}:{s%60:02d}"


def notes_text(chapters):
    lines = []
    last = None
    for c in chapters:
        if c["group"] != last:
            lines.append(f"{hms(c['start'])} {c['label']} — {c['title']}")
            last = c["group"]
        else:
            lines.append(f"{hms(c['start'])}   {c['title']}")
    return "\n".join(lines)


def screen_url(app_url, kind, date, c):
    if not app_url or not c.get("id"):
        return None
    app_url = app_url.rstrip("/")
    if kind == "news":
        return f"{app_url}/{c['group']}/?date={date}#{c['id']}"
    return f"{app_url}/?date={date}#{c['id']}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script")
    ap.add_argument("--out", required=True)
    ap.add_argument("--base-url", default="")
    ap.add_argument("--app-url", default="")
    ap.add_argument("--cover")
    ap.add_argument("--voice", default="ko-KR-SunHiNeural")
    ap.add_argument("--rate", default="+0%")
    ap.add_argument("--kbps", type=int, default=64)
    ap.add_argument("--clips", action="store_true")
    ap.add_argument("--no-announce", action="store_true", help="분류 첫 장 앞에 분류 이름(예: '경제.')을 붙이지 않음")
    ap.add_argument("--skip-check", action="store_true")
    a = ap.parse_args()

    if not a.skip_check:
        import check_script
        if check_script.check(a.script) != 0:
            sys.exit("대본 검사에서 오류가 나와 멈춥니다(검사 결과 위). 고친 뒤 다시 실행하세요.")

    meta, groups = parse_script(open(a.script, encoding="utf-8").read())
    kind, date = meta.get("kind", "news"), meta["date"]
    meta.setdefault("title", ("땡이네 공부 — " if kind == "study" else "땡이네 뉴스 — ") + date)
    os.makedirs(a.out, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="ep-")
    pcm = b""
    chapters = []
    group_spans = []
    try:
        n = 0
        for gi, g in enumerate(groups):
            if gi > 0:
                pcm += silence(GAP_GROUP)
            g_start = len(pcm) // 2 / SR
            for ci, c in enumerate(g["chapters"]):
                if ci > 0:
                    pcm += silence(GAP_CHAPTER)
                text = c["text"]
                if ci == 0 and not a.no_announce:
                    text = g["label"] + ".\n" + text
                mp3p, wavp = os.path.join(tmp, f"{n:03d}.mp3"), os.path.join(tmp, f"{n:03d}.wav")
                tts(text, mp3p, a.voice, a.rate)
                to_wav(mp3p, wavp)
                start = len(pcm) // 2 / SR
                pcm += read_pcm(wavp)
                chapters.append({"start": round(start, 2), "title": c["title"], "group": g["key"], "label": g["label"], "id": c["id"]})
                print(f"  {hms(start)} {g['label']} · {c['title']}", flush=True)
                n += 1
            group_spans.append((g, g_start, len(pcm) // 2 / SR))
        pcm += silence(0.8)
        total = round(len(pcm) // 2 / SR, 2)
        full_wav = os.path.join(tmp, "full.wav")
        write_wav(full_wav, pcm)
        mp3_name = f"{date}.mp3"
        mp3_path = os.path.join(a.out, mp3_name)
        encode_tagged_mp3(full_wav, mp3_path, meta, chapters, total, a.cover, a.kbps)

        base = a.base_url.rstrip("/")
        audio_url = f"{base}/{kind}/{mp3_name}" if base else mp3_name
        chapters_url = f"{base}/{kind}/{date}.chapters.json" if base else f"{date}.chapters.json"

        clips = []
        if a.clips:
            cdir = os.path.join(a.out, date)
            os.makedirs(cdir, exist_ok=True)
            for g, s, e in group_spans:
                p = os.path.join(cdir, f"all-{g['key']}.mp3")
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{s:.2f}", "-to", f"{e:.2f}", "-i", full_wav, "-c:a", "libmp3lame", "-b:a", f"{a.kbps}k", "-ac", "1", p], check=True)
                clips.append({"key": "all-" + g["key"], "kind": "group", "group": g["key"], "label": g["label"], "durationSec": round(e - s), "audio": (f"{base}/{kind}/{date}/all-{g['key']}.mp3" if base else f"{date}/all-{g['key']}.mp3")})

        # 앱 재생기용 JSON
        label_prefix = "공부" if kind == "study" else "뉴스"
        items = []
        counters = {}
        for c in chapters:
            counters[c["group"]] = counters.get(c["group"], 0) + 1
            it = {"n": f"{c['label']} {counters[c['group']]}" if kind == "news" else len(items) + 1, "id": c["id"], "title": c["title"], "covered": True}
            if kind == "news":
                it["cat"] = c["group"]
            items.append(it)
        ep_chapters = []
        for c in chapters:
            d = {"start": c["start"], "title": c["title"], "group": c["group"], "label": c["label"], "id": c["id"]}
            if kind == "news":
                d["cat"] = c["group"]
            ep_chapters.append(d)
        listen = {"kind": kind, "labelPrefix": label_prefix, "listenBase": base, "episode": {
            "date": date, "title": meta["title"], "audio": audio_url, "durationSec": round(total),
            "chaptersUrl": chapters_url, "chapters": ep_chapters, "items": items}}
        if clips:
            listen["episode"]["clips"] = clips
        json.dump(listen, open(os.path.join(a.out, f"{date}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)

        # 팟캐스팅 2.0 장 파일
        pc = {"version": "1.2.0", "chapters": []}
        for c in chapters:
            d = {"startTime": c["start"], "title": c["label"] + " · " + c["title"]}
            u = screen_url(a.app_url, kind, date, c)
            if u:
                d["url"] = u
            pc["chapters"].append(d)
        json.dump(pc, open(os.path.join(a.out, f"{date}.chapters.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)

        notes = notes_text(chapters)
        open(os.path.join(a.out, f"{date}.notes.txt"), "w", encoding="utf-8").write(notes + "\n")
        size = os.path.getsize(mp3_path)
        pub = email.utils.format_datetime(datetime.datetime.fromisoformat(date + "T06:30:00+09:00"))
        app_line = ""
        if a.app_url:
            app_line = f"\n\n화면에서 자세히 읽기: {a.app_url.rstrip('/')}/?date={date}"
        desc = notes + app_line
        item = f"""<item>
  <title>{escape(meta['title'])}</title>
  <guid isPermaLink="false">ddang-{kind}-{date}</guid>
  <pubDate>{pub}</pubDate>
  <enclosure url="{escape(audio_url)}" length="{size}" type="audio/mpeg"/>
  <itunes:duration>{int(total)}</itunes:duration>
  <itunes:episodeType>full</itunes:episodeType>
  <description><![CDATA[{desc}]]></description>
  <content:encoded><![CDATA[<p>{'<br>'.join(escape(l) for l in desc.splitlines())}</p>]]></content:encoded>
  <podcast:chapters url="{escape(chapters_url)}" type="application/json+chapters"/>
</item>
"""
        open(os.path.join(a.out, f"{date}.rss-item.xml"), "w", encoding="utf-8").write(item)
        print(f"완료: {mp3_path} · {hms(total)} · 장 {len(chapters)}개 · {size/1e6:.1f}MB")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
