# Tools Inventory

Concise inventory of the 5 unpacked tools available in `tools/`:

- **`tools/agentic-awesome-skills/`** — 3D, scroll choreography, and animation skills library.
- **`tools/lemo-opuscar/`** — Film directing, framing, silhouette, and pacing principles.
- **`tools/ponytail/`** — Token-efficient, clean modular engineering and test discipline.
- **`tools/sculta/`** — Pure-Rust/WASM headless 3D polyhedral modeling engine for articulated `.glb` exports and quad `.png` renders.
- **`tools/unslop/`** — Quiet editorial UI design craft with zero AI slop.

## Local-only setup

The entire `tools/` directory is intentionally ignored by Git. Keep it on the
local machine for app and model development, but do not commit it.

If `tools/` is missing later, restore it from the trusted project backup or
the original vendor sources. The voice models are separately reproducible:
install `piper-tts` and `soundfile`, then run
`python scripts/voice/generate.py` from the repository root. That command
downloads missing `.onnx` voice weights into `tools/voice-models/` and
regenerates the lightweight clips in `public/audio/voice/`.
