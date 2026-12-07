import { getCurrentTimeInfo } from "../../utils/timeUtils.js";

const fallbackReplies = [
  "Duh, maksudmu belum ketangkep nih. Coba ceritain dikit lagi, biar aku nggak asal jawab.",
  "Hmm, aku masih agak bingung, bukan berarti nggak merhatiin ya. Kasih aku petunjuk sedikit?",
  "Eh, konteksnya kabur buatku. Jelasin ulang sebentar, nanti kubantu beresin.",
  "Aku belum nyambung sama maksudmu. Bukan nyerah, ya—coba kasih detail dikit.",
];
let lastFallbackIndex = -1;

const getFallbackReply = () => {
  const index = (lastFallbackIndex + 1 + Math.floor(Math.random() * (fallbackReplies.length - 1))) % fallbackReplies.length;
  lastFallbackIndex = index;
  return fallbackReplies[index];
};

const normalizeText = (text) => (text || "")
  .toLocaleLowerCase("id-ID")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^\p{L}\p{N}\s]/gu, " ")
  .replace(/\s+/g, " ")
  .trim();

const levenshteinDistance = (left, right) => {
  if (left.length > right.length) [left, right] = [right, left];
  let previous = Array.from({ length: left.length + 1 }, (_, index) => index);
  for (let row = 1; row <= right.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= left.length; column += 1) {
      current[column] = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + (left[column - 1] === right[row - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[left.length];
};

const hasIntentWord = (message, words) => message.split(" ").some((token) =>
  words.some((word) => token.length >= 4 && levenshteinDistance(token, word) <= Math.max(1, Math.floor(word.length * 0.2))),
);

const isTimeQuestion = (message) => {
  const lower = normalizeText(message);
  return /jam berapa|pukul berapa|waktu sekarang|sekarang jam|jam sekarang|berapa jam|waktu wib|jam wib|hari ini tanggal|tanggal berapa|hari apa sekarang/.test(lower);
};

export const buildFallbackReply = (message, memoryFacts = []) => {
  const lower = normalizeText(message);
  const memorySnippet = memoryFacts.length
    ? `(Aku ingat: ${memoryFacts.slice(0, 3).join(", ")})`
    : "";

  if (isTimeQuestion(lower)) {
    return `Sekarang hari ${getCurrentTimeInfo()} WIB. ${memorySnippet || "Ada yang bisa kubantu lagi?"}`;
  }
  if (hasIntentWord(lower, ["dimana", "berbicara", "ngobrol", "chat"]) && hasIntentWord(lower, ["kita", "saya", "aku"])) {
    return `Sekarang kita sedang chat lewat Discord, Alfaa.`;
  }
  if (hasIntentWord(lower, ["bisa", "dapat", "mampu"]) && hasIntentWord(lower, ["edit", "ubah", "akses", "izin", "memory", "memori", "sistem"])) {
    return `Bisa, Alfaa. Aku bisa mengubah memori yang diizinkan lewat backend, tapi tidak punya akses bebas ke seluruh sistem.`;
  }
  if (hasIntentWord(lower, ["discord", "telegram", "web", "private", "message", "dm"]) && hasIntentWord(lower, ["sudah", "kan", "tadi", "barusan", "lagi", "sedang", "chat", "bicara"])) {
    return `Iya, kita sedang chat lewat Discord. Kamu benar—aku seharusnya mengingat konteks itu.`;
  }
  if (hasIntentWord(lower, ["siapa", "nama"])) {
    return `Saya Lucy, asisten AI pribadi yang dibuat oleh Alfaa. ${memorySnippet || "Aku siap membantu berbagai kebutuhanmu!"}`;
  }
  if (hasIntentWord(lower, ["tujuan", "buat", "fungsi"])) {
    return `Saya dibuat sebagai asisten AI pribadi untuk chatting, pengingat, voice assistant, dan integrasi VTube Studio.`;
  }
  if (hasIntentWord(lower, ["fitur", "fiturku", "kemampuan"])) {
    return `Fiturku: chat AI, memori, pengingat, integrasi Discord dan Telegram, voice assistant, VTube Studio, serta simulasi osu!.`;
  }
  if (/terima kasih|makasih|thanks/.test(lower)) {
    return `Sama-sama! Senang bisa membantu kamu 😊`;
  }
  if (hasIntentWord(lower, ["halo", "hai", "hey"])) {
    return `Halo! Saya Lucy. Ada yang bisa kubantu hari ini?`;
  }

  return lower
    ? getFallbackReply()
    : `Heh, Lucy di sini kok. ${memorySnippet ? `${memorySnippet} ` : "Mau ngobrolin apa?"}`;
};
