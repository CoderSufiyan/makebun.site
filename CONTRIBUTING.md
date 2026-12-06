# Contributing to Makebun

Thanks for wanting to contribute! Every tool in Makebun must follow one core rule:

> **100% Browser-Local:** User files must never be uploaded to an external server or third-party API. All processing should run locally via Web APIs, Canvas 2D, WebAssembly, or client-side libraries.

## Adding a New Tool (4 Steps)

1. **Create the Tool Component** under `src/tools/<category>/YourTool.tsx`:
   - Wrap your UI in `EditorShell` (`src/components/editor/EditorShell.tsx`) so it automatically gets the back button, `Start Over` reset, `Switch` (`⌘K`), mobile inspector sheet, and export bar.
   - Use `ToolDropzoneCard` (`src/components/editor/ToolDropzoneCard.tsx`) for file inputs.
2. **Register Metadata** in `src/data/quickUtilityTools.ts`:
   - Add a `ToolDefinition` object with a unique `id` and `slug` (e.g. `my-new-tool`).
   - `READY_TOOL_IDS` in `src/data/toolRegistry.ts` picks it up automatically.
3. **Wire the Route** in `src/tools/ToolWorkspaceRouter.tsx`:
   - Add a `lazy(() => import(...))` import and a `case 'my-new-tool':` branch.
4. **Update Tests & Sitemap**:
   - Update the expected tool count in `src/data/toolRegistry.test.ts`.
   - Add `<url><loc>https://makebun.site/tools/my-new-tool</loc>...</url>` to `public/sitemap.xml` (`llms.txt` and per-tool HTML shells are generated automatically during `npm run build`).

## Pull Request Checklist

- [ ] `npm test` passes
- [ ] `npm run build` (`tsc -b && vite build`) passes cleanly
- [ ] Tested on both desktop and mobile viewports
- [ ] Zero external network uploads of user files
