export type ProjectSchemaVersion = 1;

export interface MakebunProject<TState = Record<string, unknown>> {
  id: string;
  schemaVersion: ProjectSchemaVersion;
  toolId: string;
  toolSlug: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  thumbnailDataUrl?: string;
  state: TState;
}

export function createProjectId(): string {
  return `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
