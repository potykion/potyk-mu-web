import { describe, expect, it } from "vitest";
import { playerHotkeyActionFromKeyboardEvent } from "./playerHotkeys";

function hotkey(partial: Partial<Parameters<typeof playerHotkeyActionFromKeyboardEvent>[0]>) {
  return playerHotkeyActionFromKeyboardEvent({
    key: "",
    code: "",
    repeat: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    ...partial,
  });
}

describe("playerHotkeyActionFromKeyboardEvent", () => {
  it("maps F7 and F9 to previous and next", () => {
    expect(hotkey({ key: "F7", code: "F7" })).toBe("previous");
    expect(hotkey({ key: "F9", code: "F9" })).toBe("next");
  });

  it("maps F8 and media play/pause", () => {
    expect(hotkey({ key: "F8", code: "F8" })).toBe("playPause");
    expect(hotkey({ key: "MediaPlayPause", code: "MediaPlayPause" })).toBe("playPause");
    expect(hotkey({ key: "Unidentified", code: "", keyCode: 179 })).toBe("playPause");
  });

  it("maps standard media track keys", () => {
    expect(hotkey({ key: "MediaTrackPrevious", code: "MediaTrackPrevious" })).toBe("previous");
    expect(hotkey({ key: "MediaTrackNext", code: "MediaTrackNext" })).toBe("next");
    expect(hotkey({ key: "Unidentified", code: "", keyCode: 177 })).toBe("previous");
    expect(hotkey({ key: "Unidentified", code: "", keyCode: 176 })).toBe("next");
  });

  it("ignores repeats and modified keys", () => {
    expect(hotkey({ key: "F7", code: "F7", repeat: true })).toBeNull();
    expect(hotkey({ key: "F9", code: "F9", ctrlKey: true })).toBeNull();
    expect(hotkey({ key: "F8", code: "F8", repeat: true })).toBeNull();
    expect(hotkey({ key: "Escape", code: "Escape" })).toBeNull();
  });
});
