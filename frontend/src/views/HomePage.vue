<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import Message from "primevue/message";
import { computed } from "vue";
import { usePlayerPlayback } from "@/playerPlayback";
import { usePlayerStore } from "@/stores/player";
import { useCoverPalette } from "@/useCoverPalette";

const player = usePlayerStore();
const { track, coverUrl, loading, error } = storeToRefs(player);
const { accentStyle } = useCoverPalette();

const playback = usePlayerPlayback();
const { playLabel, artistLabel } = playback;

const canSkipPrevious = computed(() => Boolean(track.value) && !loading.value);

async function onToggle(): Promise<void> {
  await playback.toggle();
}

async function onPrevious(): Promise<void> {
  await playback.previous();
}

async function onNext(): Promise<void> {
  await playback.next();
}
</script>

<template>
  <main class="page" :style="accentStyle">
    <Transition name="backdrop-fade">
      <div v-if="coverUrl" :key="coverUrl" class="backdrop" aria-hidden="true">
        <img :src="coverUrl" alt="" class="backdrop-image" />
      </div>
    </Transition>

    <Message v-if="error" severity="error" :closable="false" class="error">{{ error }}</Message>

    <section class="player">
      <div class="cover-row">
        <Button
          icon="pi pi-step-backward"
          severity="secondary"
          rounded
          aria-label="Предыдущий трек"
          class="main-skip-btn"
          :disabled="!canSkipPrevious"
          @click="onPrevious"
        />
        <button
          type="button"
          class="cover"
          :aria-label="playLabel"
          :disabled="loading"
          @click="onToggle"
        >
          <img v-if="coverUrl" :src="coverUrl" alt="Обложка трека" class="cover-image" />
          <i v-else class="pi pi-image cover-placeholder" aria-hidden="true"></i>
        </button>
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

      <div v-if="track" class="meta">
        <div class="title">{{ track.title }}</div>
        <div class="artist">{{ artistLabel }}</div>
      </div>
    </section>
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
  width: min(46rem, 100%);
}

.cover-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
  width: 100%;
}

.cover {
  position: relative;
  flex: 0 1 auto;
  width: min(30rem, 58vh, calc(100% - 14rem));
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
  outline: 3px solid var(--player-accent, #3b82f6);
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

.main-skip-btn {
  --p-button-icon-only-width: 5.5rem;
  --p-button-secondary-background: transparent;
  --p-button-secondary-hover-background: var(--player-accent-soft, rgba(15, 23, 42, 0.06));
  --p-button-secondary-active-background: var(--player-accent-soft, rgba(15, 23, 42, 0.12));
  --p-button-secondary-border-color: transparent;
  --p-button-secondary-hover-border-color: transparent;
  --p-button-secondary-active-border-color: transparent;
  --p-button-secondary-color: var(--player-accent, #334155);
  --p-button-secondary-hover-color: var(--player-accent-hover, #0f172a);
  --p-button-secondary-active-color: var(--player-accent-active, #0f172a);
  flex: 0 0 auto;
  width: 5.5rem;
  height: 5.5rem;
  padding: 0;
  box-shadow: none;
}

.main-skip-btn :deep(.p-button-icon) {
  font-size: 2rem;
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

@media (max-width: 520px) {
  .cover-row {
    gap: 0.75rem;
  }

  .cover {
    width: min(30rem, 58vh, calc(100% - 9rem));
  }

  .main-skip-btn {
    --p-button-icon-only-width: 3.5rem;
    width: 3.5rem;
    height: 3.5rem;
  }

  .main-skip-btn :deep(.p-button-icon) {
    font-size: 1.4rem;
  }
}
</style>
