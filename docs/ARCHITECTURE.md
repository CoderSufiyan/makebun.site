# Makebun Architecture

## Core Principles
- **Local-first & zero backend:** All media processing, project persistence, and AI inference run in the browser.
- **Shared engines over isolated apps:** Studios share `canvas-engine`, `timeline-engine`, `animation-engine`, `video-engine`, `audio-engine`, `mockup-engine`, `screen-engine`, `ai-engine`, and `export-engine`.
- **Static-first performance:** Route-level code splitting and lazy-loaded engines keep initial homepage JS minimal.

## Current Structure (Landing Page Foundation)
```text
src/
  components/
    discovery/   # ToolCard, CommandPalette (Cmd+K), ToolPreviewModal
    layout/      # Header, Sidebar (desktop collapsible + mobile drawer)
    mascot/      # Original Makebun SVG mascot & hero workspace illustration
    ui/          # ToolIcon & accent token helpers
  data/
    toolRegistry.ts  # Typed 50-tool launch registry, studios, categories, search
  lib/
    localPreferences.ts  # Local-only favorites, recents, and theme persistence
  types/
    tool.ts      # ToolDefinition, CategoryDefinition, StudioDefinition schemas
```

## Planned Engine Boundaries (Phases 2–6)
- `canvas-engine`: 2D artboard, layers, transforms, snapping, undo/redo.
- `export-engine`: PNG/JPEG/WebP/SVG, PDF, WebCodecs/FFmpeg.wasm MP4/WebM/GIF.
- `storage`: Dexie.js / IndexedDB project persistence + portable `.makebun` export/import.
- `timeline-engine` & `animation-engine`: Deterministic keyframes, easing, multi-track playback.
- `ai-engine`: Local Transformers.js / ONNX Runtime Web (WebGPU/WASM) with explicit download progress.
