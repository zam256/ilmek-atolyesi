import type { ColorSwatch, PalettePreset } from '../types/bracelet';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Returns a concise uppercase legend letter for a swatch index (A..Z, then AA..).
 */
export function getSwatchLetter(index: number): string {
  if (index < 0) return '?';
  if (index < ALPHABET.length) return ALPHABET[index];
  const first = Math.floor(index / ALPHABET.length) - 1;
  const second = index % ALPHABET.length;
  return `${ALPHABET[first % ALPHABET.length]}${ALPHABET[second]}`;
}

export const CURATED_PALETTES: PalettePreset[] = [
  {
    id: 'kehribar-petrol',
    name: 'Kehribar & Petrol',
    description: 'Sıcak antrasit, krem fildişi, altın kehribar ve derin petrol mavisi dengesi.',
    swatches: [
      { id: 'kp-a', hex: '#F6EBCB', name: 'Sıcak Fildişi', code: 'DMC 3865', label: 'A' },
      { id: 'kp-b', hex: '#F2A900', name: 'Kehribar', code: 'DMC 972', label: 'B' },
      { id: 'kp-c', hex: '#1F5E6B', name: 'Petrol Mavisi', code: 'DMC 3808', label: 'C' },
      { id: 'kp-d', hex: '#5FA8B8', name: 'Açık Petrol', code: 'DMC 3766', label: 'D' },
      { id: 'kp-e', hex: '#CC6F00', name: 'Yanık Kehribar', code: 'DMC 920', label: 'E' },
      { id: 'kp-f', hex: '#4D2A00', name: 'Espresso', code: 'DMC 898', label: 'F' },
      { id: 'kp-g', hex: '#123A43', name: 'Derin Petrol', code: 'DMC 3809', label: 'G' },
      { id: 'kp-h', hex: '#D96B4F', name: 'Kiremit Mercan', code: 'DMC 351', label: 'H' },
    ],
  },
  {
    id: 'pastel-bahar',
    name: 'Pastel Bahar',
    description: 'Yumuşak şeftali, adaçayı, lavanta ve krem tonlarıyla zarif bahar kombinasyonu.',
    swatches: [
      { id: 'pb-a', hex: '#FAF5E6', name: 'Krem Süt', code: 'DMC 712', label: 'A' },
      { id: 'pb-b', hex: '#F4B8A8', name: 'Şeftali Çiçeği', code: 'DMC 353', label: 'B' },
      { id: 'pb-c', hex: '#A9CBB7', name: 'Adaçayı', code: 'DMC 523', label: 'C' },
      { id: 'pb-d', hex: '#C7B8E6', name: 'Lavanta', code: 'DMC 210', label: 'D' },
      { id: 'pb-e', hex: '#F6D992', name: 'Buttercup', code: 'DMC 745', label: 'E' },
      { id: 'pb-f', hex: '#8EB7C7', name: 'Sis Mavisi', code: 'DMC 3325', label: 'F' },
    ],
  },
  {
    id: 'toprak-bohem',
    name: 'Toprak & Bohem',
    description: 'Terracotta, hardal, kil ve zeytin yeşili ile doğal bohem dokular.',
    swatches: [
      { id: 'tb-a', hex: '#F4ECDA', name: 'Ham Keten', code: 'DMC 822', label: 'A' },
      { id: 'tb-b', hex: '#B85D3B', name: 'Terracotta', code: 'DMC 356', label: 'B' },
      { id: 'tb-c', hex: '#D99B26', name: 'Hardal', code: 'DMC 783', label: 'C' },
      { id: 'tb-d', hex: '#6E7F4F', name: 'Zeytin', code: 'DMC 3012', label: 'D' },
      { id: 'tb-e', hex: '#8C5A3C', name: 'Kil Kahve', code: 'DMC 434', label: 'E' },
      { id: 'tb-f', hex: '#3D2B1F', name: 'Koyu Ceviz', code: 'DMC 3371', label: 'F' },
    ],
  },
  {
    id: 'botanik-orman',
    name: 'Botanik Orman',
    description: 'Çam yeşili, yosun, eğreltiotu ve sıcak kum tonlarıyla doğa esintili palet.',
    swatches: [
      { id: 'bo-a', hex: '#EFE9D5', name: 'Sıcak Kum', code: 'DMC 739', label: 'A' },
      { id: 'bo-b', hex: '#1F4D3F', name: 'Çam Yeşili', code: 'DMC 890', label: 'B' },
      { id: 'bo-c', hex: '#4B7F52', name: 'Eğreltiotu', code: 'DMC 905', label: 'C' },
      { id: 'bo-d', hex: '#94B473', name: 'Yosun', code: 'DMC 470', label: 'D' },
      { id: 'bo-e', hex: '#C78B3D', name: 'Meşe Kabuğu', code: 'DMC 782', label: 'E' },
      { id: 'bo-f', hex: '#283630', name: 'Koyu Yosun', code: 'DMC 924', label: 'F' },
    ],
  },
  {
    id: 'klasik-gokkusagi',
    name: 'Klasik Gökkuşağı',
    description: 'Doygun ama göz yormayan, yüksek kontrastlı klasik arkadaş bilekliği renkleri.',
    swatches: [
      { id: 'kg-a', hex: '#F6EBCB', name: 'Krem', code: 'DMC 3865', label: 'A' },
      { id: 'kg-b', hex: '#D64541', name: 'Mercan Kırmızı', code: 'DMC 666', label: 'B' },
      { id: 'kg-c', hex: '#E68A2E', name: 'Mandalina', code: 'DMC 740', label: 'C' },
      { id: 'kg-d', hex: '#F2C12E', name: 'Güneş Sarısı', code: 'DMC 973', label: 'D' },
      { id: 'kg-e', hex: '#3B9E6D', name: 'Zümrüt', code: 'DMC 911', label: 'E' },
      { id: 'kg-f', hex: '#2E77A6', name: 'Kobalt', code: 'DMC 798', label: 'F' },
      { id: 'kg-g', hex: '#6F4E9A', name: 'Mürdüm', code: 'DMC 552', label: 'G' },
      { id: 'kg-h', hex: '#231F1B', name: 'Antrasit', code: 'DMC 310', label: 'H' },
    ],
  },
];

export const DEFAULT_PALETTE_ID = 'kehribar-petrol';

export const DEFAULT_PALETTE: ColorSwatch[] = CURATED_PALETTES[0].swatches.map((s) => ({ ...s }));

export function getPaletteById(id: string): PalettePreset | undefined {
  return CURATED_PALETTES.find((preset) => preset.id === id);
}

export function clonePaletteSwatches(palette: PalettePreset): ColorSwatch[] {
  return palette.swatches.map((swatch, idx) => ({
    ...swatch,
    label: swatch.label ?? getSwatchLetter(idx),
  }));
}
