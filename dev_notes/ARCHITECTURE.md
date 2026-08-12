# ARCHITECTURE

> System design for pi-brandly — AI product video orchestrator for Pi.

## Overview

pi-brandly is a [Pi extension](https://github.com/earendil-works/pi-coding-agent)
that turns a product idea or image into a platform-ready marketing video. It
orchestrates a multi-agent pipeline across AI generation providers, with strict
cost control, quality validation, and multi-platform publishing.

```
product idea / image
        │
        ▼
┌─────────────────────────────────────────────────────────┐
│  Pipeline (state machine, one project = one UUID)        │
│                                                          │
│  init → trends → concept → script → asset                  │
│              → audio → validate → publish → done           │
│                                                           │
│  Director mode: init → plan → next×N → assemble → deliver │
└─────────────────────────────────────────────────────────┘
        │
        ▼
   rendered MP4 (+ captions, brand kit, virality score)
```

## Repository layout

```
pi-brandly/
├── .prides/                 # PRIDES lifecycle (intent, gates)
├── dev_notes/               # TASKS, PROGRESS, CHANGELOG, ARCHITECTURE
├── PRIDES.md                # methodology overview
├── package.json             # Pi extension manifest (pi.extensions → ./brandly/src/index.ts)
├── tsconfig.json
├── INSTALL.md, README.md, PLAN.md
└── brandly/                 # ← the extension payload
    ├── src/
    │   ├── index.ts         # ExtensionAPI entrypoint; registers all brandly_* tools
    │   ├── types.ts         # Shared types (project, provider, shot, etc.)
    │   ├── constants.ts     # Provider IDs, default budget, paths
    │   ├── director.ts      # Superproduction Director orchestrator
    │   ├── cost-tracker.ts  # Credit budget enforcement
    │   ├── memory.ts        # User preference persistence
    │   ├── retry.ts         # Provider retry/backoff
    │   └── tools/           # ~29 brandly_* tool modules
    ├── agents/              # 9 agent markdown briefs (trends, concept, …, director)
    ├── prompts/             # prompt templates (start, analyze, publish, director)
    ├── skills/SKILL.md      # the brandly skill doc
    ├── references/          # higgsfield-models, shots-schema.json, abstract-backgrounds
    ├── templates/           # 7 video style presets (cinematic, ugc, montage, …)
    ├── scripts/             # prompt generator (python) + data files + presets
    ├── dashboard/           # React + Vite dashboard (replacing mock → real data)
    └── assets/              # banner image
```

## Tool surface (29)

Grouped by pipeline stage:

- **Project lifecycle:** `start`, `run`, `approve`, `status`, `progress`,
  `estimate`, `cancel`, `list_projects`, `export`
- **Image:** `analyze_image` (image_analyzer agent), `image`, `download`
- **Video generation:** `matrix` (MiniMax), `provider` (select provider),
  `re_edit`
- **Editing:** `video_edit` (Remotion), `video_render`, `motion_graphics`,
  `assemble`, `auto_caption`
- **Directing:** `director` (Superproduction Director), `scene_consistency`
- **Brand & content:** `brand_kit`, `batch_variations`, `templates`
- **Quality & cost:** `validate` (Higgsfield Virality Predictor), `cost`,
  `record_cost`
- **State:** `context`, `memory`, `artifact`, `save_artifact`

## Providers

Pluggable AI generation backends, selectable per project via `brandly_select_provider`:
Higgsfield, Kling, OpenArt, Magnific, Runway, Pika, Matrix (MiniMax).

## State & persistence

- Each project lives at `brandly/.pi/brandly/projects/<uuid>/` with a
  `production.json` tracking per-shot state.
- Generated media lands in `imagen/`, `videgen/`, `audgen/` (gitignored).
- `assembly/<projectID>/director/` is intentionally tracked as a worked,
  renderable Remotion example.

## Cost control

`brandly_estimate` projects credit cost before generation; `brandly_record_cost`
logs spend against a per-project budget (default 500 credits, enforced by
`cost-tracker.ts`).

## Methodology

Managed under [PRIDES](../PRIDES.md): Prototype → Review → Implement → Deploy →
Extend → Secure. GitHub follows Conventional Commits + the taxonomy:
`main`, `feature/*`, `bug/*`, `hotfix/*`, `release/*`, `chore/*`.
