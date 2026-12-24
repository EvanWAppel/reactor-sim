import { test } from 'vitest';
import { assertParity, cases } from './parity';

for (const c of cases('pile')) test(`pile parity: ${c.label}`, () => assertParity('pile', c));
