import React, { Suspense, lazy } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { BunMascot } from '@/components/mascot/BunMascot';

const BeautifierAndMockupStudio = lazy(() =>
  import('@/tools/screenshots/BeautifierAndMockupStudio').then((m) => ({
    default: m.BeautifierAndMockupStudio,
  }))
);
const ScreenshotBlurTool = lazy(() =>
  import('@/tools/screenshots/ScreenshotBlurTool').then((m) => ({
    default: m.ScreenshotBlurTool,
  }))
);
const ScreenshotAnnotationsTool = lazy(() =>
  import('@/tools/screenshots/ScreenshotAnnotationsTool').then((m) => ({
    default: m.ScreenshotAnnotationsTool,
  }))
);
const ScreenshotComparisonTool = lazy(() =>
  import('@/tools/screenshots/ScreenshotComparisonTool').then((m) => ({
    default: m.ScreenshotComparisonTool,
  }))
);
const SocialGraphicStudio = lazy(() =>
  import('@/tools/social/SocialGraphicStudio').then((m) => ({
    default: m.SocialGraphicStudio,
  }))
);
const ImageCompressorTool = lazy(() =>
  import('@/tools/image/ImageCompressorTool').then((m) => ({
    default: m.ImageCompressorTool,
  }))
);
const ImageCropperResizerTool = lazy(() =>
  import('@/tools/image/ImageCropperResizerTool').then((m) => ({
    default: m.ImageCropperResizerTool,
  }))
);
const AnimatedStudioTools = lazy(() =>
  import('@/tools/motion/AnimatedStudioTools').then((m) => ({
    default: m.AnimatedStudioTools,
  }))
);
const ScreenRecorderTool = lazy(() =>
  import('@/tools/screen/ScreenRecorderTool').then((m) => ({
    default: m.ScreenRecorderTool,
  }))
);

export const WORKING_TOOL_IDS = new Set([
  'screenshot-beautifier',
  'screenshot-blur',
  'screenshot-annotations',
  'screenshot-comparison',
  'screenshot-collage',
  'phone-mockup',
  'laptop-mockup',
  'browser-mockup',
  'youtube-thumbnail-maker',
  'instagram-post-maker',
  'instagram-story-maker',
  'quote-card-maker',
  'image-compressor',
  'image-cropper',
  'image-resizer',
  'social-media-image-resizer',
  'typewriter-animation',
  'gradient-text',
  'glitch-text',
  'countdown-maker',
  'screen-recorder',
]);

interface ToolWorkspaceRouterProps {
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}

export const ToolWorkspaceRouter: React.FC<ToolWorkspaceRouterProps> = ({
  tool,
  initialFile,
  onBack,
}) => {
  const renderEditor = () => {
    switch (tool.id) {
      case 'screenshot-beautifier':
      case 'screenshot-collage':
      case 'phone-mockup':
      case 'laptop-mockup':
      case 'browser-mockup':
        return (
          <BeautifierAndMockupStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'screenshot-blur':
        return (
          <ScreenshotBlurTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'screenshot-annotations':
        return (
          <ScreenshotAnnotationsTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'screenshot-comparison':
        return (
          <ScreenshotComparisonTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'youtube-thumbnail-maker':
      case 'instagram-post-maker':
      case 'instagram-story-maker':
      case 'quote-card-maker':
        return (
          <SocialGraphicStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'image-compressor':
        return (
          <ImageCompressorTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'image-cropper':
      case 'image-resizer':
      case 'social-media-image-resizer':
        return (
          <ImageCropperResizerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'typewriter-animation':
      case 'gradient-text':
      case 'glitch-text':
      case 'countdown-maker':
        return <AnimatedStudioTools tool={tool} onBack={onBack} />;
      case 'screen-recorder':
        return <ScreenRecorderTool tool={tool} onBack={onBack} />;
      default:
        return null;
    }
  };

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--bun-bg)] text-[var(--bun-text)]">
          <BunMascot pose="canvas" className="w-16 h-16 animate-bounce" />
          <p className="font-display font-bold text-base">
            Opening {tool.name}...
          </p>
        </div>
      }
    >
      {renderEditor()}
    </Suspense>
  );
};
