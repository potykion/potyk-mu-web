import { defineStore } from "pinia";
import { computed, ref } from "vue";
import type { Track } from "@/api";
import { deleteTrack, randomTrack } from "@/api";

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
  const coverUrl = ref<string | null>(null);
  const loading = ref(false);
  const deleting = ref(false);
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

  function revokeCoverUrl(): void {
    if (coverUrl.value) {
      URL.revokeObjectURL(coverUrl.value);
      coverUrl.value = null;
    }
  }

  function applyTrack(nextTrack: Track, blob: Blob, coverBlob: Blob | null): void {
    revokeAudioUrl();
    revokeCoverUrl();
    track.value = nextTrack;
    audioUrl.value = URL.createObjectURL(blob);
    coverUrl.value = coverBlob ? URL.createObjectURL(coverBlob) : null;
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

  async function fetchTrackCover(trackId: string): Promise<Blob | null> {
    const token = readToken();
    if (!token) {
      return null;
    }
    try {
      const response = await fetch(`/api/player/tracks/${encodeURIComponent(trackId)}/cover`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        return null;
      }
      return await response.blob();
    } catch {
      return null;
    }
  }

  async function loadKnownTrack(nextTrack: Track): Promise<boolean> {
    loading.value = true;
    error.value = null;
    try {
      const [blob, coverBlob] = await Promise.all([
        fetchTrackAudio(nextTrack.id),
        fetchTrackCover(nextTrack.id),
      ]);
      if (!blob) {
        return false;
      }
      applyTrack(nextTrack, blob, coverBlob);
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
      const [blob, coverBlob] = await Promise.all([
        fetchTrackAudio(data.id),
        fetchTrackCover(data.id),
      ]);
      if (!blob) {
        return false;
      }
      applyTrack(data, blob, coverBlob);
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
    revokeCoverUrl();
    track.value = null;
    error.value = null;
    queue.value = [];
    queueIndex.value = -1;
  }

  async function deleteCurrentTrack(): Promise<boolean> {
    const current = track.value;
    if (!current || deleting.value) {
      return false;
    }
    deleting.value = true;
    error.value = null;
    try {
      const { error: requestError } = await deleteTrack({
        path: { track_id: current.id },
      });
      if (requestError) {
        error.value = detailFromError(requestError, "Не удалось удалить трек");
        return false;
      }
      reset();
      await loadRandomTrack();
      return true;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Неизвестная ошибка";
      return false;
    } finally {
      deleting.value = false;
    }
  }

  return {
    track,
    audioUrl,
    coverUrl,
    loading,
    deleting,
    error,
    canGoPrevious,
    loadRandomTrack,
    playPrevious,
    playNext,
    deleteCurrentTrack,
    reset,
  };
});
