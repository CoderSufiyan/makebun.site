export type ToolCategoryId =
  | 'motion'
  | 'screen-recording'
  | 'video'
  | 'mockups'
  | 'screenshots'
  | 'social-media'
  | 'presentations'
  | 'pdf'
  | 'graphic-design'
  | 'images'
  | 'audio'
  | 'captions'
  | 'branding'
  | 'typography'
  | 'animation'
  | 'ai-tools';

export type AvailabilityStatus = 'ready' | 'roadmap';

export type AccentColorToken =
  | 'lavender'
  | 'peach'
  | 'yellow'
  | 'mint'
  | 'pink'
  | 'sky';

export interface ToolDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: ToolCategoryId;
  tags: string[];
  synonyms: string[];
  icon: string;
  color: AccentColorToken;
  inputFormats: string[];
  outputFormats: string[];
  browserRequirements: string[];
  mobileCompatible: boolean;
  requiredEngines: string[];
  relatedTools: string[];
  status: AvailabilityStatus;
  isPopular?: boolean;
  isNew?: boolean;
  launchPhase: string;
}

export interface CategoryDefinition {
  id: ToolCategoryId;
  name: string;
  shortName: string;
  description: string;
  color: AccentColorToken;
  icon: string;
}

export interface StudioDefinition {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  color: AccentColorToken;
  category: ToolCategoryId;
  toolCount: number;
  mascotPose: 'waving' | 'pencil' | 'camera' | 'headphones' | 'play' | 'slides' | 'canvas';
  highlights: string[];
}

export interface TemplateCollection {
  id: string;
  title: string;
  subtitle: string;
  category: ToolCategoryId;
  count: number;
  color: AccentColorToken;
  aspect: string;
}
