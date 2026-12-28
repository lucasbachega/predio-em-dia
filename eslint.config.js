const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');
const tseslint = require('typescript-eslint');

const PURE_FOLDERS = ['model'];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      '.expo/*',
      'node_modules/*',
      'supabase/functions/**',
      'coverage/*',
      'src/shared/api/database.types.ts',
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
                'Telas e features usam os componentes de @/shared/ui. O Paper só aparece dentro de src/shared/ui.',
            },
          ],
        },
      ],
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/shared/offline',
              from: './src/features',
              message: 'A fila é genérica e não conhece features.',
            },
            {
              target: './src/shared/ui',
              from: [
                './src/features',
                './src/shared/offline',
                './src/shared/db',
                './src/shared/api',
              ],
              message: 'O design system não depende de regras de negócio nem de infraestrutura.',
            },
            {
              target: './src/shared/lib',
              from: [
                './src/features',
                './src/shared/offline',
                './src/shared/db',
                './src/shared/api',
                './src/shared/ui',
              ],
              message: 'lib é a base: não importa nada acima dela.',
            },
            {
              target: './src/shared',
              from: ['./src/features', './src/setup', './src/app'],
              message: 'shared serve as features, nunca o contrário.',
            },
            {
              target: './src/features',
              from: ['./src/setup', './src/app'],
              message: 'Features não conhecem a montagem do app nem as rotas.',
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
              target: './src/features/*/model/**/*',
              from: [
                './src/shared/db',
                './src/shared/offline',
                './src/shared/ui',
                './src/shared/api',
                './src/app',
              ],
              message: 'O model é puro: só tipos, regras e schemas.',
            },
          ],
        },
      ],
    },
  },
  {
    files: PURE_FOLDERS.map((folder) => `src/features/*/${folder}/**/*.{ts,tsx}`),
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', '@supabase/*'],
              message: 'O model não importa React, Expo nem Supabase.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/shared/ui/**/*.{ts,tsx}'],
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
