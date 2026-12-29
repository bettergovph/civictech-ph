import type { Model } from './wire';

export type ModelId = 'bill' | 'sheet' | 'board' | 'door' | 'book' | 'counter';
export const MODELS: Record<ModelId | 'gate' | 'desk', Model>;
