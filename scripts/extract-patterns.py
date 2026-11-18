import re, json, pathlib

src = pathlib.Path(r"F:/小工具/PerlerBeads/拼豆工作室-20261118-090750/拼豆工作室.html").read_text(encoding="utf-8")

def grab(name):
    start = src.index("const " + name + " = ")
    i = src.index("[", start)
    m = re.search(r"\];", src[i:])
    j = i + m.end()
    return src[i:j]

palette = grab("PALETTE")
themes = grab("THEMES")
patterns = grab("PATTERNS")
uses = grab("USES")
picks = grab("PICKS")

out = f'''export type PaletteColor = {{ hex: string; name: string }};
export type Theme = {{ id: string; name: string; desc: string }};
export type PatternSeed = {{
  id: string;
  theme: string;
  title: string;
  desc: string;
  tags: string[];
  rows: string[];
}};
export type Pattern = PatternSeed & {{ pal: string[]; w: number; h: number }};

export const PALETTE: PaletteColor[] = {palette};

export const PAL_INDEX = PALETTE.map((p) => p.hex.toUpperCase());

export const THEMES: Theme[] = {themes};

export const USES: string[] = {uses};

const SEEDS: PatternSeed[] = {patterns};

export const PATTERNS: Pattern[] = SEEDS.map((p) => {{
  const maxW = p.rows.reduce((m, r) => Math.max(m, r.length), 0);
  return {{
    ...p,
    pal: PAL_INDEX,
    w: maxW,
    h: p.rows.length,
    rows: p.rows.map((r) => r.padEnd(maxW, '.').slice(0, maxW)),
  }};
}});

export const PICKS: string[] = {picks};

export function findPattern(id: string): Pattern | undefined {{
  return PATTERNS.find((p) => p.id === id);
}}

export function patternSize(p: Pattern): {{ w: number; h: number }} {{
  return {{ w: p.rows[0]?.length ?? 0, h: p.rows.length }};
}}

export function patternStats(p: Pattern): {{ counts: Record<string, number>; total: number; colors: number }} {{
  const counts: Record<string, number> = {{}};
  let total = 0;
  for (const row of p.rows) {{
    for (const ch of row) {{
      if (ch === '.' || ch === ' ') continue;
      const hex = p.pal[parseInt(ch, 36)];
      if (!hex) continue;
      counts[hex] = (counts[hex] || 0) + 1;
      total++;
    }}
  }}
  return {{ counts, total, colors: Object.keys(counts).length }};
}}

export function paletteName(hex: string): string {{
  return PALETTE.find((p) => p.hex.toLowerCase() === String(hex).toLowerCase())?.name ?? String(hex).toUpperCase();
}}
'''

pathlib.Path(r"F:/小工具/PerlerBeads/bead-studio/src/data/patterns.ts").write_text(out, encoding="utf-8")
print("written", len(out))
