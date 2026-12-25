// Cutaway drawings by plant id, matching the sim registry.
import type { PlantId } from '../../sim/index';
import type { BaseState } from '../../sim/types';
import type { Drawing } from './kit';
import tmi from './tmi';
import rbmk from './rbmk';
import bwr from './bwr';
import pile from './pile';
import sl1 from './sl1';

export const DRAWINGS = { tmi, rbmk, bwr, pile, sl1 } as unknown as Record<PlantId, Drawing<BaseState>>;
export type { Drawing, Phase, Q } from './kit';
