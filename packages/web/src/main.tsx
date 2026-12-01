import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
// @ts-expect-error — fontsource variable font CSS import
import "@fontsource-variable/jetbrains-mono";
import "./index.css";
import { App } from "./App.tsx";
import { bootEditor } from "./boot.ts";

bootEditor();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
