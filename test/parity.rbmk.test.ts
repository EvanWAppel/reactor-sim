import { test } from 'vitest';
import { assertParity, cases } from './parity';

for (const c of cases('rbmk')) test(`rbmk parity: ${c.label}`, () => assertParity('rbmk', c));
