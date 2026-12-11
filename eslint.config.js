// @ts-check
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';
// @esoul-addon design-system
import vueParser from 'vue-eslint-parser';
import designSystem from './src/components/ui/lint/eslint-config.mjs';
// @esoul-addon-end design-system
// @esoul-slot eslint-imports

// Flat config: ESLint recommended + typescript-eslint + eslint-plugin-astro. Formatting is Prettier's job (`pnpm format`).
// A project with Vue islands adds `eslint-plugin-vue` (flat/recommended + vue-eslint-parser with the TypeScript parser).
export default defineConfig(
    globalIgnores(['.agents/', '.claude/', '.codex/', '.astro/', 'dist/', 'node_modules/', 'playwright-report/', 'test-results/']),
    js.configs.recommended,
    ...tseslint.configs.recommended,
    ...astro.configs.recommended,
    {
        rules: {
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
        },
    },
    {
        // Node scripts (build verification, e2e server, config files).
        files: ['**/*.mjs', 'e2e/**', 'scripts/**', 'eslint.config.js', 'playwright.config.ts'],
        languageOptions: { globals: globals.node },
    },
    // @esoul-addon design-system
    // The Vue components are linted with the Vue parser (and TypeScript for <script lang="ts">), also where the project has no eslint-plugin-vue.
    {
        files: ['**/*.vue'],
        languageOptions: { parser: vueParser, parserOptions: { parser: tseslint.parser } },
        // The type check knows the browser globals; no-undef does not, in a script of a .vue file.
        rules: { 'no-undef': 'off' },
    },
    // The design system's rules (rule prefix design-system/, the project's own): no inline styles, no <style> or :style outside the design system, no engine or component-file imports.
    designSystem,
    // The static Storybook build is output, not source.
    { ignores: ['storybook-static'] },
    // @esoul-addon-end design-system
    // @esoul-slot eslint-configs
);
