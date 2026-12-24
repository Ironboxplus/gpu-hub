/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional API origin when the UI is served separately from the backend (e.g. `http://10.0.0.11:8080`). */
  readonly VITE_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
