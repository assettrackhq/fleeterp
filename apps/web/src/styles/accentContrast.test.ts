import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACCENTS } from '../modules/theme/accents';

type Channels = readonly [number, number, number];

const RGB_SECTORS: ReadonlyArray<
  (chroma: number, intermediate: number) => Channels
> = [
  (chroma, intermediate) => [chroma, intermediate, 0],
  (chroma, intermediate) => [intermediate, chroma, 0],
  (chroma, intermediate) => [0, chroma, intermediate],
  (chroma, intermediate) => [0, intermediate, chroma],
  (chroma, intermediate) => [intermediate, 0, chroma],
  (chroma, intermediate) => [chroma, 0, intermediate],
];

const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');

const luminance = ([hue, saturation, lightness]: Channels): number => {
  const chroma = (1 - Math.abs((2 * lightness) / 100 - 1)) * (saturation / 100);
  const intermediate = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = lightness / 100 - chroma / 2;
  const sector = Math.floor(hue / 60) % 6;
  const rgb = RGB_SECTORS[sector]?.(chroma, intermediate);
  if (!rgb) throw new Error('Invalid HSL hue');
  return rgb
    .map((channel) => channel + match)
    .map((channel) =>
      channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    )
    .reduce((total, channel, index) => {
      const weight = [0.2126, 0.7152, 0.0722][index];
      if (weight === undefined) throw new Error('Invalid RGB channel');
      return total + channel * weight;
    }, 0);
};

const contrast = (left: Channels, right: Channels): number => {
  const [lighter, darker] = [luminance(left), luminance(right)].sort(
    (a, b) => b - a,
  );
  if (lighter === undefined || darker === undefined) {
    throw new Error('Contrast needs two colours');
  }
  return (lighter + 0.05) / (darker + 0.05);
};

const accent = (id: string, isDark: boolean): Channels => {
  const selector = isDark
    ? `.dark[data-accent='${id}']`
    : id === 'orange'
      ? ':root'
      : `[data-accent='${id}']`;
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(
    new RegExp(
      `${escaped}\\s*\\{[^}]*--accent:\\s*(\\d+)\\s+([\\d.]+)%\\s+([\\d.]+)%`,
    ),
  );
  if (!match?.[1] || !match[2] || !match[3]) {
    throw new Error(`Missing HSL accent for ${selector}`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
};

const nearWhite: Channels = [0, 0, 98];
const nearBlack: Channels = [240, 6, 10];

describe('accent contrast', () => {
  it.each(ACCENTS)('keeps $id AA-readable in every theme', ({ id }) => {
    expect(contrast(accent(id, false), nearWhite)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(accent(id, true), nearBlack)).toBeGreaterThanOrEqual(4.5);
  });
});
