import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lucy-sql-self-test-"));
process.env.SQLITE_DB_PATH = path.join(tempRoot, "runtime.sqlite");
process.env.RUNTIME_DIR = path.join(tempRoot, "runtime");

const [{ db, closeDatabase }, { purgeKeywordFromDatabase, inspectDatabase, mutateDatabaseRecord }, { aiService }, { ROLES }] = await Promise.all([
  import("../src/storage/sqliteStorage.js"),
  import("../src/services/memory/sqlSelfManager.js"),
  import("../src/services/ai/aiService.js"),
  import("../src/config/constants.js"),
]);

test("Owner-only purgeKeywordFromDatabase deletes Tailwind across tables and non-owner is blocked", async (t) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS memories (id INTEGER PRIMARY KEY, content TEXT);
    CREATE TABLE IF NOT EXISTS topics (id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE IF NOT EXISTS chat_messages (id INTEGER PRIMARY KEY, message TEXT);
  `);
  db.prepare("INSERT INTO memories (content) VALUES (?)").run("User suka Tailwind CSS");
  db.prepare("INSERT INTO topics (name) VALUES (?)").run("Tailwind");
  db.prepare("INSERT INTO chat_messages (message) VALUES (?)").run("Lagi belajar tailwind nih");

  let llmCalls = 0;
  const origGetProvider = aiService.getProvider.bind(aiService);
  aiService.getProvider = () => ({
    name: "sqlMock",
    isAvailable: () => true,
    generateCompletion: async (options) => {
      llmCalls += 1;
      return `Hasil: ${options.systemPrompt.includes("totalDeleted") ? "terhapus" : "ditolak"}`;
    },
  });
  t.after(() => { aiService.getProvider = origGetProvider; });

  // Non-owner cannot purge
  const nonOwnerRes = await aiService.generateReply({
    userId: "public-user",
    userRole: ROLES.PUBLIC,
    isOwner: false,
    message: "hapus semua tentang tailwind",
    chatHistory: [],
  });
  assert.equal(llmCalls, 1);
  assert.match(nonOwnerRes.reply, /ditolak/i);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM memories WHERE content LIKE '%tailwind%'").get().c, 1);

  // Owner can purge
  const ownerRes = await aiService.generateReply({
    userId: "owner-user",
    userRole: ROLES.OWNER,
    isOwner: true,
    message: "hapus semua tentang tailwind",
    chatHistory: [],
  });
  assert.equal(llmCalls, 2);
  assert.match(ownerRes.reply, /terhapus/i);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM memories WHERE content LIKE '%tailwind%'").get().c, 0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM topics WHERE name LIKE '%Tailwind%'").get().c, 0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM chat_messages WHERE message LIKE '%tailwind%'").get().c, 0);
});

test("inspectDatabase supports SELECT and summary, and blocks DROP TABLE", () => {
  const summary = inspectDatabase({ database: db });
  assert.equal(summary.mode, "summary");
  assert.ok(summary.tables.some((t) => t.table === "memories"));

  const selectRes = inspectDatabase({ sqlQuery: "SELECT name FROM sqlite_master WHERE type='table' LIMIT 5", database: db });
  assert.equal(selectRes.mode, "sql");
  assert.ok(selectRes.count >= 1);

  assert.throws(() => inspectDatabase({ sqlQuery: "DROP TABLE memories", database: db }), /ditolak/i);
  assert.throws(() => purgeKeywordFromDatabase("%", { database: db }), /minimal 2 karakter/i);
  assert.throws(() => mutateDatabaseRecord({ operation: "DROP", table: "memories", database: db }), /ditolak/i);
});

test.after(() => {
  closeDatabase();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
