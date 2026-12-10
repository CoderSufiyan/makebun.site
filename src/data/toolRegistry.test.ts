import { describe, expect, it } from 'vitest';
import { READY_TOOL_IDS, TOOL_REGISTRY, searchTools } from './toolRegistry';

describe('Makebun Tool Registry', () => {
  it('contains 149 tools with unique IDs and slugs', () => {
    const ids = new Set(TOOL_REGISTRY.map((t) => t.id));
    const slugs = new Set(TOOL_REGISTRY.map((t) => t.slug));
    expect(TOOL_REGISTRY.length).toBe(149);
    expect(ids.size).toBe(149);
    expect(slugs.size).toBe(149);
  });

  it('marks all 149 working tools as ready', () => {
    const readyTools = TOOL_REGISTRY.filter((t) => t.status === 'ready');
    expect(readyTools.length).toBe(READY_TOOL_IDS.size);
    expect(readyTools.length).toBe(149);
  });

  it('finds Background Remover when searching by task synonym', () => {
    const results = searchTools('remove photo background');
    expect(results.some((t) => t.id === 'background-remover')).toBe(true);
  });

  it('filters by category and sorts ready tools first', () => {
    const screenshots = searchTools('', 'screenshots', 'popular');
    expect(screenshots.length).toBe(6);
    expect(screenshots.every((t) => t.status === 'ready')).toBe(true);
  });
});
