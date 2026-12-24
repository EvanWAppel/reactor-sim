import js from '@eslint/js';
import globals from 'globals';

// site/*.js are classic browser scripts loaded in order and sharing one global scope,
// so names defined in one file are globals in the others.
const shared = { M: 'writable', R: 'writable', F_: 'writable', phase: 'writable', clamp: 'readonly', Run: 'readonly', PLANTS: 'readonly',
  PATTERNS: 'readonly', PRINCIPLES: 'readonly', SOURCES: 'readonly', psat: 'readonly', decay: 'readonly',
  pct: 'readonly', deg: 'readonly', num: 'readonly', signed: 'readonly' };

export default [
  { ignores: ['node_modules/'] },
  js.configs.recommended,
  {
    files: ['site/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...globals.commonjs, ...shared } },
    rules: { 'no-unused-vars': ['error', { vars: 'local', args: 'none' }], 'no-redeclare': ['error', { builtinGlobals: false }] },
  },
  { files: ['test/**/*.js', '*.config.js'], languageOptions: { globals: globals.node } },
];
