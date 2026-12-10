/// <reference types="miniprogram-api-typings" />

// 测试 / 证据脚本里会用到的全局：Page / Component / App / wx 由小程序运行时注入。
declare function Page(options: Record<string, any>): void;
declare function Component(options: Record<string, any>): void;
declare function App(options: Record<string, any>): void;
declare const wx: WechatMiniprogram.Wx;
