// The plant registry. Order here is tab order on the page.
import tmi from './plants/tmi';
import rbmk from './plants/rbmk';
import bwr from './plants/bwr';
import pile from './plants/pile';
import sl1 from './plants/sl1';
import type { Plant } from './types';

export const PLANTS = { tmi, rbmk, bwr, pile, sl1 } as const;
export type PlantId = keyof typeof PLANTS;
export const PLANT_IDS = Object.keys(PLANTS) as PlantId[];

/** Plants already ported to TypeScript; the rest are placeholders until T-V02 finishes. */
export const isPorted = (id: PlantId) => !('ported' in PLANTS[id] && (PLANTS[id] as { ported?: boolean }).ported === false);
export type { Plant };
