import { defineStore } from "pinia";
import { ref } from "vue";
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

  function revokeAudioUrl(): void {
    if (audioUrl.value) {
      URL.revokeObjectURL(audioUrl.value);
      audioUrl.value = null;
    }
  }

  async function loadRandomTrack(): Promise<boolean> {
    loading.value = true;
    error.value = null;
    try {
      const { data, error: requestError } = await randomTrack();
      if (requestError || !data) {
        error.value = detailFromError(requestError, "Не удалось выбрать трек");
        return false;
      }
      const token = readToken();
      if (!token) {
        error.value = "Требуется авторизация";
        return false;
      }
      const response = await fetch(`/api/player/tracks/${encodeURIComponent(data.id)}/audio`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        error.value = "Не удалось загрузить аудио";
        return false;
      }
      const blob = await response.blob();
      revokeAudioUrl();
      track.value = data;
      audioUrl.value = URL.createObjectURL(blob);
      return true;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Неизвестная ошибка";
      return false;
    } finally {
      loading.value = false;
    }
  }

  function reset(): void {
    revokeAudioUrl();
    track.value = null;
    error.value = null;
  }

  return {
    track,
    audioUrl,
    loading,
    error,
    loadRandomTrack,
    reset,
  };
});
