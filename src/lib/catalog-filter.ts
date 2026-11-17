// Literal segment matching avoids user-controlled regular expression backtracking.
export function catalogWildcardMatch(value: string, pattern: string): boolean {
  if (pattern.length > 512) return false;
  const text = value.toLowerCase();
  const parts = pattern.toLowerCase().split(/[%*]+/);
  const first = parts[0] ?? '', last = parts[parts.length - 1] ?? '';
  if (parts.length === 1) return text === first;
  if (!text.startsWith(first) || !text.endsWith(last)) return false;
  let position = first.length;
  const end = text.length - last.length;
  for (const part of parts.slice(1, -1)) {
    const found = text.indexOf(part, position);
    if (found < 0 || found + part.length > end) return false;
    position = found + part.length;
  }
  return position <= end;
}