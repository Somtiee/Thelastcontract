#!/usr/bin/env python3
"""Render every spoken line of the game to a small mono MP3 with Kokoro-82M (offline, no paid service).

  KOKORO_DIR=/path/with/kokoro-v1.0.onnx+voices-v1.0.bin  python3 tools/voice/render-vo.py [speaker ...]

Reads src/content/dialogue/*.json, barks.json, endings.json and narration.json; writes public/assets/vo/<speaker>/<key>.mp3 and the
manifest src/content/vo.json ({key: seconds}). key = FNV-1a 32 of "speaker|line" (src/audio/Voice.ts computes the
same), so a line whose text changes gets a new file and a stale one is deleted. Lines already rendered with the same
casting are skipped (tools/voice/.rendered.json). Never imported from src/.
"""
import glob, json, os, subprocess, sys, tempfile, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'assets', 'vo')
MANIFEST = os.path.join(ROOT, 'src', 'content', 'vo.json')
STATE = os.path.join(ROOT, 'tools', 'voice', '.rendered.json')
CAST = json.load(open(os.path.join(ROOT, 'tools', 'voice', 'cast.json')))['voices']

def fnv1a(s: str) -> str:
    h = 0x811c9dc5
    for b in s.encode('utf-8'):
        h ^= b; h = (h * 0x01000193) & 0xffffffff
    return f'{h:08x}'

def lines():
    found = {}
    def walk(o):
        if isinstance(o, dict):
            sp, ln = o.get('speaker'), o.get('line')
            if isinstance(sp, str) and isinstance(ln, str) and ln.strip() not in ('', '…', '...'):
                found[fnv1a(f'{sp}|{ln}')] = (sp, ln)
            for v in o.values(): walk(v)
        elif isinstance(o, list):
            for v in o: walk(v)
    for f in sorted(glob.glob(os.path.join(ROOT, 'src', 'content', 'dialogue', '*.json'))) + [
            os.path.join(ROOT, 'src', 'content', 'barks.json'), os.path.join(ROOT, 'src', 'content', 'endings.json')]:
        walk(json.load(open(f)))
    # The in-game narrator (src/content/narration.json).
    for e in json.load(open(os.path.join(ROOT, 'src', 'content', 'narration.json')))['narration']:
        for ln in e['lines']:
            found[fnv1a(f'narrator|{ln}')] = ('narrator', ln)
    # Endings: the Tier 1 narration is read by the narrator.
    for e in json.load(open(os.path.join(ROOT, 'src', 'content', 'endings.json')))['endings']:
        for ln in e.get('tier1', {}).get('text', []):
            found[fnv1a(f'narrator|{ln}')] = ('narrator', ln)
    return found

def spoken(text: str) -> str:
    # What the synthesiser reads: stage dashes become pauses, the em dash a comma.
    return text.replace('—', ', ').replace('–', ', ').replace('…', '...').replace(' -- ', ', ')

def main():
    only = set(sys.argv[1:])
    kdir = os.environ.get('KOKORO_DIR', '/home/user/tts')
    from kokoro_onnx import Kokoro
    import soundfile as sf
    k = Kokoro(os.path.join(kdir, 'kokoro-v1.0.onnx'), os.path.join(kdir, 'voices-v1.0.bin'))
    state = json.load(open(STATE)) if os.path.exists(STATE) else {}
    manifest = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {}
    want = lines()
    done = 0
    for key, (sp, text) in sorted(want.items(), key=lambda kv: kv[1]):
        c = CAST.get(sp)
        if not c or (only and sp not in only): continue
        sig = hashlib.sha1(json.dumps([text, c['voice'], c['speed'], c['lang'], c['semitones']]).encode()).hexdigest()[:12]
        dst = os.path.join(OUT, sp, f'{key}.mp3')
        if state.get(key) == sig and os.path.exists(dst) and key in manifest: continue
        a, sr = k.create(spoken(text), voice=c['voice'], speed=c['speed'], lang=c['lang'])
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t: tmp = t.name
        sf.write(tmp, a, sr)
        r = 2 ** (c['semitones'] / 12)
        # Pitch (tempo kept), a 60 Hz rumble cut, a gentle de-ess, a 10 ms lead, level to -16 LUFS under -2 dBTP.
        af = f"asetrate={int(sr * r)},aresample={sr},atempo={1 / r:.5f},highpass=f=70,deesser=i=0.25,adelay=10,loudnorm=I=-16:TP=-2:LRA=9"
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', af, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', dst], check=True)
        os.unlink(tmp)
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst], capture_output=True, text=True, check=True).stdout.strip())
        manifest[key] = round(dur, 2); state[key] = sig; done += 1
        if done % 25 == 0: print(f'[vo] {done} rendered…', flush=True)
    # Drop lines that no longer exist.
    for key in list(manifest):
        if key not in want:
            sp = None
            for d in glob.glob(os.path.join(OUT, '*', f'{key}.mp3')): os.unlink(d)
            manifest.pop(key, None); state.pop(key, None)
    json.dump(dict(sorted(manifest.items())), open(MANIFEST, 'w'), indent=0)
    json.dump(state, open(STATE, 'w'))
    total = sum(os.path.getsize(f) for f in glob.glob(os.path.join(OUT, '*', '*.mp3')))
    print(f'[vo] {done} rendered, {len(manifest)} lines, {sum(manifest.values()) / 60:.1f} min, {total / 1048576:.2f} MiB')

if __name__ == '__main__':
    main()
