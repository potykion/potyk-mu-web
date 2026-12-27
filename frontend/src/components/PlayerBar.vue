<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import Menu from "primevue/menu";
import type { MenuItem } from "primevue/menuitem";
import { computed, onBeforeUnmount, ref } from "vue";
import { disposePlayerPlayback, usePlayerPlayback } from "@/playerPlayback";
import { usePlayerStore } from "@/stores/player";

const player = usePlayerStore();
const { track, coverUrl, loading, deleting } = storeToRefs(player);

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
          @input="playback.onSeekInput"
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
