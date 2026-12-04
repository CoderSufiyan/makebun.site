import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  createSampleScreenshotCanvas,
  paintBackdrop,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';
import {
  exportAnimatedGif,
  exportAnimatedWebM,
} from '@/engines/animation-engine/videoExport';

export const Mockup3DStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const deviceGroupRef = useRef<THREE.Group | null>(null);
  const screenMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const bodyMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const isAnimated = tool.id === 'animated-device-mockup';

  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement>(() =>
    createSampleScreenshotCanvas()
  );
  const [deviceType, setDeviceType] = useState<'phone' | 'laptop'>('phone');
  const [deviceFinish, setDeviceFinish] = useState<'dark' | 'light' | 'lavender'>('dark');
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [rotY, setRotY] = useState(-18);
  const [rotX, setRotX] = useState(8);
  const [autoSpin, setAutoSpin] = useState(isAnimated);
  const [exportFmt, setExportFmt] = useState<'png' | 'gif' | 'webm'>(
    isAnimated ? 'gif' : 'png'
  );
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drag on the 3D scene or use sliders to orbit.'
  );

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSourceCanvas(off);
      setStatusMessage(`Applied ${file.name} to 3D screen`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  // Initialize Three.js Scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const w = 960;
    const h = 600;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);
    camera.position.set(0, 0.15, 6.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.className = 'w-full h-full object-contain rounded-xl';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.3);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xc9a7f5, 1.5);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    rendererRef.current = renderer;
    sceneRef.current = scene;
    cameraRef.current = camera;
    deviceGroupRef.current = group;

    return () => {
      renderer.dispose();
    };
  }, []);

  // Rebuild 3D geometry when deviceType or finish changes
  useEffect(() => {
    const group = deviceGroupRef.current;
    if (!group) return;
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    const bodyColor =
      deviceFinish === 'dark'
        ? 0x1c1b22
        : deviceFinish === 'lavender'
          ? 0xc9a7f5
          : 0xe6e3dc;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      metalness: 0.45,
      roughness: 0.28,
    });
    bodyMatRef.current = bodyMat;

    const tex = new THREE.CanvasTexture(sourceCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const screenMat = new THREE.MeshBasicMaterial({ map: tex });
    screenMatRef.current = screenMat;

    if (deviceType === 'phone') {
      const bodyGeo = new THREE.BoxGeometry(1.75, 3.55, 0.18);
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      group.add(bodyMesh);

      const screenGeo = new THREE.PlaneGeometry(1.58, 3.35);
      const screenMesh = new THREE.Mesh(screenGeo, screenMat);
      screenMesh.position.z = 0.095;
      group.add(screenMesh);
    } else {
      // Laptop screen lid
      const lidGeo = new THREE.BoxGeometry(3.4, 2.15, 0.1);
      const lidMesh = new THREE.Mesh(lidGeo, bodyMat);
      lidMesh.position.y = 0.4;
      group.add(lidMesh);

      const screenGeo = new THREE.PlaneGeometry(3.18, 1.96);
      const screenMesh = new THREE.Mesh(screenGeo, screenMat);
      screenMesh.position.set(0, 0.4, 0.055);
      group.add(screenMesh);

      // Laptop keyboard base
      const baseGeo = new THREE.BoxGeometry(3.55, 0.1, 2.2);
      const baseMesh = new THREE.Mesh(baseGeo, bodyMat);
      baseMesh.position.set(0, -0.7, 1.05);
      group.add(baseMesh);
    }
  }, [deviceType, deviceFinish, sourceCanvas]);

  // Render loop
  useEffect(() => {
    let raf = 0;
    const start = performance.now();

    const renderLoop = (now: number) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const group = deviceGroupRef.current;
      if (renderer && scene && camera && group) {
        if (autoSpin) {
          const t = ((now - start) % 4500) / 4500;
          group.rotation.y = ((rotY * Math.PI) / 180) + Math.sin(t * Math.PI * 2) * 0.45;
          group.rotation.x = ((rotX * Math.PI) / 180) + Math.cos(t * Math.PI * 2) * 0.08;
          group.position.y = Math.sin(t * Math.PI * 2) * 0.12;
        } else {
          group.rotation.y = (rotY * Math.PI) / 180;
          group.rotation.x = (rotX * Math.PI) / 180;
          group.position.y = 0;
        }
        renderer.render(scene, camera);
      }
      raf = requestAnimationFrame(renderLoop);
    };
    raf = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(raf);
  }, [autoSpin, rotX, rotY]);

  const compositeFrame = useCallback(
    (ctx: CanvasRenderingContext2D, progress: number) => {
      const w = 960;
      const h = 600;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
      paintBackdrop(ctx, w, h, backdrop);

      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const group = deviceGroupRef.current;
      if (renderer && scene && camera && group) {
        if (exportFmt !== 'png') {
          group.rotation.y = ((rotY * Math.PI) / 180) + Math.sin(progress * Math.PI * 2) * 0.45;
          group.rotation.x = ((rotX * Math.PI) / 180) + Math.cos(progress * Math.PI * 2) * 0.08;
        }
        renderer.render(scene, camera);
        ctx.drawImage(renderer.domElement, 0, 0, w, h);
      }
    },
    [backdropId, exportFmt, rotX, rotY]
  );

  const handleExport = async () => {
    setIsExporting(true);
    try {
      if (exportFmt === 'png') {
        const off = document.createElement('canvas');
        off.width = 960;
        off.height = 600;
        compositeFrame(off.getContext('2d')!, 0);
        const res = await exportCanvasImage(off, tool.slug, 'png');
        setStatusMessage(`Exported 3D ${res.filename} (${formatFileSize(res.sizeBytes)})`);
        return;
      }

      const opts = {
        width: 960,
        height: 600,
        fps: exportFmt === 'gif' ? 20 : 30,
        durationMs: 3600,
        renderFrame: compositeFrame,
        onProgress: (p: number) => setStatusMessage(`Encoding 3D ${exportFmt.toUpperCase()}... ${p}%`),
      };
      if (exportFmt === 'gif') {
        const res = await exportAnimatedGif(opts, tool.slug);
        setStatusMessage(`Exported ${tool.slug}.gif (${formatFileSize(res.sizeBytes)})`);
      } else {
        const res = await exportAnimatedWebM(opts, tool.slug);
        setStatusMessage(`Exported ${tool.slug}.webm (${formatFileSize(res.sizeBytes)})`);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const draggingRef = useRef<{ x: number; y: number } | null>(null);

  const controls = (
    <>
      <ControlSection title="3D Device Model">
        <div className="grid grid-cols-2 gap-1.5 mb-2">
          {(['phone', 'laptop'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDeviceType(d)}
              className={`py-1.5 rounded-lg text-xs font-bold capitalize border-[1.5px] ${
                deviceType === d
                  ? 'bg-[#FFE58F] text-[#171717] border-[#242424]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              3D {d}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(['dark', 'light', 'lavender'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setDeviceFinish(f)}
              className={`py-1 rounded-lg text-[11px] font-bold capitalize border-[1.5px] ${
                deviceFinish === f
                  ? 'bg-[#E8DAFA] text-[#171717] border-[#242424]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Backdrop">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>

      <ControlSection title="3D Orbit & Animation">
        <RangeControl label="Yaw (Y)" value={rotY} min={-60} max={60} unit="°" onChange={setRotY} />
        <RangeControl label="Pitch (X)" value={rotX} min={-35} max={35} unit="°" onChange={setRotX} />
        <label className="flex items-center gap-2 text-xs font-semibold pt-1 cursor-pointer">
          <input
            type="checkbox"
            checked={autoSpin}
            onChange={(e) => setAutoSpin(e.target.checked)}
            className="accent-[#C9A7F5]"
          />
          Auto-orbit animation
        </label>
      </ControlSection>

      <ControlSection title="Export Format">
        <div className="grid grid-cols-3 gap-1.5">
          {(['png', 'gif', 'webm'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setExportFmt(fmt)}
              className={`py-1.5 rounded-lg text-xs font-bold uppercase border-[1.5px] ${
                exportFmt === fmt
                  ? 'bg-[#FFE58F] text-[#171717] border-[#242424]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel={`Export 3D ${exportFmt.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          draggingRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - draggingRef.current.x;
          const dy = e.clientY - draggingRef.current.y;
          draggingRef.current = { x: e.clientX, y: e.clientY };
          setRotY((r) => Math.max(-75, Math.min(75, Math.round(r + dx * 0.4))));
          setRotX((r) => Math.max(-45, Math.min(45, Math.round(r + dy * 0.4))));
        }}
        onPointerUp={() => {
          draggingRef.current = null;
        }}
        style={{
          background:
            BACKDROP_PRESETS.find((b) => b.id === backdropId)?.previewCss ??
            '#E8DAFA',
        }}
        className="w-full max-w-3xl aspect-[16/10] rounded-xl border-[1.5px] border-[var(--bun-border)] bun-shadow-md cursor-grab active:cursor-grabbing overflow-hidden"
      />
    </EditorShell>
  );
};
