import React, { useMemo, useState } from 'react';
import { KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

function base64UrlDecode(str: string): string {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfMTIzNDUiLCJuYW1lIjoiQWxpY2UgTWVyY2VyIiwicm9sZSI6ImFkbWluIiwiaWF0IjoxNzMzODM2ODAwLCJleHAiOjE4OTM0NTYwMDB9.dGVzdF9zaWduYXR1cmU';

export const JwtInspectorTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [token, setToken] = useState(SAMPLE_JWT);
  const [hmacSecret, setHmacSecret] = useState('');
  const [sigValid, setSigValid] = useState<boolean | null>(null);

  const decoded = useMemo(() => {
    const parts = token.trim().split('.');
    if (parts.length !== 3) return { error: 'JWT must have 3 dot-separated parts (header.payload.signature).' };
    try {
      const header = JSON.parse(base64UrlDecode(parts[0])) as Record<string, unknown>;
      const payload = JSON.parse(base64UrlDecode(parts[1])) as Record<string, unknown>;
      return { header, payload, signingInput: `${parts[0]}.${parts[1]}`, signature: parts[2] };
    } catch {
      return { error: 'Invalid Base64Url or JSON inside JWT.' };
    }
  }, [token]);

  const verifyHmac = async (secret: string) => {
    setHmacSecret(secret);
    if (!secret || 'error' in decoded || !decoded.header) {
      setSigValid(null);
      return;
    }
    const alg = String(decoded.header.alg ?? 'HS256');
    const shaMap: Record<string, string> = {
      HS256: 'SHA-256',
      HS384: 'SHA-384',
      HS512: 'SHA-512',
    };
    const hashName = shaMap[alg];
    if (!hashName) {
      setSigValid(null);
      return;
    }

    try {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: hashName },
        false,
        ['sign']
      );
      const sigBuf = await crypto.subtle.sign(
        'HMAC',
        key,
        new TextEncoder().encode(decoded.signingInput)
      );
      const expected = btoa(String.fromCharCode(...new Uint8Array(sigBuf)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      setSigValid(expected === decoded.signature);
    } catch {
      setSigValid(false);
    }
  };

  const exp = !('error' in decoded) && typeof decoded.payload?.exp === 'number' ? decoded.payload.exp : null;
  const isExpired = exp !== null ? exp * 1000 < Date.now() : false;

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Export Decoded JSON"
      onExport={
        !('error' in decoded)
          ? () =>
              downloadBlob(
                new Blob(
                  [JSON.stringify({ header: decoded.header, payload: decoded.payload }, null, 2)],
                  { type: 'application/json' }
                ),
                'jwt-decoded.json'
              )
          : undefined
      }
      statusMessage="100% browser-local JWT decoder & HMAC verifier — your tokens never leave your device."
      controls={
        <div className="space-y-4">
          <ControlSection title="Verify HMAC Signature">
            <input
              type="password"
              value={hmacSecret}
              onChange={(e) => void verifyHmac(e.target.value)}
              placeholder="Enter HS256/384/512 secret..."
              className="w-full px-2.5 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
            />
            {sigValid !== null && (
              <div
                className={`p-2.5 border font-mono text-xs font-bold flex items-center gap-2 ${
                  sigValid
                    ? 'border-[#059669] bg-[#059669]/10 text-[#059669]'
                    : 'border-rose-500 bg-rose-500/10 text-rose-600'
                }`}
              >
                {sigValid ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                {sigValid ? 'Signature Verified' : 'Invalid Signature'}
              </div>
            )}
          </ControlSection>

          {exp !== null && (
            <ControlSection title="Expiration Status">
              <div
                className={`p-2.5 border font-mono text-xs font-bold ${
                  isExpired
                    ? 'border-rose-500 bg-rose-500/10 text-rose-600'
                    : 'border-[#059669] bg-[#059669]/10 text-[#059669]'
                }`}
              >
                {isExpired ? 'EXPIRED' : 'ACTIVE'} — {new Date(exp * 1000).toLocaleString()}
              </div>
            </ControlSection>
          )}
        </div>
      }
    >
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-4">
        <div className="space-y-1.5">
          <div className="font-mono text-xs font-bold uppercase flex items-center gap-1.5 text-[#059669]">
            <KeyRound className="w-4 h-4" /> Encoded JWT Token
          </div>
          <textarea
            rows={4}
            value={token}
            onChange={(e) => {
              setToken(e.target.value);
              setSigValid(null);
            }}
            placeholder="Paste eyJ... JWT token here"
            className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs break-all focus:outline-none focus:border-[#059669]"
          />
        </div>

        {'error' in decoded ? (
          <div className="p-3 border-[1.5px] border-rose-500 bg-rose-500/10 font-mono text-xs text-rose-600">
            {decoded.error}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]">
              <div className="px-3 py-2 border-b border-[var(--bun-border)] font-mono text-[11px] font-bold uppercase text-[var(--bun-text-secondary)]">
                Header (Algorithm &amp; Type)
              </div>
              <pre className="p-3 font-mono text-xs overflow-auto">
                {JSON.stringify(decoded.header, null, 2)}
              </pre>
            </div>
            <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]">
              <div className="px-3 py-2 border-b border-[var(--bun-border)] font-mono text-[11px] font-bold uppercase text-[#059669]">
                Payload (Claims)
              </div>
              <pre className="p-3 font-mono text-xs overflow-auto">
                {JSON.stringify(decoded.payload, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </EditorShell>
  );
};
