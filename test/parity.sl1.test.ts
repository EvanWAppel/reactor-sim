import { test } from 'vitest';
import { assertParity, cases } from './parity';

for (const c of cases('sl1')) test(`sl1 parity: ${c.label}`, () => assertParity('sl1', c));
