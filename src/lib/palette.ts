export const PALETTE_EVENT = "sd:palette";

export const openPalette = () => window.dispatchEvent(new Event(PALETTE_EVENT));

export const shortcutHint =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)
    ? "⌘K"
    : "Ctrl K";