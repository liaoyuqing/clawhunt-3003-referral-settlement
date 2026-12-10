// 页面逻辑测试桩：用真实页面模块里的 options 造一个 page 实例，
// 提供 setData（浅合并，指向路径写法只支持一级 key）与 data 读写，等价于小程序 Page 的运行时行为。
export function makePage(opts: any, initial?: Record<string, any>) {
  const page: any = { data: JSON.parse(JSON.stringify(opts.data || {})) };
  page.setData = function (patch: Record<string, any>) {
    Object.keys(patch).forEach((k) => { page.data[k] = patch[k]; });
  };
  Object.keys(opts).forEach((k) => {
    if (typeof opts[k] === 'function') page[k] = opts[k].bind(page);
  });
  if (initial) Object.keys(initial).forEach((k) => { page.data[k] = initial[k]; });
  return page;
}

export function makeComponent(opts: any) {
  const inst: any = { data: JSON.parse(JSON.stringify(opts.data || {})) };
  inst.setData = function (patch: Record<string, any>) {
    Object.keys(patch).forEach((k) => { inst.data[k] = patch[k]; });
  };
  inst.properties = opts.properties || {};
  if (opts.observers) {
    Object.keys(opts.observers).forEach((keys) => {
      const names = keys.split(',').map((s: string) => s.trim());
      names.forEach((n: string) => {
        if (!inst.__obs) inst.__obs = {};
        inst.__obs[n] = opts.observers[keys];
      });
    });
  }
  inst.trigger = function (name: string, ...args: any[]) {
    return inst.__obs && inst.__obs[name] ? inst.__obs[name].apply(inst, args) : undefined;
  };
  return inst;
}

export const flush = () => new Promise((r) => setTimeout(r, 0));
export function dumpPage(page: any) {
  const data = page.data;
  const st = data.st;
  const lines = st && st.linesView ? st.linesView.length : -999;
  return 'st=' + (st ? 'yes' : 'no') + ' lines=' + lines + ' keys=' + Object.keys(data).join(',') + ' linesView0=' + JSON.stringify(st && st.linesView && st.linesView[0]);
}