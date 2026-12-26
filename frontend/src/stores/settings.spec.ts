import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSettingsStore } from "./settings";

vi.mock("@/api", () => ({
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
}));

import { getSettings, updateSettings } from "@/api";

describe("useSettingsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(getSettings).mockReset();
    vi.mocked(updateSettings).mockReset();
  });

  it("loads music dir", async () => {
    vi.mocked(getSettings).mockResolvedValue({
      data: { music_dir: "E:\\Users\\GANSOR\\Music" },
      error: undefined,
      request: new Request("http://localhost/api/settings"),
      response: new Response(),
    } as Awaited<ReturnType<typeof getSettings>>);

    const store = useSettingsStore();
    await store.fetchSettings();

    expect(store.musicDir).toBe("E:\\Users\\GANSOR\\Music");
    expect(store.error).toBeNull();
  });

  it("stores save error from API", async () => {
    vi.mocked(updateSettings).mockResolvedValue({
      data: undefined,
      error: { detail: "Каталог не найден" },
      request: new Request("http://localhost/api/settings"),
      response: new Response(null, { status: 400 }),
    } as Awaited<ReturnType<typeof updateSettings>>);

    const store = useSettingsStore();
    const ok = await store.saveMusicDir("E:\\missing");

    expect(ok).toBe(false);
    expect(store.saveError).toBe("Каталог не найден");
  });
});
