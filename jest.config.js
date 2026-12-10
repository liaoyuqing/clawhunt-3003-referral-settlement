/** @type {import('jest').Config} */
// 只跑 ts-jest 转译 + node 环境；断言全部落在视图模型与模板源码上（见 CRITERIA.md 的分层）
module.exports = {
  testEnvironment: 'node',
  collectCoverage: false,
  clearMocks: true,
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  setupFiles: ['<rootDir>/tests/helpers/setup.ts'],
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { module: 'commonjs', target: 'ES2020', strict: true, esModuleInterop: true, skipLibCheck: true, isolatedModules: true } }] },
  collectCoverageFrom: ['miniprogram/utils/**/*.ts', 'miniprogram/mock/**/*.ts'],
};
