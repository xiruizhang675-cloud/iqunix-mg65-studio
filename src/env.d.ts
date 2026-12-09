/// <reference types="vite/client" />
import type { Mg65Api } from '../shared/types';

declare global {
  interface Window {
    mg65: Mg65Api;
  }
}

export {};
