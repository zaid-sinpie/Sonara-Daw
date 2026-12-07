/// <reference types="vite/client" />
import type { SonoraAPI } from '../electron/preload/index';

declare global {
  interface Window {
    sonoraAPI?: SonoraAPI;
  }
}
