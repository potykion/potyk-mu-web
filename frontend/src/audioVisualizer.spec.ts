import { describe, expect, it } from "vitest";
import {
  decayPeaks,
  findTriggerIndex,
  isVisualizerMode,
  nextVisualizerMode,
  spectrumBarLevels,
  visualizerModeLabel,
  waveformY,
  waveformYInBand,
} from "./audioVisualizer";

describe("visualizer mode", () => {
  it("cycles between waves and spectrum", () => {
    expect(nextVisualizerMode("waves")).toBe("bars");
    expect(nextVisualizerMode("bars")).toBe("waves");
    expect(visualizerModeLabel("waves")).toBe("Волны");
    expect(visualizerModeLabel("bars")).toBe("Спектр");
  });

  it("accepts only known modes", () => {
    expect(isVisualizerMode("waves")).toBe(true);
    expect(isVisualizerMode("bars")).toBe(true);
    expect(isVisualizerMode("milkdrop")).toBe(false);
    expect(isVisualizerMode(null)).toBe(false);
  });
});

describe("waveform helpers", () => {
  it("maps silence to the vertical center", () => {
    expect(waveformY(128, 100)).toBe(50);
    expect(waveformY(255, 100)).toBeLessThan(10);
    expect(waveformY(0, 100)).toBeGreaterThan(90);
  });

  it("keeps background waves inside a vertical band", () => {
    expect(waveformYInBand(128, 200, 0.5, 0.2)).toBe(100);
    expect(waveformYInBand(255, 200, 0.5, 0.2)).toBeGreaterThan(50);
    expect(waveformYInBand(0, 200, 0.5, 0.2)).toBeLessThan(150);
  });

  it("locks the oscilloscope to a rising zero crossing", () => {
    const samples = new Uint8Array(16).fill(100);
    samples[4] = 120;
    samples[5] = 140;
    expect(findTriggerIndex(samples)).toBe(5);
  });

  it("falls back to the start when there is no crossing", () => {
    expect(findTriggerIndex(new Uint8Array(8).fill(128))).toBe(0);
  });
});

describe("spectrum helpers", () => {
  it("builds louder bars from stronger bins", () => {
    const quiet = new Uint8Array(64).fill(8);
    const loud = new Uint8Array(64).fill(8);
    loud[0] = 240;
    loud[1] = 220;

    const quietLevels = spectrumBarLevels(quiet, 8);
    const loudLevels = spectrumBarLevels(loud, 8);

    expect(quietLevels).toHaveLength(8);
    expect(loudLevels[0] ?? 0).toBeGreaterThan(quietLevels[0] ?? 0);
  });

  it("lets peaks fall slower than the current level", () => {
    expect(decayPeaks([0.8, 0.4], [0.2, 0.5], 0.25)).toEqual([0.55, 0.5]);
  });
});
