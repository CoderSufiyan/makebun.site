import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Lock, ShieldCheck, Unlock } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

const MAGIC = 'MAKEBUN_VAULT_V1';
const PBKDF2_ITERATIONS = 200_000;

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export const FileVaultTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [passphrase, setPassphrase] = useState('');
  const [isWorking, setIsWorking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop any file to encrypt with AES-256-GCM, or drop a .makebun-enc file to decrypt locally.'
  );

  const handleReset = () => {
    setFile(null);
    setPassphrase('');
    setMode('encrypt');
    setStatusMessage(
      'Drop any file to encrypt with AES-256-GCM, or drop a .makebun-enc file to decrypt locally.'
    );
  };

  const handleSelectFile = (f: File) => {
    setFile(f);
    const isEncrypted = /\.makebun-enc$/i.test(f.name);
    setMode(isEncrypted ? 'decrypt' : 'encrypt');
    setStatusMessage(
      isEncrypted
        ? `Detected encrypted vault (${f.name}). Enter passphrase to decrypt locally.`
        : `Loaded ${f.name}. Enter a passphrase to encrypt with AES-256-GCM.`
    );
  };

  useEffect(() => {
    if (initialFile) handleSelectFile(initialFile);
  }, [initialFile]);

  const handleRun = async () => {
    if (!file || !passphrase) {
      setStatusMessage('Enter a passphrase first.');
      return;
    }
    setIsWorking(true);
    try {
      const enc = new TextEncoder();
      const dec = new TextDecoder();

      if (mode === 'encrypt') {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveAesKey(passphrase, salt);

        const metaBytes = enc.encode(
          JSON.stringify({ name: file.name, type: file.type || 'application/octet-stream' })
        );
        const fileBytes = new Uint8Array(await file.arrayBuffer());

        // Plaintext payload: [4-byte meta len][meta JSON][file bytes]
        const payload = new Uint8Array(4 + metaBytes.length + fileBytes.length);
        new DataView(payload.buffer).setUint32(0, metaBytes.length, false);
        payload.set(metaBytes, 4);
        payload.set(fileBytes, 4 + metaBytes.length);

        const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, payload);
        const magicBytes = enc.encode(MAGIC);
        const out = new Uint8Array(magicBytes.length + 16 + 12 + cipherBuf.byteLength);
        out.set(magicBytes, 0);
        out.set(salt, magicBytes.length);
        out.set(iv, magicBytes.length + 16);
        out.set(new Uint8Array(cipherBuf), magicBytes.length + 28);

        downloadBlob(new Blob([out], { type: 'application/octet-stream' }), `${file.name}.makebun-enc`);
        setStatusMessage(`Encrypted ${file.name} with AES-256-GCM! Safe to share anywhere.`);
      } else {
        const raw = new Uint8Array(await file.arrayBuffer());
        const magicBytes = enc.encode(MAGIC);
        const headerStr = dec.decode(raw.slice(0, magicBytes.length));
        if (headerStr !== MAGIC) {
          throw new Error('Not a valid .makebun-enc vault file.');
        }
        const salt = raw.slice(magicBytes.length, magicBytes.length + 16);
        const iv = raw.slice(magicBytes.length + 16, magicBytes.length + 28);
        const cipherBytes = raw.slice(magicBytes.length + 28);

        const key = await deriveAesKey(passphrase, salt);
        const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
        const plain = new Uint8Array(plainBuf);
        const metaLen = new DataView(plain.buffer).getUint32(0, false);
        const meta = JSON.parse(dec.decode(plain.slice(4, 4 + metaLen))) as {
          name: string;
          type: string;
        };
        const fileContent = plain.slice(4 + metaLen);
        downloadBlob(new Blob([fileContent], { type: meta.type }), meta.name);
        setStatusMessage(`Decrypted & restored original file: ${meta.name}`);
      }
    } catch {
      setStatusMessage(
        mode === 'decrypt'
          ? 'Decryption failed — incorrect passphrase or corrupted vault file.'
          : 'Encryption failed.'
      );
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="*/*"
      uploadLabel="Upload File"
      onUploadFile={handleSelectFile}
      exportLabel={mode === 'encrypt' ? 'Encrypt & Download' : 'Decrypt & Restore'}
      isExporting={isWorking}
      onExport={file && passphrase ? () => void handleRun() : undefined}
      onReset={file ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Action Mode">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode('encrypt')}
                className={`py-2 text-xs font-bold border-[1.5px] cursor-pointer ${
                  mode === 'encrypt'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                Encrypt
              </button>
              <button
                type="button"
                onClick={() => setMode('decrypt')}
                className={`py-2 text-xs font-bold border-[1.5px] cursor-pointer ${
                  mode === 'decrypt'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                Decrypt
              </button>
            </div>
          </ControlSection>
          <ControlSection title="Cryptography">
            <div className="p-3 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-muted)] text-[11px] space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-[#059669]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Web Crypto AES-256-GCM
              </div>
              <p className="text-[var(--bun-text-secondary)] leading-relaxed">
                PBKDF2 (SHA-256, 200k iterations) + random salt &amp; IV. Neither your file nor passphrase ever touches a server.
              </p>
            </div>
          </ControlSection>
        </div>
      }
    >
      {!file ? (
        <ToolDropzoneCard
          accept="*/*"
          title="Drop any file to Encrypt or Decrypt (.makebun-enc)"
          subtitle="AES-256-GCM encryption via native Web Crypto API — safe to send over email, Slack, or Drive."
          onFileSelect={handleSelectFile}
        />
      ) : (
        <div className="w-full max-w-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3 border-b border-[var(--bun-border)]/20 pb-4">
            <div className="w-10 h-10 bg-[#059669] text-white flex items-center justify-center shrink-0">
              {mode === 'encrypt' ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-base truncate">{file.name}</h2>
              <p className="font-mono text-[11px] text-[var(--bun-text-secondary)] uppercase">
                MODE: {mode === 'encrypt' ? 'AES-256-GCM ENCRYPT' : 'AES-256-GCM DECRYPT'}
              </p>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Passphrase
            </span>
            <div className="flex items-center gap-2 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] px-3 py-2 focus-within:border-[#059669]">
              <KeyRound className="w-4 h-4 text-[var(--bun-text-secondary)] shrink-0" />
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && passphrase) void handleRun();
                }}
                placeholder="Enter secret passphrase..."
                autoFocus
                className="w-full bg-transparent text-sm font-medium outline-none"
              />
            </div>
          </label>

          <button
            type="button"
            disabled={!passphrase || isWorking}
            onClick={() => void handleRun()}
            className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#059669] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {isWorking
              ? 'Working...'
              : mode === 'encrypt'
                ? 'Encrypt & Download .makebun-enc'
                : 'Decrypt & Restore Original File'}
          </button>
        </div>
      )}
    </EditorShell>
  );
};
