import type { BraceletProject } from '../../types/bracelet';
import { computeAlphaPattern } from '../../core/alphaEngine';
import { computeNormalPattern } from '../../core/normalEngine';
import { calculateFullLengthBraceletPlan, calculateRepeatPlan } from '../../core/wristSizing';

export type Form = 'Düz' | 'Halka' | 'Bilekte';
export interface Stitch {
  x: number;
  row: number;
  color: string;
  core: string;
  angle: number;
  first: number;
  second: number;
}

export function modelFor(project: BraceletProject, form: Form, wristCm: number) {
  const plan = form === 'Düz' ? calculateRepeatPlan(project, project.repeatCount || 1)
    : calculateFullLengthBraceletPlan(project, { ...project.sizing, wristCm });
  const { alpha, normal, palette, patternType } = plan.fullProject;
  const stitches: Stitch[] = [];
  let width = 0;
  if (patternType === 'alpha' && alpha) {
    width = alpha.cols;
    const core = palette.find(c => c.id === alpha.baseColorId)?.hex ?? '#eee3cf';
    for (const row of computeAlphaPattern(alpha, palette).cells) {
      for (const k of row) {
        const sign = k.direction === 'R' ? 1 : -1;
        stitches.push({ x: k.col + .5 - width / 2, row: k.row, color: k.hex, core,
          angle: 0, first: sign, second: sign });
      }
    }
  } else if (normal) {
    width = normal.stringCount;
    for (const row of computeNormalPattern(normal, palette).knots) {
      for (const k of row) {
        const sign = k.primaryDir === 'R' ? 1 : -1;
        stitches.push({ x: k.leftCol + 1 - width / 2, row: k.row, color: k.winnerHex,
          core: sign === 1 ? k.rightHex : k.leftHex, angle: -sign * Math.PI / 4,
          first: sign, second: k.swaps ? sign : -sign });
      }
    }
  }
  return { stitches, width, rows: plan.targetRows, length: plan.actualLengthCm, normal: patternType === 'normal' };
}

export interface SceneOptions {
  form: Form;
  fiber: 'Muline' | 'Mumlu' | 'Naylon' | 'Metalik';
  skin: string;
  quality: 'Düşük' | 'Orta' | 'Yüksek';
  backdrop: 'Stüdyo' | 'Beyaz' | 'Ahşap' | 'Kumaş' | 'Şeffaf';
}
export interface Viewer {
  update(model: ReturnType<typeof modelFor>, options: SceneOptions): void;
  reset(): void;
  spin(active: boolean): void;
  zoom(factor: number): void;
  photo(): Promise<Blob>;
  video(): Promise<Blob>;
  dispose(): void;
}
export async function loadViewer(): Promise<{ createViewer: (canvas: HTMLCanvasElement) => Viewer }> {
  const url = new URL('./bracelet3d.js', document.baseURI);
  return import(/* @vite-ignore */ url.href);
}
