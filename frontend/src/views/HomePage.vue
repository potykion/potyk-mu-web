<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import Message from "primevue/message";
import { computed } from "vue";
import AudioVisualizer from "@/components/AudioVisualizer.vue";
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
    <div class="backdrop" aria-hidden="true">
      <Transition name="backdrop-fade">
        <img v-if="coverUrl" :key="coverUrl" :src="coverUrl" alt="" class="backdrop-image" />
      </Transition>
    </div>
    <AudioVisualizer />

    <Message v-if="error" severity="error" :closable="false" class="error">{{ error }}</Message>

    <section class="player">
      <div class="cover-row">
        <button
          type="button"
          class="skip-zone"
          aria-label="Предыдущий трек"
          :disabled="!canSkipPrevious"
          @click="onPrevious"
        >
          <i class="pi pi-chevron-left" aria-hidden="true"></i>
        </button>
        <div class="cover-wrap">
          <div class="cover" :class="{ 'cover-loading': loading }" @click="onCoverClick">
            <img v-if="coverUrl" :src="coverUrl" alt="Обложка трека" class="cover-image" />
            <i v-else class="pi pi-image cover-placeholder" aria-hidden="true"></i>
            <div class="cover-overlay">
              <Button
                :icon="playIcon"
                :loading="loading"
                :aria-label="playLabel"
                rounded
                class="cover-control cover-play"
                @click.stop="onToggle"
              />
            </div>
          </div>
        </div>
        <button
          type="button"
          class="skip-zone"
          aria-label="Следующий трек"
          :disabled="loading"
          @click="onNext"
        >
          <i class="pi pi-chevron-right" aria-hidden="true"></i>
        </button>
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
  padding: 1.5rem 0.5rem 6.8rem;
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
  background:
    radial-gradient(
      ellipse at 50% 42%,
      rgba(248, 250, 252, 0.42) 0%,
      rgba(248, 250, 252, 0.62) 52%,
      rgba(248, 250, 252, 0.78) 100%
    );
}

.backdrop-image {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.35);
  filter: blur(70px) saturate(1.28);
  opacity: 0.9;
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
  width: 100%;
}

.cover-row {
  display: grid;
  grid-template-columns: minmax(4.5rem, 1fr) auto minmax(4.5rem, 1fr);
  align-items: stretch;
  width: 100%;
}

.cover-wrap {
  align-self: center;
  width: min(36rem, 64vh, calc(100vw - 10rem));
}

.skip-zone {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: min(36rem, 64vh);
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--player-text);
  cursor: pointer;
}

.skip-zone i {
  font-size: 3.4rem;
  opacity: 0.62;
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.skip-zone:hover:not(:disabled) i,
.skip-zone:focus-visible i {
  opacity: 1;
}

.skip-zone:hover:not(:disabled) .pi-chevron-left,
.skip-zone:focus-visible .pi-chevron-left {
  transform: translateX(-0.2rem);
}

.skip-zone:hover:not(:disabled) .pi-chevron-right,
.skip-zone:focus-visible .pi-chevron-right {
  transform: translateX(0.2rem);
}

.skip-zone:focus-visible {
  outline: 3px solid var(--player-accent, #3b82f6);
  outline-offset: -3px;
}

.skip-zone:disabled {
  cursor: default;
}

.skip-zone:disabled i {
  opacity: 0.28;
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
  font-size: 5rem;
  color: #94a3b8;
}

.cover-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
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

.cover-play {
  --p-button-icon-only-width: 5.6rem;
  --p-button-primary-background: var(--player-accent, #3b82f6);
  --p-button-primary-hover-background: var(--player-accent-hover, #2563eb);
  --p-button-primary-active-background: var(--player-accent-active, #1d4ed8);
  --p-button-primary-border-color: var(--player-accent, #3b82f6);
  --p-button-primary-hover-border-color: var(--player-accent-hover, #2563eb);
  --p-button-primary-active-border-color: var(--player-accent-active, #1d4ed8);
  --p-button-primary-color: var(--player-on-accent, #ffffff);
  --p-button-primary-hover-color: var(--player-on-accent, #ffffff);
  --p-button-primary-active-color: var(--player-on-accent, #ffffff);
  width: 5.6rem;
  height: 5.6rem;
  box-shadow: 0 6px 20px var(--player-accent-border, rgba(15, 23, 42, 0.28));
}

.cover-play :deep(.p-button-icon) {
  font-size: 2rem;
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
  gap: 0.2rem;
  width: min(36rem, 100%);
  padding: 0;
  background: transparent;
  text-align: center;
}

.title {
  color: var(--player-text);
  font-size: 1.12rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  text-shadow: 0 1px 10px rgba(248, 250, 252, 0.85);
}

.artist {
  color: var(--player-text-muted);
  font-size: 0.95rem;
  font-weight: 550;
  text-shadow: 0 1px 10px rgba(248, 250, 252, 0.85);
}

@media (max-width: 1024px) {
  .page {
    padding-bottom: 6.8rem;
  }
}

@media (max-width: 520px) {
  .page {
    padding-bottom: 9.2rem;
  }

  .cover-row {
    grid-template-columns: minmax(3.2rem, 1fr) auto minmax(3.2rem, 1fr);
  }

  .cover-wrap {
    width: min(36rem, 58vh, calc(100vw - 7.2rem));
  }

  .skip-zone {
    min-height: min(36rem, 58vh);
  }

  .skip-zone i {
    font-size: 2.2rem;
  }

  .cover-play {
    --p-button-icon-only-width: 4.2rem;
    width: 4.2rem;
    height: 4.2rem;
  }

  .cover-play :deep(.p-button-icon) {
    font-size: 1.5rem;
  }
}
</style>
