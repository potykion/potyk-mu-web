<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import Message from "primevue/message";
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { usePlayerStore } from "@/stores/player";

const player = usePlayerStore();
const { track, audioUrl, loading, error, canGoPrevious } = storeToRefs(player);

const audioRef = ref<HTMLAudioElement | null>(null);
const playing = ref(false);

const playLabel = computed(() => (playing.value ? "Пауза" : "Играть"));
const playIcon = computed(() => (playing.value ? "pi pi-pause" : "pi pi-play"));
const artistLabel = computed(() => track.value?.artist?.trim() || "Неизвестный исполнитель");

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

async function onToggle(): Promise<void> {
  const audio = audioRef.value;
  if (playing.value && audio) {
    audio.pause();
    return;
  }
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

async function onPrevious(): Promise<void> {
  await player.playPrevious();
}

async function onNext(): Promise<void> {
  await player.playNext();
}

function onPlay(): void {
  playing.value = true;
}

function onPause(): void {
  playing.value = false;
}

onBeforeUnmount(() => {
  audioRef.value?.pause();
  player.reset();
});
</script>

<template>
  <main class="page">
    <Message v-if="error" severity="error" :closable="false" class="error">{{ error }}</Message>

    <section class="player">
      <div class="controls">
        <Button
          icon="pi pi-step-backward"
          severity="secondary"
          rounded
          aria-label="Предыдущий трек"
          class="skip-btn"
          :disabled="!canGoPrevious || loading"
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

.controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.25rem;
}

.skip-btn {
  --p-button-icon-only-width: 3.25rem;
  --p-button-secondary-background: #ffffff;
  --p-button-secondary-hover-background: #f8fafc;
  --p-button-secondary-active-background: #e2e8f0;
  --p-button-secondary-border-color: #94a3b8;
  --p-button-secondary-hover-border-color: #64748b;
  --p-button-secondary-active-border-color: #64748b;
  --p-button-secondary-color: #334155;
  --p-button-secondary-hover-color: #0f172a;
  --p-button-secondary-active-color: #0f172a;
  width: 3.25rem;
  height: 3.25rem;
  padding: 0;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.12);
}

.skip-btn :deep(.p-button-icon) {
  font-size: 1.15rem;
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
