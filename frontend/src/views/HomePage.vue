<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import Message from "primevue/message";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { isEditableKeyboardTarget, playerHotkeyActionFromKeyboardEvent } from "@/playerHotkeys";
import { showTrackNotification } from "@/playerNotification";
import { usePlayerStore } from "@/stores/player";

const player = usePlayerStore();
const { track, audioUrl, coverUrl, loading, deleting, error, canGoPrevious } = storeToRefs(player);

const audioRef = ref<HTMLAudioElement | null>(null);
const playing = ref(false);

const playLabel = computed(() => (playing.value ? "Пауза" : "Играть"));
const playIcon = computed(() => (playing.value ? "pi pi-pause" : "pi pi-play"));
const artistLabel = computed(() => track.value?.artist?.trim() || "Неизвестный исполнитель");
const canSkipPrevious = computed(() => Boolean(track.value) && !loading.value);

watch(audioUrl, async (url) => {
  if (!url) {
    playing.value = false;
    return;
  }
  await nextTick();
  const audio = audioRef.value;
  if (!audio) {
    return;
  }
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
    <Message v-if="error" severity="error" :closable="false" class="error">{{ error }}</Message>

    <section class="player">
      <div class="cover">
        <img v-if="coverUrl" :src="coverUrl" alt="Обложка трека" class="cover-image" />
        <i v-else class="pi pi-image cover-placeholder" aria-hidden="true"></i>
      </div>

      <div class="controls">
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

      <div v-if="track" class="meta">
        <div class="title">{{ track.title }}</div>
        <div class="artist">{{ artistLabel }}</div>
      </div>

      <Button
        v-if="track"
        label="Удалить трек"
        icon="pi pi-trash"
        severity="danger"
        outlined
        size="small"
        aria-label="Удалить трек"
        :loading="deleting"
        :disabled="loading || deleting"
        @click="onDelete"
      />

      <audio
        v-if="audioUrl"
        ref="audioRef"
        class="audio"
        :src="audioUrl"
        controls
        @play="onPlay"
        @pause="onPause"
        @ended="onPause"
      />
    </section>
  </main>
</template>

<style scoped>
.page {
  min-height: calc(100vh - 4rem);
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
}

.error {
  width: min(28rem, 100%);
}

.player {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
  width: min(28rem, 100%);
}

.cover {
  width: min(20rem, 100%);
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 1rem;
  background: #e2e8f0;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.18);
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

.controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
}

.skip-btn {
  --p-button-icon-only-width: 5rem;
  --p-button-secondary-background: #ffffff;
  --p-button-secondary-hover-background: #f8fafc;
  --p-button-secondary-active-background: #e2e8f0;
  --p-button-secondary-border-color: #94a3b8;
  --p-button-secondary-hover-border-color: #64748b;
  --p-button-secondary-active-border-color: #64748b;
  --p-button-secondary-color: #334155;
  --p-button-secondary-hover-color: #0f172a;
  --p-button-secondary-active-color: #0f172a;
  width: 5rem;
  height: 5rem;
  padding: 0;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.12);
}

.skip-btn :deep(.p-button-icon) {
  font-size: 1.6rem;
}

.play-btn {
  --p-button-icon-only-width: 7rem;
  width: 7rem;
  height: 7rem;
  padding: 0;
}

.play-btn :deep(.p-button-icon) {
  font-size: 2.5rem;
}

.meta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  text-align: center;
}

.title {
  font-size: 1.2rem;
  font-weight: 650;
}

.artist {
  color: #475569;
}

.audio {
  width: 100%;
}
</style>
