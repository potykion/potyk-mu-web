<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import Message from "primevue/message";
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";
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
    <h1>Potyk Mu</h1>
    <p class="lead">Случайный трек из локальной библиотеки.</p>

    <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

    <section class="player">
      <div class="controls">
        <Button
          label="Пред. трек"
          icon="pi pi-step-backward"
          severity="secondary"
          :disabled="!canGoPrevious || loading"
          @click="onPrevious"
        />
        <Button
          :label="playLabel"
          :icon="playIcon"
          :loading="loading"
          rounded
          class="play-btn"
          @click="onToggle"
        />
        <Button
          label="След. трек"
          icon="pi pi-step-forward"
          icon-pos="right"
          severity="secondary"
          :disabled="loading"
          @click="onNext"
        />
      </div>

      <div v-if="track" class="meta">
        <div class="title">{{ track.title }}</div>
        <div class="artist">{{ artistLabel }}</div>
      </div>
      <p v-else class="muted">Нажми «Играть», чтобы запустить случайный трек.</p>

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

    <div class="actions">
      <RouterLink :to="{ name: 'settings' }">
        <Button label="Настройки" icon="pi pi-cog" severity="secondary" text />
      </RouterLink>
    </div>
  </main>
</template>

<style scoped>
.page {
  max-width: 48rem;
  margin: 0 auto;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

h1 {
  margin: 0;
  font-size: 1.6rem;
}

.lead {
  margin: 0;
  color: #475569;
}

.player {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid #e2e8f0;
  background: rgba(255, 255, 255, 0.92);
}

.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.play-btn {
  min-width: 8.5rem;
}

.meta {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.title {
  font-size: 1.2rem;
  font-weight: 650;
}

.artist {
  color: #475569;
}

.muted {
  margin: 0;
  color: #64748b;
}

.audio {
  width: 100%;
}

.actions {
  display: flex;
  gap: 0.75rem;
}
</style>
