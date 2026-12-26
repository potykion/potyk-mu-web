import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ensureNotificationPermission,
  showTrackNotification,
  trackNotificationContent,
} from "./playerNotification";

describe("trackNotificationContent", () => {
  it("uses title and artist", () => {
    expect(trackNotificationContent({ title: "Song", artist: "Band" })).toEqual({
      title: "Song",
      body: "Band",
    });
  });

  it("falls back when title or artist is empty", () => {
    expect(trackNotificationContent({ title: "  ", artist: "  " })).toEqual({
      title: "Без названия",
      body: "Неизвестный исполнитель",
    });
  });
});

describe("showTrackNotification", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows a browser notification when permission is granted", async () => {
    const NotificationMock = vi.fn();
    Object.assign(NotificationMock, {
      permission: "granted",
      requestPermission: vi.fn(),
    });
    vi.stubGlobal("Notification", NotificationMock);

    await showTrackNotification({ title: "Song", artist: "Band" });

    expect(NotificationMock).toHaveBeenCalledWith("Song", {
      body: "Band",
      tag: "potyk-mu-now-playing",
    });
  });

  it("does not notify when permission is denied", async () => {
    const NotificationMock = vi.fn();
    Object.assign(NotificationMock, {
      permission: "denied",
      requestPermission: vi.fn(),
    });
    vi.stubGlobal("Notification", NotificationMock);

    expect(await ensureNotificationPermission()).toBe(false);
    await showTrackNotification({ title: "Song", artist: "Band" });
    expect(NotificationMock).not.toHaveBeenCalled();
  });
});
