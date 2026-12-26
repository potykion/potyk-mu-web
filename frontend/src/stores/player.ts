import { defineStore } from "pinia";
import { computed, ref } from "vue";
import type { Track } from "@/api";
import { randomTrack } from "@/api";

const TOKEN_KEY = "potyk_mu_auth_token";

function detailFromError(requestError: unknown, fallback: string): string {
  if (
    requestError &&
    typeof requestError === "object" &&
    "detail" in requestError &&
    typeof requestError.detail === "string"
  ) {
    return requestError.detail;
  }
  return fallback;
}

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export const usePlayerStore = defineStore("player", () => {
  const track = ref<Track | null>(null);
  const audioUrl = ref<string | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const queue = ref<Track[]>([]);
  const queueIndex = ref(-1);

  const canGoPrevious = computed(() => queueIndex.value > 0);

  function revokeAudioUrl(): void {
    if (audioUrl.value) {
      URL.revokeObjectURL(audioUrl.value);
      audioUrl.value = null;
    }
  }

  function applyTrack(nextTrack: Track, blob: Blob): void {
    revokeAudioUrl();
    track.value = nextTrack;
    audioUrl.value = URL.createObjectURL(blob);
  }

  async function fetchTrackAudio(trackId: string): Promise<Blob | null> {
    const token = readToken();
    if (!token) {
      error.value = "Требуется авторизация";
      return null;
    }
    const response = await fetch(`/api/player/tracks/${encodeURIComponent(trackId)}/audio`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      error.value = "Не удалось загрузить аудио";
      return null;
    }
    return response.blob();
  }

  async function loadKnownTrack(nextTrack: Track): Promise<boolean> {
    loading.value = true;
    error.value = null;
    try {
      const blob = await fetchTrackAudio(nextTrack.id);
      if (!blob) {
        return false;
      }
      applyTrack(nextTrack, blob);
      return true;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Неизвестная ошибка";
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function loadRandomTrack(): Promise<boolean> {
    if (loading.value) {
      return false;
    }
    loading.value = true;
    error.value = null;
    try {
      const { data, error: requestError } = await randomTrack();
      if (requestError || !data) {
        error.value = detailFromError(requestError, "Не удалось выбрать трек");
        return false;
      }
      const blob = await fetchTrackAudio(data.id);
      if (!blob) {
        return false;
      }
      applyTrack(data, blob);
      if (queueIndex.value >= 0 && queueIndex.value < queue.value.length - 1) {
        queue.value = queue.value.slice(0, queueIndex.value + 1);
      }
      queue.value.push(data);
      queueIndex.value = queue.value.length - 1;
      return true;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Неизвестная ошибка";
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function playPrevious(): Promise<boolean> {
    if (loading.value || queueIndex.value <= 0) {
      return false;
    }
    const previous = queue.value[queueIndex.value - 1];
    if (!previous) {
      return false;
    }
    const ok = await loadKnownTrack(previous);
    if (ok) {
      queueIndex.value -= 1;
    }
    return ok;
  }

  async function playNext(): Promise<boolean> {
    if (loading.value) {
      return false;
    }
    if (queueIndex.value >= 0 && queueIndex.value < queue.value.length - 1) {
      const next = queue.value[queueIndex.value + 1];
      if (!next) {
        return false;
      }
      const ok = await loadKnownTrack(next);
      if (ok) {
        queueIndex.value += 1;
      }
      return ok;
    }
    return loadRandomTrack();
  }

  function reset(): void {
    revokeAudioUrl();
    track.value = null;
    error.value = null;
    queue.value = [];
    queueIndex.value = -1;
  }

  return {
    track,
    audioUrl,
    loading,
    error,
    canGoPrevious,
    loadRandomTrack,
    playPrevious,
    playNext,
    reset,
  };
});
