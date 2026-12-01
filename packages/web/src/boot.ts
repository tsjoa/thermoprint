import { useEditorV2Store } from "./store/editor-store.ts";

/**
 * Apply the saved theme, light/dark mode and UI scale to the document.
 * index.html does this inline before first paint; the Home Assistant panel
 * has no index.html, so it calls this instead.
 */
export function applySavedAppearance(): void {
  const { theme, mode } = useEditorV2Store.getState();
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-mode", mode);
  root.classList.toggle("dark", mode === "dark");
}

/** One-time editor setup shared by the standalone app and the Home Assistant panel. */
export function bootEditor(): void {
  // Apply saved UI scale before first paint
  const scale = useEditorV2Store.getState().uiScale;
  if (scale !== 1) {
    document.documentElement.style.setProperty("--ui-scale", String(scale));
  }

  // Hydrate editor from saved library
  const lib = useEditorV2Store.getState().library;
  const cur = lib.labels.find((l) => l.id === lib.currentLabelId) ?? lib.labels[0];
  if (cur) {
    useEditorV2Store.setState({
      currentLabelId: cur.id,
      currentLabelName: cur.name,
      currentLabelDirty: false,
      elements: structuredClone(cur.elements),
      label: { ...cur.label },
    });
  }
}
