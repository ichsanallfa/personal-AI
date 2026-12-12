import { db } from "../../storage/sqliteStorage.js";

const EXCLUDED_TABLES = new Set(["users", "auth_tokens", "sessions"]);
const FORBIDDEN_SQL_PATTERN = /\b(?:DROP|ALTER|DELETE|UPDATE|INSERT|REPLACE|TRUNCATE|ATTACH|DETACH|VACUUM|PRAGMA|CREATE)\b/i;

export const listSafeTables = (database = db) => {
  return database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((r) => r.name)
    .filter((name) => !EXCLUDED_TABLES.has(name.toLowerCase()));
};

const getTableColumns = (database, table) => {
  return database.prepare(`PRAGMA table_info("${table.replace(/"/g, '""')}")`).all().map((c) => c.name);
};

export const purgeKeywordFromDatabase = (keyword, { database = db } = {}) => {
  const clean = String(keyword || "").trim();
  if (clean.length < 2 || /^[%_]+$/.test(clean)) {
    throw new Error("Keyword minimal 2 karakter dan bukan wildcard kosong.");
  }
  const pattern = `%${clean.toLocaleLowerCase()}%`;
  const tables = listSafeTables(database);
  const deletedByTable = {};
  let totalDeleted = 0;

  const tx = database.transaction(() => {
    for (const table of tables) {
      const safeTable = `"${table.replace(/"/g, '""')}"`;
      const cols = getTableColumns(database, table);
      if (!cols.length) continue;

      if (table === "cognitive_brain_state") {
        const rows = database.prepare(`SELECT owner_id, recent_pings_json FROM ${safeTable}`).all();
        for (const row of rows) {
          try {
            const arr = JSON.parse(row.recent_pings_json || "[]");
            if (Array.isArray(arr)) {
              const filtered = arr.filter((item) => !String(item).toLocaleLowerCase().includes(clean.toLocaleLowerCase()));
              if (filtered.length !== arr.length) {
                database.prepare(`UPDATE ${safeTable} SET recent_pings_json = ? WHERE owner_id = ?`).run(JSON.stringify(filtered), row.owner_id);
              }
            }
          } catch {
            // ignore malformed json
          }
        }
        continue;
      }

      const whereClause = cols.map((c) => `LOWER(CAST("${c.replace(/"/g, '""')}" AS TEXT)) LIKE ?`).join(" OR ");
      const params = cols.map(() => pattern);
      const res = database.prepare(`DELETE FROM ${safeTable} WHERE ${whereClause}`).run(...params);
      if (res.changes > 0) {
        deletedByTable[table] = res.changes;
        totalDeleted += res.changes;
      }
    }
  });
  tx();

  return { keyword: clean, totalDeleted, deletedByTable };
};

export const inspectDatabase = ({ table = null, keyword = null, sqlQuery = null, limit = 15, database = db } = {}) => {
  const safeLimit = Math.min(25, Math.max(1, Number(limit) || 15));
  if (sqlQuery) {
    const trimmed = String(sqlQuery).trim().replace(/;+\s*$/, "");
    if (!/^(?:SELECT|WITH)\b/i.test(trimmed) || trimmed.includes(";") || FORBIDDEN_SQL_PATTERN.test(trimmed)) {
      throw new Error("Query ditolak: hanya SELECT/WITH tunggal tanpa mutasi atau DDL yang diizinkan.");
    }
    const rows = database.prepare(trimmed).all().slice(0, safeLimit);
    return { mode: "sql", count: rows.length, rows };
  }

  const tables = listSafeTables(database);
  if (keyword) {
    const clean = String(keyword).trim().toLocaleLowerCase();
    const pattern = `%${clean}%`;
    const matches = {};
    for (const t of tables) {
      if (table && t !== table) continue;
      const safeT = `"${t.replace(/"/g, '""')}"`;
      const cols = getTableColumns(database, t);
      if (!cols.length) continue;
      const whereClause = cols.map((c) => `LOWER(CAST("${c.replace(/"/g, '""')}" AS TEXT)) LIKE ?`).join(" OR ");
      const rows = database.prepare(`SELECT * FROM ${safeT} WHERE ${whereClause} LIMIT ?`).all(...cols.map(() => pattern), safeLimit);
      if (rows.length > 0) matches[t] = rows;
    }
    return { mode: "keyword", keyword, matches };
  }

  if (table && tables.includes(table)) {
    const safeT = `"${table.replace(/"/g, '""')}"`;
    const rows = database.prepare(`SELECT * FROM ${safeT} LIMIT ?`).all(safeLimit);
    return { mode: "table", table, count: rows.length, rows };
  }

  const summary = tables.map((t) => {
    const safeT = `"${t.replace(/"/g, '""')}"`;
    const count = database.prepare(`SELECT COUNT(*) AS count FROM ${safeT}`).get().count;
    return { table: t, count };
  });
  return { mode: "summary", tables: summary };
};

export const mutateDatabaseRecord = ({ operation, table, id = null, column = null, value = null, keyword = null, database = db } = {}) => {
  const op = String(operation || "").toUpperCase().trim();
  if (!["DELETE", "UPDATE"].includes(op)) {
    throw new Error("Operasi ditolak: hanya DELETE atau UPDATE terarah yang diizinkan.");
  }
  const tables = listSafeTables(database);
  if (!table || !tables.includes(table)) {
    throw new Error(`Tabel "${table}" tidak ditemukan atau tidak diizinkan.`);
  }
  const safeT = `"${table.replace(/"/g, '""')}"`;
  const cols = getTableColumns(database, table);
  const idCol = cols.find((c) => c === "id" || c.endsWith("_id")) || cols[0];

  if (op === "DELETE") {
    if (id !== null && id !== undefined) {
      const res = database.prepare(`DELETE FROM ${safeT} WHERE "${idCol}" = ?`).run(id);
      return { operation: "DELETE", table, deleted: res.changes };
    }
    if (keyword) {
      const pattern = `%${String(keyword).trim().toLocaleLowerCase()}%`;
      const whereClause = cols.map((c) => `LOWER(CAST("${c.replace(/"/g, '""')}" AS TEXT)) LIKE ?`).join(" OR ");
      const res = database.prepare(`DELETE FROM ${safeT} WHERE ${whereClause}`).run(...cols.map(() => pattern));
      return { operation: "DELETE", table, deleted: res.changes };
    }
    throw new Error("DELETE membutuhkan id atau keyword.");
  }

  if (!column || !cols.includes(column) || id === null || id === undefined) {
    throw new Error("UPDATE membutuhkan id dan nama kolom yang valid.");
  }
  const res = database.prepare(`UPDATE ${safeT} SET "${column.replace(/"/g, '""')}" = ? WHERE "${idCol}" = ?`).run(value, id);
  return { operation: "UPDATE", table, updated: res.changes };
};
