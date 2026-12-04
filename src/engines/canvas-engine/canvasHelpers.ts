export interface BackdropPreset {
  id: string;
  label: string;
  type: 'solid' | 'gradient' | 'transparent';
  colors: string[];
  angle?: number;
  previewCss: string;
}

export const BACKDROP_PRESETS: BackdropPreset[] = [
  {
    id: 'lavender-dream',
    label: 'Lavender Dream',
    type: 'gradient',
    colors: ['#E8DAFA', '#C9A7F5'],
    angle: 135,
    previewCss: 'linear-gradient(135deg, #E8DAFA, #C9A7F5)',
  },
  {
    id: 'peach-sunrise',
    label: 'Peach Sunrise',
    type: 'gradient',
    colors: ['#FFE58F', '#FFC5A8'],
    angle: 135,
    previewCss: 'linear-gradient(135deg, #FFE58F, #FFC5A8)',
  },
  {
    id: 'mint-breeze',
    label: 'Mint Breeze',
    type: 'gradient',
    colors: ['#D5EFD8', '#DCEBFA'],
    angle: 135,
    previewCss: 'linear-gradient(135deg, #D5EFD8, #DCEBFA)',
  },
  {
    id: 'berry-pop',
    label: 'Berry Pop',
    type: 'gradient',
    colors: ['#F8D5E1', '#C9A7F5'],
    angle: 135,
    previewCss: 'linear-gradient(135deg, #F8D5E1, #C9A7F5)',
  },
  {
    id: 'sunset-pro',
    label: 'Sunset Pro',
    type: 'gradient',
    colors: ['#FF9A8B', '#FF6A88', '#FF99AC'],
    angle: 135,
    previewCss: 'linear-gradient(135deg, #FF9A8B, #FF6A88, #FF99AC)',
  },
  {
    id: 'ocean-deep',
    label: 'Ocean Deep',
    type: 'gradient',
    colors: ['#1E3A8A', '#7C3AED'],
    angle: 135,
    previewCss: 'linear-gradient(135deg, #1E3A8A, #7C3AED)',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    type: 'solid',
    colors: ['#17161B'],
    previewCss: '#17161B',
  },
  {
    id: 'warm-cream',
    label: 'Warm Cream',
    type: 'solid',
    colors: ['#FAF7F2'],
    previewCss: '#FAF7F2',
  },
  {
    id: 'transparent',
    label: 'Transparent',
    type: 'transparent',
    colors: [],
    previewCss: 'repeating-conic-gradient(#e5e5e5 0% 25%, transparent 0% 50%) 50% / 12px 12px',
  },
];

export type FrameStyle =
  | 'none'
  | 'macos-light'
  | 'macos-dark'
  | 'browser-light'
  | 'browser-dark';

export type AspectRatioPreset = 'auto' | '16:9' | '4:3' | '1:1' | '4:5' | '9:16';

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export type FontFamilyChoice = 'display' | 'sans' | 'serif' | 'mono';

export const FONT_FAMILY_CSS: Record<FontFamilyChoice, string> = {
  display: '"Bricolage Grotesque Variable", "Bricolage Grotesque", sans-serif',
  sans: '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};

export function paintCustomOrPresetBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  preset: BackdropPreset,
  custom?: { enabled: boolean; color1: string; color2: string; angle: number }
): void {
  if (!custom?.enabled) {
    paintBackdrop(ctx, width, height, preset);
    return;
  }
  const rad = (custom.angle * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.hypot(width, height) / 2;
  const grad = ctx.createLinearGradient(
    cx - Math.cos(rad) * r,
    cy - Math.sin(rad) * r,
    cx + Math.cos(rad) * r,
    cy + Math.sin(rad) * r
  );
  grad.addColorStop(0, custom.color1);
  grad.addColorStop(1, custom.color2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

export function paintBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  preset: BackdropPreset
): void {
  if (preset.type === 'transparent') {
    ctx.clearRect(0, 0, width, height);
    return;
  }
  if (preset.type === 'solid') {
    ctx.fillStyle = preset.colors[0] ?? '#FAF7F2';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const grad = ctx.createLinearGradient(0, 0, width, height);
  const stops = preset.colors;
  stops.forEach((color, idx) => {
    grad.addColorStop(stops.length === 1 ? 0 : idx / (stops.length - 1), color);
  });
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

export function drawWindowChrome(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  barHeight: number,
  radius: number,
  style: Exclude<FrameStyle, 'none'>,
  urlText = 'makebun.site'
): void {
  const isDark = style === 'macos-dark' || style === 'browser-dark';
  const isBrowser = style === 'browser-light' || style === 'browser-dark';

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + barHeight);
  ctx.lineTo(x, y + barHeight);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fillStyle = isDark ? '#24222C' : '#F4F1EA';
  ctx.fill();

  // Traffic lights
  const dotY = y + barHeight / 2;
  const dotR = Math.max(4, barHeight * 0.16);
  const startX = x + barHeight * 0.55;
  const gap = dotR * 2.8;
  const dotColors = ['#FF5F56', '#FFBD2E', '#27C93F'];
  dotColors.forEach((color, idx) => {
    ctx.beginPath();
    ctx.arc(startX + idx * gap, dotY, dotR, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });

  // Optional browser URL pill
  if (isBrowser && width > 260) {
    const pillW = Math.min(width * 0.48, 360);
    const pillH = barHeight * 0.58;
    const pillX = x + (width - pillW) / 2;
    const pillY = y + (barHeight - pillH) / 2;
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = isDark ? '#17161B' : '#FFFFFF';
    ctx.fill();

    ctx.fillStyle = isDark ? '#B8B2A6' : '#626262';
    ctx.font = `600 ${Math.round(pillH * 0.5)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(urlText, x + width / 2, dotY + 0.5, pillW - 20);
  }

  // Bottom border line
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
  ctx.fillRect(x, y + barHeight - 1, width, 1);
  ctx.restore();
}

export function drawArrow(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string,
  lineWidth: number
): void {
  const headLen = Math.max(12, lineWidth * 3.5);
  const angle = Math.atan2(toY - fromY, toX - fromX);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - headLen * Math.cos(angle - Math.PI / 6),
    toY - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    toX - headLen * Math.cos(angle + Math.PI / 6),
    toY - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    lines.push(current);
  }
  return lines;
}

export function createSampleScreenshotCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 600;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, c.width, c.height);

  // Sample clean UI mockup for immediate zero-friction editing
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, 220, 600);
  ctx.fillStyle = '#E8DAFA';
  ctx.fillRect(24, 28, 172, 42);
  ctx.fillStyle = '#FFE58F';
  ctx.fillRect(256, 36, 220, 32);
  ctx.fillStyle = '#171717';
  ctx.font = '800 28px sans-serif';
  ctx.fillText('Makebun Studio', 256, 120);
  ctx.fillStyle = '#626262';
  ctx.font = '500 18px sans-serif';
  ctx.fillText('Drop your own screenshot or click "Upload Image" above.', 256, 155);

  const cardColors = ['#D5EFD8', '#FFC5A8', '#DCEBFA'];
  cardColors.forEach((col, i) => {
    const x = 256 + i * 226;
    drawRoundedRectPath(ctx, x, 200, 204, 160, 16);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = '#242424';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  drawRoundedRectPath(ctx, 256, 390, 656, 160, 16);
  ctx.fillStyle = '#F3EFE7';
  ctx.fill();
  ctx.strokeStyle = '#242424';
  ctx.lineWidth = 2;
  ctx.stroke();
  return c;
}
