import { randomUUID } from "crypto";

export class MemoryRepository {
  constructor(database) {
    this.database = database;
    database.pragma("foreign_keys = ON");
    if (database.pragma("foreign_keys", { simple: true }) !== 1) {
      throw new Error("SQLite foreign-key enforcement is required");
    }
    database.exec(`
      CREATE TABLE IF NOT EXISTS memory_records (
        owner_id TEXT NOT NULL,
        memory_id TEXT NOT NULL,
        current_version_id INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','disputed','deleted')),
        deletion_requested_at INTEGER,
        deleted_at INTEGER,
        retention_expires_at INTEGER,
        PRIMARY KEY(owner_id, memory_id),
        CHECK((status = 'deleted') = (deleted_at IS NOT NULL)),
        FOREIGN KEY(owner_id, memory_id, current_version_id)
          REFERENCES memory_versions(owner_id, memory_id, version_id)
          DEFERRABLE INITIALLY DEFERRED
      );
      CREATE TABLE IF NOT EXISTS memory_versions (
        owner_id TEXT NOT NULL,
        memory_id TEXT NOT NULL,
        version_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        category TEXT NOT NULL,
        importance INTEGER NOT NULL CHECK(importance BETWEEN 1 AND 5),
        created_at INTEGER NOT NULL,
        updated_at INTEGER,
        verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_status IN ('unverified','user_confirmed','externally_verified')),
        confidence REAL CHECK(confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
        uncertainty TEXT,
        valid_from INTEGER,
        valid_until INTEGER,
        PRIMARY KEY(owner_id, memory_id, version_id)
      );
      CREATE TABLE IF NOT EXISTS memory_sources (
        owner_id TEXT NOT NULL,
        source_id TEXT NOT NULL,
        source_type TEXT NOT NULL,
        source_ref TEXT,
        created_at INTEGER NOT NULL,
        PRIMARY KEY(owner_id, source_id)
      );
      CREATE TABLE IF NOT EXISTS memory_evidence (
        owner_id TEXT NOT NULL,
        evidence_id TEXT NOT NULL,
        memory_id TEXT NOT NULL,
        version_id INTEGER NOT NULL,
        source_id TEXT NOT NULL,
        excerpt TEXT,
        created_at INTEGER NOT NULL,
        PRIMARY KEY(owner_id, evidence_id),
        FOREIGN KEY(owner_id, memory_id, version_id) REFERENCES memory_versions(owner_id, memory_id, version_id),
        FOREIGN KEY(owner_id, source_id) REFERENCES memory_sources(owner_id, source_id)
      );
      CREATE TABLE IF NOT EXISTS memory_relationships (
        owner_id TEXT NOT NULL,
        relationship_id TEXT NOT NULL,
        source_memory_id TEXT NOT NULL,
        target_memory_id TEXT NOT NULL,
        relationship_type TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY(owner_id, relationship_id),
        CHECK(source_memory_id <> target_memory_id),
        FOREIGN KEY(owner_id, source_memory_id) REFERENCES memory_records(owner_id, memory_id),
        FOREIGN KEY(owner_id, target_memory_id) REFERENCES memory_records(owner_id, memory_id)
      );
    `);
  }

  migrateLegacyDocuments(legacyPath) {
    const sync = this.database.transaction(() => {
      const row = this.database.prepare("SELECT value FROM documents WHERE key=?").get(legacyPath);
      if (!row) return 0;
      let data;
      try { data = JSON.parse(row.value); } catch { return 0; }
      let migrated=0;
      for (const [owner,user] of Object.entries(data.users || {})) {
        for (const [legacyIndex,rawMemory] of (user.items || user.facts || []).entries()) {
          const memory=typeof rawMemory === "string" ? { id: `mem_${legacyIndex}_legacy_${Buffer.from(rawMemory).toString("base64url")}`, content: rawMemory, category: "general", importance: 3, createdAt: Date.now() } : rawMemory;
          if (!memory?.id || typeof memory.content !== "string" || !memory.content.trim()) continue;
          const existing=this.database.prepare("SELECT r.current_version_id,r.status,v.content,v.category,v.importance FROM memory_records r JOIN memory_versions v ON v.owner_id=r.owner_id AND v.memory_id=r.memory_id AND v.version_id=r.current_version_id WHERE r.owner_id=? AND r.memory_id=?").get(owner,memory.id);
          const category=memory.category || "general";
          const importance=Math.min(5,Math.max(1,Number(memory.importance)||3));
          if (!existing) {
            this.database.prepare("INSERT INTO memory_versions(owner_id,memory_id,version_id,content,category,importance,created_at,updated_at) VALUES(?,?,1,?,?,?,?,?)").run(owner,memory.id,memory.content,category,importance,Number(memory.createdAt)||Date.now(),Number(memory.updatedAt)||null);
            this.database.prepare("INSERT INTO memory_records(owner_id,memory_id,current_version_id) VALUES(?,?,1)").run(owner,memory.id);
            migrated++;
          } else if (existing.status === "deleted") {
            this.database.prepare("UPDATE memory_records SET status='active',deleted_at=NULL WHERE owner_id=? AND memory_id=?").run(owner,memory.id);
          } else if (existing.content!==memory.content || existing.category!==category || existing.importance!==importance) {
            const version=existing.current_version_id+1;
            this.database.prepare("INSERT INTO memory_versions(owner_id,memory_id,version_id,content,category,importance,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").run(owner,memory.id,version,memory.content,category,importance,Number(memory.createdAt)||Date.now(),Number(memory.updatedAt)||null);
            const result=this.database.prepare("UPDATE memory_records SET current_version_id=?,status='active',deleted_at=NULL WHERE owner_id=? AND memory_id=? AND current_version_id=?").run(version,owner,memory.id,existing.current_version_id);
            if(result.changes!==1) throw new Error("Stale memory version pointer");
          }
        }
      }
      return migrated;
    });
    return sync();
  }

  markLegacyDeleted(owner, memoryId) {
    return this.database.prepare("UPDATE memory_records SET status='deleted',deleted_at=? WHERE owner_id=? AND memory_id=? AND status<>'deleted'").run(Date.now(),owner,memoryId).changes === 1;
  }

  syncLegacyUser(owner, items) {
    const sync=this.database.transaction(()=>{
      for(const item of items) {
        if(!item?.id || typeof item.content!=="string" || !item.content.trim()) continue;
        const current=this.database.prepare("SELECT v.content,v.category,v.importance FROM memory_records r JOIN memory_versions v ON v.owner_id=r.owner_id AND v.memory_id=r.memory_id AND v.version_id=r.current_version_id WHERE r.owner_id=? AND r.memory_id=?").get(owner,item.id);
        if (!current) this.save(owner,item);
        else if (current.content!==item.content || current.category!==(item.category||"general") || current.importance!==(Number(item.importance)||3)) this.save(owner,item);
      }
    });
    sync();
  }

  hasOwner(owner) {
    return Boolean(this.database.prepare("SELECT 1 FROM memory_records WHERE owner_id=? LIMIT 1").get(owner));
  }

  list(owner) {
    return this.database.prepare(`SELECT v.memory_id AS id,v.content,v.category,v.importance,v.created_at AS createdAt,v.updated_at AS updatedAt,r.status,r.deletion_requested_at AS deletionRequestedAt,r.deleted_at AS deletedAt,r.retention_expires_at AS retentionExpiresAt FROM memory_records r JOIN memory_versions v ON v.owner_id=r.owner_id AND v.memory_id=r.memory_id AND v.version_id=r.current_version_id WHERE r.owner_id=? AND r.status<>'deleted' ORDER BY v.created_at,v.memory_id`).all(owner);
  }

  save(owner, item) {
    const save = this.database.transaction(() => {
      const existing = this.database.prepare("SELECT current_version_id,status FROM memory_records WHERE owner_id=? AND memory_id=?").get(owner, item.id);
      if (!existing) {
        this.database.prepare("INSERT INTO memory_versions(owner_id,memory_id,version_id,content,category,importance,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").run(owner,item.id,1,item.content,item.category,item.importance,item.createdAt,item.updatedAt || null);
        this.database.prepare("INSERT INTO memory_records(owner_id,memory_id,current_version_id) VALUES(?,?,1)").run(owner,item.id);
      } else if (existing.status === "deleted") {
        this.database.prepare("UPDATE memory_records SET status='active',deleted_at=NULL WHERE owner_id=? AND memory_id=?").run(owner,item.id);
        const next=existing.current_version_id+1;
        this.database.prepare("INSERT INTO memory_versions(owner_id,memory_id,version_id,content,category,importance,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").run(owner,item.id,next,item.content,item.category,item.importance,item.createdAt,item.updatedAt||null);
        this.database.prepare("UPDATE memory_records SET current_version_id=? WHERE owner_id=? AND memory_id=?").run(next,owner,item.id);
      } else {
        const next = existing.current_version_id + 1;
        this.database.prepare("INSERT INTO memory_versions(owner_id,memory_id,version_id,content,category,importance,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)").run(owner,item.id,next,item.content,item.category,item.importance,item.createdAt,item.updatedAt || null);
        const result = this.database.prepare("UPDATE memory_records SET current_version_id=? WHERE owner_id=? AND memory_id=? AND current_version_id=?").run(next,owner,item.id,existing.current_version_id);
        if (result.changes !== 1) throw new Error("Stale memory version pointer");
      }
    });
    save();
    return item;
  }

  addSource(owner, type, ref = null) {
    const id = randomUUID();
    this.database.prepare("INSERT INTO memory_sources(owner_id,source_id,source_type,source_ref,created_at) VALUES(?,?,?,?,?)").run(owner,id,type,ref,Date.now());
    return id;
  }

  addEvidence(owner, memoryId, versionId, sourceId, excerpt = null) {
    const id = randomUUID();
    this.database.prepare("INSERT INTO memory_evidence(owner_id,evidence_id,memory_id,version_id,source_id,excerpt,created_at) VALUES(?,?,?,?,?,?,?)").run(owner,id,memoryId,versionId,sourceId,excerpt,Date.now());
    return id;
  }

  addRelationship(owner, sourceId, targetId, type) {
    if (sourceId === targetId) throw new TypeError("Self relationships are not supported");
    const id = randomUUID();
    this.database.prepare("INSERT INTO memory_relationships(owner_id,relationship_id,source_memory_id,target_memory_id,relationship_type,created_at) VALUES(?,?,?,?,?,?)").run(owner,id,sourceId,targetId,type,Date.now());
    return id;
  }
}
