// 從 icons/badge.svg 產生各尺寸圖示：node tools/build_icons.mjs（需要 sharp，借用模型庫的）
import { createRequire } from 'module'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const H = path.dirname(fileURLToPath(import.meta.url)), sharp = createRequire(pathToFileURL(path.resolve(H, '../../3D Model/tools/pack.mjs')))('sharp'), I = H + '/../icons/', src = I + 'badge.svg';
for (const n of [64, 192, 512]) await sharp(src, { density: 144 }).resize(n, n).png().toFile(`${I}icon-${n}.png`);
for (const [f, n, k] of [['apple-touch-icon', 180, .92], ['maskable-192', 192, .76], ['maskable-512', 512, .76]]) { const s = Math.round(n * k), i = await sharp(src, { density: 144 }).resize(s, s).png().toBuffer(); await sharp({ create: { width: n, height: n, channels: 3, background: '#16233b' } }).composite([{ input: i }]).png().toFile(`${I}${f}.png`); }
