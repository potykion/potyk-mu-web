export const VISUALIZER_MODES = ["waves", "bars"] as const;
export type VisualizerMode = (typeof VISUALIZER_MODES)[number];

const MODE_KEY = "potyk_mu_visualizer_mode";
const DEFAULT_MODE: VisualizerMode = "waves";

export function isVisualizerMode(value: string | null): value is VisualizerMode {
  return value === "waves" || value === "bars";
}

export function loadVisualizerMode(): VisualizerMode {
  try {
    const raw = localStorage.getItem(MODE_KEY);
    return isVisualizerMode(raw) ? raw : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
}

export function saveVisualizerMode(mode: VisualizerMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Хранилище недоступно — режим останется только в памяти.
  }
}

export function nextVisualizerMode(mode: VisualizerMode): VisualizerMode {
  return mode === "waves" ? "bars" : "waves";
}

export function visualizerModeLabel(mode: VisualizerMode): string {
  return mode === "waves" ? "Волны" : "Спектр";
}

export function findTriggerIndex(samples: Uint8Array): number {
  const limit = Math.floor(samples.length / 2);
  for (let index = 1; index < limit; index += 1) {
    const previous = samples[index - 1] ?? 128;
    const current = samples[index] ?? 128;
    if (previous < 128 && current >= 128) {
      return index;
    }
  }
  return 0;
}

export function waveformY(sample: number, height: number): number {
  const centered = (sample - 128) / 128;
  return ((1 - centered) / 2) * height;
}

export function spectrumBarLevels(frequencyData: Uint8Array, barCount: number): number[] {
  const levels = Array.from({ length: barCount }, () => 0);
  if (barCount <= 0 || frequencyData.length === 0) {
    return levels;
  }

  const usableBins = Math.max(1, Math.floor(frequencyData.length * 0.72));
  for (let bar = 0; bar < barCount; bar += 1) {
    const start = Math.floor((bar / barCount) ** 1.55 * usableBins);
    const end = Math.max(start + 1, Math.floor(((bar + 1) / barCount) ** 1.55 * usableBins));
    let sum = 0;
    let count = 0;
    for (let bin = start; bin < end && bin < frequencyData.length; bin += 1) {
      sum += frequencyData[bin] ?? 0;
      count += 1;
    }
    levels[bar] = count > 0 ? sum / (count * 255) : 0;
  }
  return levels;
}

export function decayPeaks(peaks: number[], levels: number[], falloff: number): number[] {
  return levels.map((level, index) => Math.max(level, (peaks[index] ?? 0) - falloff));
}

function fillVisualizerBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  ctx.fillStyle = "#070b12";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();
}

export function drawOscilloscope(
  ctx: CanvasRenderingContext2D,
  samples: Uint8Array,
  width: number,
  height: number,
  color: string,
): void {
  fillVisualizerBackground(ctx, width, height);
  if (width <= 0 || height <= 0 || samples.length === 0) {
    return;
  }

  const trigger = findTriggerIndex(samples);
  const visible = Math.min(samples.length - trigger, Math.floor(samples.length * 0.7));
  const sampleCount = Math.max(2, visible);
  ctx.save();
  ctx.beginPath();
  for (let index = 0; index < sampleCount; index += 1) {
    const x = (index / (sampleCount - 1)) * width;
    const y = waveformY(samples[trigger + index] ?? 128, height);
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.6, height * 0.035);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.restore();
}

export function drawSpectrumBars(
  ctx: CanvasRenderingContext2D,
  levels: number[],
  peaks: number[],
  width: number,
  height: number,
  color: string,
): void {
  fillVisualizerBackground(ctx, width, height);
  const barCount = levels.length;
  if (width <= 0 || height <= 0 || barCount === 0) {
    return;
  }

  const gap = Math.max(1, width * 0.008);
  const barWidth = Math.max(1, (width - gap * (barCount + 1)) / barCount);
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  for (let index = 0; index < barCount; index += 1) {
    const level = Math.min(Math.max(levels[index] ?? 0, 0), 1);
    const peak = Math.min(Math.max(peaks[index] ?? 0, 0), 1);
    const barHeight = Math.max(2, level * (height - 6));
    const x = gap + index * (barWidth + gap);
    const y = height - barHeight - 2;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, barWidth, barHeight);

    const peakY = height - Math.max(3, peak * (height - 6)) - 3;
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, peakY, barWidth, 2);
  }
  ctx.restore();
}

export function readVisualizerColor(element: Element): string {
  const style = getComputedStyle(element);
  const accent = style.getPropertyValue("--player-accent").trim();
  return accent || "#4ade80";
}
