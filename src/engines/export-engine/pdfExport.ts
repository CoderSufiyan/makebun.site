import { downloadBlob } from '@/engines/export-engine/imageExport';

/**
 * Generates a valid multi-page PDF 1.4 file from an array of HTMLCanvasElements
 * by embedding each canvas as a DCTDecode (JPEG) image XObject.
 * Zero external dependencies, 100% browser-local.
 */
export async function exportCanvasesToPdf(
  canvases: HTMLCanvasElement[],
  filename: string
): Promise<{ sizeBytes: number }> {
  if (canvases.length === 0) {
    throw new Error('At least one slide is required to export PDF.');
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0 is free
  let currentLength = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    currentLength += bytes.length;
  };

  const pushStr = (str: string) => {
    pushBytes(encoder.encode(str));
  };

  const startObj = (objNum: number) => {
    offsets[objNum] = currentLength;
    pushStr(`${objNum} 0 obj\n`);
  };

  pushStr('%PDF-1.4\n');

  // Object 1: Catalog, Object 2: Pages
  // Each page uses 3 objects: Page, Contents, Image XObject
  const pageObjNums: number[] = [];
  let nextObj = 3;

  const pageData = await Promise.all(
    canvases.map(async (canvas) => {
      const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const base64 = jpegDataUrl.split(',')[1] ?? '';
      const binaryStr = atob(base64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      return { width: canvas.width, height: canvas.height, jpegBytes: bytes };
    })
  );

  // Reserve page object numbers first
  for (let i = 0; i < pageData.length; i++) {
    pageObjNums.push(nextObj);
    nextObj += 3;
  }

  // 1: Catalog
  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  startObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageData.length} >>\nendobj\n`
  );

  // Pages + Contents + Images
  pageData.forEach((page, idx) => {
    const pageObj = pageObjNums[idx];
    const contentObj = pageObj + 1;
    const imgObj = pageObj + 2;

    const ptW = Math.round(page.width * 0.75);
    const ptH = Math.round(page.height * 0.75);

    startObj(pageObj);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    );

    const streamCmd = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
    startObj(contentObj);
    pushStr(`<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}endstream\nendobj\n`);

    startObj(imgObj);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr('\nendstream\nendobj\n');
  });

  // Cross-reference table
  const xrefStart = currentLength;
  const totalObjs = nextObj;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < totalObjs; i++) {
    const off = String(offsets[i] ?? 0).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  );

  const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' });
  downloadBlob(blob, filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
  return { sizeBytes: blob.size };
}
