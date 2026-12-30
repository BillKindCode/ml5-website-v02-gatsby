import { getCommentGroups } from "./commentGroups.mjs";

function codeFragment(code, start, end) {
  const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0;
  let hasStart = false;
  let node;

  while ((node = walker.nextNode())) {
    const nextOffset = offset + node.textContent.length;
    if (!hasStart && start <= nextOffset) {
      range.setStart(node, start - offset);
      hasStart = true;
    }
    if (hasStart && end <= nextOffset) {
      range.setEnd(node, end - offset);
      return range.cloneContents();
    }
    offset = nextOffset;
  }
  return document.createDocumentFragment();
}

function highlightComments(pre, code) {
  const language = pre.parentElement.dataset.language;
  if (!/^(javascript|js)$/.test(language || "")) return null;

  const source = code.textContent;
  const comments = Array.from(code.querySelectorAll(".token.comment"), (comment) => {
    const prefix = document.createRange();
    prefix.setStart(code, 0);
    prefix.setEndBefore(comment);
    return { text: comment.textContent, offset: prefix.toString().length };
  });
  const groups = getCommentGroups(source, comments);
  if (!groups.length) return null;

  const originalHTML = code.innerHTML;
  const chunks = document.createDocumentFragment();
  const notes = document.createDocumentFragment();
  let cursor = 0;
  let row = 0;

  const appendChunk = (start, end, group, adjacent = false) => {
    if (start === end) return;
    row++;
    const chunk = document.createElement("span");
    chunk.className = "comment-code-chunk" + (group ? " comment-code-highlight" : "");
    if (adjacent) chunk.classList.add("comment-group-adjacent");
    chunk.style.setProperty("--comment-row", row);
    chunk.append(codeFragment(code, start, end));
    chunks.append(chunk);

    if (group) {
      const note = document.createElement("span");
      note.className = "bubble-comment";
      if (adjacent) note.classList.add("comment-group-adjacent");
      note.setAttribute("aria-hidden", "true");
      note.style.setProperty("--comment-row", row);
      note.textContent = group.comment;
      notes.append(note);
    }
  };

  groups.forEach((group, index) => {
    const adjacent = index > 0 && cursor === group.start;
    appendChunk(cursor, group.start);
    const commentSource = document.createElement("span");
    commentSource.className = "comment-annotation-source";
    commentSource.textContent = source.slice(group.start, group.codeStart)
      .replace(/(\/\/)\s*\{!\d+\}\s*/, "$1 ");
    chunks.append(commentSource);
    appendChunk(group.codeStart, group.end, group, adjacent);
    cursor = group.end;
  });
  appendChunk(cursor, source.length);
  code.replaceChildren(chunks);
  pre.append(notes);
  pre.classList.add("comment-highlight-block");

  return () => {
    code.innerHTML = originalHTML;
    pre.querySelectorAll(".bubble-comment").forEach((note) => note.remove());
    pre.classList.remove("comment-highlight-block");
  };
}

export function setupCodeBlocks(container) {
  const cleanups = [];
  container.querySelectorAll("pre").forEach((pre) => {
    const code = pre.querySelector(":scope > code");
    if (!code) return;

    const restoreHighlight = highlightComments(pre, code);
    if (restoreHighlight) cleanups.push(restoreHighlight);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy-button";
    button.textContent = "Copy Code!";
    button.setAttribute("aria-label", "Copy code");
    button.setAttribute("aria-live", "polite");
    let timer;
    let disposed = false;
    const copy = async () => {
      clearTimeout(timer);
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) {
          throw new Error("Clipboard API is unavailable");
        }
        await navigator.clipboard.writeText(code.textContent);
        if (disposed) return;
        button.textContent = "❤️ Copied!";
      } catch (error) {
        console.error("Could not copy code:", error);
        if (disposed) return;
        button.textContent = "Copy failed";
      }
      timer = setTimeout(() => {
        button.textContent = "Copy Code!";
      }, 2000);
    };
    button.addEventListener("click", copy);
    pre.append(button);
    cleanups.push(() => {
      disposed = true;
      clearTimeout(timer);
      button.removeEventListener("click", copy);
      button.remove();
    });
  });

  return () => {
    cleanups.forEach((cleanup) => cleanup());
  };
}
