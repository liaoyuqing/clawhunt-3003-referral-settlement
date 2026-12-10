/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  setupFiles: ['<rootDir>/tests/helpers/setup.ts'],
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { module: 'commonjs', target: 'ES2020', strict: true, esModuleInterop: true, skipLibCheck: true, isolatedModules: true } }] },
  collectCoverageFrom: ['miniprogram/utils/**/*.ts', 'miniprogram/mock/**/*.ts'],
};
