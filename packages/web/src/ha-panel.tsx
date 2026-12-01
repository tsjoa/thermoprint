/**
 * Home Assistant panel entry point.
 *
 * Built by `bun run build:ha` into dist-ha/thermoprint-panel.js and loaded by
 * Home Assistant's `panel_custom` with `embed_iframe: true`. Home Assistant
 * creates a <thermoprint-panel> element inside an iframe and keeps its `hass`
 * and `narrow` properties up to date. Printing goes through the ESPHome BLE
 * printer gateway's services, the same ones the Lovelace card uses.
 */
import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import "./ha-panel-fonts.css";
import "./index.css";
import type { HassLike } from "@thermoprint/core/ha-gateway";
import { App } from "./App.tsx";
import { applySavedAppearance, bootEditor } from "./boot.ts";
import { useHaStore } from "./store/ha-store.ts";
import { usePrinterStore } from "./store/printer-store.ts";

const ELEMENT_NAME = "thermoprint-panel";
/** Emitted next to this script by the library build (see vite.config.ts). */
const STYLESHEET = "thermoprint-panel.css";
/** Label fonts; the standalone app links the same URL from index.html. */
const LABEL_FONTS =
  "https://fonts.googleapis.com/css2?family=Saira:wght@300;400;500;600;700&family=Roboto:wght@300;400;500;700&family=JetBrains+Mono:wght@400;500;700&display=swap";

function addStylesheet(href: string): void {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

function ensureStylesheets(): void {
  addStylesheet(new URL(STYLESHEET, import.meta.url).href);
  addStylesheet(LABEL_FONTS);
}

class ThermoprintPanel extends HTMLElement {
  private reactRoot: Root | null = null;

  set hass(hass: HassLike) {
    useHaStore.setState({ hass });
  }

  set narrow(narrow: boolean) {
    useHaStore.setState({ narrow: Boolean(narrow) });
  }

  // Home Assistant also sets these; the editor doesn't need them.
  set panel(_panel: unknown) {}
  set route(_route: unknown) {}

  connectedCallback(): void {
    if (this.reactRoot) return;

    ensureStylesheets();
    applySavedAppearance();
    bootEditor();

    // Inside Home Assistant the printer is reached through the BLE gateway
    if (!usePrinterStore.getState().isConnected) {
      usePrinterStore.getState().setConnectionMode("gateway");
    }
    useHaStore.setState({ toggleMenu: () => this.toggleHaMenu() });

    this.style.display = "block";
    this.style.height = "100%";
    const mount = document.createElement("div");
    mount.style.height = "100%";
    this.appendChild(mount);
    this.reactRoot = createRoot(mount);
    this.reactRoot.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  }

  disconnectedCallback(): void {
    this.reactRoot?.unmount();
    this.reactRoot = null;
    this.replaceChildren();
  }

  /** Open Home Assistant's sidebar (needed on narrow screens, where it is hidden). */
  private toggleHaMenu(): void {
    const event = new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true, detail: {} });
    // With embed_iframe, the panel host element in the parent window is exposed as `customPanel`
    let parentPanel: EventTarget | undefined;
    try {
      parentPanel = (window.parent as Window & { customPanel?: EventTarget }).customPanel;
    } catch {
      // cross-origin parent: fall back to dispatching on this element
    }
    (parentPanel ?? this).dispatchEvent(event);
  }
}

if (!customElements.get(ELEMENT_NAME)) {
  customElements.define(ELEMENT_NAME, ThermoprintPanel);
}
