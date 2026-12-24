import { test } from 'vitest';
import { assertParity, cases } from './parity';

for (const c of cases('bwr')) test(`bwr parity: ${c.label}`, () => assertParity('bwr', c));
