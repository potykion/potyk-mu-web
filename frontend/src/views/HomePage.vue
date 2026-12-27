<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import Menu from "primevue/menu";
import type { MenuItem } from "primevue/menuitem";
import Message from "primevue/message";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { isEditableKeyboardTarget, playerHotkeyActionFromKeyboardEvent } from "@/playerHotkeys";
import { showTrackNotification } from "@/playerNotification";
import { usePlayerStore } from "@/stores/player";

const player = usePlayerStore();
const { track, audioUrl, coverUrl, loading, deleting, error, canGoPrevious } = storeToRefs(player);

const VOLUME_KEY = "potyk_mu_volume";
const MUTED_KEY = "potyk_mu_muted";

type PopupMenuHandle = {
  toggle: (event: Event) => void;
};

const audioRef = ref<HTMLAudioElement | null>(null);
const trackMenuRef = ref<PopupMenuHandle | null>(null);
const playing = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const volume = ref(loadVolume());
const muted = ref(loadMuted());

const playLabel = computed(() => (playing.value ? "Пауза" : "Играть"));
const playIcon = computed(() => (playing.value ? "pi pi-pause" : "pi pi-play"));
const artistLabel = computed(() => track.value?.artist?.trim() || "Неизвестный исполнитель");
const canSkipPrevious = computed(() => Boolean(track.value) && !loading.value);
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
const trackMenuItems = computed<MenuItem[]>(() => [
  {
    label: "Удалить трек",
    icon: "pi pi-trash",
    disabled: deleting.value || loading.value,
    command: () => {
      void onDelete();
    },
  },
]);

function toggleTrackMenu(event: Event): void {
  trackMenuRef.value?.toggle(event);
}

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

function applyVolume(): void {
  const audio = audioRef.value;
  if (!audio) {
    return;
  }
  audio.volume = volume.value;
  audio.muted = muted.value;
}

function saveVolume(): void {
  try {
    localStorage.setItem(VOLUME_KEY, String(volume.value));
    localStorage.setItem(MUTED_KEY, muted.value ? "1" : "0");
  } catch {
    // Хранилище недоступно — просто не сохраняем громкость.
  }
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

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

watch(audioUrl, async (url) => {
  currentTime.value = 0;
  duration.value = 0;
  if (!url) {
    playing.value = false;
    return;
  }
  await nextTick();
  const audio = audioRef.value;
  if (!audio) {
    return;
  }
  applyVolume();
  try {
    await audio.play();
  } catch {
    playing.value = false;
  }
});

watch(
  [track, playing, coverUrl],
  ([current, isPlaying, cover]) => {
    syncMediaSession(current, isPlaying, cover);
  },
  { immediate: true },
);

watch([audioRef, volume, muted], applyVolume, { immediate: true });
watch([volume, muted], saveVolume);

async function playCurrentOrRandom(): Promise<void> {
  const audio = audioRef.value;
  if (audioUrl.value && audio && !audio.ended) {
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
  audioRef.value?.pause();
}

async function onToggle(): Promise<void> {
  if (playing.value) {
    pauseCurrent();
    return;
  }
  await playCurrentOrRandom();
}

async function onPrevious(): Promise<void> {
  if (loading.value || !track.value) {
    return;
  }
  if (canGoPrevious.value) {
    await player.playPrevious();
    return;
  }
  const audio = audioRef.value;
  if (!audio) {
    return;
  }
  audio.currentTime = 0;
}

async function onNext(): Promise<void> {
  if (loading.value) {
    return;
  }
  await player.playNext();
}

async function onDelete(): Promise<void> {
  const current = track.value;
  if (!current || loading.value || deleting.value) {
    return;
  }
  const confirmed = window.confirm(
    `Удалить файл «${current.filename}» с диска? Это действие нельзя отменить.`,
  );
  if (!confirmed) {
    return;
  }
  await player.deleteCurrentTrack();
}

function onPlay(): void {
  playing.value = true;
}

function onPause(): void {
  playing.value = false;
}

function onEnded(): void {
  playing.value = false;
  void onNext();
}

function onDurationChange(): void {
  const audio = audioRef.value;
  if (!audio) {
    return;
  }
  duration.value = Number.isFinite(audio.duration) ? audio.duration : 0;
}

function onLoadedMetadata(): void {
  onDurationChange();
  const audio = audioRef.value;
  if (audio) {
    currentTime.value = audio.currentTime;
  }
  updatePositionState();
}

function onTimeUpdate(): void {
  const audio = audioRef.value;
  if (!audio) {
    return;
  }
  currentTime.value = audio.currentTime;
  if (!hasDuration.value) {
    onDurationChange();
  }
  updatePositionState();
}

function seekTo(seconds: number): void {
  const audio = audioRef.value;
  if (!audio || !hasDuration.value) {
    return;
  }
  const next = Math.min(Math.max(seconds, 0), duration.value);
  audio.currentTime = next;
  currentTime.value = next;
  updatePositionState();
}

function seekBy(delta: number): void {
  const audio = audioRef.value;
  if (!audio) {
    return;
  }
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
  const audio = audioRef.value;
  if (!audio) {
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
  const current = track.value;
  if (!current) {
    return;
  }
  await showTrackNotification(current);
}

async function onKeyboardPlayPause(): Promise<void> {
  if (loading.value) {
    return;
  }
  await onToggle();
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
    void onPrevious();
    return;
  }
  if (action === "next") {
    void onNext();
    return;
  }
  void onKeyboardPlayPause();
}

function syncMediaSession(
  current: typeof track.value,
  isPlaying: boolean,
  cover: string | null,
): void {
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
    void onPrevious();
  });
  session.setActionHandler("nexttrack", () => {
    void onNext();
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

onMounted(() => {
  window.addEventListener("keydown", onKeydown, true);
  bindMediaSession();
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown, true);
  unbindMediaSession();
  audioRef.value?.pause();
  player.reset();
});
</script>

<template>
  <main class="page">
    <Transition name="backdrop-fade">
      <div v-if="coverUrl" :key="coverUrl" class="backdrop" aria-hidden="true">
        <img :src="coverUrl" alt="" class="backdrop-image" />
      </div>
    </Transition>

    <Message v-if="error" severity="error" :closable="false" class="error">{{ error }}</Message>

    <section class="player">
      <button
        type="button"
        class="cover"
        :aria-label="playLabel"
        :disabled="loading"
        @click="onToggle"
      >
        <img v-if="coverUrl" :src="coverUrl" alt="Обложка трека" class="cover-image" />
        <i v-else class="pi pi-image cover-placeholder" aria-hidden="true"></i>
        <span class="cover-overlay" aria-hidden="true">
          <i :class="playIcon"></i>
        </span>
      </button>

      <div v-if="track" class="meta">
        <div class="title">{{ track.title }}</div>
        <div class="artist">{{ artistLabel }}</div>
      </div>

      <div class="main-controls" aria-label="Управление воспроизведением">
        <Button
          icon="pi pi-step-backward"
          severity="secondary"
          rounded
          aria-label="Предыдущий трек"
          class="main-skip-btn"
          :disabled="!canSkipPrevious"
          @click="onPrevious"
        />
        <Button
          :icon="playIcon"
          :loading="loading"
          :aria-label="playLabel"
          rounded
          class="main-play-btn"
          @click="onToggle"
        />
        <Button
          icon="pi pi-step-forward"
          severity="secondary"
          rounded
          aria-label="Следующий трек"
          class="main-skip-btn"
          :disabled="loading"
          @click="onNext"
        />
      </div>

      <audio
        v-if="audioUrl"
        ref="audioRef"
        class="audio"
        :src="audioUrl"
        @loadedmetadata="onLoadedMetadata"
        @durationchange="onDurationChange"
        @timeupdate="onTimeUpdate"
        @play="onPlay"
        @pause="onPause"
        @ended="onEnded"
      />
    </section>

    <footer class="player-bar" aria-label="Плеер">
      <div class="bar-info">
        <div class="bar-cover">
          <img v-if="coverUrl" :src="coverUrl" alt="" class="bar-cover-image" />
          <i v-else class="pi pi-image bar-cover-placeholder" aria-hidden="true"></i>
        </div>
        <div class="bar-meta">
          <div class="bar-title">{{ track?.title || "Ничего не играет" }}</div>
          <div class="bar-artist">{{ track ? artistLabel : "Нажмите «Играть», чтобы начать" }}</div>
        </div>
      </div>

      <div class="bar-main">
        <div class="bar-controls">
          <Button
            icon="pi pi-step-backward"
            severity="secondary"
            rounded
            aria-label="Предыдущий трек"
            class="skip-btn"
            :disabled="!canSkipPrevious"
            @click="onPrevious"
          />
          <Button
            :icon="playIcon"
            :loading="loading"
            :aria-label="playLabel"
            rounded
            class="play-btn"
            @click="onToggle"
          />
          <Button
            icon="pi pi-step-forward"
            severity="secondary"
            rounded
            aria-label="Следующий трек"
            class="skip-btn"
            :disabled="loading"
            @click="onNext"
          />
        </div>

        <div class="bar-progress">
          <span class="time">{{ currentTimeLabel }}</span>
          <input
            type="range"
            class="seek"
            min="0"
            :max="progressMax"
            step="0.1"
            :value="progressValue"
            :style="progressStyle"
            :disabled="!hasDuration"
            aria-label="Позиция воспроизведения"
            @input="onSeekInput"
          />
          <span class="time">{{ durationLabel }}</span>
        </div>
      </div>

      <div class="bar-actions">
        <Button
          :icon="volumeIcon"
          severity="secondary"
          text
          rounded
          :aria-label="volumeLabel"
          :title="volumeLabel"
          class="volume-btn"
          @click="onMuteToggle"
        />
        <input
          type="range"
          class="seek volume-slider"
          min="0"
          max="100"
          step="1"
          :value="volumePercent"
          :style="volumeStyle"
          aria-label="Громкость"
          @input="onVolumeInput"
        />
        <Button
          v-if="track"
          icon="pi pi-ellipsis-v"
          severity="secondary"
          text
          rounded
          aria-label="Действия с треком"
          title="Действия с треком"
          aria-haspopup="true"
          aria-controls="track-actions-menu"
          :loading="deleting"
          @click="toggleTrackMenu"
        />
        <Menu
          id="track-actions-menu"
          ref="trackMenuRef"
          :model="trackMenuItems"
          popup
        />
      </div>
    </footer>
  </main>
</template>

<style scoped>
.page {
  min-height: calc(100vh - 4rem);
  padding: 1.5rem 1.5rem 8rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
}

.backdrop {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
  background: #f8fafc;
}

.backdrop::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(248, 250, 252, 0.3) 0%,
    rgba(248, 250, 252, 0.55) 100%
  );
}

.backdrop-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.35);
  filter: blur(70px) saturate(1.5);
  opacity: 0.95;
}

.backdrop-fade-enter-active,
.backdrop-fade-leave-active {
  transition: opacity 0.6s ease;
}

.backdrop-fade-enter-from,
.backdrop-fade-leave-to {
  opacity: 0;
}

.error {
  width: min(28rem, 100%);
}

.player {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  width: min(32rem, 100%);
}

.cover {
  position: relative;
  width: min(22rem, 100%, 55vh);
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 0;
  border: none;
  border-radius: 1.25rem;
  background: #e2e8f0;
  box-shadow: 0 14px 40px rgba(15, 23, 42, 0.22);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.cover:hover:not(:disabled) {
  transform: scale(1.02);
  box-shadow: 0 18px 48px rgba(15, 23, 42, 0.28);
}

.cover:focus-visible {
  outline: 3px solid var(--p-primary-color, #3b82f6);
  outline-offset: 3px;
}

.cover:disabled {
  cursor: default;
}

.cover-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  font-size: 4rem;
  color: #94a3b8;
}

.cover-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.32);
  color: #ffffff;
  font-size: 3rem;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.cover:hover .cover-overlay,
.cover:focus-visible .cover-overlay {
  opacity: 1;
}

.main-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
}

.main-skip-btn {
  --p-button-icon-only-width: 2.75rem;
  --p-button-secondary-background: #ffffff;
  --p-button-secondary-hover-background: #f8fafc;
  --p-button-secondary-active-background: #e2e8f0;
  --p-button-secondary-border-color: #94a3b8;
  --p-button-secondary-hover-border-color: #64748b;
  --p-button-secondary-active-border-color: #64748b;
  --p-button-secondary-color: #334155;
  --p-button-secondary-hover-color: #0f172a;
  --p-button-secondary-active-color: #0f172a;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12);
}

.main-skip-btn :deep(.p-button-icon) {
  font-size: 1.05rem;
}

.main-play-btn {
  --p-button-icon-only-width: 3.5rem;
  width: 3.5rem;
  height: 3.5rem;
  padding: 0;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.22);
}

.main-play-btn :deep(.p-button-icon) {
  font-size: 1.35rem;
}

.meta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  text-align: center;
}

.title {
  font-size: 1.05rem;
  font-weight: 650;
}

.artist {
  color: #475569;
}

.audio {
  display: none;
}

.player-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 32rem) minmax(0, 1fr);
  grid-template-areas: "info main actions";
  align-items: center;
  gap: 0.75rem;
  padding: 0.4rem 1rem;
  background: rgba(255, 255, 255, 0.35);
  border-top: 1px solid rgba(148, 163, 184, 0.25);
  box-shadow: 0 -2px 12px rgba(15, 23, 42, 0.05);
  backdrop-filter: blur(16px) saturate(1.4);
}

.bar-info {
  grid-area: info;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
}

.bar-cover {
  flex: 0 0 auto;
  width: 2.25rem;
  height: 2.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 0.4rem;
  background: #e2e8f0;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.14);
}

.bar-cover-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.bar-cover-placeholder {
  color: #94a3b8;
  font-size: 1rem;
}

.bar-meta {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.bar-title,
.bar-artist {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bar-title {
  font-size: 0.85rem;
  font-weight: 650;
  color: #0f172a;
}

.bar-artist {
  font-size: 0.75rem;
  color: #64748b;
}

.bar-main {
  grid-area: main;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
  width: 100%;
  min-width: 0;
}

.bar-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
}

.skip-btn {
  --p-button-icon-only-width: 2rem;
  --p-button-secondary-background: #ffffff;
  --p-button-secondary-hover-background: #f8fafc;
  --p-button-secondary-active-background: #e2e8f0;
  --p-button-secondary-border-color: #94a3b8;
  --p-button-secondary-hover-border-color: #64748b;
  --p-button-secondary-active-border-color: #64748b;
  --p-button-secondary-color: #334155;
  --p-button-secondary-hover-color: #0f172a;
  --p-button-secondary-active-color: #0f172a;
  width: 2rem;
  height: 2rem;
  padding: 0;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.12);
}

.skip-btn :deep(.p-button-icon) {
  font-size: 0.85rem;
}

.play-btn {
  --p-button-icon-only-width: 2.5rem;
  width: 2.5rem;
  height: 2.5rem;
  padding: 0;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.18);
}

.play-btn :deep(.p-button-icon) {
  font-size: 1rem;
}

.bar-progress {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
}

.time {
  flex: 0 0 auto;
  min-width: 2.25rem;
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
  color: #475569;
}

.time:first-child {
  text-align: right;
}

.time:last-child {
  text-align: left;
}

.seek {
  --progress: 0%;
  flex: 1 1 auto;
  width: 100%;
  height: 1rem;
  margin: 0;
  padding: 0;
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  cursor: pointer;
}

.seek:disabled {
  cursor: default;
  opacity: 0.5;
}

.seek::-webkit-slider-runnable-track {
  height: 0.3rem;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--p-primary-color, #3b82f6) 0 var(--progress),
    #cbd5e1 var(--progress) 100%
  );
}

.seek::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 0.7rem;
  height: 0.7rem;
  margin-top: -0.2rem;
  border: none;
  border-radius: 50%;
  background: var(--p-primary-color, #3b82f6);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25);
}

.seek::-moz-range-track {
  height: 0.3rem;
  border-radius: 999px;
  background: #cbd5e1;
}

.seek::-moz-range-progress {
  height: 0.3rem;
  border-radius: 999px;
  background: var(--p-primary-color, #3b82f6);
}

.seek::-moz-range-thumb {
  width: 0.7rem;
  height: 0.7rem;
  border: none;
  border-radius: 50%;
  background: var(--p-primary-color, #3b82f6);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25);
}

.bar-actions {
  grid-area: actions;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.2rem;
}

.volume-btn {
  --p-button-icon-only-width: 1.9rem;
  width: 1.9rem;
  height: 1.9rem;
  padding: 0;
  font-size: 0.85rem;
}

.volume-slider {
  flex: 0 0 auto;
  width: 4.5rem;
}

@media (max-width: 720px) {
  .player-bar {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "info actions"
      "main main";
    gap: 0.35rem 0.6rem;
    padding: 0.4rem 0.7rem;
  }

  .bar-cover {
    width: 2rem;
    height: 2rem;
  }

  .volume-slider {
    width: 3.5rem;
  }
}

@media (max-width: 520px) {
  .volume-slider {
    display: none;
  }
}
</style>
