import { isNative, shareFileNative } from './native';
// A personal-best card sized for an Instagram or WhatsApp story (1080 × 1920), drawn on a canvas so it works offline.
import { toDisplayWeight, weightUnit } from './progress';

const W = 1080;
const H = 1920;

function fit(ctx, text, font, max, size) {
  let s = size;
  ctx.font = font(s);
  while (s > 40 && ctx.measureText(text).width > max) ctx.font = font((s -= 4));
  return s;
}

/** Big number and its label for a personal best. */
export function prHeadline(pr, unitSystem = 'metric') {
  if (pr.kind === 'load') return { big: String(toDisplayWeight(pr.weightKg, unitSystem)), unit: weightUnit(unitSystem), sub: `× ${pr.reps} reps` };
  if (pr.kind === 'time') return { big: String(pr.reps), unit: pr.unit === 'min' ? 'min' : 's', sub: 'longest set yet' };
  return { big: String(pr.reps), unit: 'reps', sub: 'in one set' };
}

export async function drawShareCard(pr, { unitSystem = 'metric', streakWeeks = 0, sessions = 0 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Sharing images is not supported in this browser.');
  try {
    await document.fonts?.ready;
  } catch {
    /* system font is fine */
  }
  const display = (s) => `800 ${s}px "Inter Tight", Inter, system-ui, sans-serif`;
  const text = (w, s) => `${w} ${s}px Inter, system-ui, sans-serif`;

  const bg = ctx.createRadialGradient(W / 2, 0, 60, W / 2, 0, H * 0.75);
  bg.addColorStop(0, '#2a2112');
  bg.addColorStop(1, '#0b0c0c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f2f4f2';
  ctx.font = display(56);
  ctx.fillText('repwise', 90, 170);
  ctx.fillStyle = '#b8a98a';
  ctx.font = text(500, 40);
  const date = new Date(pr.ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  ctx.textAlign = 'right';
  ctx.fillText(date, W - 90, 168);
  ctx.textAlign = 'left';

  const h = prHeadline(pr, unitSystem);
  ctx.fillStyle = '#ffb547';
  ctx.font = text(700, 40);
  ctx.fillText('N E W   P E R S O N A L   B E S T', 90, 760);

  const bigSize = fit(ctx, h.big, display, 640, 300);
  ctx.fillStyle = '#f2f4f2';
  ctx.font = display(bigSize);
  ctx.fillText(h.big, 82, 760 + bigSize * 0.95);
  const bigW = ctx.measureText(h.big).width;
  ctx.font = display(96);
  ctx.fillText(` ${h.unit}`, 82 + bigW, 760 + bigSize * 0.95);

  const nameSize = fit(ctx, pr.name, display, W - 180, 88);
  ctx.font = display(nameSize);
  ctx.fillText(pr.name, 90, 760 + bigSize + 140);
  ctx.fillStyle = '#cfc3a8';
  ctx.font = text(500, 48);
  ctx.fillText(h.sub, 90, 760 + bigSize + 220);

  const stats = [
    [String(streakWeeks), streakWeeks === 1 ? 'week in a row' : 'weeks in a row'],
    [String(sessions), sessions === 1 ? 'session' : 'sessions'],
  ];
  const boxW = (W - 180 - 40) / 2;
  stats.forEach(([n, l], i) => {
    const x = 90 + i * (boxW + 40);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, 1500, boxW, 200, 36) : ctx.rect(x, 1500, boxW, 200);
    ctx.fill();
    ctx.fillStyle = '#f2f4f2';
    ctx.font = display(84);
    ctx.fillText(n, x + 44, 1610);
    ctx.fillStyle = '#b8a98a';
    ctx.font = text(500, 36);
    ctx.fillText(l, x + 44, 1665);
  });

  ctx.fillStyle = '#8a8070';
  ctx.font = text(500, 34);
  ctx.textAlign = 'center';
  ctx.fillText('Coached by Repwise', W / 2, 1830);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the image.'))), 'image/png'));
}

/** Opens the phone's share sheet with the image, or downloads it where sharing files isn't supported. */
export async function shareImage(blob, filename = 'repwise-pb.png') {
  if (isNative()) return shareFileNative(blob, filename, 'New personal best');
  const file = typeof File !== 'undefined' ? new File([blob], filename, { type: 'image/png' }) : null;
  if (file && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: 'New personal best' });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
