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

const BAR_COUNT = 28;
const PEAK_FALLOFF = 0.018;

const playback = usePlayerPlayback();
const canvasRef = ref<HTMLCanvasElement | null>(null);
const mode = ref<VisualizerMode>(loadVisualizerMode());
const modeLabel = computed(() => visualizerModeLabel(mode.value));

let frameId = 0;
let resizeObserver: ResizeObserver | null = null;
let timeDomain = new Uint8Array(0);
let frequencyData = new Uint8Array(0);
let peaks = Array.from({ length: BAR_COUNT }, () => 0);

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

  if (!analyser) {
    if (mode.value === "waves") {
      drawOscilloscope(ctx, new Uint8Array(64).fill(128), width, height, color);
    } else {
      const idle = Array.from({ length: BAR_COUNT }, () => 0);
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
  const levels = spectrumBarLevels(frequencyData, BAR_COUNT);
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
  peaks = Array.from({ length: BAR_COUNT }, () => 0);
});
</script>

<template>
  <button
    type="button"
    class="visualizer"
    :aria-label="`Визуализация: ${modeLabel}. Нажмите, чтобы переключить`"
    :title="`${modeLabel}: нажмите, чтобы переключить`"
    @click="cycleMode"
  >
    <canvas ref="canvasRef" class="visualizer-canvas" aria-hidden="true"></canvas>
    <span class="visualizer-mode">{{ modeLabel }}</span>
  </button>
</template>

<style scoped>
.visualizer {
  position: relative;
  display: block;
  width: min(36rem, 64vh, calc(100vw - 10rem));
  height: 4.6rem;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid rgba(15, 23, 42, 0.35);
  border-radius: 0.85rem;
  background: #070b12;
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.06),
    0 10px 24px rgba(15, 23, 42, 0.16);
  cursor: pointer;
}

.visualizer:focus-visible {
  outline: 3px solid var(--player-accent, #3b82f6);
  outline-offset: 3px;
}

.visualizer-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.visualizer-mode {
  position: absolute;
  top: 0.35rem;
  right: 0.5rem;
  padding: 0.08rem 0.38rem;
  border-radius: 999px;
  background: rgba(7, 11, 18, 0.72);
  color: rgba(248, 250, 252, 0.78);
  font-size: 0.68rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  pointer-events: none;
}

@media (max-width: 520px) {
  .visualizer {
    width: min(36rem, 58vh, calc(100vw - 7.2rem));
    height: 3.8rem;
  }
}
</style>
