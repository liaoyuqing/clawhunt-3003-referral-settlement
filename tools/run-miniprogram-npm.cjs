// 把 node_modules 里的 tdesign-miniprogram 复制到 miniprogram/miniprogram_npm（小程序要求），
// 只复制 dist 与 package.json，不联网、不执行第三方脚本。Node 18+ 可直接运行。
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'node_modules', 'tdesign-miniprogram');
const dest = path.join(root, 'miniprogram', 'miniprogram_npm', 'tdesign-miniprogram');

if (!fs.existsSync(src)) {
  console.log('SKIP: 未找到 node_modules/tdesign-miniprogram，跳过 npm 构建');
  process.exit(0);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
const keep = ['dist', 'package.json', 'LICENSE', 'README.md'];
let files = 0;
for (const name of keep) {
  const from = path.join(src, name);
  if (!fs.existsSync(from)) continue;
  fs.cpSync(from, path.join(dest, name), { recursive: true });
}
function count(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) count(path.join(dir, entry.name));
    else files += 1;
  }
}
count(dest);
console.log('OK: miniprogram_npm/tdesign-miniprogram 已构建，文件数 ' + files);
