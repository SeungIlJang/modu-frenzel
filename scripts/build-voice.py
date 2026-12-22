"""Makes the spoken cues in public/audio/voice/<cue>.wav from the texts in src/data/guide-cues.json.

Uses MeloTTS (MIT licence, code and Korean model) offline on this PC. The output is trimmed, normalised and
saved as 22.05 kHz mono 16-bit WAV, the same format as the synthesized tones. Rerun after changing a text.
To use a recorded voice instead, put <cue>.wav files with the same names in public/audio/voice/.

Setup (once):
  uv venv .tts --python 3.10
  uv pip install --python .tts torch --index-url https://download.pytorch.org/whl/cpu
  uv pip install --python .tts git+https://github.com/myshell-ai/MeloTTS.git python-mecab-ko
  .tts/Scripts/python -m unidic download
Run (all cues, or only the ids given):
  .tts/Scripts/python scripts/build-voice.py [id ...]
"""
import importlib.util
import json
import os
import sys
import sysconfig
import tempfile
import types


def use_mecab_ko():
    """MeloTTS's Korean step (g2pkk) wants "eunjeon" on Windows and tries to pip-install it into whatever pip is on
    PATH. Use python-mecab-ko instead. Its "mecab" folder shares a case-insensitive path with mecab-python3's
    "MeCab" on Windows, so it is loaded by file path under the name it imports itself as."""
    pkg = os.path.join(sysconfig.get_paths()["purelib"], "MeCab")
    spec = importlib.util.spec_from_file_location("mecab", os.path.join(pkg, "__init__.py"), submodule_search_locations=[pkg])
    mod = importlib.util.module_from_spec(spec)
    sys.modules["mecab"] = mod
    spec.loader.exec_module(mod)
    import g2pkk.g2pkk as g

    g.G2p.check_mecab = lambda self: None
    g.G2p.get_mecab = lambda self: mod.MeCab()
    # The folder now holds python-mecab-ko, so MeloTTS's Japanese module (imported but unused here) gets a stub.
    sys.modules["MeCab"] = types.SimpleNamespace(Tagger=lambda *a, **k: None)


use_mecab_ko()

import librosa
import numpy as np
import soundfile as sf
from melo.api import TTS

RATE = 22050
SPEED = 0.9  # a little slower than default: calm guidance
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

with open(os.path.join(ROOT, "src", "data", "guide-cues.json"), encoding="utf-8") as f:
    cues = json.load(f)["cues"]

out_dir = os.path.join(ROOT, "public", "audio", "voice")
os.makedirs(out_dir, exist_ok=True)
model = TTS(language="KR", device="cpu")
speaker = model.hps.data.spk2id["KR"]

only = set(sys.argv[1:])
made = []
for cue_id, cue in cues.items():
    text = cue["text"].strip()
    if not text:
        continue
    if only and cue_id not in only:
        made.append(cue_id)
        continue
    with tempfile.TemporaryDirectory() as tmp:
        raw = os.path.join(tmp, "raw.wav")
        model.tts_to_file(text, speaker, raw, speed=SPEED, quiet=True)
        audio, sr = librosa.load(raw, sr=RATE, mono=True)
    audio, _ = librosa.effects.trim(audio, top_db=35)
    pad = np.zeros(int(0.05 * RATE), dtype=audio.dtype)
    audio = np.concatenate([pad, audio, pad])
    audio = audio / max(1e-6, float(np.max(np.abs(audio)))) * 0.8
    sf.write(os.path.join(out_dir, f"{cue_id}.wav"), audio, RATE, subtype="PCM_16")
    made.append(cue_id)
    print(cue_id, f"{len(audio) / RATE:.2f}s", text)

# The web player reads this list instead of probing for files.
with open(os.path.join(out_dir, "index.json"), "w", encoding="utf-8") as f:
    json.dump(made, f)
