/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  // Os testes ficam todos em tests/, separados do código.
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}'],
  // Reanimated e Worklets não têm a parte nativa no Jest; o resolver oficial usa a versão JS.
  resolver: 'react-native-reanimated/jest/resolver',
  moduleNameMapper: {
    '^@contracts/(.*)$': '<rootDir>/supabase/functions/_shared/contracts/$1',
    '^@tests/(.*)$': '<rootDir>/tests/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-paper|react-native-vector-icons|@supabase/.*|standard-navigation))',
  ],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/app/**', '!**/*.types.ts', '!**/index.ts'],
  coverageThreshold: {
    './src/features/*/model/**/*.ts': { lines: 90, branches: 90 },
    './src/modules/offline/': { lines: 90, branches: 90 },
  },
};
