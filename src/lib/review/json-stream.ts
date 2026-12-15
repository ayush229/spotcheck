/**
 * Reads finished objects out of one array in a JSON document that is still arriving,
 * so claims can be shown as the model writes them.
 */
export function createArrayStream(key: string, onItem: (item: unknown) => void) {
  const opening = new RegExp(`"${key}"\\s*:\\s*\\[`);
  let buffer = "";
  let cursor = -1;
  let depth = 0;
  let itemStart = -1;
  let inString = false;
  let escaped = false;
  let finished = false;

  return {
    push(delta: string) {
      if (finished) return;
      buffer += delta;
      if (cursor < 0) {
        const match = opening.exec(buffer);
        if (!match) return;
        cursor = match.index + match[0].length;
      }
      for (; cursor < buffer.length; cursor++) {
        const c = buffer[cursor];
        if (inString) {
          if (escaped) escaped = false;
          else if (c === "\\") escaped = true;
          else if (c === '"') inString = false;
          continue;
        }
        if (c === '"') inString = true;
        else if (c === "{" || c === "[") {
          if (depth === 0) itemStart = cursor;
          depth++;
        } else if (c === "}" || c === "]") {
          if (depth === 0) {
            finished = true;
            return;
          }
          depth--;
          if (depth === 0) {
            try {
              onItem(JSON.parse(buffer.slice(itemStart, cursor + 1)));
            } catch {
              // A malformed item is picked up when the full response is validated.
            }
          }
        }
      }
    },
  };
}
