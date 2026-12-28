import type { BraceletProject, NormalKnotType, PatternType } from '../types/bracelet';
import { CURATED_PALETTES, getSwatchLetter } from '../data/palettes';
import { analyzeNormalLoop, getNormalRowKnotCount } from './normalEngine';
import { hexToRgb } from './yarnShader';

export const families = ['Geometrik', 'Chevron', 'Etnik', 'Minimalist', 'Organik', 'Romantik', 'Optik', 'Piksel', 'Soyut', 'Sürpriz'] as const;
export const symmetries = ['Serbest', 'Yatay', 'Dikey', 'Çapraz', 'Merkezî'] as const;
export const harmonies = ['Tamamlayıcı', 'Analog', 'Monokrom', 'Pastel', 'Toprak', 'Kontrast', 'DMC', 'Proje'] as const;
export const difficulties = ['Kolay', 'Orta', 'Zor'] as const;
type Family = typeof families[number];

export interface Settings {
  type: PatternType;
  family: Family;
  symmetry: typeof symmetries[number];
  harmony: typeof harmonies[number];
  difficulty: typeof difficulties[number];
  width: number;
  rows: number;
  count: number;
  size: number;
  complexity: number;
  density: number;
  seamless: boolean;
  locks: (string | null)[];
}

export interface Recipe extends Omit<Settings, 'locks' | 'count' | 'harmony'> {
  seed: number;
  colors: string[];
  blend?: Family;
}

export const defaults: Settings = {
  type: 'alpha', family: 'Sürpriz', symmetry: 'Serbest', harmony: 'Tamamlayıcı',
  difficulty: 'Orta', width: 16, rows: 40, count: 4, size: 12, complexity: 50,
  density: 60, seamless: true, locks: [],
};

export function randomSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function sequence(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function hue(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (!delta) return 0;
  if (r === max) return 60 * (g - b) / delta;
  if (g === max) return 120 + 60 * (b - r) / delta;
  return 240 + 60 * (r - g) / delta;
}

function hsl(angle: number, saturation: number, light: number) {
  const scale = saturation * Math.min(light, 1 - light);
  return '#' + [0, 8, 4].map(offset => {
    const k = (offset + ((angle % 360) + 360) / 30) % 12;
    const value = light - scale * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

const threads = CURATED_PALETTES.flatMap(p => p.swatches);
const byHex = new Map(threads.map(s => [s.hex, s]));

export function makeColors(settings: Settings, seed: number, projectColors: string[]) {
  const { locks, count, harmony } = settings;
  const random = sequence(seed);
  const locked = locks.slice(0, count).find(Boolean);
  const base = locked ? hue(locked) : random() * 360;
  const pool = harmony === 'Proje' && projectColors.length ? projectColors : [...byHex.keys()];
  const remaining = [...new Set(pool)].filter(hex => !locks.slice(0, count).includes(hex));
  return Array.from({ length: count }, (_, i) => {
    if (locks[i]) return locks[i]!;
    if (harmony === 'DMC' || harmony === 'Proje') {
      return remaining.splice(Math.floor(random() * remaining.length), 1)[0] ?? pool[i % pool.length];
    }
    const fraction = i / (count - 1);
    const contrast = i % 2 ? 0.68 + random() * 0.18 : 0.18 + random() * 0.23;
    switch (harmony) {
      case 'Monokrom': return hsl(base, 0.5 + random() * 0.3, 0.14 + fraction * 0.74);
      case 'Pastel': return hsl(base + 137 * i, 0.55, 0.63 + random() * 0.24);
      case 'Toprak': return hsl(10 + random() * 74, 0.28 + random() * 0.38, contrast);
      case 'Kontrast': return hsl(base + 137 * i, 0.93, i % 2 ? 0.74 : 0.25 + random() * 0.12);
      case 'Analog': return hsl(base + fraction * 85, 0.62, contrast);
      default: return hsl(base + (i % 2) * 180 + random() * 22, 0.65, contrast);
    }
  });
}

export function createRecipe(settings: Settings, seed: number, projectColors: string[], index: number): Recipe {
  const { locks, count, harmony, ...shape } = settings;
  const family = shape.family === 'Sürpriz' ? families[index % (families.length - 1)] : shape.family;
  return { ...shape, family, seed, colors: makeColors(settings, seed, projectColors) };
}

// The portable code carries both the geometry seed and the exact thread colors.
export function encodeRecipe(r: Recipe) {
  return ['IA1', r.type, families.indexOf(r.family), r.blend ? families.indexOf(r.blend) : '-',
    symmetries.indexOf(r.symmetry), difficulties.indexOf(r.difficulty), r.width, r.rows,
    r.size, r.complexity, r.density, +r.seamless, r.seed, r.colors.map(c => c.slice(1)).join('')].join('.');
}

export function decodeRecipe(code: string): Recipe {
  const [version, type, family, blend, symmetry, difficulty, width, rows, size, complexity,
    density, seamless, seed, colors, ...extra] = code.trim().split('.');
  function valid(value: string, min: number, max: number) {
    return /^\d+$/.test(value) && +value >= min && +value <= max;
  }
  if (version !== 'IA1' || extra.length || (type !== 'alpha' && type !== 'normal') ||
    !valid(family, 0, 8) || (blend !== '-' && !valid(blend, 0, 8)) ||
    !valid(symmetry, 0, 4) || !valid(difficulty, 0, 2) ||
    !valid(width, 4, type === 'alpha' ? 48 : 24) || !valid(rows, 4, 120) || +rows % 2 ||
    !valid(size, 4, 32) || !valid(complexity, 0, 100) || !valid(density, 0, 100) ||
    colors?.length > +width * 6 || !valid(seamless, 0, 1) || !valid(seed, 0, 4294967295) || !/^(?:[\da-f]{6}){2,12}$/i.test(colors)) {
    throw new Error('Desen kodu geçersiz veya eksik.');
  }
  return {
    type, family: families[+family], blend: blend === '-' ? undefined : families[+blend],
    symmetry: symmetries[+symmetry], difficulty: difficulties[+difficulty],
    width: +width, rows: +rows, size: +size, complexity: +complexity, density: +density,
    seamless: seamless === '1', seed: +seed, colors: colors.match(/.{6}/g)!.map(hex => '#' + hex),
  };
}

const tau = 2 * Math.PI;
const fraction = (n: number) => n - Math.floor(n);

// Periodic gradient noise on the motif tile.
function noiseField(random: () => number) {
  const angles = Array.from({ length: 16 }, () => random() * tau);
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const mix = (a: number, b: number, weight: number) => a + weight * (b - a);
  return (x: number, y: number) => {
    const u = x * 4, v = y * 4;
    const col = Math.floor(u), row = Math.floor(v);
    const dot = (i: number, j: number) => {
      const angle = angles[(j & 3) * 4 + (i & 3)];
      return (u - i) * Math.cos(angle) + (v - j) * Math.sin(angle);
    };
    const line = (j: number) => mix(dot(col, j), dot(col + 1, j), fade(u - col));
    return mix(line(row), line(row + 1), fade(v - row));
  };
}

function automaton(size: number, random: () => number) {
  const rule = [30, 54, 90, 110, 150][Math.floor(random() * 5)];
  const grid = [Array.from({ length: size }, () => Number(random() > 0.5))];
  for (let i = 1; i < size; i++) {
    const prior = grid[i - 1];
    grid.push(prior.map((bit, x) => {
      const state = 4 * prior[(x + size - 1) % size] + 2 * bit + prior[(x + 1) % size];
      return (rule >> state) & 1;
    }));
  }
  return grid;
}

function motif(recipe: Recipe, attempt = 0) {
  const { width, rows, size, density, symmetry, colors, difficulty } = recipe;
  const random = sequence(recipe.seed);
  const phase = fraction(random() + attempt * 0.381966);
  const offset = fraction(random() + attempt * 0.618034);
  const noise = noiseField(random);
  const cells = automaton(size, random);
  const detail = recipe.complexity / 100 * [0.55, 1, 1.5][difficulties.indexOf(difficulty)];
  const bands = 1 + Math.round(detail * 3);
  const repeats = recipe.seamless ? Math.max(1, Math.round(rows / size)) : rows / size;
  const scaleX = Math.max(1, Math.round(width / size));
  const variant = Math.floor(random() * 3);
  const shift = Math.floor(random() * (colors.length - 1));
  const ink = (value: number) => 1 + (Math.floor(Math.abs(value)) + shift) % (colors.length - 1);

  return (col: number, row: number) => {
    if (symmetry === 'Dikey') col = Math.min(col, width - 1 - col);
    if (symmetry === 'Yatay') row = Math.min(row, rows - 1 - row);
    if (symmetry === 'Merkezî' && row >= rows / 2) {
      col = width - 1 - col;
      row = rows - 1 - row;
    }
    let u = (col + 0.5) / width;
    let v = (row + 0.5) / rows;
    if (symmetry === 'Çapraz' && u > v) [u, v] = [v, u];

    const tx = fraction(u * scaleX + (offset - 0.5) * 0.24);
    const ty = fraction(v * repeats + phase);
    const x = 2 * tx - 1, y = 2 * ty - 1;
    const ax = Math.abs(x), ay = Math.abs(y);
    const radius = Math.hypot(x, y);
    const angle = Math.atan2(y, x);
    const coverage = 0.14 + 0.008 * density;
    const family = recipe.blend && noise(tx, ty) > 0 ? recipe.blend : recipe.family;
    let value: number;
    switch (family) {
      case 'Geometrik':
        value = [ax + ay, Math.max(ax, ay), Math.max(ax + ay, 1.45 * Math.max(ax, ay))][variant] * bands;
        break;
      case 'Chevron':
        value = (ty + (variant === 1 ? -1 : 1) * ax * (0.35 + offset * 0.5)) * bands;
        break;
      case 'Etnik': {
        const star = radius * (1.2 + 0.25 * Math.cos(8 * angle));
        value = Math.min(star, (2 - ax - ay) * 1.1) * bands;
        break;
      }
      case 'Minimalist':
        value = (variant === 0 ? ty : variant === 1 ? tx : tx + ty) * (1 + Math.floor(detail * 2));
        return fraction(value) < coverage * 0.45 ? ink(value) : 0;
      case 'Organik':
        value = (ty + 0.17 * Math.sin(tau * tx) + noise(tx, ty) * detail * 0.45) * bands;
        break;
      case 'Romantik': {
        const heart = Math.hypot(x, y + 0.5 * Math.sqrt(ax) - 0.23);
        if (heart > 0.4 + 0.53 * coverage) return 0;
        return ink(heart * bands);
      }
      case 'Optik':
        value = (Math.max(ax, ay) + Math.sin(3 * angle + phase * tau) * radius * 0.17) * (bands + 1);
        break;
      case 'Piksel': {
        const px = Math.floor(ax * 5), py = Math.floor(ty * 9);
        const sprites = [
          [0, 10, 15, 31, 21, 31, 10, 17, 0],
          [1, 1, 5, 15, 31, 15, 5, 1, 1],
          [0, 8, 15, 31, 29, 31, 15, 6, 0],
        ];
        if (!(sprites[variant][py] & (1 << px))) return 0;
        return ink((px + py) * detail + coverage);
      }
      case 'Soyut':
        return cells[Math.floor(ty * size)][Math.floor(tx * size)] || noise(tx, ty) > 1 - coverage
          ? ink((ax + ay) * bands) : 0;
      default: return 0;
    }
    return fraction(value) < coverage ? ink(value) : 0;
  };
}

export function generatePattern(recipe: Recipe): BraceletProject {
  const { width, rows, colors, type, family, seed, seamless } = recipe;
  const palette = colors.map((hex, i) => {
    const thread = byHex.get(hex);
    return { id: 'gen-' + i, name: thread?.name ?? hex, code: thread?.code, hex, label: getSwatchLetter(i) };
  });
  const project: BraceletProject = {
    id: encodeRecipe(recipe), title: recipe.blend ? family + ' × ' + recipe.blend : family,
    patternType: type, createdAt: 0, updatedAt: 0, palette, repeatCount: 1,
  };
  const sample = motif(recipe);
  if (type === 'alpha') {
    // Small grids can miss every foreground point. Retry at deterministic
    // sub-tile offsets, keeping the same family, seed and symmetry.
    const rasterize = (fn: typeof sample) => Array.from({ length: rows }, (_, r) =>
      Array.from({ length: width }, (_, c) => palette[fn(c, r)].id));
    let grid = rasterize(sample);
    for (let i = 1; grid.every(line => line.every(id => id === grid[0][0])); i++) {
      if (i > 12) {
        grid = rasterize((c, r) => Number(Math.abs(2*c + 1 - width) <= 1 && Math.abs(2*r + 1 - rows) <= 1));
        break;
      }
      grid = rasterize(motif(recipe, i));
    }
    project.alpha = { cols: width, rows, baseColorId: palette[0].id, grid };
    return project;
  }

  const random = sequence(seed);
  const initialStrings = Array.from({ length: width }, (_, col) => {
    const index = recipe.symmetry === 'Dikey' ? Math.min(col, width - col - 1) : col;
    return palette[index % palette.length].id;
  });
  const strands = [...initialStrings];
  const knots: NormalKnotType[][] = [];
  // Undo swaps in reverse row order after a neutral middle row. Matching
  // row parity means the inverse always joins the same adjacent columns.
  for (let r = 0; r < rows; r++) {
    const inverse = rows - 2 - r;
    const line: NormalKnotType[] = [];
    for (let i = 0; i < getNormalRowKnotCount(width, r); i++) {
      const col = 2 * i + r % 2;
      const target = sample(col + 0.5, r);
      const desired = palette[target].id;
      const left = strands[col], right = strands[col + 1];
      const useLeft = left === desired || (right !== desired && (target + r + i) % 2 === 0);
      // Route the two threads toward the colors needed by adjacent knots
      // on the next row. Use seeded variation only for equally good routes.
      const wantLeft = col > 0 && r + 1 < rows ? palette[sample(col - 0.5, r + 1)].id : null;
      const wantRight = col + 2 < width && r + 1 < rows ? palette[sample(col + 1.5, r + 1)].id : null;
      const keepScore = Number(left === wantLeft) + Number(right === wantRight);
      const swapScore = Number(right === wantLeft) + Number(left === wantRight);
      let swap = swapScore === keepScore ? random() < 0.45 + recipe.complexity * 0.004 : swapScore > keepScore;
      if (seamless && r >= rows / 2 - 1) {
        const prior = inverse > -1 && inverse < r ? knots[inverse][i] : null;
        swap = prior === 'FK' || prior === 'BK';
      }
      line.push(useLeft ? (swap ? 'FK' : 'FBK') : (swap ? 'BK' : 'BFK'));
      if (swap) [strands[col], strands[col + 1]] = [right, left];
    }
    knots.push(line);
  }
  project.normal = { stringCount: width, rows, initialStrings, knots };
  if (seamless && !analyzeNormalLoop(project.normal, palette).isSeamless) {
    throw new Error('İp sırası başlangıçla uyuşmuyor.');
  }
  return project;
}

const namedColors: Record<string, string> = {
  'lacivert': '#132A59', 'altın sarısı': '#E9B32F', 'altın': '#E9B32F', 'bordo': '#791B37',
  'siyah': '#191919', 'beyaz': '#FFFFFF', 'kırmızı': '#C62828', 'mavi': '#2475BE',
  'turkuaz': '#16B7B0', 'yeşil': '#328351', 'sarı': '#FFD649', 'pembe': '#EE82AB',
  'mor': '#7B45A3', 'gri': '#81858C', 'turuncu': '#F27924', 'krem': '#FFF1D4',
  'kahverengi': '#744323', 'bej': '#DFCEAF', 'petrol': '#155862', 'zeytin': '#747F31',
};

export function parseDescription(text: string, previous: Settings): Settings {
  const input = text.toLocaleLowerCase('tr-TR');
  const settings = { ...previous };
  const keywords: [RegExp, Family][] = [
    [/selçuk|kilim|etnik|anadolu/, 'Etnik'], [/kalp|romantik/, 'Romantik'],
    [/chevron|zikzak|ok baş/, 'Chevron'], [/dalga|organik|yaprak|çiçek/, 'Organik'],
    [/optik|illüzyon/, 'Optik'], [/piksel|uzaylı/, 'Piksel'], [/minimal|sade/, 'Minimalist'],
    [/geometri|baklava|elmas|kare/, 'Geometrik'], [/soyut/, 'Soyut'], [/sürpriz|rastgele/, 'Sürpriz'],
  ];
  const family = keywords.find(([regex]) => regex.test(input));
  if (family) settings.family = family[1];
  if (/normal|çapraz düğüm/.test(input)) settings.type = 'normal';
  if (/alpha|alfa/.test(input)) settings.type = 'alpha';
  const width = input.match(/(\d+)\s*(?:ip|sütun)/);
  const rows = input.match(/(\d+)\s*(?:sıra|satır)/);
  const count = input.match(/(\d+)\s*renk/);
  if (width) settings.width = Number(width[1]);
  if (rows) settings.rows = Number(rows[1]);
  if (count) settings.count = Number(count[1]);
  if (/kolay|basit/.test(input)) settings.difficulty = 'Kolay';
  else if (/orta/.test(input)) settings.difficulty = 'Orta';
  else if (/zor|karmaşık/.test(input)) settings.difficulty = 'Zor';
  if (/küçük|ufak/.test(input)) settings.size = 7;
  if (/büyük|iri/.test(input)) settings.size = 20;
  if (/seyrek/.test(input)) settings.density = 30;
  if (/yoğun/.test(input)) settings.density = 80;
  if (/kesintisiz/.test(input)) settings.seamless = true;
  if (/tekrarsız/.test(input)) settings.seamless = false;
  for (const name of symmetries) {
    if (input.includes(name.toLocaleLowerCase('tr-TR').replace('î', 'i'))) settings.symmetry = name;
  }
  for (const name of harmonies) {
    if (input.includes(name.toLocaleLowerCase('tr-TR'))) settings.harmony = name;
  }
  const pattern = new RegExp('#[0-9a-f]{6}|' + Object.keys(namedColors).join('|'), 'g');
  const colors = Array.from(input.matchAll(pattern), match => namedColors[match[0]] ?? match[0].toUpperCase());
  if (colors.length) {
    settings.locks = [...new Set(colors)].slice(0, 12);
    settings.count = Math.max(settings.count, settings.locks.length);
    if (!count && input.includes('ağırlıklı')) settings.count = Math.max(2, settings.locks.length);
  }
  if (JSON.stringify(settings) === JSON.stringify(previous) && !family && !width && !count && !rows && !colors.length) {
    throw new Error('Tarifte ip sayısı, desen ailesi veya renk belirtin.');
  }
  return settings;
}

export type Variation = 'Benzerini üret' | 'Renkleri değiştir' | 'Deseni değiştir' | 'Sadeleştir' | 'Karmaşıklaştır' | 'Harmanla';

export function vary(parent: Recipe, action: Variation, settings: Settings, pool: string[], other?: Recipe): Recipe {
  const next = { ...parent, seed: randomSeed() };
  const random = sequence(next.seed);
  if (action === 'Renkleri değiştir') {
    return { ...parent, colors: makeColors({ ...settings, count: parent.colors.length }, next.seed, pool) };
  }
  if (action === 'Deseni değiştir') {
    const options = families.filter(f => f !== 'Sürpriz' && f !== parent.family);
    next.family = options[Math.floor(random() * options.length)];
    next.blend = undefined;
  }
  if (action === 'Harmanla' && other) {
    next.blend = other.family;
    const ratio = random();
    next.size = Math.round(parent.size * ratio + other.size * (1 - ratio));
    next.size = Math.min(32, Math.max(4, next.size));
    next.density = Math.round((parent.density + other.density) / 2);
    const used = new Set(settings.locks.filter(Boolean));
    next.colors = parent.colors.map((color, i) => {
      if (settings.locks[i]) return settings.locks[i]!;
      const choices = random() < 0.5 ? [other.colors[i % other.colors.length], color] : [color];
      const pick = [...choices, ...other.colors, ...parent.colors].find(hex => !used.has(hex)) ?? color;
      used.add(pick);
      return pick;
    });
  }
  if (action === 'Sadeleştir' || action === 'Karmaşıklaştır') {
    const simpler = action === 'Sadeleştir';
    next.complexity = Math.max(0, Math.min(100, next.complexity + (simpler ? -30 : 30)));
    next.difficulty = simpler ? 'Kolay' : 'Zor';
    next.size = Math.min(32, Math.max(4, next.size + (simpler ? 4 : -3)));
  }
  return next;
}
