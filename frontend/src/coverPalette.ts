export type CoverPalette = {
  accent: string;
  accentHover: string;
  accentActive: string;
  onAccent: string;
  accentInk: string;
  accentInkHover: string;
  accentSoft: string;
  accentBorder: string;
};

export const DEFAULT_COVER_PALETTE: CoverPalette = {
  accent: "#3b82f6",
  accentHover: "#2563eb",
  accentActive: "#1d4ed8",
  onAccent: "#ffffff",
  accentInk: "#1d4ed8",
  accentInkHover: "#1e40af",
  accentSoft: "rgba(59, 130, 246, 0.16)",
  accentBorder: "rgba(59, 130, 246, 0.42)",
};

export const NEUTRAL_COVER_PALETTE: CoverPalette = {
  accent: "#404040",
  accentHover: "#2a2a2a",
  accentActive: "#1a1a1a",
  onAccent: "#ffffff",
  accentInk: "#2a2a2a",
  accentInkHover: "#1a1a1a",
  accentSoft: "rgba(64, 64, 64, 0.16)",
  accentBorder: "rgba(64, 64, 64, 0.42)",
};

type Rgb = { r: number; g: number; b: number };
type Hsl = { h: number; s: number; l: number };

const HUE_BUCKETS = 24;
const SAMPLE_SIZE = 48;
const MIN_CHROMATIC_SHARE = 0.08;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) {
    return { h: 0, s: 0, l };
  }

  const s = delta / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === red) {
    h = ((green - blue) / delta) % 6;
  } else if (max === green) {
    h = (blue - red) / delta + 2;
  } else {
    h = (red - green) / delta + 4;
  }
  h *= 60;
  if (h < 0) {
    h += 360;
  }
  return { h, s, l };
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (h < 60) {
    [red, green, blue] = [c, x, 0];
  } else if (h < 120) {
    [red, green, blue] = [x, c, 0];
  } else if (h < 180) {
    [red, green, blue] = [0, c, x];
  } else if (h < 240) {
    [red, green, blue] = [0, x, c];
  } else if (h < 300) {
    [red, green, blue] = [x, 0, c];
  } else {
    [red, green, blue] = [c, 0, x];
  }

  return {
    r: Math.round((red + m) * 255),
    g: Math.round((green + m) * 255),
    b: Math.round((blue + m) * 255),
  };
}

function toHex({ r, g, b }: Rgb): string {
  const hex = (channel: number) =>
    Math.round(clamp(channel, 0, 255))
      .toString(16)
      .padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function toRgba({ r, g, b }: Rgb, alpha: number): string {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance({ r, g, b }: Rgb): number {
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

function pickOnAccent(color: Rgb): string {
  const luminance = relativeLuminance(color);
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithDark = (luminance + 0.05) / 0.05;
  return contrastWithWhite >= contrastWithDark ? "#ffffff" : "#0f172a";
}

const LIGHT_SURFACE_LUMINANCE = relativeLuminance({ r: 248, g: 250, b: 252 });
const MIN_TEXT_CONTRAST = 4.5;

function contrastRatio(first: Rgb, secondLuminance: number): number {
  const firstLuminance = relativeLuminance(first);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Затемняет оттенок до контраста текста на светлой поверхности (>= 4.5:1). */
function pickInk(h: number, s: number, startLightness: number): Rgb {
  let lightness = Math.min(startLightness, 0.42);
  let color = hslToRgb({ h, s, l: lightness });
  while (contrastRatio(color, LIGHT_SURFACE_LUMINANCE) < MIN_TEXT_CONTRAST && lightness > 0.14) {
    lightness = Math.max(0.14, lightness - 0.02);
    color = hslToRgb({ h, s, l: lightness });
  }
  return color;
}

/**
 * Находит самый заметный цветовой оттенок на обложке и приводит его к виду,
 * пригодному для кнопок: с достаточной насыщенностью и контрастным текстом.
 * Для почти чёрно-белых обложек возвращает нейтральную серую палитру.
 * Пустые или полностью прозрачные пиксели дают null.
 */
export function paletteFromPixels(data: ArrayLike<number>): CoverPalette | null {
  const bucketWeight = new Array<number>(HUE_BUCKETS).fill(0);
  const bucketRed = new Array<number>(HUE_BUCKETS).fill(0);
  const bucketGreen = new Array<number>(HUE_BUCKETS).fill(0);
  const bucketBlue = new Array<number>(HUE_BUCKETS).fill(0);
  let opaqueCount = 0;
  let chromaticCount = 0;

  for (let i = 0; i + 3 < data.length; i += 4) {
    const alpha = data[i + 3] ?? 0;
    if (alpha < 128) {
      continue;
    }
    opaqueCount += 1;
    const color: Rgb = {
      r: data[i] ?? 0,
      g: data[i + 1] ?? 0,
      b: data[i + 2] ?? 0,
    };
    const hsl = rgbToHsl(color);
    if (hsl.l < 0.08 || hsl.l > 0.94 || hsl.s < 0.15) {
      continue;
    }
    chromaticCount += 1;
    const weight = hsl.s * (1 - Math.abs(hsl.l - 0.5) * 1.2) + 0.05;
    const bucket = Math.min(HUE_BUCKETS - 1, Math.floor((hsl.h / 360) * HUE_BUCKETS));
    bucketWeight[bucket] = (bucketWeight[bucket] ?? 0) + weight;
    bucketRed[bucket] = (bucketRed[bucket] ?? 0) + color.r * weight;
    bucketGreen[bucket] = (bucketGreen[bucket] ?? 0) + color.g * weight;
    bucketBlue[bucket] = (bucketBlue[bucket] ?? 0) + color.b * weight;
  }

  if (opaqueCount === 0) {
    return null;
  }

  let bestBucket = -1;
  let bestWeight = 0;
  for (let bucket = 0; bucket < HUE_BUCKETS; bucket += 1) {
    const weight = bucketWeight[bucket] ?? 0;
    if (weight > bestWeight) {
      bestWeight = weight;
      bestBucket = bucket;
    }
  }
  if (bestBucket < 0 || bestWeight <= 0 || chromaticCount / opaqueCount < MIN_CHROMATIC_SHARE) {
    return NEUTRAL_COVER_PALETTE;
  }

  const average: Rgb = {
    r: (bucketRed[bestBucket] ?? 0) / bestWeight,
    g: (bucketGreen[bestBucket] ?? 0) / bestWeight,
    b: (bucketBlue[bestBucket] ?? 0) / bestWeight,
  };
  const baseHsl = rgbToHsl(average);
  const saturation = clamp(baseHsl.s, 0.5, 0.88);
  const lightness = clamp(baseHsl.l, 0.38, 0.52);

  const accentRgb = hslToRgb({ h: baseHsl.h, s: saturation, l: lightness });
  const hoverRgb = hslToRgb({ h: baseHsl.h, s: saturation, l: Math.max(0.26, lightness - 0.07) });
  const activeRgb = hslToRgb({ h: baseHsl.h, s: saturation, l: Math.max(0.2, lightness - 0.13) });
  const inkRgb = pickInk(baseHsl.h, saturation, lightness);
  const inkLightness = rgbToHsl(inkRgb).l;
  const inkHoverRgb = hslToRgb({
    h: baseHsl.h,
    s: saturation,
    l: Math.max(0.12, inkLightness - 0.06),
  });

  return {
    accent: toHex(accentRgb),
    accentHover: toHex(hoverRgb),
    accentActive: toHex(activeRgb),
    onAccent: pickOnAccent(accentRgb),
    accentInk: toHex(inkRgb),
    accentInkHover: toHex(inkHoverRgb),
    accentSoft: toRgba(accentRgb, 0.16),
    accentBorder: toRgba(accentRgb, 0.42),
  };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Не удалось загрузить обложку"));
    image.src = url;
  });
}

const pendingPalettes = new Map<string, Promise<CoverPalette | null>>();

export function extractCoverPalette(url: string): Promise<CoverPalette | null> {
  if (typeof Image === "undefined" || typeof document === "undefined") {
    return Promise.resolve(null);
  }
  const existing = pendingPalettes.get(url);
  if (existing) {
    return existing;
  }
  const task = (async () => {
    try {
      const image = await loadImage(url);
      const canvas = document.createElement("canvas");
      canvas.width = SAMPLE_SIZE;
      canvas.height = SAMPLE_SIZE;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        return null;
      }
      context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
      return paletteFromPixels(context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data);
    } catch {
      return null;
    } finally {
      pendingPalettes.delete(url);
    }
  })();
  pendingPalettes.set(url, task);
  return task;
}
