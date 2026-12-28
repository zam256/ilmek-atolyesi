import { getSwatchLetter } from '../data/palettes';
import type { AlphaPatternData, ColorSwatch } from '../types/bracelet';
import { hexToRgb } from './yarnShader';

type Lab = [number, number, number];

export interface PhotoPattern {
  alpha: AlphaPatternData;
  palette: ColorSwatch[];
}

export const modes = {
  easy: { name: 'Kolay Örgü', colors: 4, island: 3, sharpen: 0 },
  balanced: { name: 'Dengeli', colors: 8, island: 1, sharpen: 0.18 },
  detail: { name: 'Yüksek Detay', colors: 14, island: 0, sharpen: 0.38 },
};

// Match the knot proportions in the Alpha bracelet renderer.
export const KNOT_HEIGHT = 0.86;

function linear(value: number) {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function labCurve(value: number) {
  return value > 216 / 24389 ? Math.cbrt(value) : (841 / 108) * value + 4 / 29;
}

// sRGB to CIELAB under D65 illumination.
function toLab(red: number, green: number, blue: number): Lab {
  const r = linear(red);
  const g = linear(green);
  const b = linear(blue);
  const x = labCurve((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = labCurve(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = labCurve((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function swatchLab(swatch: ColorSwatch) {
  const { r, g, b } = hexToRgb(swatch.hex);
  return toLab(r, g, b);
}

function distance(a: Lab, b: Lab) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

function nearest(point: Lab, centers: Lab[]) {
  let best = 0;
  let min = Infinity;
  for (let i = 0; i < centers.length; i++) {
    const d = distance(point, centers[i]);
    if (d < min) {
      best = i;
      min = d;
    }
  }
  return best;
}

// Deterministic farthest-point seeds keep the palette stable across redraws.
function cluster(points: Lab[], count: number) {
  const centers = [points[0]];
  const distances = new Float64Array(points.length).fill(Infinity);
  while (centers.length < count) {
    let farthest = 0;
    const last = centers[centers.length - 1];
    points.forEach((point, i) => {
      distances[i] = Math.min(distances[i], distance(point, last));
      if (distances[i] > distances[farthest]) farthest = i;
    });
    if (distances[farthest] < 1) break;
    centers.push(points[farthest]);
  }

  const labels = new Int16Array(points.length).fill(-1);
  for (let pass = 0; pass < 14; pass++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    let changed = false;
    points.forEach((point, i) => {
      const index = nearest(point, centers);
      if (labels[i] !== index) changed = true;
      labels[i] = index;
      const sum = sums[index];
      for (let k = 0; k < 3; k++) sum[k] += point[k];
      sum[3]++;
    });
    if (!changed) break;
    sums.forEach(([l, a, b, size], i) => {
      if (size) centers[i] = [l / size, a / size, b / size];
    });
  }
  return centers;
}

function neighbors(i: number, width: number, length: number) {
  const result: number[] = [];
  if (i % width > 0) result.push(i - 1);
  if (i % width < width - 1) result.push(i + 1);
  if (i >= width) result.push(i - width);
  if (i + width < length) result.push(i + width);
  return result;
}

// Only erase pixels connected to the border, preserving enclosed details.
export function removeBackdrop(image: ImageData, tolerance: number) {
  const { data, width, height } = image;
  const length = width * height;
  const queue = new Int32Array(length);
  const corners = [0, width - 1, length - width, length - 1];
  const diff = (i: number, j: number) =>
    (data[i * 4] - data[j * 4]) ** 2 +
    (data[i * 4 + 1] - data[j * 4 + 1]) ** 2 +
    (data[i * 4 + 2] - data[j * 4 + 2]) ** 2;
  const limit = 3 * tolerance ** 2;
  const score = (i: number) => corners.filter(j => diff(i, j) <= limit).length;
  const opaqueCorners = corners.filter(i => data[4 * i + 3] > 128);
  if (!opaqueCorners.length) return;
  const seed = opaqueCorners.reduce((best, i) => score(i) > score(best) ? i : best);
  let end = 0;
  function visit(i: number) {
    if (data[i * 4 + 3] && diff(i, seed) <= limit) {
      data[i * 4 + 3] = 0;
      queue[end++] = i;
    }
  }
  for (let x = 0; x < width; x++) {
    visit(x);
    visit(length - width + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  for (let i = 0; i < end; i++) {
    for (const adjacent of neighbors(queue[i], width, length)) visit(adjacent);
  }
}

function simplify(ids: number[], cols: number, limit: number) {
  const seen = new Uint8Array(ids.length);
  for (let start = 0; start < ids.length; start++) {
    if (seen[start]) continue;
    const group = [start];
    seen[start] = 1;
    const border = new Map<number, number>();
    for (const i of group) {
      for (const j of neighbors(i, cols, ids.length)) {
        if (ids[j] !== ids[start]) {
          border.set(ids[j], (border.get(ids[j]) ?? 0) + 1);
        } else if (!seen[j]) {
          seen[j] = 1;
          group.push(j);
        }
      }
    }
    if (group.length > limit || !border.size) continue;
    const [replacement, votes] = [...border].sort((a, b) => b[1] - a[1])[0];
    if (votes >= 2) for (const i of group) ids[i] = replacement;
  }
}

function diffuse(points: Lab[], i: number, cols: number, match: Lab) {
  const spread = (target: number, weight: number) => {
    if (target >= points.length) return;
    for (let k = 0; k < 3; k++) {
      points[target][k] += (points[i][k] - match[k]) * weight / 16;
    }
  };
  if (i % cols < cols - 1) {
    spread(i + 1, 7);
    spread(i + cols + 1, 1);
  }
  if (i % cols) spread(i + cols - 1, 3);
  spread(i + cols, 5);
}

export function convertPhoto(
  pixels: ImageData,
  mode: keyof typeof modes,
  count: number,
  threads: ColorSwatch[],
  dithering: boolean,
): PhotoPattern {
  const { data, width: cols, height: rows } = pixels;
  const settings = modes[mode];
  const points = Array.from({ length: cols * rows }, (_, i) =>
    toLab(data[4 * i], data[4 * i + 1], data[4 * i + 2]));
  const lightness = points.map(point => point[0]);
  points.forEach((point, i) => {
    const around = neighbors(i, cols, points.length);
    const mean = around.reduce((total, j) => total + lightness[j], 0) / around.length;
    point[0] = Math.max(0, Math.min(100, point[0] + settings.sharpen * (point[0] - mean)));
  });

  const available = threads.map(swatchLab);
  const choices = new Map<string, ColorSwatch>();
  for (const center of cluster(points, count)) {
    if (threads.length) {
      const color = threads[nearest(center, available)];
      choices.set(color.hex, color);
    } else {
      // Use the closest original sample so every color is displayable in sRGB.
      const offset = nearest(center, points) * 4;
      const hex = '#' + Array.from(data.slice(offset, offset + 3), channel =>
        channel.toString(16).padStart(2, '0')).join('').toUpperCase();
      choices.set(hex, { hex, id: 'photo-' + hex.slice(1), name: hex });
    }
  }
  const candidates = [...choices.values()];
  const labs = candidates.map(swatchLab);
  const ids = points.map((point, i) => {
    const index = nearest(point, labs);
    if (dithering) diffuse(points, i, cols, labs[index]);
    return index;
  });
  if (!dithering && settings.island) simplify(ids, cols, settings.island);
  const usage = candidates.map(() => 0);
  for (const index of ids) usage[index]++;
  const palette = candidates
    .map((color, i) => ({ color, frequency: usage[i] }))
    .filter(entry => entry.frequency > 0)
    .sort((a, b) => b.frequency - a.frequency)
    .map(({ color }, i) => ({ ...color, label: getSwatchLetter(i) }));
  const grid = Array.from({ length: rows }, (_, row) =>
    ids.slice(row * cols, (row + 1) * cols).map(index => candidates[index].id));
  return { palette, alpha: { cols, rows, grid, baseColorId: palette[0].id } };
}
