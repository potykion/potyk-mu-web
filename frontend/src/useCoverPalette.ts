import { storeToRefs } from "pinia";
import { type CSSProperties, computed, ref, watch } from "vue";
import { type CoverPalette, DEFAULT_COVER_PALETTE, extractCoverPalette } from "@/coverPalette";
import { usePlayerStore } from "@/stores/player";

export function useCoverPalette() {
  const player = usePlayerStore();
  const { coverUrl } = storeToRefs(player);
  const palette = ref<CoverPalette | null>(null);
  let requestId = 0;

  watch(
    coverUrl,
    async (url) => {
      const id = ++requestId;
      if (!url) {
        palette.value = null;
        return;
      }
      const next = await extractCoverPalette(url);
      if (id === requestId) {
        palette.value = next;
      }
    },
    { immediate: true },
  );

  const accentStyle = computed<CSSProperties>(() => {
    const current = palette.value ?? DEFAULT_COVER_PALETTE;
    return {
      "--player-accent": current.accent,
      "--player-accent-hover": current.accentHover,
      "--player-accent-active": current.accentActive,
      "--player-on-accent": current.onAccent,
      "--player-accent-ink": current.accentInk,
      "--player-accent-ink-hover": current.accentInkHover,
      "--player-accent-soft": current.accentSoft,
      "--player-accent-border": current.accentBorder,
    } as CSSProperties;
  });

  return { palette, accentStyle };
}
