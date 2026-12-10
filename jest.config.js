/** @type {import('jest').Config} */
// 本机 jest 的 sandbox 注入会让 VM 里读集合 .length 偶发失真（外层测试文件不受影响），
// 渲染断言会因此漏渲染列表项；关掉引擎级 sandbox 后与 Node 原生语义一致（render.test.ts 已用 assertListLengths 兜底校验）。
module.exports = {
  testEnvironment: 'node',
  collectCoverage: false,
  collectCoverageFrom: undefined,
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  setupFiles: ['<rootDir>/tests/helpers/setup.ts'],
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { module: 'commonjs', target: 'ES2020', strict: true, esModuleInterop: true, skipLibCheck: true, isolatedModules: true } }] },
  collectCoverageFrom: ['miniprogram/utils/**/*.ts', 'miniprogram/mock/**/*.ts'],
};