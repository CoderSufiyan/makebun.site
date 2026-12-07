import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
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

  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [deviceType, setDeviceType] = useState<'phone' | 'laptop' | 'tablet'>(
    tool.id === 'laptop-mockup' ? 'laptop' : 'phone'
  );
  const [deviceFinish, setDeviceFinish] = useState<'dark' | 'light' | 'lavender' | 'titanium'>('dark');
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

  // Initialize Three.js Scene when container mounts
  const hasSource = Boolean(sourceCanvas);
  useEffect(() => {
    const container = containerRef.current;
    if (!hasSource || !container) return;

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
    renderer.domElement.className = 'w-full h-full object-contain rounded-none';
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
  }, [hasSource]);

  // Rebuild 3D geometry when deviceType or finish changes
  useEffect(() => {
    const group = deviceGroupRef.current;
    if (!group) return;
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    const createRoundedShape = (w: number, h: number, r: number) => {
      const s = new THREE.Shape();
      const hw = w / 2;
      const hh = h / 2;
      const radius = Math.min(r, hw, hh);
      s.moveTo(-hw + radius, -hh);
      s.lineTo(hw - radius, -hh);
      s.quadraticCurveTo(hw, -hh, hw, -hh + radius);
      s.lineTo(hw, hh - radius);
      s.quadraticCurveTo(hw, hh, hw - radius, hh);
      s.lineTo(-hw + radius, hh);
      s.quadraticCurveTo(-hw, hh, -hw, hh - radius);
      s.lineTo(-hw + radius, -hh + radius);
      s.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
      return s;
    };

    const bodyColor =
      deviceFinish === 'dark'
        ? 0x1c1d24
        : deviceFinish === 'titanium'
          ? 0x8e8b82
          : deviceFinish === 'lavender'
            ? 0xc9a7f5
            : 0xe6e7eb;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      metalness: 0.65,
      roughness: 0.24,
    });
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b0e,
      metalness: 0.15,
      roughness: 0.18,
    });
    const keyMat = new THREE.MeshStandardMaterial({
      color: 0x16171d,
      metalness: 0.1,
      roughness: 0.55,
    });
    const trackpadMat = new THREE.MeshStandardMaterial({
      color: deviceFinish === 'dark' ? 0x262730 : 0xd4d6dc,
      metalness: 0.35,
      roughness: 0.2,
    });
    bodyMatRef.current = bodyMat;

    const tex = sourceCanvas ? new THREE.CanvasTexture(sourceCanvas) : null;
    if (tex) tex.colorSpace = THREE.SRGBColorSpace;
    const screenMat = tex
      ? new THREE.MeshBasicMaterial({ map: tex })
      : new THREE.MeshBasicMaterial({ color: 0x1e1b4b });
    screenMatRef.current = screenMat;

    if (deviceType === 'phone') {
      // iPhone 16 Pro style rounded titanium unibody
      const bodyGeo = new THREE.ExtrudeGeometry(createRoundedShape(1.76, 3.56, 0.28), {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 4,
      });
      bodyGeo.center();
      group.add(new THREE.Mesh(bodyGeo, bodyMat));

      // Black glass front bezel
      const bezelGeo = new THREE.ExtrudeGeometry(createRoundedShape(1.68, 3.48, 0.24), {
        depth: 0.015,
        bevelEnabled: false,
      });
      bezelGeo.center();
      const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
      bezelMesh.position.z = 0.095;
      group.add(bezelMesh);

      // Crisp display screen
      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 3.34), screenMat);
      screenMesh.position.z = 0.106;
      group.add(screenMesh);

      // Dynamic Island pill
      const islandGeo = new THREE.ExtrudeGeometry(createRoundedShape(0.46, 0.11, 0.055), {
        depth: 0.006,
        bevelEnabled: false,
      });
      islandGeo.center();
      const island = new THREE.Mesh(islandGeo, bezelMat);
      island.position.set(0, 1.54, 0.109);
      group.add(island);

      // Side buttons
      const btnGeo = new THREE.BoxGeometry(0.035, 0.38, 0.05);
      const powerBtn = new THREE.Mesh(btnGeo, bodyMat);
      powerBtn.position.set(0.91, 0.45, 0);
      group.add(powerBtn);
      const volUp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.26, 0.05), bodyMat);
      volUp.position.set(-0.91, 0.65, 0);
      group.add(volUp);
      const volDown = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.26, 0.05), bodyMat);
      volDown.position.set(-0.91, 0.3, 0);
      group.add(volDown);
    } else if (deviceType === 'tablet') {
      // Sleek iPad Pro style rounded unibody
      const bodyGeo = new THREE.ExtrudeGeometry(createRoundedShape(3.1, 2.25, 0.16), {
        depth: 0.08,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.015,
        bevelSegments: 4,
      });
      bodyGeo.center();
      group.add(new THREE.Mesh(bodyGeo, bodyMat));

      const bezelGeo = new THREE.ExtrudeGeometry(createRoundedShape(2.98, 2.13, 0.12), {
        depth: 0.012,
        bevelEnabled: false,
      });
      bezelGeo.center();
      const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
      bezelMesh.position.z = 0.058;
      group.add(bezelMesh);

      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.96), screenMat);
      screenMesh.position.z = 0.068;
      group.add(screenMesh);

      const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.005, 16), bodyMat);
      cam.rotation.x = Math.PI / 2;
      cam.position.set(0, 1.02, 0.069);
      group.add(cam);
    } else {
      // MacBook Pro style unibody laptop
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, -0.62, -0.15);
      lidPivot.rotation.x = -0.14; // Realistic slight open tilt back
      group.add(lidPivot);

      const lidGeo = new THREE.ExtrudeGeometry(createRoundedShape(3.45, 2.22, 0.12), {
        depth: 0.05,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 3,
      });
      lidGeo.center();
      const lidMesh = new THREE.Mesh(lidGeo, bodyMat);
      lidMesh.position.y = 1.12;
      lidPivot.add(lidMesh);

      // Dark glass display bezel
      const bezelGeo = new THREE.ExtrudeGeometry(createRoundedShape(3.34, 2.11, 0.09), {
        depth: 0.01,
        bevelEnabled: false,
      });
      bezelGeo.center();
      const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
      bezelMesh.position.set(0, 1.12, 0.036);
      lidPivot.add(bezelMesh);

      // Display screen
      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.16, 1.92), screenMat);
      screenMesh.position.set(0, 1.12, 0.044);
      lidPivot.add(screenMesh);

      // Webcam notch
      const notch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.01), bezelMat);
      notch.position.set(0, 2.05, 0.046);
      lidPivot.add(notch);

      // Hinge cylinder
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.7, 16), bezelMat);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(0, -0.62, -0.13);
      group.add(hinge);

      // Rounded unibody base deck
      const baseGeo = new THREE.ExtrudeGeometry(createRoundedShape(3.48, 2.28, 0.14), {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 3,
      });
      baseGeo.center();
      const baseMesh = new THREE.Mesh(baseGeo, bodyMat);
      baseMesh.rotation.x = Math.PI / 2;
      baseMesh.position.set(0, -0.66, 0.98);
      group.add(baseMesh);

      // Recessed keyboard well
      const kbWell = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.01, 0.98), bezelMat);
      kbWell.position.set(0, -0.618, 0.56);
      group.add(kbWell);

      // Individual 3D keycap rows
      const rows = 5;
      const cols = 13;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const isSpace = r === rows - 1 && c >= 4 && c <= 8;
          if (r === rows - 1 && c > 4 && c <= 8) continue;
          const kw = isSpace ? 0.96 : 0.175;
          const kx = isSpace ? 0 : -1.2 + c * 0.2;
          const kz = 0.2 + r * 0.18;
          const keyMesh = new THREE.Mesh(new THREE.BoxGeometry(kw, 0.018, 0.145), keyMat);
          keyMesh.position.set(kx, -0.61, kz);
          group.add(keyMesh);
        }
      }

      // Glass trackpad
      const trackpad = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.008, 0.72), trackpadMat);
      trackpad.position.set(0, -0.615, 1.54);
      group.add(trackpad);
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
        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {(
            [
              { id: 'phone', label: 'iPhone' },
              { id: 'laptop', label: 'MacBook' },
              { id: 'tablet', label: 'iPad' },
            ] as const
          ).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDeviceType(d.id)}
              className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                deviceType === d.id
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(['dark', 'light', 'titanium', 'lavender'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setDeviceFinish(f)}
              className={`py-1 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
                deviceFinish === f
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Camera Presets">
        <div className="grid grid-cols-4 gap-1">
          {[
            { label: 'Left', y: -24, x: 8 },
            { label: 'Front', y: 0, x: 4 },
            { label: 'Right', y: 24, x: 8 },
            { label: 'Tilt', y: -16, x: 20 },
          ].map((cam) => (
            <button
              key={cam.label}
              type="button"
              onClick={() => {
                setAutoSpin(false);
                setRotY(cam.y);
                setRotX(cam.x);
              }}
              className="py-1 rounded-none text-[10px] font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[var(--bun-mint)]"
            >
              {cam.label}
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
            className="accent-[#FF4F00]"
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
              className={`py-1.5 rounded-none text-xs font-bold uppercase border-[1.5px] ${
                exportFmt === fmt
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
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
      {!sourceCanvas ? (
        <ToolDropzoneCard
          title="Drop a screenshot for 3D Showcase"
          subtitle="Preview your UI inside interactive 3D iPhone, MacBook, or iPad hardware with PNG, GIF & WebM export."
          accept="image/*"
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSourceCanvas(createSampleScreenshotCanvas())}
        />
      ) : (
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
          className="w-full max-w-3xl aspect-[16/10] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md cursor-grab active:cursor-grabbing overflow-hidden"
        />
      )}
    </EditorShell>
  );
};
