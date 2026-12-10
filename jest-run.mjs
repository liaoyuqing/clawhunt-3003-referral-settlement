import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const root = process.cwd();
const require2 = createRequire(path.join(root, 'package.json'));
const cliPath = path.join(root, 'node_modules', '@jest', 'core', 'build', 'cli', 'index.js');
const core = require2(cliPath);
const args = process.argv.slice(2);
const res = await core.runCLI({ $0: 'jest', _: args, runInBand: true }, [root]);
const out = (res && res.results && res.results.testResults) || [];
let fails = 0; let passes = 0; const lines = [];
for (const f of out) { for (const t of f.testResults) { if (t.status === 'failed') { fails += 1; lines.push('FAIL ' + t.fullName + ' :: ' + String((t.failureMessages && t.failureMessages[0]) || '').split('\n').slice(0, 4).join(' / ')); } else { passes += 1; } } }
lines.push('PASS=' + passes + ' FAIL=' + fails);
process.stdout.write(lines.join('\n') + '\n');
