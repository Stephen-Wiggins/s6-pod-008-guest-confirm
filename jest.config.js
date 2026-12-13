/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  collectCoverageFrom: [
    'miniprogram/utils/**/*.ts',
    'miniprogram/services/**/*.ts',
    'miniprogram/mocks/**/*.ts',
    'miniprogram/pages/podcast/confirm/index.ts'
  ],
  coverageDirectory: 'artifacts/coverage'
};
