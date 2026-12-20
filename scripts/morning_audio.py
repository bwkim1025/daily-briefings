"""Produce the Korean daily episode. Never substitute an earlier recording."""
import base64, json, os, re, subprocess, time
import urllib.error, urllib.request
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

MODEL = 'gemini-3.8-flash-tts'
ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions'
RATE = 24000
BPS = RATE * 2
CATS = set('weather financial medpolicy health tech realestate sports parenting liquor'.split())


def require(ok, msg):
    if not ok:
        raise SystemExit(msg)


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def write(path, data, indent=2):
    Path(path).write_text(json.dumps(data, ensure_ascii=False, indent=indent) + '\n', encoding='utf-8')


def render(text, key):
    payload = dict(model=MODEL, input=[dict(type='user_input', content=[
        dict(type='text', text=text, annotations=[dict(type='speech_metadata',
             style='A clear, warm and calm Korean radio presenter. Natural standard Korean, even pace. Read numbers and medical terms distinctly.')])])],
        response_format=dict(type='audio'), generation_config=dict(speech_config=[dict(voice='Kore')]))
    req = urllib.request.Request(ENDPOINT, data=json.dumps(payload).encode(),
        headers={'Content-Type': 'application/json', 'x-goog-api-key': key})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=160) as res:
                obj = json.load(res)
            break
        except urllib.error.HTTPError as err:
            code = err.code
            try:
                detail = json.load(err).get('error', {})
                msg = str(detail.get('message', '')).replace(key, '[redacted]')
                msg = re.sub(r'AIza[\w-]+|https?://\S+', '[redacted]', msg)
            except Exception:
                msg = ''
            print('Gemini HTTP', code, msg[:210].replace('\n', ' '), flush=True)
            require(code in (429, 500, 502, 503, 504) and attempt < 2, 'Synthesis stopped')
            time.sleep(35 * (attempt + 1))
        except (TimeoutError, urllib.error.URLError):
            require(attempt < 2, 'Gemini connection failed')
            time.sleep(10)
    blocks = [block for step in obj.get('steps', []) if step.get('type') == 'model_output'
              for block in step.get('content', []) if block.get('type') == 'audio' and block.get('data')]
    require(blocks, 'No Gemini audio returned')
    raw = base64.b64decode(blocks[-1]['data'])
    if raw[:4] in (b'RIFF', b'RF64', b'OggS', b'fLaC') or raw.startswith(b'ID3'):
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', 'pipe:0', '-ac', '1',
                              '-ar', str(RATE), '-f', 's16le', 'pipe:1'],
                             input=raw, stdout=subprocess.PIPE, check=True).stdout
    else:
        require('pcm' in str(blocks[-1].get('mime_type', '')).lower() or
                'l16' in str(blocks[-1].get('mime_type', '')).lower(), 'Unsupported audio format')
    secs = len(raw) / BPS
    require(len(raw) % 2 == 0 and max(2, len(text) / 18) < secs < len(text) * 0.7 + 8,
            'Abnormal chapter duration')
    samples = memoryview(raw).cast('h')[::12]
    require(sum(abs(i) > 160 for i in samples) > len(samples) * 0.04, 'Mostly silent chapter')
    return raw


def main():
    day = os.getenv('AIR_DATE') or datetime.now(ZoneInfo('Asia/Seoul')).date().isoformat()
    require(date.fromisoformat(day).isoformat() == day, 'Use YYYY-MM-DD')
    feed = {'bwkim1025/daily-briefings': 'news', 'bwkim1025/study': 'study'}[os.environ['GITHUB_REPOSITORY']]
    app = Path('assets/podcast-listen.json')
    idx = Path('audio/index.json')
    out = Path('audio') / (day + '.mp3')
    script = read('audio/scripts/' + day + '.json')
    player = read(app)
    archive = read(idx) if idx.exists() else {'episodes': []}
    episodes = archive['episodes']
    require(script['date'] == day and script['feed'] == feed == player['kind'], 'Feed or date mismatch')
    in_app = day in player['episodes']
    in_rss = any(ep['date'] == day for ep in episodes)
    if in_app and in_rss and out.exists():
        print('Episode already published. Nothing to change.')
        return
    require(not (in_app or in_rss or out.exists()), 'Partial or pre-existing episode, refusing overwrite')
    items = script['chapters']
    require(1 <= len(items) <= 40 and 0 < len(script['title']) <= 160, 'Invalid manifest')
    require(sum(len(it['text']) for it in items) <= 26000, 'Narration too long')
    for it in items:
        require(all(isinstance(it.get(k), str) and it[k].strip() for k in ('text','id','label','group','title')),
                'Missing chapter fields')
        require(24 <= len(it['text']) <= 2200, 'Check chapter length')
    if feed == 'news':
        require(set(it['cat'] for it in items) == CATS and all(it['group'] == it['cat'] for it in items),
                'Missing news category')
        require(all(Path(cat, 'briefings', day + '.md').is_file() for cat in CATS), 'Article missing')
    else:
        require(len(list(Path('briefings').glob(day + '-day*.md'))) == 1, 'Study briefing missing')
    key = os.environ.pop('GEMINI_API_KEY', '')
    require(key, 'GEMINI_API_KEY missing')
    chapters, clips = [], []
    elapsed = 0
    pcm = Path(os.environ['RUNNER_TEMP']) / ('morning-' + feed + '.pcm')
    with pcm.open('wb') as target:
        for n, item in enumerate(items):
            print('Rendering chapter', n+1, 'of', len(items), flush=True)
            audio = render(item['text'], key)
            start = round(elapsed / BPS, 2)
            chapters.append(dict(start=start, **{k:item[k] for k in ('label','title','group','id','cat') if k in item}))
            clips.append(dict(key='ch%02d' % (n+1), label=item['label'], title=item['title'],
                              startSec=start, durationSec=round(len(audio)/BPS, 2), kind='item'))
            target.write(audio)
            target.write(b'\0' * int(BPS * 0.5))
            elapsed = target.tell()
            print('Verified chapter duration', round(len(audio)/BPS, 2), flush=True)
    subprocess.run(['ffmpeg','-loglevel','error','-n','-f','s16le','-ar',str(RATE),'-ac','1','-i',str(pcm),
                    '-af','loudnorm=I=-17:TP=-1.5:LRA=9','-ar',str(RATE),'-ac','1','-c:a','libmp3lame',
                    '-b:a','80k','-metadata','title='+script['title'],'-metadata','artist=땡이네',str(out)],check=True)
    pcm.unlink()
    probe = subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration',
                                     '-of','default=nk=1:nw=1',str(out)])
    size = out.stat().st_size
    require(abs(float(probe) - elapsed/BPS) < 1 and 15000 < size < 48000000, 'MP3 failed verification')
    subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(out),'-f','null','-'], check=True)
    seconds = round(float(probe))
    record = dict(date=day, title=script['title'], durationSec=seconds)
    player['episodes'][day] = dict(**record, audio=out.as_posix(), chapters=chapters)
    episodes.append(dict(**record, feed=feed, duration='%d:%02d' % divmod(seconds,60),
                         bytes=size, clips=clips, model=MODEL,
                         publishedAt=datetime.now(ZoneInfo('Asia/Seoul')).isoformat(timespec='seconds')))
    episodes.sort(key=lambda ep:ep['date'], reverse=True)
    write(idx, archive)
    write(app, player, 1 if feed == 'news' else 2)
    subprocess.run(['git','add','--force','--',str(out),str(idx),str(app)], check=True)
    print('Verified', MODEL, day, feed, seconds, 'seconds', size, 'bytes', len(chapters), 'chapters')


if __name__ == '__main__':
    main()
