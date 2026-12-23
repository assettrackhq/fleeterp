import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Color = { rgb: readonly [number, number, number]; alpha: number };

const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');

const toSrgb = (linear: number): number =>
  linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;

// Returns gamma-encoded sRGB channels; alpha compositing uses the same space.
const parseOklch = (value: string): Color => {
  const match = value.match(
    /oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+%?))?\)/,
  );
  if (!match) throw new Error(`Expected an OKLCH colour, received ${value}`);
  const lightness = Number(match[1]);
  const chroma = Number(match[2]);
  const radians = (Number(match[3]) * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return {
    rgb: [
      toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    ],
    alpha: match[4]?.endsWith('%')
      ? Number(match[4].slice(0, -1)) / 100
      : Number(match[4] ?? 1),
  };
};

const readColor = (
  selector: string,
  token: string,
  inheritedSelector?: string,
): Color => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const block = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)}`))?.[1];
  const value = block?.match(new RegExp(`${token}:\\s*([^;]+);`))?.[1];
  if (!value) {
    if (inheritedSelector) return readColor(inheritedSelector, token);
    throw new Error(`Missing ${selector} ${token}`);
  }
  return parseOklch(value);
};

const composite = (foreground: Color, background: Color): Color => {
  const rgb = foreground.rgb.map(
    (channel, index) =>
      channel * foreground.alpha +
      (background.rgb[index] ?? 0) * (1 - foreground.alpha),
  );
  if (rgb.length !== 3) throw new Error('RGB requires three channels');
  return { rgb: [rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0], alpha: 1 };
};

const luminance = ({ rgb }: Color): number =>
  rgb.reduce((total, channel, index) => {
    const linear =
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    const weight = [0.2126, 0.7152, 0.0722][index];
    if (weight === undefined) throw new Error('Invalid RGB channel');
    return total + linear * weight;
  }, 0);

const contrast = (foreground: Color, background: Color): number => {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (left, right) => right - left,
  );
  if (lighter === undefined || darker === undefined) {
    throw new Error('Contrast needs two colours');
  }
  return (lighter + 0.05) / (darker + 0.05);
};

describe('semantic colour contrast', () => {
  it.each([':root', '.dark'])(
    'keeps destructive text AA-readable in %s',
    (selector) => {
      expect(
        contrast(
          readColor(selector, '--destructive-foreground'),
          readColor(selector, '--destructive'),
        ),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([
    { selector: ':root', inheritedSelector: undefined },
    { selector: '.dark', inheritedSelector: undefined },
    { selector: "[data-theme='soft']", inheritedSelector: ':root' },
  ])(
    'keeps interactive outlines visible in $selector',
    ({ selector, inheritedSelector }) => {
      const background = readColor(selector, '--background', inheritedSelector);
      const input = readColor(selector, '--input', inheritedSelector);
      expect(
        contrast(composite(input, background), background),
      ).toBeGreaterThanOrEqual(3);
      const card = readColor(selector, '--card', inheritedSelector);
      expect(contrast(composite(input, card), card)).toBeGreaterThanOrEqual(3);
    },
  );

  it('computes real sRGB ratios without applying gamma twice', () => {
    const input = readColor(':root', '--input');
    expect(contrast(input, readColor(':root', '--background'))).toBeCloseTo(
      3.36,
      2,
    );
    expect(
      contrast(
        readColor("[data-theme='soft']", '--input', ':root'),
        readColor("[data-theme='soft']", '--background'),
      ),
    ).toBeCloseTo(3.08, 2);
  });

  it('keeps muted text readable on its light surface', () => {
    expect(
      contrast(
        readColor(':root', '--muted-foreground'),
        readColor(':root', '--muted'),
      ),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
