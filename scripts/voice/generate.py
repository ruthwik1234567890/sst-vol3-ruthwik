#!/usr/bin/env python3
"""
Reproducible offline voice-acting generator for The Fourth Estate.

Reads all dialogue beats from src/story/acts.ts, ensures the four Piper TTS
voice models are cached in tools/voice-models/ (outside public/), synthesizes
each beat with speaker-matched tuning, and writes OGG Vorbis clips to
public/audio/voice/<beatId>.ogg.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import urllib.request
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf
from piper_tts.voice import PiperVoice, SynthesisConfig

ROOT_DIR = Path(__file__).resolve().parents[2]
ACTS_PATH = ROOT_DIR / "src" / "story" / "acts.ts"
MODELS_DIR = ROOT_DIR / "tools" / "voice-models"
OUT_DIR = ROOT_DIR / "public" / "audio" / "voice"

NAVGURUKUL_BASE = (
    "https://huggingface.co/navgurukul-ai-labs/text-to-speech-en-IN-piper/resolve/main/"
)

SPEAKER_VOICES: dict[str, dict[str, Any]] = {
    "ruthwik": {
        "model": "en_US-arctic-medium",
        "source": "piper",
        "speaker_id": 3,  # ksp (South Indian-English male, CMU ARCTIC)
        "length_scale": 0.98,
        "noise_scale": 0.5,
        "noise_w_scale": 0.333,
        "license": "CMU ARCTIC License (permissive)",
        "description": "Indian-English male (CMU ARCTIC ksp), confident channel owner",
    },
    "rohan": {
        "model": "en_US-arctic-medium",
        "source": "piper",
        "speaker_id": 17,  # gka (Indian-English male, CMU ARCTIC)
        "length_scale": 1.06,
        "noise_scale": 0.48,
        "noise_w_scale": 0.333,
        "license": "CMU ARCTIC License (permissive)",
        "description": "Indian-English male (CMU ARCTIC gka), deeper commanding sponsor",
    },
    "priya": {
        "model": "en_IN-spicor-medium",
        "source": "navgurukul_en_in",
        "speaker_id": None,
        "length_scale": 1.0,
        "noise_scale": 0.5,
        "noise_w_scale": 0.333,
        "license": "AGPL-3.0 (IISc SPICOR / navgurukul-ai-labs)",
        "description": "Indian-English female (SPICOR), area citizen",
    },
    "daniel": {
        "model": "en_US-arctic-medium",
        "source": "piper",
        "speaker_id": 13,  # aup (Indian-English male, CMU ARCTIC)
        "length_scale": 0.93,
        "noise_scale": 0.52,
        "noise_w_scale": 0.333,
        "license": "CMU ARCTIC License (permissive)",
        "description": "Indian-English male (CMU ARCTIC aup), brisk younger reporter",
    },
}


def load_beats_from_acts() -> list[dict[str, str]]:
    """Extract all dialogue beats directly from src/story/acts.ts via Node."""
    cmd = [
        "node",
        "--input-type=module",
        "-e",
        (
            "import { ACTS } from './src/story/acts.ts'; "
            "console.log(JSON.stringify(ACTS.flatMap(a => a.beats)));"
        ),
    ]
    res = subprocess.run(
        cmd,
        cwd=ROOT_DIR,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    beats = json.loads(res.stdout)
    if not isinstance(beats, list) or len(beats) == 0:
        raise RuntimeError(f"No beats found in {ACTS_PATH}")
    return beats


def ensure_model(model_name: str, source: str, models_dir: Path) -> Path:
    """Ensure .onnx and .onnx.json exist in models_dir, downloading if missing."""
    models_dir.mkdir(parents=True, exist_ok=True)
    onnx_path = models_dir / f"{model_name}.onnx"
    json_path = models_dir / f"{model_name}.onnx.json"
    if onnx_path.exists() and json_path.exists():
        return onnx_path

    if source == "piper":
        print(f"Downloading Piper voice {model_name} into {models_dir}...")
        subprocess.run(
            [
                sys.executable,
                "-m",
                "piper.download_voices",
                "--download-dir",
                str(models_dir),
                model_name,
            ],
            check=True,
        )
    elif source == "navgurukul_en_in":
        files = [
            (
                "en_IN-dataset=spicor-english-base=ljspeech-epochs=1089.onnx",
                onnx_path,
            ),
            (
                "en_IN-dataset=spicor-english-base=ljspeech-epochs=1089.onnx.json",
                json_path,
            ),
        ]
        for remote_name, target in files:
            if not target.exists():
                print(f"Downloading {remote_name} -> {target.name}...")
                urllib.request.urlretrieve(NAVGURUKUL_BASE + remote_name, target)
    else:
        raise ValueError(f"Unknown model source: {source}")

    if not onnx_path.exists() or not json_path.exists():
        raise FileNotFoundError(f"Failed to prepare model files for {model_name}")
    return onnx_path


def normalize_tts_text(text: str) -> str:
    """Clean punctuation for natural prosody in eSpeak/Piper."""
    cleaned = text.replace("—", ", ").replace("–", ", ")
    cleaned = re.sub(r"\bRTI\b", "R T I", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def apply_fade_and_gain(audio: np.ndarray, sr: int, target_peak: float = 0.89) -> np.ndarray:
    """Peak-normalize and apply short 8 ms fade-in/out to prevent clicks."""
    if len(audio) == 0:
        return audio
    out = audio.astype(np.float32, copy=True)
    peak = float(np.max(np.abs(out)))
    if peak > 1e-6:
        out *= target_peak / peak
    fade_len = min(int(0.008 * sr), len(out) // 4)
    if fade_len > 1:
        ramp = np.linspace(0.0, 1.0, fade_len, dtype=np.float32)
        out[:fade_len] *= ramp
        out[-fade_len:] *= ramp[::-1]
    return out


def synthesize_all(
    out_dir: Path,
    models_dir: Path,
    audio_format: str,
) -> None:
    beats = load_beats_from_acts()
    out_dir.mkdir(parents=True, exist_ok=True)

    loaded_voices: dict[str, PiperVoice] = {}
    for speaker_id, spec in SPEAKER_VOICES.items():
        model_path = ensure_model(spec["model"], spec["source"], models_dir)
        key = str(model_path)
        if key not in loaded_voices:
            loaded_voices[key] = PiperVoice.load(str(model_path))

    total_bytes = 0
    total_duration = 0.0

    for beat in beats:
        beat_id = beat["id"]
        speaker = beat["speaker"]
        style = beat.get("style", "speech")
        raw_text = beat["text"]
        if speaker not in SPEAKER_VOICES:
            raise KeyError(f"No voice configured for speaker '{speaker}' (beat {beat_id})")

        spec = SPEAKER_VOICES[speaker]
        voice = loaded_voices[str(models_dir / f"{spec['model']}.onnx")]

        length_scale = spec["length_scale"]
        if style == "shout":
            length_scale = max(0.85, length_scale * 0.96)
        elif style == "thought":
            length_scale = length_scale * 1.04

        syn_cfg = SynthesisConfig(
            speaker_id=spec["speaker_id"],
            length_scale=length_scale,
            noise_scale=spec["noise_scale"],
            noise_w_scale=spec["noise_w_scale"],
            normalize_audio=True,
            volume=1.0,
        )

        tts_text = normalize_tts_text(raw_text)
        chunks = list(voice.synthesize(tts_text, syn_cfg))
        if not chunks:
            raise RuntimeError(f"Piper returned empty audio for beat {beat_id}")

        sr = chunks[0].sample_rate
        waveform = np.concatenate([c.audio_float_array for c in chunks])
        waveform = apply_fade_and_gain(waveform, sr)
        duration = len(waveform) / sr
        total_duration += duration

        if audio_format == "ogg":
            out_path = out_dir / f"{beat_id}.ogg"
            sf.write(str(out_path), waveform, sr, format="OGG", subtype="VORBIS")
        else:
            out_path = out_dir / f"{beat_id}.wav"
            sf.write(str(out_path), waveform, sr, format="WAV", subtype="PCM_16")

        size = out_path.stat().st_size
        total_bytes += size
        print(
            f"{beat_id:8s} | {speaker:8s} | {duration:4.2f}s | {size / 1024:6.1f} KB | {tts_text}"
        )

    print(
        f"\nGenerated {len(beats)} clips ({total_duration:.1f}s total) -> "
        f"{total_bytes / 1024:.1f} KB ({total_bytes / (1024 * 1024):.2f} MB) in {out_dir}"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate Piper TTS voice clips for all story beats.")
    parser.add_argument("--out-dir", type=Path, default=OUT_DIR)
    parser.add_argument("--models-dir", type=Path, default=MODELS_DIR)
    parser.add_argument("--format", choices=["ogg", "wav"], default="ogg")
    args = parser.parse_args()
    synthesize_all(args.out_dir, args.models_dir, args.format)


if __name__ == "__main__":
    main()
