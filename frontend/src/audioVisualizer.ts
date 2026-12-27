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

export function waveformYInBand(
  sample: number,
  height: number,
  centerRatio: number,
  amplitudeRatio: number,
): number {
  const centered = (sample - 128) / 128;
  return height * centerRatio - centered * height * amplitudeRatio;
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

function clearCanvas(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.clearRect(0, 0, width, height);
}

function drawWavePath(
  ctx: CanvasRenderingContext2D,
  samples: Uint8Array,
  width: number,
  height: number,
  color: string,
  centerRatio: number,
  amplitudeRatio: number,
  alpha: number,
  shift: number,
): void {
  const trigger = findTriggerIndex(samples);
  const visible = Math.min(samples.length - trigger, Math.floor(samples.length * 0.72));
  const sampleCount = Math.max(2, visible);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let index = 0; index < sampleCount; index += 1) {
    const sampleIndex = trigger + ((index + shift) % sampleCount);
    const x = (index / (sampleCount - 1)) * width;
    const y = waveformYInBand(samples[sampleIndex] ?? 128, height, centerRatio, amplitudeRatio);
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.4, height * 0.006);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.max(16, height * 0.03);
  ctx.stroke();
  ctx.restore();
}

export function drawOscilloscope(
  ctx: CanvasRenderingContext2D,
  samples: Uint8Array,
  width: number,
  height: number,
  color: string,
): void {
  clearCanvas(ctx, width, height);
  if (width <= 0 || height <= 0 || samples.length === 0) {
    return;
  }

  drawWavePath(ctx, samples, width, height, color, 0.46, 0.16, 0.28, 36);
  drawWavePath(ctx, samples, width, height, color, 0.54, 0.22, 0.82, 0);
}

export function drawSpectrumBars(
  ctx: CanvasRenderingContext2D,
  levels: number[],
  peaks: number[],
  width: number,
  height: number,
  color: string,
): void {
  clearCanvas(ctx, width, height);
  const barCount = levels.length;
  if (width <= 0 || height <= 0 || barCount === 0) {
    return;
  }

  const gap = Math.max(2, width * 0.004);
  const barWidth = Math.max(2, (width - gap * (barCount + 1)) / barCount);
  const maxBarHeight = height * 0.42;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  for (let index = 0; index < barCount; index += 1) {
    const level = Math.min(Math.max(levels[index] ?? 0, 0), 1);
    const peak = Math.min(Math.max(peaks[index] ?? 0, 0), 1);
    const barHeight = Math.max(3, level * maxBarHeight);
    const x = gap + index * (barWidth + gap);
    const y = height - barHeight;
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, barWidth, barHeight);

    const peakY = height - Math.max(4, peak * maxBarHeight) - 4;
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = color;
    ctx.fillRect(x, peakY, barWidth, 3);
  }
  ctx.restore();
}

export function readVisualizerColor(element: Element): string {
  const style = getComputedStyle(element);
  const accent = style.getPropertyValue("--player-accent").trim();
  return accent || "#4ade80";
}
