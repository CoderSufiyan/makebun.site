import React, { useEffect, useState } from 'react';
import { EyeOff, KeyRound, Lock, Unlock } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { copyCanvasToClipboard, downloadBlob } from '@/engines/export-engine/imageExport';

const MAGIC = 'MBSTEG1:';

function xorBytes(data: Uint8Array, passphrase: string): Uint8Array {
  if (!passphrase) return data;
  const key = new TextEncoder().encode(passphrase);
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    out[i] = data[i] ^ key[i % key.length];
  }
  return out;
}

export const ImageSteganographyTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [secretMessage, setSecretMessage] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [decodedMessage, setDecodedMessage] = useState<string | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Hide a secret note inside a lossless PNG image — or extract a hidden message locally.'
  );

  const loadFile = async (file: File) => {
    if (imgSrc) URL.revokeObjectURL(imgSrc);
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setDecodedMessage(null);
    const img = new Image();
    img.onload = () => {
      setDims({ w: img.naturalWidth, h: img.naturalHeight });
      setStatusMessage(
        `Loaded ${file.name} (${img.naturalWidth}×${img.naturalHeight}). Max capacity: ~${Math.floor(
          (img.naturalWidth * img.naturalHeight * 3) / 8 - 32
        ).toLocaleString()} bytes.`
      );
    };
    img.src = url;
  };

  useEffect(() => {
    if (initialFile) void loadFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const buildEncodedCanvas = async (): Promise<HTMLCanvasElement | null> => {
    if (!imgSrc || !secretMessage.trim()) return null;
    const img = new Image();
    await new Promise<void>((res) => {
      img.onload = () => res();
      img.src = imgSrc;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);

    const payloadBytes = xorBytes(new TextEncoder().encode(secretMessage), passphrase);
    const header = new TextEncoder().encode(`${MAGIC}${payloadBytes.length}:`);
    const full = new Uint8Array(header.length + payloadBytes.length);
    full.set(header, 0);
    full.set(payloadBytes, header.length);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imgData.data;
    const totalRgbSlots = (pixels.length / 4) * 3;
    if (full.length * 8 > totalRgbSlots) {
      throw new Error('Message is too large for this image. Use a larger image or shorter text.');
    }

    let bitIdx = 0;
    for (let i = 0; i < pixels.length && bitIdx < full.length * 8; i++) {
      if ((i + 1) % 4 === 0) continue; // skip alpha channel
      const bytePos = Math.floor(bitIdx / 8);
      const bitPos = 7 - (bitIdx % 8);
      const bit = (full[bytePos] >> bitPos) & 1;
      pixels[i] = (pixels[i] & 0xfe) | bit;
      bitIdx++;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  };

  const handleExport = async () => {
    try {
      const canvas = await buildEncodedCanvas();
      if (!canvas) return;
      canvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(blob, 'stego-hidden.png');
          setStatusMessage('Exported lossless PNG with hidden message embedded.');
        }
      }, 'image/png');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Encoding failed.');
    }
  };

  const handleCopyImage = async () => {
    try {
      const canvas = await buildEncodedCanvas();
      if (!canvas) return;
      await copyCanvasToClipboard(canvas);
      setCopiedImage(true);
      setStatusMessage('Copied stego PNG to clipboard (lossless).');
      setTimeout(() => setCopiedImage(false), 1800);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to copy image.');
    }
  };

  const handleDecode = async () => {
    if (!imgSrc) return;
    const img = new Image();
    await new Promise<void>((res) => {
      img.onload = () => res();
      img.src = imgSrc;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);

    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const readBytes = (maxBytes: number, startBit = 0): Uint8Array => {
      const out = new Uint8Array(maxBytes);
      let bitIdx = 0;
      let targetBit = 0;
      for (let i = 0; i < pixels.length && targetBit < maxBytes * 8; i++) {
        if ((i + 1) % 4 === 0) continue;
        if (bitIdx >= startBit) {
          const bit = pixels[i] & 1;
          const bPos = Math.floor(targetBit / 8);
          out[bPos] = (out[bPos] << 1) | bit;
          targetBit++;
        }
        bitIdx++;
      }
      return out;
    };

    const probe = new TextDecoder().decode(readBytes(64, 0));
    if (!probe.startsWith(MAGIC)) {
      setDecodedMessage(null);
      setStatusMessage('No Makebun hidden message found in this PNG.');
      return;
    }

    const secondColon = probe.indexOf(':', MAGIC.length);
    if (secondColon === -1) {
      setStatusMessage('Corrupted steganography header.');
      return;
    }
    const len = parseInt(probe.slice(MAGIC.length, secondColon), 10);
    if (!Number.isFinite(len) || len <= 0 || len > 500_000) {
      setStatusMessage('Invalid hidden payload length.');
      return;
    }

    const headerBits = (secondColon + 1) * 8;
    const rawPayload = readBytes(len, headerBits);
    const plain = new TextDecoder().decode(xorBytes(rawPayload, passphrase));
    setDecodedMessage(plain);
    setStatusMessage('Extracted hidden message from PNG!');
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void loadFile(f)}
      acceptFiles="image/png,image/*"
      uploadLabel="Upload PNG"
      exportLabel="Download Stego PNG"
      onExport={mode === 'encode' && imgSrc && secretMessage.trim() ? () => void handleExport() : undefined}
      onCopyImage={mode === 'encode' && imgSrc && secretMessage.trim() ? () => void handleCopyImage() : undefined}
      copiedImage={copiedImage}
      onReset={
        imgSrc
          ? () => {
              if (imgSrc) URL.revokeObjectURL(imgSrc);
              setImgSrc(null);
              setSecretMessage('');
              setDecodedMessage(null);
              setStatusMessage('Drop a PNG image to hide or extract a secret message.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Mode">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode('encode')}
                className={`py-2 border-[1.5px] font-mono text-xs font-bold uppercase inline-flex items-center justify-center gap-1 cursor-pointer ${
                  mode === 'encode'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                }`}
              >
                <Lock className="w-3.5 h-3.5" /> Hide
              </button>
              <button
                type="button"
                onClick={() => setMode('decode')}
                className={`py-2 border-[1.5px] font-mono text-xs font-bold uppercase inline-flex items-center justify-center gap-1 cursor-pointer ${
                  mode === 'decode'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" /> Extract
              </button>
            </div>
          </ControlSection>

          <ControlSection title="Optional Passphrase">
            <div className="flex items-center gap-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] px-2.5 py-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#059669]" />
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Leave blank or set key..."
                className="w-full bg-transparent font-mono text-xs focus:outline-none"
              />
            </div>
          </ControlSection>
        </div>
      }
    >
      {!imgSrc ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop a PNG to Hide or Extract a Secret Message"
            subtitle="Encodes secret notes inside pixel LSBs 100% locally. Always save/share as lossless PNG."
            accept="image/png,image/*"
            onFileSelect={(f) => void loadFile(f)}
          />
        </div>
      ) : (
        <div className="p-6 max-w-3xl mx-auto space-y-4">
          <div className="border-[1.5px] border-[var(--bun-border)] bg-white p-3 flex justify-center">
            <img src={imgSrc} alt="Carrier" className="max-h-64 object-contain" />
          </div>

          {mode === 'encode' ? (
            <div className="space-y-2">
              <div className="font-mono text-xs font-bold uppercase flex items-center gap-1.5">
                <EyeOff className="w-4 h-4 text-[#059669]" />
                Secret Message ({dims.w}×{dims.h})
              </div>
              <textarea
                rows={4}
                value={secretMessage}
                onChange={(e) => setSecretMessage(e.target.value)}
                placeholder="Type the hidden message to embed inside this PNG..."
                className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => void handleDecode()}
                className="px-4 py-2.5 bg-[#059669] text-white font-mono text-xs font-bold uppercase cursor-pointer"
              >
                Extract Hidden Message
              </button>
              {decodedMessage !== null && (
                <div className="p-4 border-[1.5px] border-[#059669] bg-[var(--bun-surface-solid)] font-mono text-xs whitespace-pre-wrap select-all">
                  {decodedMessage}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </EditorShell>
  );
};
