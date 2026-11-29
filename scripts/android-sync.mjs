// Copies the web build into the Android app, which serves it from the APK (works offline).
import { cpSync, rmSync, existsSync } from 'node:fs';
const out = 'android/app/src/main/assets/www';
if (!existsSync('dist/index.html')) throw new Error('Run the web build first.');
rmSync(out, { recursive: true, force: true });
cpSync('dist', out, { recursive: true, filter: (src) => !/[\/]sw\.js$/.test(src) });
console.log(`Copied dist/ to ${out}`);
