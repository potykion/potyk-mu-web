import { computed, effectScope, ref, shallowRef, watch } from "vue";
import type { Track } from "@/api";
import { isEditableKeyboardTarget, playerHotkeyActionFromKeyboardEvent } from "@/playerHotkeys";
import { showTrackNotification } from "@/playerNotification";
import { usePlayerStore } from "@/stores/player";

type AudioContextConstructor = typeof AudioContext;

const VOLUME_KEY = "potyk_mu_volume";
const MUTED_KEY = "potyk_mu_muted";

function loadVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw === null) {
      return 1;
    }
    const value = Number(raw);
    return Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 1;
  } catch {
    return 1;
  }
}

function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

function saveVolume(volume: number, muted: boolean): void {
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
    localStorage.setItem(MUTED_KEY, muted ? "1" : "0");
  } catch {
    // Хранилище недоступно — просто не сохраняем громкость.
  }
}

function audioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (typeof window.AudioContext === "function") {
    return window.AudioContext;
  }
  const webkitWindow = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return typeof webkitWindow.webkitAudioContext === "function"
    ? webkitWindow.webkitAudioContext
    : null;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function createPlayback() {
  const player = usePlayerStore();
  const scope = effectScope(true);
  const audio = new Audio();
  audio.preload = "auto";
  audio.volume = loadVolume();
  audio.muted = loadMuted();

  const playing = ref(false);
  const currentTime = ref(0);
  const duration = ref(0);
  const volume = ref(audio.volume);
  const muted = ref(audio.muted);
  const analyser = shallowRef<AnalyserNode | null>(null);
  let audioContext: AudioContext | null = null;
  let pendingContext: AudioContext | null = null;
  let graphSetup: Promise<void> | null = null;

  const playLabel = computed(() => (playing.value ? "Пауза" : "Играть"));
  const playIcon = computed(() => (playing.value ? "pi pi-pause" : "pi pi-play"));
  const artistLabel = computed(() => player.track?.artist?.trim() || "Неизвестный исполнитель");
  const hasDuration = computed(() => Number.isFinite(duration.value) && duration.value > 0);
  const progressValue = computed(() =>
    hasDuration.value ? Math.min(currentTime.value, duration.value) : 0,
  );
  const progressMax = computed(() => (hasDuration.value ? duration.value : 1));
  const progressStyle = computed(() => ({
    "--progress": `${hasDuration.value ? (progressValue.value / duration.value) * 100 : 0}%`,
  }));
  const currentTimeLabel = computed(() => formatTime(progressValue.value));
  const durationLabel = computed(() => (hasDuration.value ? formatTime(duration.value) : "--:--"));
  const volumePercent = computed(() => Math.round(volume.value * 100));
  const volumeStyle = computed(() => ({ "--progress": `${volumePercent.value}%` }));
  const volumeIcon = computed(() => {
    if (muted.value || volumePercent.value === 0) {
      return "pi pi-volume-off";
    }
    return volumePercent.value < 50 ? "pi pi-volume-down" : "pi pi-volume-up";
  });
  const volumeLabel = computed(() => (muted.value ? "Включить звук" : "Выключить звук"));

  function applyVolume(): void {
    audio.volume = volume.value;
    audio.muted = muted.value;
  }

  function canStartAudioContext(): boolean {
    if (typeof navigator === "undefined" || !("userActivation" in navigator)) {
      return true;
    }
    const activation = navigator.userActivation;
    return Boolean(activation?.isActive || activation?.hasBeenActive);
  }

  function isAudioContextRunning(context: AudioContext): boolean {
    return context.state === "running";
  }

  async function resumeAudioContext(context: AudioContext): Promise<boolean> {
    if (isAudioContextRunning(context)) {
      return true;
    }
    if (context.state === "closed" || !canStartAudioContext()) {
      return false;
    }
    try {
      await Promise.race([
        context.resume(),
        new Promise<never>((_, reject) => {
          window.setTimeout(() => {
            reject(new Error("audio-context-resume-timeout"));
          }, 300);
        }),
      ]);
    } catch {
      return isAudioContextRunning(context);
    }
    return isAudioContextRunning(context);
  }

  function unlockAudioGraph(): void {
    const context = audioContext ?? pendingContext;
    if (context && context.state === "suspended") {
      void context.resume();
    }
  }

  async function setupAudioGraph(): Promise<void> {
    if (audioContext && analyser.value) {
      if (audioContext.state === "suspended") {
        await resumeAudioContext(audioContext);
      }
      return;
    }

    const Constructor = audioContextConstructor();
    if (!Constructor) {
      return;
    }

    const context = new Constructor();
    pendingContext = context;
    const running = await resumeAudioContext(context);
    if (!running) {
      if (pendingContext === context) {
        pendingContext = null;
      }
      await context.close().catch(() => undefined);
      return;
    }

    try {
      const source = context.createMediaElementSource(audio);
      const nextAnalyser = context.createAnalyser();
      nextAnalyser.fftSize = 2048;
      nextAnalyser.smoothingTimeConstant = 0.72;
      nextAnalyser.minDecibels = -85;
      nextAnalyser.maxDecibels = -18;
      source.connect(nextAnalyser);
      nextAnalyser.connect(context.destination);
      audioContext = context;
      analyser.value = nextAnalyser;
    } catch {
      await context.close().catch(() => undefined);
    } finally {
      if (pendingContext === context) {
        pendingContext = null;
      }
    }
  }

  function ensureAudioGraph(): Promise<void> {
    unlockAudioGraph();
    if (!graphSetup) {
      graphSetup = setupAudioGraph().finally(() => {
        graphSetup = null;
      });
    }
    return graphSetup;
  }

  function onMuteToggle(): void {
    muted.value = !muted.value;
  }

  function onVolumeInput(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    const next = Number(input.value);
    if (!Number.isFinite(next)) {
      return;
    }
    volume.value = Math.min(Math.max(next / 100, 0), 1);
    if (volume.value > 0) {
      muted.value = false;
    }
  }

  async function playCurrentOrRandom(): Promise<void> {
    // Граф поднимаем в том же жесте, что и Play, но само воспроизведение на него не ждём:
    // без жеста Chrome может навсегда оставить AudioContext.resume() в pending.
    void ensureAudioGraph();
    if (audioContext?.state === "suspended") {
      await resumeAudioContext(audioContext);
    }
    if (player.audioUrl && !audio.ended) {
      try {
        await audio.play();
      } catch {
        playing.value = false;
      }
      return;
    }
    await player.loadRandomTrack();
  }

  function pauseCurrent(): void {
    audio.pause();
  }

  async function toggle(): Promise<void> {
    if (playing.value) {
      pauseCurrent();
      return;
    }
    await playCurrentOrRandom();
  }

  async function previous(): Promise<void> {
    if (player.loading || !player.track) {
      return;
    }
    if (player.canGoPrevious) {
      await player.playPrevious();
      return;
    }
    audio.currentTime = 0;
    currentTime.value = 0;
  }

  async function next(): Promise<void> {
    if (player.loading) {
      return;
    }
    await player.playNext();
  }

  function onPlay(): void {
    playing.value = true;
    void ensureAudioGraph();
  }

  function onPause(): void {
    playing.value = false;
  }

  function onEnded(): void {
    playing.value = false;
    void next();
  }

  function onDurationChange(): void {
    duration.value = Number.isFinite(audio.duration) ? audio.duration : 0;
  }

  function onLoadedMetadata(): void {
    onDurationChange();
    currentTime.value = audio.currentTime;
    updatePositionState();
  }

  function onTimeUpdate(): void {
    currentTime.value = audio.currentTime;
    if (!hasDuration.value) {
      onDurationChange();
    }
    updatePositionState();
  }

  function seekTo(seconds: number): void {
    if (!hasDuration.value) {
      return;
    }
    const next = Math.min(Math.max(seconds, 0), duration.value);
    audio.currentTime = next;
    currentTime.value = next;
    updatePositionState();
  }

  function seekBy(delta: number): void {
    seekTo(audio.currentTime + delta);
  }

  function onSeekInput(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    const next = Number(input.value);
    if (Number.isFinite(next)) {
      seekTo(next);
    }
  }

  function updatePositionState(): void {
    if (!("mediaSession" in navigator)) {
      return;
    }
    const session = navigator.mediaSession;
    if (typeof session.setPositionState !== "function" || !hasDuration.value) {
      return;
    }
    try {
      session.setPositionState({
        duration: duration.value,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(Math.max(audio.currentTime, 0), duration.value),
      });
    } catch {
      // Игнорируем некорректное состояние позиции.
    }
  }

  async function notifyCurrentTrack(): Promise<void> {
    const current = player.track;
    if (!current) {
      return;
    }
    await showTrackNotification(current);
  }

  async function onKeyboardPlayPause(): Promise<void> {
    if (player.loading) {
      return;
    }
    await toggle();
    await notifyCurrentTrack();
  }

  async function onMediaSessionPlay(): Promise<void> {
    await playCurrentOrRandom();
    await notifyCurrentTrack();
  }

  async function onMediaSessionPause(): Promise<void> {
    pauseCurrent();
    await notifyCurrentTrack();
  }

  function onKeydown(event: KeyboardEvent): void {
    if (isEditableKeyboardTarget(event.target)) {
      return;
    }
    const action = playerHotkeyActionFromKeyboardEvent(event);
    if (!action) {
      return;
    }
    event.preventDefault();
    if (action === "previous") {
      void previous();
      return;
    }
    if (action === "next") {
      void next();
      return;
    }
    void onKeyboardPlayPause();
  }

  function syncMediaSession(current: Track | null, isPlaying: boolean, cover: string | null): void {
    if (!("mediaSession" in navigator)) {
      return;
    }
    const session = navigator.mediaSession;
    if (!current) {
      session.metadata = null;
      session.playbackState = "none";
      return;
    }
    session.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist?.trim() || "Неизвестный исполнитель",
      artwork: cover ? [{ src: cover }] : [],
    });
    session.playbackState = isPlaying ? "playing" : "paused";
  }

  function bindMediaSession(): void {
    if (!("mediaSession" in navigator)) {
      return;
    }
    const session = navigator.mediaSession;
    session.setActionHandler("previoustrack", () => {
      void previous();
    });
    session.setActionHandler("nexttrack", () => {
      void next();
    });
    session.setActionHandler("play", () => {
      void onMediaSessionPlay();
    });
    session.setActionHandler("pause", () => {
      void onMediaSessionPause();
    });
    session.setActionHandler("seekto", (details) => {
      if (typeof details.seekTime === "number") {
        seekTo(details.seekTime);
      }
    });
    session.setActionHandler("seekbackward", (details) => {
      seekBy(-(details.seekOffset ?? 10));
    });
    session.setActionHandler("seekforward", (details) => {
      seekBy(details.seekOffset ?? 10);
    });
  }

  function unbindMediaSession(): void {
    if (!("mediaSession" in navigator)) {
      return;
    }
    const session = navigator.mediaSession;
    session.setActionHandler("previoustrack", null);
    session.setActionHandler("nexttrack", null);
    session.setActionHandler("play", null);
    session.setActionHandler("pause", null);
    session.setActionHandler("seekto", null);
    session.setActionHandler("seekbackward", null);
    session.setActionHandler("seekforward", null);
    session.metadata = null;
    session.playbackState = "none";
  }

  audio.addEventListener("play", onPlay);
  audio.addEventListener("pause", onPause);
  audio.addEventListener("ended", onEnded);
  audio.addEventListener("loadedmetadata", onLoadedMetadata);
  audio.addEventListener("durationchange", onDurationChange);
  audio.addEventListener("timeupdate", onTimeUpdate);

  bindMediaSession();
  window.addEventListener("keydown", onKeydown, true);

  scope.run(() => {
    watch(
      () => player.audioUrl,
      async (url) => {
        currentTime.value = 0;
        duration.value = 0;
        playing.value = false;
        if (!url) {
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
          return;
        }
        audio.src = url;
        applyVolume();
        if (audioContext?.state === "suspended") {
          await resumeAudioContext(audioContext);
        }
        try {
          await audio.play();
        } catch {
          playing.value = false;
        }
        void ensureAudioGraph();
      },
    );

    watch(
      [() => player.track, playing, () => player.coverUrl],
      ([current, isPlaying, cover]) => {
        syncMediaSession(current, isPlaying, cover);
      },
      { immediate: true },
    );

    watch(
      [volume, muted],
      ([nextVolume, nextMuted]) => {
        audio.volume = nextVolume;
        audio.muted = nextMuted;
        saveVolume(nextVolume, nextMuted);
      },
      { immediate: true },
    );
  });

  function dispose(): void {
    scope.stop();
    audio.removeEventListener("play", onPlay);
    audio.removeEventListener("pause", onPause);
    audio.removeEventListener("ended", onEnded);
    audio.removeEventListener("loadedmetadata", onLoadedMetadata);
    audio.removeEventListener("durationchange", onDurationChange);
    audio.removeEventListener("timeupdate", onTimeUpdate);
    window.removeEventListener("keydown", onKeydown, true);
    unbindMediaSession();
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    analyser.value = null;
    if (pendingContext && pendingContext !== audioContext) {
      void pendingContext.close();
      pendingContext = null;
    }
    if (audioContext) {
      void audioContext.close();
      audioContext = null;
    }
    playing.value = false;
    currentTime.value = 0;
    duration.value = 0;
    player.reset();
  }

  return {
    playing,
    currentTime,
    duration,
    volume,
    muted,
    analyser,
    ensureAudioGraph,
    playLabel,
    playIcon,
    artistLabel,
    hasDuration,
    progressValue,
    progressMax,
    progressStyle,
    currentTimeLabel,
    durationLabel,
    volumePercent,
    volumeStyle,
    volumeIcon,
    volumeLabel,
    toggle,
    previous,
    next,
    onMuteToggle,
    onVolumeInput,
    onSeekInput,
    dispose,
  };
}

type Playback = ReturnType<typeof createPlayback>;

let playback: Playback | null = null;

export function usePlayerPlayback(): Playback {
  if (!playback) {
    playback = createPlayback();
  }
  return playback;
}

export function disposePlayerPlayback(): void {
  if (!playback) {
    return;
  }
  playback.dispose();
  playback = null;
}
