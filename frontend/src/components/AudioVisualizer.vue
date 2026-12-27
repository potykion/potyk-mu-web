<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  decayPeaks,
  drawOscilloscope,
  drawSpectrumBars,
  loadVisualizerMode,
  nextVisualizerMode,
  readVisualizerColor,
  saveVisualizerMode,
  spectrumBarLevels,
  type VisualizerMode,
  visualizerModeLabel,
} from "@/audioVisualizer";
import { usePlayerPlayback } from "@/playerPlayback";

const PEAK_FALLOFF = 0.016;

const playback = usePlayerPlayback();
const canvasRef = ref<HTMLCanvasElement | null>(null);
const mode = ref<VisualizerMode>(loadVisualizerMode());
const modeLabel = computed(() => visualizerModeLabel(mode.value));

let frameId = 0;
let resizeObserver: ResizeObserver | null = null;
let timeDomain = new Uint8Array(0);
let frequencyData = new Uint8Array(0);
let peaks: number[] = [];

function barCountForWidth(width: number): number {
  return Math.min(72, Math.max(28, Math.round(width / 28)));
}

function canvasSize(canvas: HTMLCanvasElement): { width: number; height: number } {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.floor(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.floor(canvas.clientHeight * ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return { width, height };
}

function ensureBuffers(analyser: AnalyserNode): void {
  if (timeDomain.length !== analyser.fftSize) {
    timeDomain = new Uint8Array(analyser.fftSize);
  }
  if (frequencyData.length !== analyser.frequencyBinCount) {
    frequencyData = new Uint8Array(analyser.frequencyBinCount);
  }
}

function drawFrame(): void {
  const canvas = canvasRef.value;
  if (!canvas) {
    return;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const { width, height } = canvasSize(canvas);
  const color = readVisualizerColor(canvas);
  const analyser = playback.analyser.value;
  const barCount = barCountForWidth(width);
  if (peaks.length !== barCount) {
    peaks = Array.from({ length: barCount }, () => 0);
  }

  if (!analyser) {
    if (mode.value === "waves") {
      drawOscilloscope(ctx, new Uint8Array(64).fill(128), width, height, color);
    } else {
      const idle = Array.from({ length: barCount }, () => 0);
      peaks = decayPeaks(peaks, idle, PEAK_FALLOFF);
      drawSpectrumBars(ctx, idle, peaks, width, height, color);
    }
    return;
  }

  ensureBuffers(analyser);
  if (mode.value === "waves") {
    analyser.getByteTimeDomainData(timeDomain);
    drawOscilloscope(ctx, timeDomain, width, height, color);
    return;
  }

  analyser.getByteFrequencyData(frequencyData);
  const levels = spectrumBarLevels(frequencyData, barCount);
  peaks = decayPeaks(peaks, levels, PEAK_FALLOFF);
  drawSpectrumBars(ctx, levels, peaks, width, height, color);
}

function loop(): void {
  drawFrame();
  frameId = window.requestAnimationFrame(loop);
}

function start(): void {
  if (frameId !== 0) {
    return;
  }
  frameId = window.requestAnimationFrame(loop);
}

function stop(): void {
  if (frameId !== 0) {
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  }
}

function cycleMode(): void {
  mode.value = nextVisualizerMode(mode.value);
  saveVisualizerMode(mode.value);
  void playback.ensureAudioGraph();
}

onMounted(() => {
  void playback.ensureAudioGraph();
  const canvas = canvasRef.value;
  if (canvas && typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(() => {
      drawFrame();
    });
    resizeObserver.observe(canvas);
  }
  start();
});

onBeforeUnmount(() => {
  stop();
  resizeObserver?.disconnect();
  resizeObserver = null;
});

watch(mode, () => {
  peaks = [];
});
</script>

<template>
  <div class="visualizer-layer">
    <canvas ref="canvasRef" class="visualizer-canvas" aria-hidden="true"></canvas>
    <button
      type="button"
      class="visualizer-mode"
      :aria-label="`Визуализация: ${modeLabel}. Нажмите, чтобы переключить`"
      :title="`${modeLabel}: нажмите, чтобы переключить`"
      @click="cycleMode"
    >
      {{ modeLabel }}
    </button>
  </div>
</template>

<style scoped>
.visualizer-layer {
  pointer-events: none;
}

.visualizer-canvas {
  position: fixed;
  inset: 0;
  z-index: -1;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.visualizer-mode {
  position: fixed;
  z-index: 15;
  right: 1rem;
  bottom: 4.6rem;
  pointer-events: auto;
  margin: 0;
  padding: 0.28rem 0.7rem;
  border: 1px solid var(--player-glass-border);
  border-radius: 999px;
  background: var(--player-glass);
  color: var(--player-text-muted);
  font-size: 0.72rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
  backdrop-filter: blur(12px);
}

.visualizer-mode:hover,
.visualizer-mode:focus-visible {
  color: var(--player-text);
  border-color: var(--player-accent-border, rgba(15, 23, 42, 0.22));
}

.visualizer-mode:focus-visible {
  outline: 3px solid var(--player-accent, #3b82f6);
  outline-offset: 2px;
}

@media (max-width: 1024px) {
  .visualizer-mode {
    bottom: 4.6rem;
  }
}

@media (max-width: 520px) {
  .visualizer-mode {
    right: 0.7rem;
    bottom: 7.1rem;
  }
}
</style>
