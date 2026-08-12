# CHANGELOG

All notable changes to pi-brandly. Format: Conventional Commits + Keep a Changelog.

## [Unreleased]

### Added
- `.prides/` scaffolding — PRIDES lifecycle tracking (intent.json, gates config)
- `PRIDES.md` — methodology overview page
- `dev_notes/` — TASKS, PROGRESS, CHANGELOG, ARCHITECTURE tracking
- `brandly/dashboard/` — React + Vite dashboard (in progress; mock data being replaced with real extension data)
- `brandly/src/director.ts` — Superproduction Director (multi-shot orchestration)

### Changed
- Restructured repo: extension payload now lives under `brandly/` subdirectory
  (was at repo root). Root now holds project-level meta only.

## [0.1.0] — 2026-07-16

### Added
- **Superproduction Director** — multi-shot orchestrator (`brandly_director`):
  init → plan → next → complete → rework → assemble → deliver loop.
- **MiniMax Matrix integration** (`brandly_matrix`) — image analysis,
  image gen, video gen, with image-analysis fallback.
- **Advanced tools ported from brandly-plugin** (now ~27 tools total):
  - `brandly_assemble` — montage assembly via Remotion
  - `brandly_motion_graphics` — kinetic text, title reveals, stat counters
  - `brandly_brand_kit` — colors, fonts, logo, tone, voiceover, music prefs
  - `brandly_batch_variations` — A/B concept variations as separate projects
  - `brandly_auto_caption` — word-level captions with Remotion overlay
  - `brandly_scene_consistency` — lock character/product references across shots
- **Remotion video editing** — trim, concat, overlay, transition, text, audio,
  effects, resize, crop; render to mp4/webm/gif.
- **Auto-create media folders** (`imagen/`, `videgen/`, `audgen/`) at project
  root on `brandly_start`; auto-add to user's project `.gitignore`.

### Fixed
- Remotion easing & slide animation codegen in `brandly_motion_graphics`.
- Director's-cut assembly rendering (`fix(director): render the assembled Director's cut correctly`).

## [0.1.0-alpha] — 2026-07-11

### Added
- Initial pi-brandly extension — port of `brandly-plugin` (OpenCode) to Pi's ExtensionAPI.
- 20 `brandly_*` tools covering the full video pipeline.
- 8 specialized agents: trends, concept, script, asset, audio, publish,
  image analyzer, validation.
- Multi-provider support: Higgsfield, Kling, OpenArt, Magnific, Runway, Pika.
- Higgsfield Virality Predictor integration.
- Cost tracking and budget enforcement.
- User preference memory.
- INSTALL.md with setup and update instructions.
