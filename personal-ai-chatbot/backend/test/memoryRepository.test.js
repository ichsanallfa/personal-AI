import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";

const root=fs.mkdtempSync(path.join(os.tmpdir(),"lucy-memory-repository-"));
process.env.RUNTIME_DIR=path.join(root,"runtime");
process.env.SQLITE_DB_PATH=path.join(root,"isolated.sqlite");
const [{db,writeDocument,readDocument},{MemoryService},{MemoryRepository}]=await Promise.all([import("../src/storage/sqliteStorage.js"),import("../src/services/memory/memoryService.js"),import("../src/services/memory/memoryRepository.js")]);
const repository=new MemoryRepository(db);
const service=new MemoryService();
const {USER_MEMORY_FILE}=await import("../src/config/paths.js");

test("WP1 migration is idempotent, non-destructive, and preserves current content",()=>{
  const key="legacy-user-memory";
  const legacy={users:{alice:{items:[{id:"m1",content:"I prefer tea",category:"preference",importance:4,createdAt:100}]}}};
  writeDocument(key,legacy);
  assert.equal(repository.migrateLegacyDocuments(key),1);
  const multiKey="legacy-multi-user";
  writeDocument(multiKey,{users:{alice:{items:[{id:"m1",content:"I prefer tea",category:"preference",importance:4,createdAt:100}]},bob:{items:[{id:"b1",content:"Bob likes coffee",category:"general",importance:3,createdAt:101}]}}});
  assert.equal(repository.migrateLegacyDocuments(multiKey),1);
  assert.deepEqual(repository.list("alice").map(({id,content})=>({id,content})),[{id:"m1",content:"I prefer tea"}]);
  assert.equal(repository.list("bob")[0].content,"Bob likes coffee");
  assert.deepEqual(JSON.parse(db.prepare("SELECT value FROM documents WHERE key=?").get(key).value),legacy);
  repository.save("alice",{id:"m1",content:"I like herbal tea",category:"preference",importance:4,createdAt:100,updatedAt:200});
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM memory_versions WHERE owner_id='alice' AND memory_id='m1'").get().n,2);
  assert.equal(repository.list("alice")[0].content,"I like herbal tea");
  assert.equal(JSON.parse(db.prepare("SELECT value FROM documents WHERE key=?").get(key).value).users.alice.items[0].content,"I prefer tea");
  const staleKey="legacy-catch-up";
  writeDocument(staleKey,{users:{alice:{items:[{id:"m1",content:"I like herbal tea",category:"preference",importance:4,createdAt:100,updatedAt:200}]}}});
  assert.equal(repository.migrateLegacyDocuments(staleKey),0);
  assert.equal(repository.list("alice").find(({id})=>id==="m1").content,"I like herbal tea");
});

test("WP1 memory service keeps add, update, and legacy delete in normalized parity",()=>{
  service.initialize({coreMemoryFile:path.join(root,"core.json"),userMemoryFile:USER_MEMORY_FILE,sessionMemoryFile:path.join(root,"session.json"),legacyRoot:path.join(root,"legacy")});
  const user=`wp1-${Date.now()}`;
  writeDocument(USER_MEMORY_FILE,{users:{}});
  const added=service.addUserMemoryItem(user,"I enjoy green tea", "preference",4);
  assert.ok(added);
  assert.equal(repository.list(user)[0].content,"I enjoy green tea");
  assert.equal(readDocument(USER_MEMORY_FILE,{users:{}}).users[user].items[0].content,"I enjoy green tea");
  const updated=service.updateUserMemoryItem(user,added.id,{content:"I enjoy jasmine tea",category:"preference",importance:4});
  assert.equal(updated.content,"I enjoy jasmine tea");
  assert.equal(repository.list(user)[0].content,"I enjoy jasmine tea");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM memory_versions WHERE owner_id=? AND memory_id=?").get(user,added.id).n,2);
  service.deleteUserMemoryItem(user,added.id);
  assert.equal(readDocument(USER_MEMORY_FILE,{users:{}}).users[user].items.length,0);
  assert.equal(repository.list(user).length,0);
  const record=db.prepare("SELECT status,deleted_at FROM memory_records WHERE owner_id=? AND memory_id=?").get(user,added.id);
  assert.equal(record.status,"deleted");
  assert.ok(record.deleted_at);
});

test("WP1 repository enforces owner-scoped evidence and relation invariants",()=>{
  repository.save("alice",{id:"m2",content:"Another memory",category:"general",importance:3,createdAt:100});
  assert.throws(()=>repository.addRelationship("alice","m1","missing","related"),/FOREIGN KEY/);
  assert.throws(()=>repository.addRelationship("alice","m1","m1","related"),/Self relationships/);
  assert.throws(()=>repository.addRelationship("bob","m1","m2","related"),/FOREIGN KEY/);
  assert.throws(()=>repository.addEvidence("alice","m1",99,"missing"),/FOREIGN KEY/);
  const source=repository.addSource("alice","chat","msg-1");
  assert.ok(repository.addEvidence("alice","m1",1,source,"tea preference"));
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
});

test("WP1 failed deferred pointer commit rolls back and connection remains usable",()=>{
  db.exec("BEGIN");
  db.prepare("INSERT INTO memory_records(owner_id,memory_id,current_version_id) VALUES('rollback','bad',1)").run();
  assert.throws(()=>db.exec("COMMIT"),/FOREIGN KEY/);
  db.exec("ROLLBACK");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM memory_records WHERE owner_id='rollback'").get().n,0);
  db.prepare("INSERT INTO memory_sources(owner_id,source_id,source_type,created_at) VALUES('ok','s','test',1)").run();
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM memory_sources WHERE owner_id='ok'").get().n,1);
});

test.after(()=>{db.close();fs.rmSync(root,{recursive:true,force:true});});
