import { describe, expect, it } from 'vitest';
import { formatFileSize } from './imageExport';
import { createProjectId } from '../project-schema/types';

describe('Export & Project Helpers', () => {
  it('formats file sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.50 MB');
  });

  it('generates unique project IDs', () => {
    const a = createProjectId();
    const b = createProjectId();
    expect(a.startsWith('proj_')).toBe(true);
    expect(a).not.toBe(b);
  });
});
