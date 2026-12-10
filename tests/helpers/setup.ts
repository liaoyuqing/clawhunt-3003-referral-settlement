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
g.Page = (opts: any) => { record.pages[String(opts.__name || 'page')] = opts; };
g.Component = (opts: any) => { record.components[String(opts.__name || 'component')] = opts; };

g.__resetWxCalls = () => { record.wxCalls.length = 0; };

export { record };
