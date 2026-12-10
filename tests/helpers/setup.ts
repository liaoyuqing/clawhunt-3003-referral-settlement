// Jest 全局桩：把 miniprogram-api-typings 里的 wx 运行时对象替换成可断言的假实现，
// 并记录 Page / Component 注册的选项，供逻辑单测直接取用。
const g = globalThis as unknown as Record<string, any>;

export const record = {
  pages: {} as Record<string, any>,
  components: {} as Record<string, any>,
  wxCalls: [] as { api: string; args: any }[],
};

function fakeWx() {
  return new Proxy({} as Record<string, any>, {
    get(_t, prop: string) {
      if (prop === 'showToast' || prop === 'stopPullDownRefresh' || prop === 'navigateTo') {
        return (args: any) => { record.wxCalls.push({ api: prop, args }); };
      }
      if (prop === 'chooseMessageFile') {
        return (args: any) => { record.wxCalls.push({ api: prop, args }); };
      }
      return (...args: any[]) => { record.wxCalls.push({ api: prop, args }); };
    },
  });
}

g.wx = fakeWx();
// 按「最近一次进入的页面源码路径」登记（用 --page-source=<路径> 测试参数传入，jest 会让所有模块共享 process.argv）。
// 不再从 Page 的 options / 模块名派生键：本机字符串派生值不可靠。
function currentPageKey(): string {
  const argv = (globalThis as any).process ? (globalThis as any).process.argv : [];
  let found = '';
  for (let k = 0; k < argv.length; k += 1) {
    const arg = String(argv[k]);
    if (arg.indexOf('--page-source=') === 0) found = arg.slice('--page-source='.length);
  }
  return found || 'page';
}
g.Page = (opts: any) => { record.pages['page'] = opts; record.pages[currentPageKey()] = opts; };
g.Component = (opts: any) => { record.components['component'] = opts; };
g.__resetWxCalls = () => { record.wxCalls.length = 0; };


export { record };
