import { defineStore } from "pinia";
import { ref } from "vue";
import { getSettings, updateSettings } from "@/api";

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

export const useSettingsStore = defineStore("settings", () => {
  const musicDir = ref("");
  const loading = ref(false);
  const saving = ref(false);
  const error = ref<string | null>(null);
  const saveError = ref<string | null>(null);
  const saved = ref(false);

  async function fetchSettings(): Promise<void> {
    loading.value = true;
    error.value = null;
    saved.value = false;
    try {
      const { data, error: requestError } = await getSettings();
      if (requestError || !data) {
        error.value = detailFromError(requestError, "Не удалось загрузить настройки");
        return;
      }
      musicDir.value = data.music_dir;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Неизвестная ошибка";
    } finally {
      loading.value = false;
    }
  }

  async function saveMusicDir(nextDir: string): Promise<boolean> {
    saving.value = true;
    saveError.value = null;
    saved.value = false;
    try {
      const { data, error: requestError } = await updateSettings({
        body: { music_dir: nextDir.trim() },
      });
      if (requestError || !data) {
        saveError.value = detailFromError(requestError, "Не удалось сохранить путь");
        return false;
      }
      musicDir.value = data.music_dir;
      saved.value = true;
      return true;
    } catch (err) {
      saveError.value = err instanceof Error ? err.message : "Неизвестная ошибка";
      return false;
    } finally {
      saving.value = false;
    }
  }

  return {
    musicDir,
    loading,
    saving,
    error,
    saveError,
    saved,
    fetchSettings,
    saveMusicDir,
  };
});
