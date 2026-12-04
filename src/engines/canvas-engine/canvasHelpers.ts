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

  // Left sidebar
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 210, 600);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(210, 0);
  ctx.lineTo(210, 600);
  ctx.stroke();

  // Brand pill in sidebar
  drawRoundedRectPath(ctx, 20, 24, 34, 34, 10);
  ctx.fillStyle = '#FDE68A';
  ctx.fill();
  ctx.strokeStyle = '#171717';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#171717';
  ctx.font = '800 17px "Bricolage Grotesque", sans-serif';
  ctx.fillText('Makebun', 64, 47);

  const navItems = [
    { label: 'Overview', active: true },
    { label: 'Analytics', active: false },
    { label: 'Campaigns', active: false },
    { label: 'Assets', active: false },
    { label: 'Settings', active: false },
  ];
  navItems.forEach((item, idx) => {
    const y = 86 + idx * 42;
    if (item.active) {
      drawRoundedRectPath(ctx, 16, y, 178, 34, 10);
      ctx.fillStyle = '#EDE9FE';
      ctx.fill();
      ctx.strokeStyle = '#7C3AED';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.fillStyle = item.active ? '#171717' : '#64748B';
    ctx.font = `${item.active ? '700' : '600'} 13px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(item.label, 34, y + 22);
  });

  // Top bar
  drawRoundedRectPath(ctx, 236, 22, 280, 36, 10);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Search metrics, exports, or projects...', 252, 44);

  // Live pill + CTA button
  drawRoundedRectPath(ctx, 730, 22, 84, 36, 10);
  ctx.fillStyle = '#DCFCE7';
  ctx.fill();
  ctx.fillStyle = '#166534';
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('● LIVE', 750, 44);

  drawRoundedRectPath(ctx, 826, 22, 110, 36, 10);
  ctx.fillStyle = '#171717';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('+ New Export', 842, 44);

  // Page heading
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 24px "Bricolage Grotesque", sans-serif';
  ctx.fillText('Studio Analytics', 236, 104);
  ctx.fillStyle = '#64748B';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Drop your own screenshot or click "Upload Image" to replace this preview.', 236, 128);

  // 3 KPI Cards
  const kpis = [
    { label: 'Active Creators', value: '14,820', delta: '+24.8%', bg: '#F0FDF4', badgeBg: '#DCFCE7', badgeText: '#166534' },
    { label: 'Assets Exported', value: '48,390', delta: '+18.2%', bg: '#FFF7ED', badgeBg: '#FFEDD5', badgeText: '#9A3412' },
    { label: 'Server Latency', value: '0 ms', delta: '100% Local', bg: '#EFF6FF', badgeBg: '#DBEAFE', badgeText: '#1E40AF' },
  ];
  kpis.forEach((k, i) => {
    const x = 236 + i * 238;
    drawRoundedRectPath(ctx, x, 154, 222, 116, 14);
    ctx.fillStyle = k.bg;
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(k.label, x + 18, 182);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 26px "Bricolage Grotesque", sans-serif';
    ctx.fillText(k.value, x + 18, 222);

    drawRoundedRectPath(ctx, x + 18, 236, 86, 22, 999);
    ctx.fillStyle = k.badgeBg;
    ctx.fill();
    ctx.fillStyle = k.badgeText;
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(k.delta, x + 28, 251);
  });

  // Chart card
  drawRoundedRectPath(ctx, 236, 292, 698, 276, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 15px "Bricolage Grotesque", sans-serif';
  ctx.fillText('Weekly Export Volume', 260, 326);
  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PNG · WebP · MP4 · PDF', 260, 346);

  // Horizontal grid lines
  for (let g = 0; g < 4; g++) {
    const gy = 382 + g * 40;
    ctx.strokeStyle = '#F1F5F9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(260, gy);
    ctx.lineTo(910, gy);
    ctx.stroke();
  }

  // Bar chart + smooth line
  const barHeights = [72, 108, 88, 134, 118, 152, 140, 166, 148, 178, 162, 192];
  const barColors = ['#DDD6FE', '#C4B5FD', '#A78BFA', '#8B5CF6'];
  barHeights.forEach((bh, idx) => {
    const bx = 270 + idx * 54;
    const by = 528 - bh;
    drawRoundedRectPath(ctx, bx, by, 32, bh, 8);
    ctx.fillStyle = idx === barHeights.length - 1 ? '#7C3AED' : barColors[idx % barColors.length];
    ctx.fill();
  });

  return c;
}
