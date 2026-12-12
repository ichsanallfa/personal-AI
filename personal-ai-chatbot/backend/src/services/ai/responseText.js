const KEYBOARD_EMOTES = [">-<", ":3", ";_;", "^_^", "T_T", "._.", "O_O"];
const TRAILING_EMOTE_PATTERN = /\s*(>-<|:3|;_;|\^_\^|T_T|\._\.|O_O)\s*$/;
const CLOSED_THOUGHT_PATTERN = /<thought>([\s\S]*?)<\/thought>/gi;
const UNCLOSED_THOUGHT_PATTERN = /<thought>[\s\S]*$/i;

export const extractThoughtAndSanitize = (text, { recentAssistantReplies = [], fallbackText = "Oke, aku paham." } = {}) => {
  const raw = String(text || "");
  const thoughts = [];
  let stripped = raw.replace(CLOSED_THOUGHT_PATTERN, (_m, inner) => {
    if (inner && inner.trim()) thoughts.push(inner.trim());
    return " ";
  });
  const unclosedMatch = stripped.match(UNCLOSED_THOUGHT_PATTERN);
  if (unclosedMatch) {
    const inner = unclosedMatch[0].replace(/^<thought>/i, "").trim();
    if (inner) thoughts.push(inner);
    stripped = stripped.replace(UNCLOSED_THOUGHT_PATTERN, " ");
  }

  let result = stripped
    .replace(/\*{1,2}([^*\r\n]+)\*{1,2}/g, " ")
    .replace(/(^|\s)_[^_\r\n]+_(?=\s|$)/g, " ")
    .replace(/~{1,2}([^~\r\n]+)~{1,2}/g, " ")
    .replace(/\([^()\r\n]*\)/g, " ")
    .replace(/\[(?:aksi|ekspresi|tertawa|tersenyum|berpikir|berbisik)[^\]\r\n]*\]/gi, " ")
    .replace(/(?:^|\s)\/[^/\r\n]+\/(?=\s|$)/g, " ")
    .replace(/\b(?:berdiri|duduk|berjalan|berlari|melompat|menari|tertawa|ketawa|tersenyum|menyeringai|menghela napas|menangis|berpikir|melambaikan tangan|mengangguk|menggeleng|tutup mata|menutup mata|melotot|mengedipkan mata|mengangkat alis|mengernyitkan dahi|ceria)(?:\s+[\p{L}\p{M}]+){0,2}(?:\s+[\p{Extended_Pictographic}]+)?(?=\s|[,.;!?"]|$)/giu, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/[,;]\s*([.!?])/g, "$1")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/([.!?])\s*([.!?])+/g, "$1")
    .replace(/(["'“”‘’])\s*$/u, (_match, quote, offset, source) => {
      const openingQuote = quote === '"' ? '"' : quote === "'" ? "'" : quote === "”" ? "“" : quote === "’" ? "‘" : null;
      return openingQuote && source.slice(0, offset).includes(openingQuote) ? quote : "";
    })
    .trim();

  const currentEmote = result.match(TRAILING_EMOTE_PATTERN)?.[1];
  if (currentEmote && Array.isArray(recentAssistantReplies) && recentAssistantReplies.length > 0) {
    const recentEmotes = recentAssistantReplies
      .slice(-2)
      .map((reply) => String(reply || "").match(TRAILING_EMOTE_PATTERN)?.[1])
      .filter(Boolean);
    if (recentEmotes.includes(currentEmote)) {
      result = result.replace(TRAILING_EMOTE_PATTERN, "").replace(/\s{2,}/g, " ").trim();
    }
  }

  if (!result && raw.trim()) {
    result = thoughts.length > 0 ? fallbackText : KEYBOARD_EMOTES[Math.floor(Math.random() * KEYBOARD_EMOTES.length)];
  }
  return { text: result, thought: thoughts.length ? thoughts.join("\n") : null };
};

export const removeStageDirections = (text, options = {}) => extractThoughtAndSanitize(text, options).text;
