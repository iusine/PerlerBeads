export type Quote = { text: string; from: string };

type Source = {
  name: string;
  load: () => Promise<Quote>;
};

// 偏积极/哲思的一言分类：d 散文、e 原创、k 哲学、f 网络、i 诗词、a 动画
const CATEGORIES = ['d', 'e', 'k', 'f', 'i', 'a'];
const rand = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

// 本地兜底（所有 API 都不可用时使用，加油打气向）
const FALLBACK: Quote[] = [
  { text: '慢慢来，比较快。每一步都算数。', from: '拼豆吧' },
  { text: '再坚持一下，你想要的总会到来。', from: '拼豆吧' },
  { text: '别害怕慢，只要别停下。', from: '拼豆吧' },
  { text: '今天的努力，是明天的伏笔。', from: '拼豆吧' },
  { text: '把日子过成自己喜欢的样子，就是最大的成功。', from: '拼豆吧' },
  { text: '你比想象中更坚强，也比昨天更接近目标。', from: '拼豆吧' },
];

// 统一的超时包装：超时或异常都会 reject，交给上层切换到下一个 API
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); },
    );
  });
}

async function getJson(base: string): Promise<Quote> {
  const res = await fetch(`${base}?encode=json&c=${rand(CATEGORIES)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`http ${res.status}`);
  const data = (await res.json()) as { hitokoto?: string; from_who?: string | null; from?: string | null };
  if (!data.hitokoto) throw new Error('empty quote');
  const who = data.from_who?.trim();
  const src = data.from?.trim();
  return { text: data.hitokoto, from: who || src || '一言' };
}

async function getText(base: string): Promise<Quote> {
  const res = await fetch(`${base}?encode=text&c=${rand(CATEGORIES)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`http ${res.status}`);
  const text = (await res.text()).trim();
  if (!text || text.length > 300) throw new Error('bad text');
  return { text, from: '一言' };
}

// 降级链：主站 → 国际站 → 主站纯文本 → 国际站纯文本 → 本地兜底
const SOURCES: Source[] = [
  { name: 'hitokoto-cn-json', load: () => getJson('https://v1.hitokoto.cn/') },
  { name: 'hitokoto-intl-json', load: () => getJson('https://international.v1.hitokoto.cn/') },
  { name: 'hitokoto-cn-text', load: () => getText('https://v1.hitokoto.cn/') },
  { name: 'hitokoto-intl-text', load: () => getText('https://international.v1.hitokoto.cn/') },
];

export async function fetchQuote(): Promise<Quote> {
  for (const source of SOURCES) {
    try {
      return await withTimeout(source.load(), 4500);
    } catch {
      // 当前 API 不可用，继续尝试下一个
      continue;
    }
  }
  return rand(FALLBACK);
}
