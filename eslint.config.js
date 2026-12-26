import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';

// test/v1/*.js are the v1 classic browser scripts, loaded in order and sharing one global
// scope, so names defined in one file are globals in the others. They stay only as the
// parity oracle for the TypeScript port, until G7 changes the physics on purpose.
const shared = { M: 'writable', R: 'writable', F_: 'writable', phase: 'writable', clamp: 'readonly', Run: 'readonly', PLANTS: 'readonly',
  PATTERNS: 'readonly', PRINCIPLES: 'readonly', SOURCES: 'readonly', psat: 'readonly', decay: 'readonly',
  pct: 'readonly', deg: 'readonly', num: 'readonly', signed: 'readonly' };

export default tseslint.config(
  { ignores: ['node_modules/', 'dist/', '.wrangler/', '.claude/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // The svelte preset applies some rules to every file; keep it to Svelte sources.
  ...svelte.configs['flat/recommended'].map(c => ({ ...c, files: c.files ?? ['**/*.svelte', '**/*.svelte.ts'] })),
  {
    files: ['test/v1/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...globals.commonjs, ...shared } },
    rules: {
      'no-unused-vars': ['error', { vars: 'local', args: 'none' }], 'no-redeclare': ['error', { builtinGlobals: false }],
      '@typescript-eslint/no-unused-vars': 'off', '@typescript-eslint/no-require-imports': 'off', '@typescript-eslint/no-this-alias': 'off', '@typescript-eslint/no-unused-expressions': 'off',
    },
  },
  { files: ['src/**/*.{ts,svelte}'], languageOptions: { globals: globals.browser } },
  { files: ['**/*.svelte', '**/*.svelte.ts'], languageOptions: { parserOptions: { parser: tseslint.parser } } },
  { files: ['test/**/*.{js,ts}', '*.config.{js,ts}'], ignores: ['test/v1/**'], languageOptions: { globals: globals.node } },
);
