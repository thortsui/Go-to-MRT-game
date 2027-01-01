// 名字整理和不雅字過濾。伺服器說了算，遊戲端不用另外過濾。
export const MAX = 8;
const BAD = ['幹你', '干你', '幹妳', '操你', '操妳', '肏', '屌', '雞巴', '鷄巴', '鸡巴', '機掰', '雞掰', '机掰', '懶叫', '懶趴', '靠北', '靠杯', '靠腰', '他媽的', '他妈的', '你媽的', '媽的', '妈的', '王八蛋', '王八', '婊子', '賤人', '贱人', '賤貨', '賤逼', '傻逼', '傻屄', '煞筆', '白痴', '白癡', '智障', '腦殘', '脑残', '低能', '垃圾人', '去死', '自殺', '強姦', '强奸', '強暴', '輪姦', '陰莖', '陰道', '陰蒂', '乳頭', '奶頭', '做愛', '做爱', '性交', '口交', '肛交', '打炮', '約炮', '自慰', '打手槍', '精液', '射精', '妓女', '援交', '色情', '支那', '黑鬼', '納粹', '纳粹', '希特勒', 'ㄍㄢ', 'ㄐㄅ', 'ㄐ8', '乾你', '林北', '拎北', '甘霖', '北七', '破麻', '臭逼', '操逼',
  'fuck', 'fuk', 'fck', 'shit', 'bitch', 'cunt', 'pussy', 'penis', 'vagina', 'porn', 'nigger', 'nigga', 'faggot', 'nazi', 'hitler', 'whore', 'slut', 'asshole', 'bastard', 'nmsl'];
// 這些字常出現在正常名字裡（grape、Essex、Hancock），整個名字就是它才擋
const WHOLE = ['dick', 'cock', 'sex', 'rape', 'wtf', 'cao', 'cnm', 'ass'];
const SWAP = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
/** 只留文字、數字和幾個符號，最長 8 個字；不留表情符號、組合記號、控制字元 */
export const tidy = v => [...String(v ?? '').slice(0, 200).normalize('NFKC').replace(/[^\p{L}\p{N} _.・-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, MAX).join('').trim();
/** 拆掉空格、符號和常見的數字代替寫法再比對 */
export const rude = v => { const a = v.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), b = [...a].map(c => SWAP[c] ?? c).join(''), c = b.replace(/(.)\1+/gu, '$1'); return WHOLE.includes(a) || WHOLE.includes(b) || BAD.some(w => a.includes(w) || b.includes(w) || c.includes(w)); };
/** 沒填或不能用的名字，用玩家代號做一個固定的 */
export const alias = player => '旅客' + String(parseInt(player.slice(0, 8), 16) % 10000).padStart(4, '0');
export const nameFor = (v, player) => { const n = tidy(v); return n && !rude(String(v).normalize('NFKC')) && !rude(n) ? n : alias(player); };
