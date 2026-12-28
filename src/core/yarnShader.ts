import type {
  DrawRealisticAlphaKnotOptions,
  DrawRealisticNormalKnotOptions,
} from './contracts';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function seededRand(seed: number): () => number {
  let t = (seed >>> 0) || 1337;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function hexToRgb(hex: string): Rgb {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : cleaned.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 242, g: 169, b: 0 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgba({ r, g, b }: Rgb, a: number): string {
  return `rgba(${Math.round(clamp(r, 4, 252))}, ${Math.round(clamp(g, 4, 252))}, ${Math.round(clamp(b, 4, 252))}, ${a})`;
}

/**
 * Adjusts RGB color toward a warm ivory highlight or deep espresso shadow
 * so colors never clip to harsh pure white or pure black.
 */
function shadeRgb(rgb: Rgb, amount: number): Rgb {
  if (amount >= 0) {
    // Blend gently toward warm ivory #FDFBF4
    return {
      r: rgb.r + (253 - rgb.r) * amount,
      g: rgb.g + (251 - rgb.g) * amount,
      b: rgb.b + (244 - rgb.b) * amount,
    };
  }
  const t = clamp(-amount, 0, 1);
  // Blend gently toward warm dark espresso #18130E
  return {
    r: rgb.r + (24 - rgb.r) * t,
    g: rgb.g + (19 - rgb.g) * t,
    b: rgb.b + (14 - rgb.b) * t,
  };
}

/**
 * Returns a high-contrast directional arrow/letter ink color for any swatch hex.
 * NEVER returns pure #000000 or #FFFFFF.
 */
export function getContrastArrowColor(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.34 ? '#1F1710' : '#FDFBF4';
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.45, h * 0.45);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.quadraticCurveTo(x + w * 0.5, y - h * 0.045, x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.quadraticCurveTo(x + w * 0.5, y + h + h * 0.045, x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Draws a procedural pillowed Alpha embroidery floss knot with directional wrap shading,
 * twisted diagonal ply striations, top sheen, and bottom contact shadow.
 */
export function drawRealisticAlphaKnot(
  ctx: CanvasRenderingContext2D,
  options: DrawRealisticAlphaKnotOptions,
): void {
  const {
    x,
    y,
    width,
    height,
    hex,
    direction = 'R',
    seed = 1,
    showTexture = true,
    opacity = 1,
  } = options;

  if (width <= 0 || height <= 0 || opacity <= 0) return;

  const base = hexToRgb(hex);
  const light = shadeRgb(base, 0.32);
  const sheen = shadeRgb(base, 0.54);
  const mid = base;
  const dark = shadeRgb(base, -0.34);
  const groove = shadeRgb(base, -0.56);
  const rand = seededRand(seed * 97 + Math.round(x * 13 + y * 29));

  const insetX = Math.max(0.5, width * 0.04);
  const insetY = Math.max(0.6, height * 0.06);
  const kx = x + insetX;
  const ky = y + insetY;
  const kw = Math.max(2, width - insetX * 2);
  const kh = Math.max(2, height - insetY * 2);
  const radius = Math.min(kw, kh) * 0.3;

  ctx.save();
  ctx.globalAlpha *= opacity;

  // Ambient groove shadow beneath the pillowed knot
  drawRoundedRectPath(ctx, kx + 0.4, ky + Math.max(1, kh * 0.09), kw, kh * 0.96, radius);
  ctx.fillStyle = rgba(groove, 0.42);
  ctx.fill();

  // Clip inside pillowed knot body
  drawRoundedRectPath(ctx, kx, ky, kw, kh, radius);
  ctx.save();
  ctx.clip();

  // Directional wrap gradient
  const grad = ctx.createLinearGradient(
    direction === 'R' ? kx : kx + kw,
    ky,
    direction === 'R' ? kx + kw * 0.4 : kx + kw * 0.6,
    ky + kh,
  );
  grad.addColorStop(0, rgba(light, 1));
  grad.addColorStop(0.28, rgba(mid, 1));
  grad.addColorStop(0.76, rgba(mid, 1));
  grad.addColorStop(1, rgba(dark, 1));
  ctx.fillStyle = grad;
  ctx.fillRect(kx - 2, ky - 2, kw + 4, kh + 4);

  // Subtle horizontal side tuck shadows (simulates wrapping around warp thread)
  const leftTuck = ctx.createLinearGradient(kx, ky, kx + kw * 0.24, ky);
  leftTuck.addColorStop(0, rgba(groove, 0.42));
  leftTuck.addColorStop(1, rgba(groove, 0));
  ctx.fillStyle = leftTuck;
  ctx.fillRect(kx, ky, kw * 0.26, kh);

  const rightTuck = ctx.createLinearGradient(kx + kw, ky, kx + kw * 0.76, ky);
  rightTuck.addColorStop(0, rgba(groove, 0.42));
  rightTuck.addColorStop(1, rgba(groove, 0));
  ctx.fillStyle = rightTuck;
  ctx.fillRect(kx + kw * 0.74, ky, kw * 0.26, kh);

  // Procedural twisted multi-ply diagonal fiber micro-strokes
  if (showTexture && kw >= 6 && kh >= 6) {
    const plyCount = clamp(Math.round((kw + kh) / 7), 4, 8);
    const slant = direction === 'R' ? 0.26 : -0.26;
    for (let i = 0; i < plyCount; i += 1) {
      const t = (i + 0.5) / plyCount;
      const jitter = (rand() - 0.5) * 0.06;
      const sx = kx + kw * (t + jitter - slant * 0.45);
      const ex = kx + kw * (t + jitter + slant * 0.45);
      const mx = (sx + ex) * 0.5 + (direction === 'R' ? 0.8 : -0.8);
      const my = ky + kh * 0.5;

      // Fiber groove
      ctx.beginPath();
      ctx.moveTo(sx, ky - 1);
      ctx.quadraticCurveTo(mx, my, ex, ky + kh + 1);
      ctx.strokeStyle = rgba(groove, 0.16 + rand() * 0.1);
      ctx.lineWidth = Math.max(0.7, kw * 0.045);
      ctx.stroke();

      // Adjacent fiber highlight
      ctx.beginPath();
      ctx.moveTo(sx + 0.75, ky - 1);
      ctx.quadraticCurveTo(mx + 0.75, my, ex + 0.75, ky + kh + 1);
      ctx.strokeStyle = rgba(sheen, 0.18 + rand() * 0.12);
      ctx.lineWidth = Math.max(0.55, kw * 0.032);
      ctx.stroke();
    }

    // Fine silky cotton specular highlights across the upper belly
    const sheenGrad = ctx.createRadialGradient(
      kx + kw * 0.44,
      ky + kh * 0.26,
      kw * 0.04,
      kx + kw * 0.5,
      ky + kh * 0.3,
      kw * 0.58,
    );
    sheenGrad.addColorStop(0, rgba(sheen, 0.34));
    sheenGrad.addColorStop(0.6, rgba(light, 0.12));
    sheenGrad.addColorStop(1, rgba(light, 0));
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(kx, ky, kw, kh * 0.7);
  }

  ctx.restore();

  // Crisp subtle edge rim so knots read distinctly on dark & light grounds
  drawRoundedRectPath(ctx, kx, ky, kw, kh, radius);
  ctx.strokeStyle = rgba(groove, 0.34);
  ctx.lineWidth = Math.max(0.65, Math.min(kw, kh) * 0.045);
  ctx.stroke();

  ctx.restore();
}

function drawWovenOvalBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
  base: Rgb,
  showTexture: boolean,
  rand: () => number,
): void {
  const light = shadeRgb(base, 0.34);
  const sheen = shadeRgb(base, 0.56);
  const dark = shadeRgb(base, -0.36);
  const groove = shadeRgb(base, -0.6);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Soft contact shadow underneath the tilted capsule
  ctx.beginPath();
  ctx.ellipse(0.6, Math.max(1, ry * 0.2), rx * 1.01, ry * 0.96, 0, 0, Math.PI * 2);
  ctx.fillStyle = rgba(groove, 0.46);
  ctx.fill();

  // Clip main capsule
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  // Base rounded cylinder gradient across the knot's minor axis
  const grad = ctx.createLinearGradient(0, -ry, 0, ry);
  grad.addColorStop(0, rgba(light, 1));
  grad.addColorStop(0.28, rgba(base, 1));
  grad.addColorStop(0.75, rgba(base, 1));
  grad.addColorStop(1, rgba(dark, 1));
  ctx.fillStyle = grad;
  ctx.fillRect(-rx - 2, -ry - 2, rx * 2 + 4, ry * 2 + 4);

  // End taper ambient occlusion where the knot tucks into neighbors
  const endGrad = ctx.createLinearGradient(-rx, 0, rx, 0);
  endGrad.addColorStop(0, rgba(groove, 0.48));
  endGrad.addColorStop(0.2, rgba(groove, 0));
  endGrad.addColorStop(0.8, rgba(groove, 0));
  endGrad.addColorStop(1, rgba(groove, 0.48));
  ctx.fillStyle = endGrad;
  ctx.fillRect(-rx - 1, -ry - 1, rx * 2 + 2, ry * 2 + 2);

  // Braided multi-ply twisted floss ribs curved along the knot
  if (showTexture && rx >= 3) {
    const plyCount = clamp(Math.round((rx * 2) / 3.8), 4, 8);
    for (let i = 0; i < plyCount; i += 1) {
      const t = (i + 0.5) / plyCount;
      const px = -rx + rx * 2 * t + (rand() - 0.5) * rx * 0.08;
      const curve = rx * 0.14;

      ctx.beginPath();
      ctx.moveTo(px - curve * 0.4, -ry - 1);
      ctx.quadraticCurveTo(px + curve, 0, px - curve * 0.25, ry + 1);
      ctx.strokeStyle = rgba(groove, 0.2 + rand() * 0.1);
      ctx.lineWidth = Math.max(0.6, ry * 0.11);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(px - curve * 0.4 + 0.75, -ry - 1);
      ctx.quadraticCurveTo(px + curve + 0.75, 0, px - curve * 0.25 + 0.75, ry + 1);
      ctx.strokeStyle = rgba(sheen, 0.2 + rand() * 0.14);
      ctx.lineWidth = Math.max(0.45, ry * 0.075);
      ctx.stroke();
    }

    // Silky specular crest
    const crest = ctx.createRadialGradient(-rx * 0.12, -ry * 0.36, ry * 0.08, 0, -ry * 0.18, rx * 0.9);
    crest.addColorStop(0, rgba(sheen, 0.42));
    crest.addColorStop(0.55, rgba(light, 0.12));
    crest.addColorStop(1, rgba(light, 0));
    ctx.fillStyle = crest;
    ctx.fillRect(-rx, -ry, rx * 2, ry * 1.4);
  }

  ctx.restore();

  // Crisp outer rim definition
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = rgba(groove, 0.4);
  ctx.lineWidth = Math.max(0.65, Math.min(rx, ry) * 0.1);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a procedural tilted Normal friendship bracelet knot angled along
 * FK / BK / FBK / BFK with braided twisted floss fibers and directional sheen.
 */
export function drawRealisticNormalKnot(
  ctx: CanvasRenderingContext2D,
  options: DrawRealisticNormalKnotOptions,
): void {
  const {
    x,
    y,
    rx,
    ry,
    hex,
    knotType,
    seed = 1,
    showTexture = true,
    opacity = 1,
  } = options;

  if (rx <= 0 || ry <= 0 || opacity <= 0) return;

  const base = hexToRgb(hex);
  const rand = seededRand(seed * 131 + Math.round(x * 17 + y * 31));
  const angleRad = (34 * Math.PI) / 180;

  ctx.save();
  ctx.globalAlpha *= opacity;

  if (knotType === 'FK') {
    drawWovenOvalBody(ctx, x, y, rx * 1.04, ry * 0.94, angleRad, base, showTexture, rand);
  } else if (knotType === 'BK') {
    drawWovenOvalBody(ctx, x, y, rx * 1.04, ry * 0.94, -angleRad, base, showTexture, rand);
  } else if (knotType === 'FBK') {
    // Bent double-hitch look: slight secondary backward knot tucked beneath primary forward knot
    drawWovenOvalBody(
      ctx,
      x + rx * 0.08,
      y + ry * 0.18,
      rx * 0.92,
      ry * 0.72,
      -angleRad * 0.85,
      shadeRgb(base, -0.06),
      showTexture,
      rand,
    );
    drawWovenOvalBody(
      ctx,
      x - rx * 0.06,
      y - ry * 0.14,
      rx * 0.98,
      ry * 0.76,
      angleRad * 0.92,
      base,
      showTexture,
      rand,
    );
  } else {
    // BFK: primary backward knot on top of subtle forward turn
    drawWovenOvalBody(
      ctx,
      x - rx * 0.08,
      y + ry * 0.18,
      rx * 0.92,
      ry * 0.72,
      angleRad * 0.85,
      shadeRgb(base, -0.06),
      showTexture,
      rand,
    );
    drawWovenOvalBody(
      ctx,
      x + rx * 0.06,
      y - ry * 0.14,
      rx * 0.98,
      ry * 0.76,
      -angleRad * 0.92,
      base,
      showTexture,
      rand,
    );
  }

  ctx.restore();
}
