<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import Menu from "primevue/menu";
import type { MenuItem } from "primevue/menuitem";
import { computed, onBeforeUnmount, ref } from "vue";
import { disposePlayerPlayback, usePlayerPlayback } from "@/playerPlayback";
import { usePlayerStore } from "@/stores/player";
import { useCoverPalette } from "@/useCoverPalette";

const player = usePlayerStore();
const { track, coverUrl, loading, deleting } = storeToRefs(player);
const { accentStyle } = useCoverPalette();

const playback = usePlayerPlayback();
const {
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
} = playback;

type PopupMenuHandle = {
  toggle: (event: Event) => void;
};

const trackMenuRef = ref<PopupMenuHandle | null>(null);

const canSkipPrevious = computed(() => Boolean(track.value) && !loading.value);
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

function onToggle(): void {
  void playback.toggle();
}

function onPrevious(): void {
  void playback.previous();
}

function onNext(): void {
  void playback.next();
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

onBeforeUnmount(() => {
  disposePlayerPlayback();
});
</script>

<template>
  <footer class="player-bar" :style="accentStyle" aria-label="Плеер">
    <div class="bar-info island">
      <div class="bar-cover">
        <img v-if="coverUrl" :src="coverUrl" alt="" class="bar-cover-image" />
        <i v-else class="pi pi-image bar-cover-placeholder" aria-hidden="true"></i>
      </div>
      <div class="bar-meta">
        <div class="bar-title">{{ track?.title || "Ничего не играет" }}</div>
        <div class="bar-artist">{{ track ? artistLabel : "Нажмите «Играть», чтобы начать" }}</div>
      </div>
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
    </div>

    <div class="bar-main island">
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
          @input="playback.onSeekInput"
        />
        <span class="time">{{ durationLabel }}</span>
      </div>
    </div>

    <div class="bar-actions island">
      <Button
        :icon="volumeIcon"
        severity="secondary"
        text
        rounded
        :aria-label="volumeLabel"
        :title="volumeLabel"
        class="volume-btn"
        @click="playback.onMuteToggle"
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
        @input="playback.onVolumeInput"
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
        class="action-btn"
        :loading="deleting"
        @click="toggleTrackMenu"
      />
      <Menu id="track-actions-menu" ref="trackMenuRef" :model="trackMenuItems" popup />
    </div>
  </footer>
</template>

<style scoped>
.player-bar {
  position: fixed;
  right: 0.7rem;
  bottom: 0.7rem;
  left: 0.7rem;
  z-index: 20;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(16rem, 32rem) minmax(0, 1fr);
  grid-template-areas: "info main actions";
  align-items: stretch;
  gap: 0.5rem;
  padding: 0;
  background: transparent;
  pointer-events: none;
}

.island {
  min-width: 0;
  padding: 0.22rem 0.55rem;
  border: 1px solid var(--player-glass-border);
  border-radius: 1.05rem;
  background: var(--player-glass);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.12);
  backdrop-filter: blur(18px) saturate(1.2);
  pointer-events: auto;
}

.bar-info {
  grid-area: info;
  display: flex;
  align-items: center;
  justify-self: start;
  gap: 0.45rem;
  max-width: 100%;
}

.bar-cover {
  flex: 0 0 auto;
  width: 2rem;
  height: 2rem;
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
  flex: 1 1 auto;
  flex-direction: column;
  gap: 0.05rem;
  min-width: 0;
}

.bar-title,
.bar-artist {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bar-title {
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--player-text);
}

.bar-artist {
  font-size: 0.76rem;
  font-weight: 550;
  color: var(--player-text-muted);
}

.bar-main {
  grid-area: main;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  justify-self: center;
  align-self: stretch;
  gap: 0.1rem;
  width: min(32rem, 100%);
  min-width: 0;
}

.bar-controls {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  margin-left: 0.15rem;
}

.skip-btn {
  --p-button-icon-only-width: 1.75rem;
  --p-button-secondary-background: transparent;
  --p-button-secondary-hover-background: var(--player-accent-soft, rgba(59, 130, 246, 0.12));
  --p-button-secondary-active-background: var(--player-accent-soft, rgba(59, 130, 246, 0.18));
  --p-button-secondary-border-color: transparent;
  --p-button-secondary-hover-border-color: transparent;
  --p-button-secondary-active-border-color: transparent;
  --p-button-secondary-color: var(--player-accent-ink, #1d4ed8);
  --p-button-secondary-hover-color: var(--player-accent-ink-hover, #1e40af);
  --p-button-secondary-active-color: var(--player-accent-ink-hover, #1e40af);
  width: 1.75rem;
  height: 1.75rem;
  padding: 0;
  box-shadow: none;
}

.skip-btn :deep(.p-button-icon) {
  font-size: 0.75rem;
}

.play-btn {
  --p-button-icon-only-width: 2.05rem;
  --p-button-primary-background: var(--player-accent, #3b82f6);
  --p-button-primary-hover-background: var(--player-accent-hover, #2563eb);
  --p-button-primary-active-background: var(--player-accent-active, #1d4ed8);
  --p-button-primary-border-color: var(--player-accent, #3b82f6);
  --p-button-primary-hover-border-color: var(--player-accent-hover, #2563eb);
  --p-button-primary-active-border-color: var(--player-accent-active, #1d4ed8);
  --p-button-primary-color: var(--player-on-accent, #ffffff);
  --p-button-primary-hover-color: var(--player-on-accent, #ffffff);
  --p-button-primary-active-color: var(--player-on-accent, #ffffff);
  width: 2.05rem;
  height: 2.05rem;
  padding: 0;
  box-shadow: 0 2px 8px var(--player-accent-border, rgba(15, 23, 42, 0.18));
}

.play-btn :deep(.p-button-icon) {
  font-size: 0.88rem;
}

.bar-progress {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  height: 100%;
}

.time {
  flex: 0 0 auto;
  min-width: 2.25rem;
  font-size: 0.72rem;
  font-weight: 550;
  font-variant-numeric: tabular-nums;
  color: var(--player-text-muted);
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
  height: 0.78rem;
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
  height: 0.38rem;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--player-accent-ink, #1d4ed8) 0 var(--progress),
    #cbd5e1 var(--progress) 100%
  );
}

.seek::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 0.78rem;
  height: 0.78rem;
  margin-top: -0.2rem;
  border: none;
  border-radius: 50%;
  background: var(--player-accent-ink, #1d4ed8);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25);
}

.seek::-moz-range-track {
  height: 0.38rem;
  border-radius: 999px;
  background: #cbd5e1;
}

.seek::-moz-range-progress {
  height: 0.38rem;
  border-radius: 999px;
  background: var(--player-accent-ink, #1d4ed8);
}

.seek::-moz-range-thumb {
  width: 0.78rem;
  height: 0.78rem;
  border: none;
  border-radius: 50%;
  background: var(--player-accent-ink, #1d4ed8);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25);
}

.bar-actions {
  grid-area: actions;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  justify-self: end;
  gap: 0.2rem;
}

.volume-btn {
  --p-button-icon-only-width: 1.9rem;
  --p-button-text-secondary-color: var(--player-accent-ink, #1d4ed8);
  --p-button-text-secondary-hover-background: var(--player-accent-soft, rgba(59, 130, 246, 0.12));
  --p-button-text-secondary-active-background: var(--player-accent-soft, rgba(59, 130, 246, 0.18));
  width: 1.9rem;
  height: 1.9rem;
  padding: 0;
  font-size: 0.85rem;
}

.action-btn {
  --p-button-text-secondary-color: var(--player-accent-ink, #1d4ed8);
  --p-button-text-secondary-hover-background: var(--player-accent-soft, rgba(59, 130, 246, 0.12));
  --p-button-text-secondary-active-background: var(--player-accent-soft, rgba(59, 130, 246, 0.18));
}

.volume-slider {
  flex: 0 0 auto;
  width: 4.5rem;
}

@media (max-width: 1024px) {
  .player-bar {
    grid-template-columns: minmax(0, 1fr) minmax(12rem, 24rem) minmax(0, 1fr);
  }
}

@media (max-width: 720px) {
  .player-bar {
    right: 0.5rem;
    bottom: 0.5rem;
    left: 0.5rem;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "info actions"
      "main main";
    gap: 0.4rem;
  }

  .bar-info,
  .bar-actions {
    justify-self: stretch;
  }

  .bar-controls {
    gap: 0.1rem;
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
