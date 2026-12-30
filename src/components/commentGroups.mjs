export function getCommentGroups(source, comments) {
  const groups = [];
  for (const { text, offset } of comments) {
    const match = /^\/\/\s*\{!(\d+)\}\s*(\S[^\r\n]*)$/.exec(text);
    if (!match) continue;

    const start = source.lastIndexOf("\n", offset - 1) + 1;
    if (source.slice(start, offset).trim()) continue;
    const count = Number(match[1]);
    const newline = source.indexOf("\n", offset);
    if (!Number.isSafeInteger(count) || count < 1 || newline === -1) return [];

    const codeStart = newline + 1;
    let end = codeStart;
    for (let i = 0; i < count; i++) {
      if (end >= source.length) return [];
      const nextLine = source.indexOf("\n", end);
      end = nextLine === -1 ? source.length : nextLine + 1;
    }
    if (groups.length && start < groups[groups.length - 1].end) return [];
    groups.push({ start, codeStart, end, comment: match[2].trim() });
  }
  return groups;
}
