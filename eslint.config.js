const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');
const tseslint = require('typescript-eslint');

const LAYERED_FOLDERS = ['domain'];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      '.expo/*',
      'node_modules/*',
      'supabase/functions/**',
      'coverage/*',
      'src/infra/supabase/database.types.ts',
    ],
  },
  {
    files: ['*.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    settings: {
      'import/resolver': {
        typescript: { project: './tsconfig.json' },
        node: true,
      },
    },
    rules: {
      // O TypeScript já valida imports; a regra do eslint-plugin-import erra com módulos ESM.
      'import/namespace': 'off',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react-native-paper', 'react-native-paper/*'],
              message:
                'Telas e features usam os componentes de @/ui. O Paper só aparece dentro de src/ui.',
            },
          ],
        },
      ],
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/sync',
              from: './src/features',
              message: 'O módulo de sync é genérico e não conhece features.',
            },
            {
              target: './src/ui',
              from: ['./src/features', './src/sync', './src/infra'],
              message: 'O design system não depende de regras de negócio nem de infraestrutura.',
            },
            {
              target: './src/core',
              from: ['./src/features', './src/sync', './src/infra', './src/ui'],
              message: 'core é a base: não importa camadas acima dele.',
            },
            {
              target: './src/features/orders',
              from: './src/features/tickets',
              message: 'Features não se importam; a rota (src/app) compõe as duas.',
            },
            {
              target: './src/features/tickets',
              from: './src/features/orders',
              message: 'Features não se importam; a rota (src/app) compõe as duas.',
            },
            {
              target: './src/features/*/domain/**/*',
              from: ['./src/infra', './src/sync', './src/ui', './src/app'],
              message: 'O domínio é puro: só tipos, regras e schemas.',
            },
          ],
        },
      ],
    },
  },
  {
    files: LAYERED_FOLDERS.map((folder) => `src/features/*/${folder}/**/*.{ts,tsx}`),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', '@supabase/*'],
              message: 'O domínio não importa React, Expo nem Supabase.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', 'tests/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
    },
  },
]);
