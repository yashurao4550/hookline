import { spawnSync } from 'node:child_process';
import { readdirSync, statSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const required = [
  'public/index.html', 'public/styles.css', 'public/app.js', 'public/core.js',
  'public/favicon.png', 'public/apple-touch-icon.png',
  'public/assets/cyber-network.jfif', 'public/assets/cyber-vortex.png',
  'public/assets/hookline-cyber-phishing.jfif', 'public/assets/hookline-vortex.jpg',
  'public/assets/hookline-3d-logo.png', 'public/assets/hookline-3d-logo.webp',
  'public/assets/hookline-mark.png',
  'api/app/[...path].js', 'functions/index.mjs', 'functions/routes.mjs',
  'functions/vercel-backend.mjs', 'functions/learning-catalog.mjs', 'db/schema.sql',
  'db/migrations/001_learning_progress.sql', 'package.json', 'vercel.json'
];
const missing = required.filter(file => !existsSync(join(root, file)));
if (missing.length) {
  console.error('Missing required project files:', missing.join(', '));
  process.exit(1);
}

for (const shell of ['public/index.html', 'web/index.html']) {
  const html = readFileSync(join(root, shell), 'utf8');
  if (/<a\b[^>]*(?:href="#\/admin|data-nav="admin")/i.test(html)) {
    console.error(`Public navigation must not expose the admin route (${shell}).`);
    process.exit(1);
  }
}

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : path;
  });
}
const jsFiles = ['api', 'functions', 'public', 'dev'].flatMap(dir => walk(join(root, dir)))
  .filter(path => path.endsWith('.js') || path.endsWith('.mjs'));
for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    console.error(`Syntax check failed: ${file}\n${result.stderr}`);
    process.exit(result.status || 1);
  }
}
console.log(`Syntax check passed (${jsFiles.length} JavaScript files).`);
for (const script of ['dev/validate-bank.mjs', 'dev/api-test.mjs']) {
  const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log('\nHookline build checks passed.');
console.log('Note: API contract tests use the included in-memory mock; they do not verify a live Neon database.');
