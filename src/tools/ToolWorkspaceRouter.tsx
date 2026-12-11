import React, { Suspense, lazy } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { MakebunLogo } from '@/components/ui/MakebunLogo';
import { EXPANDED_50_TOOLS } from '@/data/expandedTools50';
import { QUICK_UTILITY_TOOLS } from '@/data/quickUtilityTools';

const PdfQuickPackTool = lazy(() =>
  import('@/tools/pdf/PdfQuickPackTool').then((m) => ({
    default: m.PdfQuickPackTool,
  }))
);
const VideoCompressorTool = lazy(() =>
  import('@/tools/video/VideoCompressorTool').then((m) => ({
    default: m.VideoCompressorTool,
  }))
);
const VideoEditorStudio = lazy(() =>
  import('@/tools/video/VideoEditorStudio').then((m) => ({
    default: m.VideoEditorStudio,
  }))
);
const CarouselSplitterTool = lazy(() =>
  import('@/tools/social/CarouselSplitterTool').then((m) => ({
    default: m.CarouselSplitterTool,
  }))
);
const FaviconPackTool = lazy(() =>
  import('@/tools/brand/FaviconPackTool').then((m) => ({
    default: m.FaviconPackTool,
  }))
);
const ImagesToPdfTool = lazy(() =>
  import('@/tools/pdf/ImagesToPdfTool').then((m) => ({
    default: m.ImagesToPdfTool,
  }))
);
const PdfToImagesTool = lazy(() =>
  import('@/tools/pdf/PdfToImagesTool').then((m) => ({
    default: m.PdfToImagesTool,
  }))
);
const PdfWatermarkTool = lazy(() =>
  import('@/tools/pdf/PdfWatermarkTool').then((m) => ({
    default: m.PdfWatermarkTool,
  }))
);
const PdfOrganizerTool = lazy(() =>
  import('@/tools/pdf/PdfOrganizerTool').then((m) => ({
    default: m.PdfOrganizerTool,
  }))
);
const PdfRedactTool = lazy(() =>
  import('@/tools/pdf/PdfRedactTool').then((m) => ({
    default: m.PdfRedactTool,
  }))
);
const InvoiceGeneratorTool = lazy(() =>
  import('@/tools/pdf/InvoiceGeneratorTool').then((m) => ({
    default: m.InvoiceGeneratorTool,
  }))
);
const MarkdownToPdfTool = lazy(() =>
  import('@/tools/pdf/MarkdownToPdfTool').then((m) => ({
    default: m.MarkdownToPdfTool,
  }))
);
const LocalOcrTool = lazy(() =>
  import('@/tools/pdf/LocalOcrTool').then((m) => ({
    default: m.LocalOcrTool,
  }))
);
const PdfUnlockTool = lazy(() =>
  import('@/tools/pdf/PdfUnlockTool').then((m) => ({
    default: m.PdfUnlockTool,
  }))
);
const PdfPageNumbersTool = lazy(() =>
  import('@/tools/pdf/PdfPageNumbersTool').then((m) => ({
    default: m.PdfPageNumbersTool,
  }))
);
const PdfMetadataTool = lazy(() =>
  import('@/tools/pdf/PdfMetadataTool').then((m) => ({
    default: m.PdfMetadataTool,
  }))
);
const PdfToTextTool = lazy(() =>
  import('@/tools/pdf/PdfToTextTool').then((m) => ({
    default: m.PdfToTextTool,
  }))
);
const SecretSanitizerTool = lazy(() =>
  import('@/tools/images/SecretSanitizerTool').then((m) => ({
    default: m.SecretSanitizerTool,
  }))
);
const PdfProtectTool = lazy(() =>
  import('@/tools/pdf/PdfProtectTool').then((m) => ({
    default: m.PdfProtectTool,
  }))
);
const FaceAndPlateBlurTool = lazy(() =>
  import('@/tools/images/FaceAndPlateBlurTool').then((m) => ({
    default: m.FaceAndPlateBlurTool,
  }))
);
const BatchPrivacyZipTool = lazy(() =>
  import('@/tools/images/BatchPrivacyZipTool').then((m) => ({
    default: m.BatchPrivacyZipTool,
  }))
);
const FileVaultTool = lazy(() =>
  import('@/tools/images/FileVaultTool').then((m) => ({
    default: m.FileVaultTool,
  }))
);
const DataPiiScrubberTool = lazy(() =>
  import('@/tools/images/DataPiiScrubberTool').then((m) => ({
    default: m.DataPiiScrubberTool,
  }))
);
const PdfFlattenTool = lazy(() =>
  import('@/tools/pdf/PdfFlattenTool').then((m) => ({
    default: m.PdfFlattenTool,
  }))
);
const PdfDiffTool = lazy(() =>
  import('@/tools/pdf/PdfDiffTool').then((m) => ({
    default: m.PdfDiffTool,
  }))
);
const VoiceAnonymizerTool = lazy(() =>
  import('@/tools/audio/VoiceAnonymizerTool').then((m) => ({
    default: m.VoiceAnonymizerTool,
  }))
);
const HashVerifierTool = lazy(() =>
  import('@/tools/images/HashVerifierTool').then((m) => ({
    default: m.HashVerifierTool,
  }))
);
const QrScannerTool = lazy(() =>
  import('@/tools/images/QrScannerTool').then((m) => ({
    default: m.QrScannerTool,
  }))
);
const ImageSteganographyTool = lazy(() =>
  import('@/tools/images/ImageSteganographyTool').then((m) => ({
    default: m.ImageSteganographyTool,
  }))
);
const PasswordGeneratorTool = lazy(() =>
  import('@/tools/images/PasswordGeneratorTool').then((m) => ({
    default: m.PasswordGeneratorTool,
  }))
);
const HeicConverterTool = lazy(() =>
  import('@/tools/images/HeicConverterTool').then((m) => ({
    default: m.HeicConverterTool,
  }))
);
const VideoSubtitleBurnerTool = lazy(() =>
  import('@/tools/video/VideoSubtitleBurnerTool').then((m) => ({
    default: m.VideoSubtitleBurnerTool,
  }))
);
const PdfFormFillerTool = lazy(() =>
  import('@/tools/pdf/PdfFormFillerTool').then((m) => ({
    default: m.PdfFormFillerTool,
  }))
);
const AudioSilenceRemoverTool = lazy(() =>
  import('@/tools/audio/AudioSilenceRemoverTool').then((m) => ({
    default: m.AudioSilenceRemoverTool,
  }))
);
const VideoFrameExtractorTool = lazy(() =>
  import('@/tools/video/VideoFrameExtractorTool').then((m) => ({
    default: m.VideoFrameExtractorTool,
  }))
);
const SubtitleConverterTool = lazy(() =>
  import('@/tools/captions/SubtitleConverterTool').then((m) => ({
    default: m.SubtitleConverterTool,
  }))
);
const ExifInspectorTool = lazy(() =>
  import('@/tools/images/ExifInspectorTool').then((m) => ({
    default: m.ExifInspectorTool,
  }))
);
const JwtInspectorTool = lazy(() =>
  import('@/tools/images/JwtInspectorTool').then((m) => ({
    default: m.JwtInspectorTool,
  }))
);
const TextDiffTool = lazy(() =>
  import('@/tools/images/TextDiffTool').then((m) => ({
    default: m.TextDiffTool,
  }))
);
const OgPreviewGeneratorTool = lazy(() =>
  import('@/tools/branding/OgPreviewGeneratorTool').then((m) => ({
    default: m.OgPreviewGeneratorTool,
  }))
);
const LatexResumeStudioTool = lazy(() =>
  import('@/tools/pdf/LatexResumeStudioTool').then((m) => ({
    default: m.LatexResumeStudioTool,
  }))
);
const PdfTableExtractorTool = lazy(() =>
  import('@/tools/pdf/PdfTableExtractorTool').then((m) => ({
    default: m.PdfTableExtractorTool,
  }))
);
const DocumentScannerTool = lazy(() =>
  import('@/tools/images/DocumentScannerTool').then((m) => ({
    default: m.DocumentScannerTool,
  }))
);
const DocxConverterTool = lazy(() =>
  import('@/tools/pdf/DocxConverterTool').then((m) => ({
    default: m.DocxConverterTool,
  }))
);
const DuplicatePhotoFinderTool = lazy(() =>
  import('@/tools/images/DuplicatePhotoFinderTool').then((m) => ({
    default: m.DuplicatePhotoFinderTool,
  }))
);
const ImageFormatConverterTool = lazy(() =>
  import('@/tools/images/ImageFormatConverterTool').then((m) => ({
    default: m.ImageFormatConverterTool,
  }))
);
const ExifMetadataTool = lazy(() =>
  import('@/tools/images/ExifMetadataTool').then((m) => ({
    default: m.ExifMetadataTool,
  }))
);
const ImageWatermarkTool = lazy(() =>
  import('@/tools/images/ImageWatermarkTool').then((m) => ({
    default: m.ImageWatermarkTool,
  }))
);
const ColorBlindnessSimulatorTool = lazy(() =>
  import('@/tools/images/ColorBlindnessSimulatorTool').then((m) => ({
    default: m.ColorBlindnessSimulatorTool,
  }))
);
const ImageUpscalerTool = lazy(() =>
  import('@/tools/images/ImageUpscalerTool').then((m) => ({
    default: m.ImageUpscalerTool,
  }))
);
const VideoToAudioTool = lazy(() =>
  import('@/tools/video/VideoToAudioTool').then((m) => ({
    default: m.VideoToAudioTool,
  }))
);
const QrCodeStudioTool = lazy(() =>
  import('@/tools/design/QrCodeStudioTool').then((m) => ({
    default: m.QrCodeStudioTool,
  }))
);
const SvgOptimizerTool = lazy(() =>
  import('@/tools/design/SvgOptimizerTool').then((m) => ({
    default: m.SvgOptimizerTool,
  }))
);
const PassportPhotoTool = lazy(() =>
  import('@/tools/image/PassportPhotoTool').then((m) => ({
    default: m.PassportPhotoTool,
  }))
);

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
const MotionExpansionTools = lazy(() =>
  import('@/tools/motion/MotionExpansionTools').then((m) => ({
    default: m.MotionExpansionTools,
  }))
);
const PresentationAndCarouselStudio = lazy(() =>
  import('@/tools/presentations/PresentationAndCarouselStudio').then((m) => ({
    default: m.PresentationAndCarouselStudio,
  }))
);
const WebcamRecorderTool = lazy(() =>
  import('@/tools/screen/WebcamAndGifTools').then((m) => ({
    default: m.WebcamRecorderTool,
  }))
);
const VideoToGifTool = lazy(() =>
  import('@/tools/screen/WebcamAndGifTools').then((m) => ({
    default: m.VideoToGifTool,
  }))
);
const VideoStudioTools = lazy(() =>
  import('@/tools/video/VideoStudioTools').then((m) => ({
    default: m.VideoStudioTools,
  }))
);
const ScreenAndWebcamRecorderTool = lazy(() =>
  import('@/tools/screen/AdvancedScreenAndMotionTools').then((m) => ({
    default: m.ScreenAndWebcamRecorderTool,
  }))
);
const RecordingBeautifierTool = lazy(() =>
  import('@/tools/screen/AdvancedScreenAndMotionTools').then((m) => ({
    default: m.RecordingBeautifierTool,
  }))
);
const ProductLaunchVideoMakerTool = lazy(() =>
  import('@/tools/screen/AdvancedScreenAndMotionTools').then((m) => ({
    default: m.ProductLaunchVideoMakerTool,
  }))
);
const Mockup3DStudio = lazy(() =>
  import('@/tools/mockups/Mockup3DStudio').then((m) => ({
    default: m.Mockup3DStudio,
  }))
);
const BackgroundTool = lazy(() =>
  import('@/tools/captions/CaptionsAndBgTools').then((m) => ({
    default: m.BackgroundTool,
  }))
);
const CaptionStudioTools = lazy(() =>
  import('@/tools/captions/CaptionsAndBgTools').then((m) => ({
    default: m.CaptionStudioTools,
  }))
);
const AudioStudioTools = lazy(() =>
  import('@/tools/audio/AudioStudioTools').then((m) => ({
    default: m.AudioStudioTools,
  }))
);
const BrandAndAssetTools = lazy(() =>
  import('@/tools/brand/BrandAndAssetTools').then((m) => ({
    default: m.BrandAndAssetTools,
  }))
);
const LogoMakerTool = lazy(() =>
  import('@/tools/brand/LogoMakerTool').then((m) => ({
    default: m.LogoMakerTool,
  }))
);
const ChartStudioTool = lazy(() =>
  import('@/tools/creative/DataVizAndDrawingTools').then((m) => ({
    default: m.ChartStudioTool,
  }))
);
const DigitalWhiteboardTool = lazy(() =>
  import('@/tools/creative/DataVizAndDrawingTools').then((m) => ({
    default: m.DigitalWhiteboardTool,
  }))
);
const ImageEffectsStudio = lazy(() =>
  import('@/tools/creative/DataVizAndDrawingTools').then((m) => ({
    default: m.ImageEffectsStudio,
  }))
);
const GraphicDesignStudio = lazy(() =>
  import('@/tools/design/GraphicDesignStudio').then((m) => ({
    default: m.GraphicDesignStudio,
  }))
);
const SocialAndCommerceStudio = lazy(() =>
  import('@/tools/social/SocialAndCommerceStudio').then((m) => ({
    default: m.SocialAndCommerceStudio,
  }))
);
const CreativeGeneratorsStudio = lazy(() =>
  import('@/tools/brand/CreativeGeneratorsStudio').then((m) => ({
    default: m.CreativeGeneratorsStudio,
  }))
);
const CodeScreenshotTool = lazy(() =>
  import('@/tools/creative/ProCanvasAndHtmlTools').then((m) => ({
    default: m.CodeScreenshotTool,
  }))
);
const InteractiveHtmlDemoTool = lazy(() =>
  import('@/tools/creative/ProCanvasAndHtmlTools').then((m) => ({
    default: m.InteractiveHtmlDemoTool,
  }))
);
const TeleprompterTool = lazy(() =>
  import('@/tools/creative/ProCanvasAndHtmlTools').then((m) => ({
    default: m.TeleprompterTool,
  }))
);
const DiagramAndNotesStudio = lazy(() =>
  import('@/tools/creative/ProCanvasAndHtmlTools').then((m) => ({
    default: m.DiagramAndNotesStudio,
  }))
);
const AnimatedCounterTool = lazy(() =>
  import('@/tools/creative/MediaEffectsExpansionTools').then((m) => ({
    default: m.AnimatedCounterTool,
  }))
);
const VideoFrameAndLoopTool = lazy(() =>
  import('@/tools/creative/MediaEffectsExpansionTools').then((m) => ({
    default: m.VideoFrameAndLoopTool,
  }))
);
const PhotoRetouchAndHalftoneTool = lazy(() =>
  import('@/tools/creative/MediaEffectsExpansionTools').then((m) => ({
    default: m.PhotoRetouchAndHalftoneTool,
  }))
);
const AudioExpansionStudio = lazy(() =>
  import('@/tools/creative/MediaEffectsExpansionTools').then((m) => ({
    default: m.AudioExpansionStudio,
  }))
);
const LocalAiStudioTools = lazy(() =>
  import('@/tools/ai/LocalAiStudioTools').then((m) => ({
    default: m.LocalAiStudioTools,
  }))
);

export const WORKING_TOOL_IDS = new Set([
  ...EXPANDED_50_TOOLS.map((t) => t.id),
  ...QUICK_UTILITY_TOOLS.map((t) => t.id),
  'screenshot-beautifier',
  'screenshot-blur',
  'screenshot-annotations',
  'screenshot-comparison',
  'screenshot-collage',
  'phone-mockup',
  'laptop-mockup',
  'browser-mockup',
  'animated-device-mockup',
  '3d-device-showcase',
  'youtube-thumbnail-maker',
  'instagram-post-maker',
  'instagram-story-maker',
  'instagram-carousel-maker',
  'quote-card-maker',
  'image-compressor',
  'image-cropper',
  'image-resizer',
  'social-media-image-resizer',
  'background-remover',
  'background-replacer',
  'typewriter-animation',
  'gradient-text',
  'glitch-text',
  '3d-text',
  'text-reveal-animation',
  'animated-text-maker',
  'intro-maker',
  'logo-animator',
  'animated-announcements',
  'animated-backgrounds',
  'countdown-maker',
  'product-launch-video-maker',
  'presentation-maker',
  'presentation-to-pdf',
  'animated-slideshow',
  'screen-recorder',
  'webcam-recorder',
  'screen-and-webcam-recorder',
  'recording-beautifier',
  'screen-recording-to-gif',
  'video-trimmer',
  'video-cropper',
  'video-merger',
  'video-resizer',
  'video-speed-changer',
  'video-to-gif',
  'automatic-transcription',
  'subtitle-editor',
  'animated-captions',
  'audio-recorder',
  'audio-trimmer',
  'waveform-generator',
  'voice-enhancement',
  'logo-maker',
  'favicon-generator',
  'colour-palettes',
  'mesh-gradients',
  'svg-waves',
  'bar-chart-maker',
  'pie-chart-maker',
  'digital-whiteboard',
  'pixel-art-converter',
  'ascii-art',
  'duotone-effects',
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
      case 'animated-text-maker':
      case 'intro-maker':
      case 'logo-animator':
      case 'animated-announcements':
      case 'animated-backgrounds':
      case 'text-reveal-animation':
      case '3d-text':
        return (
          <MotionExpansionTools
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'instagram-carousel-maker':
      case 'presentation-maker':
      case 'presentation-to-pdf':
      case 'animated-slideshow':
        return (
          <PresentationAndCarouselStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'screen-recorder':
        return <ScreenRecorderTool tool={tool} onBack={onBack} />;
      case 'webcam-recorder':
        return <WebcamRecorderTool tool={tool} onBack={onBack} />;
      case 'screen-recording-to-gif':
      case 'video-to-gif':
        return (
          <VideoToGifTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'video-trimmer':
      case 'video-cropper':
      case 'video-merger':
      case 'video-resizer':
      case 'video-speed-changer':
        return (
          <VideoStudioTools
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'screen-and-webcam-recorder':
        return <ScreenAndWebcamRecorderTool tool={tool} onBack={onBack} />;
      case 'recording-beautifier':
        return (
          <RecordingBeautifierTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'product-launch-video-maker':
        return <ProductLaunchVideoMakerTool tool={tool} onBack={onBack} />;
      case 'animated-device-mockup':
      case '3d-device-showcase':
        return (
          <Mockup3DStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'background-remover':
      case 'background-replacer':
        return (
          <BackgroundTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'automatic-transcription':
      case 'subtitle-editor':
      case 'animated-captions':
        return (
          <CaptionStudioTools
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'audio-recorder':
      case 'audio-trimmer':
      case 'waveform-generator':
      case 'voice-enhancement':
        return (
          <AudioStudioTools
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'logo-maker':
        return <LogoMakerTool tool={tool} onBack={onBack} />;
      case 'favicon-generator':
      case 'colour-palettes':
      case 'mesh-gradients':
      case 'svg-waves':
        return <BrandAndAssetTools tool={tool} onBack={onBack} />;
      case 'bar-chart-maker':
      case 'pie-chart-maker':
        return <ChartStudioTool tool={tool} onBack={onBack} />;
      case 'digital-whiteboard':
        return <DigitalWhiteboardTool tool={tool} onBack={onBack} />;
      case 'pixel-art-converter':
      case 'ascii-art':
      case 'duotone-effects':
        return (
          <ImageEffectsStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'poster-maker':
      case 'flyer-maker':
      case 'banner-designer':
      case 'business-card-maker':
      case 'invitation-maker':
      case 'greeting-cards':
      case 'certificate-maker':
      case 'menu-designer':
      case 'magazine-cover-maker':
      case 'book-cover-maker':
      case 'album-cover-maker':
      case 'wallpaper-generator':
        return (
          <GraphicDesignStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'youtube-banner-maker':
      case 'x-post-designer':
      case 'x-header-maker':
      case 'linkedin-banner-maker':
      case 'facebook-cover-maker':
      case 'pinterest-pin-maker':
      case 'meme-generator':
      case 'product-card-maker':
      case 'pricing-card-maker':
      case 'sale-announcement-maker':
      case 'testimonial-card-maker':
      case 'newsletter-graphic-maker':
        return (
          <SocialAndCommerceStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'monogram-generator':
      case 'gradient-palettes':
      case 'font-pairing-preview':
      case 'email-signature-maker':
      case 'color-contrast-checker':
      case 'neon-text-generator':
      case 'curved-text-generator':
      case 'word-cloud-maker':
      case 'noise-texture-generator':
      case 'geometric-pattern-maker':
      case 'confetti-burst-maker':
      case 'abstract-waves-maker':
        return <CreativeGeneratorsStudio tool={tool} onBack={onBack} />;
      case 'code-screenshot-beautifier':
        return <CodeScreenshotTool tool={tool} onBack={onBack} />;
      case 'interactive-html-demo':
        return <InteractiveHtmlDemoTool tool={tool} onBack={onBack} />;
      case 'teleprompter':
        return <TeleprompterTool tool={tool} onBack={onBack} />;
      case 'flowchart-maker':
      case 'timeline-maker':
      case 'radar-chart-maker':
      case 'sticky-notes-board':
        return <DiagramAndNotesStudio tool={tool} onBack={onBack} />;
      case 'animated-counter-maker':
        return <AnimatedCounterTool tool={tool} onBack={onBack} />;
      case 'gif-speed-and-reverse':
        return (
          <VideoFrameAndLoopTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'halftone-effect':
      case 'image-blur-and-sharpen':
        return (
          <PhotoRetouchAndHalftoneTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'audio-fade-and-speed':
      case 'podcast-audiogram-maker':
        return (
          <AudioExpansionStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'ai-background-removal':
      case 'ai-whisper-transcribe':
      case 'ai-object-detection':
      case 'ai-image-classifier':
        return (
          <LocalAiStudioTools
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'merge-pdf':
      case 'split-pdf':
      case 'compress-pdf':
      case 'sign-pdf':
        return (
          <PdfQuickPackTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-watermark':
        return (
          <PdfWatermarkTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-organizer':
        return (
          <PdfOrganizerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-redact':
        return (
          <PdfRedactTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'local-ocr':
        return (
          <LocalOcrTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-unlock':
        return (
          <PdfUnlockTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-page-numbers':
        return (
          <PdfPageNumbersTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-metadata':
        return (
          <PdfMetadataTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-to-text':
        return (
          <PdfToTextTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'secret-sanitizer':
        return (
          <SecretSanitizerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-protect':
        return (
          <PdfProtectTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'face-blur':
        return (
          <FaceAndPlateBlurTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'batch-privacy-zip':
        return (
          <BatchPrivacyZipTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'file-vault':
        return (
          <FileVaultTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'data-pii-scrubber':
        return (
          <DataPiiScrubberTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-flatten':
        return (
          <PdfFlattenTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-diff':
        return (
          <PdfDiffTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'voice-anonymizer':
        return (
          <VoiceAnonymizerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'hash-verifier':
        return (
          <HashVerifierTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'qr-scanner':
        return (
          <QrScannerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'image-steganography':
        return (
          <ImageSteganographyTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'password-generator':
        return (
          <PasswordGeneratorTool
            tool={tool}
            onBack={onBack}
          />
        );
      case 'heic-converter':
        return (
          <HeicConverterTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'video-subtitle-burner':
        return (
          <VideoSubtitleBurnerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-form-filler':
        return (
          <PdfFormFillerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'audio-silence-remover':
        return (
          <AudioSilenceRemoverTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'video-frame-extractor':
        return (
          <VideoFrameExtractorTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'subtitle-converter':
        return (
          <SubtitleConverterTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'exif-inspector':
        return (
          <ExifInspectorTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'jwt-inspector':
        return (
          <JwtInspectorTool
            tool={tool}
            onBack={onBack}
          />
        );
      case 'text-diff':
        return (
          <TextDiffTool
            tool={tool}
            onBack={onBack}
          />
        );
      case 'og-preview-generator':
        return (
          <OgPreviewGeneratorTool
            tool={tool}
            onBack={onBack}
          />
        );
      case 'latex-resume-studio':
        return (
          <LatexResumeStudioTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-table-extractor':
        return (
          <PdfTableExtractorTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'document-scanner':
        return (
          <DocumentScannerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'docx-converter':
        return (
          <DocxConverterTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'duplicate-photo-finder':
        return (
          <DuplicatePhotoFinderTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'invoice-generator':
        return (
          <InvoiceGeneratorTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'markdown-to-pdf':
        return (
          <MarkdownToPdfTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'image-format-converter':
        return (
          <ImageFormatConverterTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'exif-metadata-remover':
        return (
          <ExifMetadataTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'image-watermark':
        return (
          <ImageWatermarkTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'color-blindness-simulator':
        return (
          <ColorBlindnessSimulatorTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'image-upscaler':
        return (
          <ImageUpscalerTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'video-compressor':
        return (
          <VideoCompressorTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'video-editor':
        return (
          <VideoEditorStudio
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'carousel-splitter':
        return (
          <CarouselSplitterTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'favicon-pack-generator':
        return (
          <FaviconPackTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'images-to-pdf':
        return (
          <ImagesToPdfTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'pdf-to-images':
        return (
          <PdfToImagesTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'video-to-audio':
        return (
          <VideoToAudioTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'qr-code-studio':
        return (
          <QrCodeStudioTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      case 'svg-optimizer':
        return <SvgOptimizerTool tool={tool} onBack={onBack} />;
      case 'passport-photo-maker':
        return (
          <PassportPhotoTool
            tool={tool}
            initialFile={initialFile}
            onBack={onBack}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[var(--bun-bg)] text-[var(--bun-text)]">
          <MakebunLogo className="w-12 h-12 border-[1.5px] border-[var(--bun-border)] animate-pulse" />
          <p className="font-mono text-xs font-bold uppercase tracking-wider">
            Opening {tool.name}...
          </p>
        </div>
      }
    >
      {renderEditor()}
    </Suspense>
  );
};
