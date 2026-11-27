import { EventEmitter } from "node:events";

export interface ChangeEvent { version: number; kind: string; incidentId?: string; priority?: string }
const g = globalThis as unknown as { __resqBus?: EventEmitter };
export const bus = (g.__resqBus ??= (() => { const e = new EventEmitter(); e.setMaxListeners(200); return e; })());
