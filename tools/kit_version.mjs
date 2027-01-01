// 換過 assets/kit-*.glb 之後執行：把內容雜湊寫進 js/kit.js，玩家才不會拿到舊檔
import fs from 'fs'; import crypto from 'crypto'; import { fileURLToPath } from 'url';
const R = fileURLToPath(new URL('..', import.meta.url)), v = {}; for (const f of fs.readdirSync(R + 'assets')) { const m = f.match(/^kit-(\w+)\.glb$/); if (m) v[m[1]] = crypto.createHash('sha1').update(fs.readFileSync(R + 'assets/' + f)).digest('hex').slice(0, 8); }
const p = R + 'js/kit.js', s = fs.readFileSync(p, 'utf8'); fs.writeFileSync(p, s.replace(/KIT_V = \{.*?\};/, `KIT_V = ${JSON.stringify(v)};`)); console.log(v);
