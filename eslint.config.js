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
      'src/modules/api/database.types.ts',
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
                'Telas e features usam os componentes de @/components. O Paper só aparece dentro de src/components.',
            },
          ],
        },
      ],
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/utils',
              from: [
                './src/features',
                './src/components',
                './src/modules',
                './src/setup',
                './src/app',
              ],
              message: 'utils são funções puras: não importam nada do app.',
            },
            {
              target: './src/modules/offline',
              from: './src/features',
              message: 'A fila é genérica e não conhece features.',
            },
            {
              target: './src/components',
              from: [
                './src/features',
                './src/modules/offline',
                './src/modules/database',
                './src/modules/api',
              ],
              message: 'Os componentes não dependem de regras de negócio nem de infraestrutura.',
            },
            {
              target: './src/modules/core',
              from: [
                './src/features',
                './src/components',
                './src/modules/offline',
                './src/modules/database',
                './src/modules/api',
                './src/modules/connectivity',
              ],
              message: 'core é a base: não importa nada acima dele.',
            },
            {
              target: ['./src/modules', './src/components'],
              from: ['./src/features', './src/setup', './src/app'],
              message: 'components e modules servem as features, nunca o contrário.',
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
                './src/modules/database',
                './src/modules/offline',
                './src/modules/api',
                './src/components',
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
    files: ['src/components/**/*.{ts,tsx}'],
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
