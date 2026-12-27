import { describe, expect, it } from "vitest";
import { NEUTRAL_COVER_PALETTE, paletteFromPixels } from "./coverPalette";

type Rgba = [number, number, number, number];

function pixels(colors: Rgba[]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(colors.length * 4);
  colors.forEach(([r, g, b, a], index) => {
    data[index * 4] = r;
    data[index * 4 + 1] = g;
    data[index * 4 + 2] = b;
    data[index * 4 + 3] = a;
  });
  return data;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("paletteFromPixels", () => {
  it("returns null when there are no opaque pixels", () => {
    expect(paletteFromPixels(pixels([]))).toBeNull();
    expect(paletteFromPixels(pixels([[128, 128, 128, 0]]))).toBeNull();
  });

  it("uses a neutral gray palette for black-and-white covers", () => {
    expect(paletteFromPixels(pixels([[128, 128, 128, 255]]))).toEqual(NEUTRAL_COVER_PALETTE);
    expect(
      paletteFromPixels(
        pixels([
          ...Array.from({ length: 20 }, () => [80, 80, 80, 255] as Rgba),
          [30, 120, 220, 255],
        ]),
      ),
    ).toEqual(NEUTRAL_COVER_PALETTE);

    const [r, g, b] = hexToRgb(NEUTRAL_COVER_PALETTE.accent);
    expect(r).toBe(g);
    expect(g).toBe(b);
  });

  it("ignores transparent and gray pixels when picking the accent", () => {
    const palette = paletteFromPixels(
      pixels([
        [255, 0, 0, 0],
        [240, 240, 240, 255],
        [30, 120, 220, 255],
        [30, 120, 220, 255],
      ]),
    );

    expect(palette).not.toBeNull();
    const [r, g, b] = hexToRgb(palette?.accent ?? "#000000");
    expect(b).toBeGreaterThan(r);
    expect(b).toBeGreaterThan(g);
  });

  it("picks the dominant hue bucket", () => {
    const palette = paletteFromPixels(
      pixels([
        [220, 40, 40, 255],
        [220, 40, 40, 255],
        [220, 40, 40, 255],
        [40, 200, 80, 255],
      ]),
    );

    const [r, g, b] = hexToRgb(palette?.accent ?? "#000000");
    expect(r).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(b);
  });

  it("chooses readable text on the accent color", () => {
    const yellow = paletteFromPixels(pixels([[250, 210, 20, 255]]));
    const navy = paletteFromPixels(pixels([[20, 40, 110, 255]]));

    expect(yellow?.onAccent).toBe("#0f172a");
    expect(navy?.onAccent).toBe("#ffffff");
    expect(luminance(yellow?.accent ?? "#ffffff")).toBeGreaterThan(0.3);
  });

  it("derives an ink color with readable contrast on light surfaces", () => {
    const samples: Rgba[] = [
      [250, 210, 20, 255],
      [150, 190, 120, 255],
      [240, 90, 60, 255],
      [70, 120, 220, 255],
      [160, 70, 190, 255],
    ];
    const surfaceLuminance = luminance("#f8fafc");

    for (const sample of samples) {
      const palette = paletteFromPixels(pixels([sample]));
      if (!palette) {
        throw new Error("expected palette");
      }
      const inkLuminance = luminance(palette.accentInk);
      const contrast =
        (Math.max(inkLuminance, surfaceLuminance) + 0.05) /
        (Math.min(inkLuminance, surfaceLuminance) + 0.05);
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("derives hover and active shades from the accent", () => {
    const palette = paletteFromPixels(pixels([[200, 60, 140, 255]]));
    if (!palette) {
      throw new Error("expected palette");
    }

    expect(luminance(palette.accentHover)).toBeLessThan(luminance(palette.accent));
    expect(luminance(palette.accentActive)).toBeLessThan(luminance(palette.accentHover));
    expect(palette.accentSoft).toContain("rgba(");
    expect(palette.accentBorder).toContain("rgba(");
  });
});
