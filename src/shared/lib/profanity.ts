/** Masks common Portuguese and English slurs and insults. Matching ignores accents and case. */
const WORDS = [
  'porra', 'caralho', 'puta', 'puto', 'fdp', 'filho da puta', 'arrombado', 'arrombada', 'viado', 'viadinho',
  'buceta', 'cu', 'cuzao', 'otario', 'otaria', 'vagabundo', 'vagabunda', 'desgracado', 'desgracada',
  'macaco', 'retardado', 'retardada', 'piranha', 'vadia', 'corno', 'babaca', 'merda', 'bosta',
  'fuck', 'fucking', 'shit', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'retard', 'whore', 'slut',
];

const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const PATTERN = new RegExp(`(^|[^\\p{L}\\p{N}])(${WORDS.map((w) => w.replace(/ /g, '\\s+')).join('|')})(?=$|[^\\p{L}\\p{N}])`, 'giu');

export function maskProfanity(text: string): string {
  const plain = strip(text);
  if (plain.length !== text.length) return text.replace(PATTERN, (_m, pre: string, word: string) => pre + '*'.repeat(word.length));
  let out = '';
  let last = 0;
  for (const m of plain.matchAll(PATTERN)) {
    const start = m.index! + m[1].length;
    out += text.slice(last, start) + '*'.repeat(m[2].length);
    last = start + m[2].length;
  }
  return out + text.slice(last);
}
