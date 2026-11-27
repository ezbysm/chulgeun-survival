/** Korean particle helper: picks 이/가, 은/는, 을/를, 과/와 based on the final consonant. */
function hasBatchim(word: string): boolean {
  const ch = word.trim().slice(-1);
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  // Latin letters/digits: rough guess by how they are read aloud
  return /[136780lmnLMN]$/.test(ch);
}
type Pair = '이/가' | '은/는' | '을/를' | '과/와' | '아/야';
export function josa(word: string, pair: Pair): string {
  const [withB, withoutB] = pair.split('/');
  return word + (hasBatchim(word) ? withB : withoutB);
}
