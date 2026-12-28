import { generatePatternSvg } from '../svgGenerator';
import type { ExportVectorSvgFn } from '../contracts';
import { slugifyFilename } from './pngExporter';

function parseSvgDimensions(svgText: string): { width: number; height: number } {
  const viewBoxMatch = svgText.match(/viewBox=["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (viewBoxMatch) {
    const w = Number.parseFloat(viewBoxMatch[1]);
    const h = Number.parseFloat(viewBoxMatch[2]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { width: Math.round(w), height: Math.round(h) };
    }
  }

  const widthMatch = svgText.match(/\bwidth=["']([\d.]+)(?:px)?["']/i);
  const heightMatch = svgText.match(/\bheight=["']([\d.]+)(?:px)?["']/i);
  const width = widthMatch ? Number.parseFloat(widthMatch[1]) : 800;
  const height = heightMatch ? Number.parseFloat(heightMatch[1]) : 600;

  return {
    width: Number.isFinite(width) && width > 0 ? Math.round(width) : 800,
    height: Number.isFinite(height) && height > 0 ? Math.round(height) : 600,
  };
}

export const exportVectorSvg: ExportVectorSvgFn = async (project, options) => {
  const svgString = generatePatternSvg(project, {
    theme: options.theme,
    includeLegend: options.includeLegend,
    includeYarnGuide: options.includeYarnGuide,
    includeGrid: options.includeGrid,
    includeArrows: options.includeArrows,
    includeTitle: options.includeTitle,
    repeatCount: Math.max(1, Math.min(12, Math.round(options.repeatCount || 1))),
    background: options.background,
  });

  const { width, height } = parseSvgDimensions(svgString);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });

  return {
    blob,
    filename: slugifyFilename(project.title, 'svg'),
    width,
    height,
    mimeType: 'image/svg+xml',
  };
};
