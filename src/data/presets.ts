import type { BraceletProject, ColorSwatch, NormalKnotType } from '../types/bracelet';
import { cloneWeavingState } from '../core/weavingProgress';

const BASE_TIMESTAMP = 1766860800000;

function parseGrid(rows: string[], map: Record<string, string>): string[][] {
  return rows.map((line) =>
    line.split('').map((ch) => {
      const id = map[ch];
      if (!id) {
        throw new Error(`Bilinmeyen şablon karakteri: "${ch}"`);
      }
      return id;
    }),
  );
}

function makeWavePalette(): ColorSwatch[] {
  return [
    { id: 'w-a', hex: '#F6EBCB', name: 'Sıcak Fildişi', code: 'DMC 3865', label: 'A' },
    { id: 'w-b', hex: '#F2A900', name: 'Kehribar', code: 'DMC 972', label: 'B' },
    { id: 'w-c', hex: '#1F5E6B', name: 'Petrol Mavisi', code: 'DMC 3808', label: 'C' },
    { id: 'w-d', hex: '#5FA8B8', name: 'Açık Petrol', code: 'DMC 3766', label: 'D' },
    { id: 'w-e', hex: '#CC6F00', name: 'Yanık Kehribar', code: 'DMC 920', label: 'E' },
    { id: 'w-f', hex: '#4D2A00', name: 'Espresso', code: 'DMC 898', label: 'F' },
  ];
}

function makeChevronPalette(): ColorSwatch[] {
  return [
    { id: 'ch-a', hex: '#F2A900', name: 'Kehribar', code: 'DMC 972', label: 'A' },
    { id: 'ch-b', hex: '#1F5E6B', name: 'Petrol Mavisi', code: 'DMC 3808', label: 'B' },
    { id: 'ch-c', hex: '#5FA8B8', name: 'Açık Petrol', code: 'DMC 3766', label: 'C' },
    { id: 'ch-d', hex: '#F6EBCB', name: 'Sıcak Fildişi', code: 'DMC 3865', label: 'D' },
    { id: 'ch-e', hex: '#CC6F00', name: 'Terracotta', code: 'DMC 920', label: 'E' },
    { id: 'ch-f', hex: '#4D2A00', name: 'Espresso', code: 'DMC 898', label: 'F' },
  ];
}

function makeHeartPalette(): ColorSwatch[] {
  return [
    { id: 'ht-a', hex: '#3A251A', name: 'Sıcak Espresso', code: 'DMC 898', label: 'A' },
    { id: 'ht-b', hex: '#F2A900', name: 'Altın Kehribar', code: 'DMC 972', label: 'B' },
    { id: 'ht-c', hex: '#F9E6A8', name: 'Amber Parıltı', code: 'DMC 745', label: 'C' },
    { id: 'ht-d', hex: '#D96B4F', name: 'Mercan', code: 'DMC 351', label: 'D' },
    { id: 'ht-e', hex: '#1F5E6B', name: 'Petrol Vurgu', code: 'DMC 3808', label: 'E' },
    { id: 'ht-f', hex: '#F6EBCB', name: 'Fildişi', code: 'DMC 3865', label: 'F' },
  ];
}

function makeEthnicPalette(): ColorSwatch[] {
  return [
    { id: 'et-a', hex: '#123A43', name: 'Derin Petrol', code: 'DMC 3809', label: 'A' },
    { id: 'et-b', hex: '#5FA8B8', name: 'Açık Petrol', code: 'DMC 3766', label: 'B' },
    { id: 'et-c', hex: '#F2A900', name: 'Kehribar', code: 'DMC 972', label: 'C' },
    { id: 'et-d', hex: '#F6EBCB', name: 'Sıcak Fildişi', code: 'DMC 3865', label: 'D' },
    { id: 'et-e', hex: '#CC6F00', name: 'Terracotta', code: 'DMC 920', label: 'E' },
  ];
}

const WAVE_KNOTS: NormalKnotType[][] = [
  ['FK', 'FK', 'BK', 'BK', 'FK', 'FK'], // R1
  ['FK', 'BK', 'BK', 'BK', 'FK'],       // R2
  ['FK', 'FK', 'FK', 'BK', 'BK', 'FK'], // R3
  ['FK', 'FK', 'BK', 'FK', 'FK'],       // R4
  ['FK', 'FK', 'FK', 'FK', 'FK', 'FK'], // R5
  ['FK', 'FK', 'FK', 'FK', 'FK'],       // R6
  ['FK', 'FK', 'FK', 'FK', 'FK', 'FK'], // R7
  ['FK', 'FK', 'FK', 'FK', 'FK'],       // R8
  ['FK', 'FK', 'FK', 'FK', 'FK', 'FK'], // R9
  ['FK', 'FK', 'FK', 'FK', 'FK'],       // R10
  ['FK', 'FK', 'BK', 'FK', 'FK', 'FK'], // R11
  ['FK', 'FK', 'BK', 'BK', 'FK'],       // R12
  ['FK', 'BK', 'BK', 'BK', 'BK', 'FK'], // R13
  ['FK', 'BK', 'BK', 'BK', 'FK'],       // R14
  ['FK', 'FK', 'BK', 'BK', 'FK', 'FK'], // R15
  ['FK', 'BK', 'BK', 'BK', 'FK'],       // R16
];

const CHEVRON_KNOTS: NormalKnotType[][] = Array.from({ length: 12 }, (_, r): NormalKnotType[] =>
  r % 2 === 0
    ? ['FK', 'FK', 'FK', 'BK', 'BK', 'BK']
    : ['FK', 'FK', 'FK', 'BK', 'BK'],
);

const HEART_GRID_ROWS = [
  'EAAAAAAAAAAAAE',
  'AAAAAAAAAAAAAA',
  'AAADDDAAADDDAA',
  'AADBBBDDBBBDAA',
  'ADBBCCBBCCBBDA',
  'ADBCFFBBBBBBDA',
  'ADBCFBBBBBBBDA',
  'ADBBBBBBBBBBDA',
  'AADBBBBBBBBDAA',
  'AAADBBBBBBDAAA',
  'AAAADBBBBDAAAA',
  'AAAAADBBDAAAAA',
  'AAAAAADDAAAAAA',
  'AAAAAAAAAAAAAA',
  'AAAEAAFFAAAEAA',
  'AAAFAAAAAAFAAA',
  'AAAAAAAAAAAAAA',
  'EAAAAAAAAAAAAE',
];

const ETHNIC_GRID_ROWS = [
  'BBBBBBBBBBBBBBBB',
  'CCCCCCCCCCCCCCCC',
  'AAAAAAADDAAAAAAA',
  'AAAAAADCCDAAAAAA',
  'AAAAADCEECDAAAAA',
  'AAAADCEBBECDAAAA',
  'AAADCEBBBBECDAAA',
  'AADCEBBDDBBECDAA',
  'ADCEBBDCCDBBECDA',
  'DCEBBDCCCCDBBECD',
  'CCCDDCCFFCCDDCCC',
  'DCEBBDCCCCDBBECD',
  'ADCEBBDCCDBBECDA',
  'AADCEBBDDBBECDAA',
  'AAADCEBBBBECDAAA',
  'AAAADCEBBECDAAAA',
  'AAAAADCEECDAAAAA',
  'AAAAAADCCDAAAAAA',
  'AAAAAAADDAAAAAAA',
  'AAEEAAAAAAAAEEAA',
  'AEEEEAAAAAAEEEEA',
  'AAEEAAADDAAAEEAA',
  'CCCCCCCCCCCCCCCC',
  'BBBBBBBBBBBBBBBB',
];

export function createStarterPresets(): BraceletProject[] {
  const wavePalette = makeWavePalette();
  const chevronPalette = makeChevronPalette();
  const heartPalette = makeHeartPalette();
  const ethnicPalette = makeEthnicPalette();

  return [
    {
      id: 'preset-kehribar-dalga',
      title: 'Kehribar Dalga (12 İp)',
      patternType: 'normal',
      createdAt: BASE_TIMESTAMP,
      updatedAt: BASE_TIMESTAMP,
      palette: wavePalette,
      normal: {
        stringCount: 12,
        rows: 16,
        initialStrings: [
          'w-a', 'w-b', 'w-a', 'w-b', 'w-a', 'w-b',
          'w-a', 'w-b', 'w-a', 'w-b', 'w-a', 'w-b',
        ],
        knots: WAVE_KNOTS.map((row) => [...row]),
      },
    },
    {
      id: 'preset-petrol-chevron',
      title: 'Klasik Petrol Chevron',
      patternType: 'normal',
      createdAt: BASE_TIMESTAMP - 1000,
      updatedAt: BASE_TIMESTAMP - 1000,
      palette: chevronPalette,
      normal: {
        stringCount: 12,
        rows: 12,
        initialStrings: [
          'ch-a', 'ch-b', 'ch-c', 'ch-d', 'ch-e', 'ch-f',
          'ch-f', 'ch-e', 'ch-d', 'ch-c', 'ch-b', 'ch-a',
        ],
        knots: CHEVRON_KNOTS.map((row) => [...row]),
      },
    },
    {
      id: 'preset-kehribar-kalp',
      title: 'Kehribar Piksel Kalp',
      patternType: 'alpha',
      createdAt: BASE_TIMESTAMP - 2000,
      updatedAt: BASE_TIMESTAMP - 2000,
      palette: heartPalette,
      alpha: {
        cols: 14,
        rows: 18,
        baseColorId: 'ht-a',
        grid: parseGrid(HEART_GRID_ROWS, {
          A: 'ht-a',
          B: 'ht-b',
          C: 'ht-c',
          D: 'ht-d',
          E: 'ht-e',
          F: 'ht-f',
        }),
      },
    },
    {
      id: 'preset-geometrik-petrol',
      title: 'Geometrik Petrol Motif',
      patternType: 'alpha',
      createdAt: BASE_TIMESTAMP - 3000,
      updatedAt: BASE_TIMESTAMP - 3000,
      palette: ethnicPalette,
      alpha: {
        cols: 16,
        rows: 24,
        baseColorId: 'et-a',
        grid: parseGrid(ETHNIC_GRID_ROWS, {
          A: 'et-a',
          B: 'et-b',
          C: 'et-c',
          D: 'et-d',
          E: 'et-e',
          F: 'et-c',
        }),
      },
    },
  ];
}

export function cloneProject(project: BraceletProject): BraceletProject {
  return {
    ...project,
    palette: project.palette.map((s) => ({ ...s })),
    sizing: project.sizing ? { ...project.sizing } : undefined,
    weaving: cloneWeavingState(project.weaving),
    alpha: project.alpha
      ? {
          ...project.alpha,
          grid: project.alpha.grid.map((row) => [...row]),
        }
      : undefined,
    normal: project.normal
      ? {
          ...project.normal,
          initialStrings: [...project.normal.initialStrings],
          knots: project.normal.knots.map((row) => [...row]),
        }
      : undefined,
  };
}
