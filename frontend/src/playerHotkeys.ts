export type PlayerHotkeyAction = "previous" | "next" | "playPause";

const PREVIOUS_KEYS = new Set(["F7", "MediaTrackPrevious", "MediaPreviousTrack"]);
const NEXT_KEYS = new Set(["F9", "MediaTrackNext", "MediaNextTrack"]);
const PLAY_PAUSE_KEYS = new Set(["F8", "MediaPlayPause"]);

const MEDIA_PREVIOUS_KEYCODE = 177;
const MEDIA_NEXT_KEYCODE = 176;
const MEDIA_PLAY_PAUSE_KEYCODE = 179;

export type PlayerHotkeyEvent = Pick<
  KeyboardEvent,
  "key" | "code" | "repeat" | "altKey" | "ctrlKey" | "metaKey"
> & {
  keyCode?: number;
};

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function playerHotkeyActionFromKeyboardEvent(
  event: PlayerHotkeyEvent,
): PlayerHotkeyAction | null {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) {
    return null;
  }
  if (
    PREVIOUS_KEYS.has(event.key) ||
    PREVIOUS_KEYS.has(event.code) ||
    event.keyCode === MEDIA_PREVIOUS_KEYCODE
  ) {
    return "previous";
  }
  if (
    NEXT_KEYS.has(event.key) ||
    NEXT_KEYS.has(event.code) ||
    event.keyCode === MEDIA_NEXT_KEYCODE
  ) {
    return "next";
  }
  if (
    PLAY_PAUSE_KEYS.has(event.key) ||
    PLAY_PAUSE_KEYS.has(event.code) ||
    event.keyCode === MEDIA_PLAY_PAUSE_KEYCODE
  ) {
    return "playPause";
  }
  return null;
}
