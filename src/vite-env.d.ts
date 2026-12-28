/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** Base URL of the ntfy server that carries sync. Defaults to https://ntfy.sh */
  readonly VITE_LARDER_RELAY?: string
}
