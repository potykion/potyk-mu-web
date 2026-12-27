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
const { playLabel, playIcon, artistLabel } = playback;

const canSkipPrevious = computed(() => Boolean(track.value) && !loading.value);

async function onToggle(): Promise<void> {
  await playback.toggle();
}

function onCoverClick(): void {
  if (loading.value) {
    return;
  }
  void onToggle();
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
      <div class="cover-wrap">
        <div class="cover" :class="{ 'cover-loading': loading }" @click="onCoverClick">
          <img v-if="coverUrl" :src="coverUrl" alt="Обложка трека" class="cover-image" />
          <i v-else class="pi pi-image cover-placeholder" aria-hidden="true"></i>
          <div class="cover-overlay">
            <Button
              icon="pi pi-step-backward"
              severity="secondary"
              rounded
              aria-label="Предыдущий трек"
              class="cover-control cover-skip"
              :disabled="!canSkipPrevious"
              @click.stop="onPrevious"
            />
            <Button
              :icon="playIcon"
              :loading="loading"
              :aria-label="playLabel"
              rounded
              class="cover-control cover-play"
              @click.stop="onToggle"
            />
            <Button
              icon="pi pi-step-forward"
              severity="secondary"
              rounded
              aria-label="Следующий трек"
              class="cover-control cover-skip"
              :disabled="loading"
              @click.stop="onNext"
            />
          </div>
        </div>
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

.cover-wrap {
  width: min(30rem, 58vh, 100%);
}

.cover {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 1.25rem;
  background: #e2e8f0;
  box-shadow: 0 14px 40px rgba(15, 23, 42, 0.22);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.cover-loading {
  cursor: default;
}

.cover-wrap:hover .cover {
  transform: scale(1.02);
  box-shadow: 0 18px 48px rgba(15, 23, 42, 0.28);
}

.cover:focus-within {
  outline: 3px solid var(--player-accent, #3b82f6);
  outline-offset: 3px;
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
  gap: 1rem;
  background: rgba(15, 23, 42, 0.35);
  backdrop-filter: blur(2px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease;
}

.cover-wrap:hover .cover-overlay,
.cover-wrap:focus-within .cover-overlay {
  opacity: 1;
  pointer-events: auto;
}

.cover-control {
  flex: 0 0 auto;
  padding: 0;
}

.cover-skip {
  --p-button-icon-only-width: 3.5rem;
  --p-button-secondary-background: rgba(255, 255, 255, 0.18);
  --p-button-secondary-hover-background: rgba(255, 255, 255, 0.3);
  --p-button-secondary-active-background: rgba(255, 255, 255, 0.4);
  --p-button-secondary-border-color: transparent;
  --p-button-secondary-hover-border-color: transparent;
  --p-button-secondary-active-border-color: transparent;
  --p-button-secondary-color: #ffffff;
  --p-button-secondary-hover-color: #ffffff;
  --p-button-secondary-active-color: #ffffff;
  width: 3.5rem;
  height: 3.5rem;
  box-shadow: none;
  backdrop-filter: blur(8px);
}

.cover-skip :deep(.p-button-icon) {
  font-size: 1.4rem;
}

.cover-play {
  --p-button-icon-only-width: 4.5rem;
  --p-button-primary-background: var(--player-accent, #3b82f6);
  --p-button-primary-hover-background: var(--player-accent-hover, #2563eb);
  --p-button-primary-active-background: var(--player-accent-active, #1d4ed8);
  --p-button-primary-border-color: var(--player-accent, #3b82f6);
  --p-button-primary-hover-border-color: var(--player-accent-hover, #2563eb);
  --p-button-primary-active-border-color: var(--player-accent-active, #1d4ed8);
  --p-button-primary-color: var(--player-on-accent, #ffffff);
  --p-button-primary-hover-color: var(--player-on-accent, #ffffff);
  --p-button-primary-active-color: var(--player-on-accent, #ffffff);
  width: 4.5rem;
  height: 4.5rem;
  box-shadow: 0 6px 20px var(--player-accent-border, rgba(15, 23, 42, 0.28));
}

.cover-play :deep(.p-button-icon) {
  font-size: 1.6rem;
}

@media (hover: none) {
  .cover-overlay {
    opacity: 1;
    pointer-events: auto;
    background: rgba(15, 23, 42, 0.18);
  }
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
  .cover-overlay {
    gap: 0.65rem;
  }

  .cover-skip {
    --p-button-icon-only-width: 2.8rem;
    width: 2.8rem;
    height: 2.8rem;
  }

  .cover-play {
    --p-button-icon-only-width: 3.6rem;
    width: 3.6rem;
    height: 3.6rem;
  }

  .cover-play :deep(.p-button-icon) {
    font-size: 1.3rem;
  }
}
</style>
