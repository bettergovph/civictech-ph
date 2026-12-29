import type { Model } from './wire';

export type ModelId = 'bill' | 'sheet' | 'board' | 'door' | 'book' | 'counter' | 'desk';
export const MODELS: Record<ModelId | 'gate', Model>;
