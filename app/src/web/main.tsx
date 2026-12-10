import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Root } from "./shell/Root.tsx";
import "./tailwind.css";
import "./shell.css";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
}
