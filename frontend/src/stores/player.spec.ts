import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePlayerStore } from "./player";

vi.mock("@/api", () => ({
  deleteTrack: vi.fn(),
  randomTrack: vi.fn(),
}));

import { deleteTrack, randomTrack } from "@/api";

const firstTrack = {
  id: "abc",
  title: "Song",
  artist: "Band",
  filename: "song.mp3",
  media_type: "audio/mpeg",
};

const secondTrack = {
  id: "def",
  title: "Next Song",
  artist: "Other",
  filename: "next.mp3",
  media_type: "audio/mpeg",
};

function mockRandomTrack(track: typeof firstTrack): void {
  vi.mocked(randomTrack).mockResolvedValueOnce({
    data: track,
    error: undefined,
    request: new Request("http://localhost/api/player/random"),
    response: new Response(),
  } as Awaited<ReturnType<typeof randomTrack>>);
}

describe("usePlayerStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.mocked(randomTrack).mockReset();
    vi.mocked(deleteTrack).mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 500 })),
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:track");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  });

  it("loads a random track and audio blob", async () => {
    localStorage.setItem("potyk_mu_auth_token", "tok");
    mockRandomTrack(firstTrack);
    vi.mocked(fetch).mockImplementation(
      async () =>
        new Response(new Blob(["audio"]), {
          status: 200,
          headers: { "Content-Type": "audio/mpeg" },
        }),
    );

    const store = usePlayerStore();
    const ok = await store.loadRandomTrack();

    expect(ok).toBe(true);
    expect(store.track?.title).toBe("Song");
    expect(store.track?.artist).toBe("Band");
    expect(store.audioUrl).toBe("blob:track");
    expect(store.coverUrl).toBe("blob:track");
    expect(store.error).toBeNull();
    expect(store.canGoPrevious).toBe(false);
  });

  it("loads track cover and clears it when next track has no cover", async () => {
    localStorage.setItem("potyk_mu_auth_token", "tok");
    mockRandomTrack(firstTrack);
    mockRandomTrack(secondTrack);
    let coverAvailable = true;
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/cover")) {
        return new Response(coverAvailable ? new Blob(["cover"]) : null, {
          status: coverAvailable ? 200 : 404,
        });
      }
      return new Response(new Blob(["audio"]), { status: 200 });
    });

    const store = usePlayerStore();
    expect(await store.loadRandomTrack()).toBe(true);
    expect(store.coverUrl).toBe("blob:track");

    coverAvailable = false;
    expect(await store.playNext()).toBe(true);
    expect(store.coverUrl).toBeNull();
  });

  it("stores error when random track fails", async () => {
    vi.mocked(randomTrack).mockResolvedValue({
      data: undefined,
      error: { detail: "В каталоге нет аудиофайлов" },
      request: new Request("http://localhost/api/player/random"),
      response: new Response(null, { status: 404 }),
    } as Awaited<ReturnType<typeof randomTrack>>);

    const store = usePlayerStore();
    const ok = await store.loadRandomTrack();

    expect(ok).toBe(false);
    expect(store.track).toBeNull();
    expect(store.error).toBe("В каталоге нет аудиофайлов");
  });

  it("goes to the next random track and back to the previous one", async () => {
    localStorage.setItem("potyk_mu_auth_token", "tok");
    mockRandomTrack(firstTrack);
    mockRandomTrack(secondTrack);
    vi.mocked(fetch).mockImplementation(
      async () =>
        new Response(new Blob(["audio"]), {
          status: 200,
          headers: { "Content-Type": "audio/mpeg" },
        }),
    );

    const store = usePlayerStore();
    expect(await store.loadRandomTrack()).toBe(true);
    expect(store.track?.id).toBe("abc");

    expect(await store.playNext()).toBe(true);
    expect(store.track?.id).toBe("def");
    expect(store.canGoPrevious).toBe(true);
    expect(randomTrack).toHaveBeenCalledTimes(2);

    expect(await store.playPrevious()).toBe(true);
    expect(store.track?.id).toBe("abc");
    expect(store.canGoPrevious).toBe(false);

    expect(await store.playNext()).toBe(true);
    expect(store.track?.id).toBe("def");
    expect(randomTrack).toHaveBeenCalledTimes(2);
  });

  it("deletes the current track and loads another one", async () => {
    localStorage.setItem("potyk_mu_auth_token", "tok");
    mockRandomTrack(firstTrack);
    mockRandomTrack(secondTrack);
    vi.mocked(deleteTrack).mockResolvedValueOnce({
      data: undefined,
      error: undefined,
      request: new Request("http://localhost/api/player/tracks/abc", { method: "DELETE" }),
      response: new Response(null, { status: 204 }),
    } as Awaited<ReturnType<typeof deleteTrack>>);
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).endsWith("/cover")) {
        return new Response(null, { status: 404 });
      }
      return new Response(new Blob(["audio"]), { status: 200 });
    });

    const store = usePlayerStore();
    expect(await store.loadRandomTrack()).toBe(true);
    expect(store.track?.id).toBe("abc");

    expect(await store.deleteCurrentTrack()).toBe(true);
    expect(deleteTrack).toHaveBeenCalledWith({ path: { track_id: "abc" } });
    expect(store.track?.id).toBe("def");
    expect(store.error).toBeNull();
  });

  it("keeps the current track when deletion fails", async () => {
    localStorage.setItem("potyk_mu_auth_token", "tok");
    mockRandomTrack(firstTrack);
    vi.mocked(deleteTrack).mockResolvedValueOnce({
      data: undefined,
      error: { detail: "Не удалось удалить трек" },
      request: new Request("http://localhost/api/player/tracks/abc", { method: "DELETE" }),
      response: new Response(null, { status: 500 }),
    } as Awaited<ReturnType<typeof deleteTrack>>);
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).endsWith("/cover")) {
        return new Response(null, { status: 404 });
      }
      return new Response(new Blob(["audio"]), { status: 200 });
    });

    const store = usePlayerStore();
    expect(await store.loadRandomTrack()).toBe(true);

    expect(await store.deleteCurrentTrack()).toBe(false);
    expect(store.track?.id).toBe("abc");
    expect(store.error).toBe("Не удалось удалить трек");
  });
});
