# Voice Acting Pipeline

Pre-generated offline TTS voice acting for all 20 dialogue beats in `src/story/acts.ts`, powered by **Piper TTS** (`OHF-Voice/piper1-gpl` / `piper-tts`) and **Ogg Vorbis** (`soundfile`).

## Regenerate All Clips

Install the Python dependencies once:

```bash
pip install piper-tts soundfile
```

Run the single reproducible generator command from the repository root:

```bash
python scripts/voice/generate.py
```

The script:
1. Reads all 20 dialogue beats directly from `src/story/acts.ts` (using Node's native TypeScript execution).
2. Downloads any missing voice models into `tools/voice-models/` (kept outside `public/`).
3. Synthesizes each beat with character-specific pacing and writes `public/audio/voice/<beatId>.ogg`.

## Cast & Voice Models

| Character | Role | Piper Voice Model | License |
|---|---|---|---|
| **Ruthwik** | News channel owner & co-reporter (male, confident) | `en_US-arctic-medium` (`speaker_id=3`, `ksp` — South Indian-English male) | CMU ARCTIC License (permissive) |
| **Rohan** | Sponsor / mall tycoon (male, deeper, commanding) | `en_US-arctic-medium` (`speaker_id=17`, `gka` — Indian-English male) | CMU ARCTIC License (permissive) |
| **Priya** | Area citizen (female) | `en_IN-spicor-medium` (`navgurukul-ai-labs/text-to-speech-en-IN-piper` — IISc SPICOR Indian-English female) | AGPL-3.0 |
| **Daniel** | Investigative reporter (male, younger/brisk) | `en_US-arctic-medium` (`speaker_id=13`, `aup` — Indian-English male) | CMU ARCTIC License (permissive) |

Engine: `piper-tts` (`OHF-Voice/piper1-gpl`, GPL-3.0-or-later).

## Runtime Playback

- `src/audio/voicePlayer.ts` manages a single `HTMLAudioElement`, defaulting to **off** (`localStorage` key `fourth-estate:voice-enabled`) to respect browser autoplay policies.
- `src/ui/hud.ts` renders the top-right **Voice: Off / On** toggle button.
- `src/ui/comicOverlay.ts` calls `voicePlayer.syncActiveBeats(activeBeats)` on every update from `getActiveBeats(progress)`:
  - Plays a beat's clip once when it becomes active.
  - Stops playback when the beat deactivates or another beat becomes active.
  - Never replays while the same beat remains active.
  - Ignores missing audio files and autoplay rejections gracefully.
