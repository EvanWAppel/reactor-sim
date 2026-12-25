import { test } from 'vitest';
import { assertParity, cases } from './parity';

for (const c of cases('tmi')) test(`tmi parity: ${c.label}`, () => assertParity('tmi', c));
