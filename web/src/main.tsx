import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { registerBuiltinUiPlugins } from "./plugins/register";
import { AppShell } from "./shell/AppShell";

registerBuiltinUiPlugins();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppShell />
  </React.StrictMode>
);
