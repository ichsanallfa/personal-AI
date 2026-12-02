# Lucy Personal AI — Phase 1 / Step 6: Final Technical Specification

**Revision date:** 2026-11-27 (Cycle 19)
**Mode:** Final design consolidation; no implementation authorization
**Authority:** Owner-accepted Phases 0 and Steps 1–5; current code determines implementation; this specification determines proposed Phase 2 blueprint only after owner acceptance.
**Current status (2026-12-02):** Phase 2 COMPLETED (`WP0–WP8 COMPLETED`). WP8 verification: backend tests 175/175 pass; frontend lint/build pass. D-14 OWNER DEFERRED; no deletion/sanitization behavior implemented. Post-Phase 2 Backlog recorded below. Historical authorization snapshots remain historical.

## 1. Authority, Status, and Evidence Rules

### 1.1 Authority order

1. Explicit owner decisions/approvals.
2. Latest accepted design and amendments within their stated scope.
3. Earlier accepted design where later amendment does not replace it.
4. Current source for implementation behavior.
5. Current tests/results for tested behavior only.
6. Historical reports and context for historical claims.
7. Agent inference is not authority.

Conflicts must be stated, not silently resolved. “FINAL” in a filename alone does not establish authority.

### 1.2 Evidence labels

- **IMPLEMENTED:** code exists.
- **CURRENTLY VERIFIED:** current source or fresh test output supports claim.
- **HISTORICAL REPORT / TEST RESULT:** prior evidence, not a current run.
- **OWNER ACCEPTED:** explicit owner status provided.
- **INDEPENDENTLY REVIEWED:** reviewer status provided.
- **PROPOSED:** target design, not implemented.
- **DEFERRED:** intentionally postponed.
- **UNKNOWN / REQUIRES VERIFICATION:** evidence missing.
- **NOT STARTED:** no implementation performed.

One capability can be implemented, verified, and owner-accepted independently or not.

### 1.3 Normative Scope and Governance Applicability

Within this document, sections, algorithms, and tables designated as **normative** define the intended internal technical requirements and decision logic of the proposed Step 6 blueprint. This internal normative designation ensures that the design is self-consistent and mathematically auditable.

However, normative language within this proposed blueprint MUST NOT be misconstrued as owner acceptance or implementation authorization:
1. **Scope within Proposed Blueprint:** Normative statements (such as `MUST`, `REQUIRED`, `CANONICAL`) are binding for the internal consistency of this proposed specification only.
2. **Owner Acceptance Boundary:** A normative rule inside this proposed specification does NOT independently signify that:
   - The project owner has accepted proposed decisions D-12 through D-15 (including the D-14 privacy-deletion proposal);
   - Any proposed architectural change or schema has been approved;
   - Implementation has been authorized;
   - Current codebase already implements this behavior; or
   - Any automated or manual test has passed.
   Owner-accepted architecture remains strictly bounded by Phase 0, Phase 1 Steps 1–5 (Step 5 R6 approved 2026-11-16), and decisions D-01 through D-11.
3. **Prerequisites for Implementation:** Moving any proposed design into implementation strictly requires four distinct governance gates:
   - (a) Independent technical review of Step 6 with zero unresolved P1 findings;
   - (b) Explicit owner acceptance of Step 6;
   - (c) Explicit owner disposition (ACCEPT / REJECT / DEFER) of proposed decisions D-12 through D-15; and
   - (d) Separate, explicit owner authorization to commence Phase 2.
   WP1+ implementation remains **NOT AUTHORIZED**; WP0 (Baseline & Diagnosis) is authorized under Gate B (OWNER ACCEPTED, 2026-11-30).

## 2. Project and Accepted Constraints

Lucy is a personal AI intended to develop as a Hybrid Cognitive System. Target cognition is implementable software behavior, not a claim of consciousness.

### LLM authority

LLM interprets, reasons, and proposes hypotheses, alternatives, questions, goals, decisions, reflections, evaluation suggestions, and memory/action proposals.

### Backend authority

Backend owns identity, policy, context, memory, authoritative state, validation, permissions, approval, task/action lifecycle, execution, outcomes, retry/recovery, privacy, and evaluation integrity.

**LLM proposes; backend validates and owns state.** No direct privileged action or authoritative mutation from raw LLM output.

### Technical constraints

- Windows 10; Intel i5-3470; 12 GB RAM; no discrete GPU.
- Node.js, Express, ESM, React, Vite, SQLite, `better-sqlite3`, legacy JSON compatibility.
- OpenRouter, Gemini, OpenAI, Mock.
- External inference; lightweight local backend; bounded concurrency/context/API costs.
- SQLite stays primary. No Redis, PostgreSQL, Kafka, vector database, or microservices without concrete evidence and owner approval.
- Modular monolith, incremental extensions, preserve Phase 0.

## 3. Acceptance and Implementation Status

| Work | Status |
|---|---|
| Phase 0 — Task 01B | OWNER ACCEPTED |
| Phase 1 — Step 1 | OWNER ACCEPTED |
| Phase 1 — Step 2 R1–R4 | OWNER ACCEPTED |
| Phase 1 — Step 3 | OWNER ACCEPTED |
| Phase 1 — Step 4 R1–R4.4 | OWNER ACCEPTED |
| Phase 1 — Step 5 R6 | OWNER ACCEPTED (2026-11-16) |
| Phase 1 — Step 6 | OWNER ACCEPTED (2026-11-29, chat decision) — verified baseline hashes recorded in the Revision Report |
| WP0 | COMPLETED (2026-11-30) — 133/133 backend tests; frontend lint/build passed; D-09 ambiguous retry, reminder-loss, and premature history projection recorded |
| WP1 | COMPLETED — OWNER AUTHORIZED; Alternative B; no denormalized snapshot; five structures, migration, repository/parity verified (2026-11-30) |
| WP2 | COMPLETED — OWNER AUTHORIZED; context assembler, budgets, simple-chat path, feature-flag rollback (141/141 backend tests) |
| WP3 | COMPLETED — OWNER AUTHORIZED; typed trace context, non-authoritative proposals, schema/evidence validation |
| WP4 | COMPLETED — OWNER AUTHORIZED; durable adapter latch, D-09 fail-closed retry, atomic SQLite reminders (155/155 backend tests) |
| WP5 | COMPLETED — OWNER AUTHORIZED; runtime operations, D-07 approval lifecycle/risk matrix, action executor reusing WP4 adapter latch, kill switch, bounded concurrency, and fencing recovery (160/160 backend tests) |
| WP6 | COMPLETED — OWNER AUTHORIZED; cognitive goals, curiosity engine, D-04 decision engine, outcome evaluator, non-mutating learning candidates, and `/api/cognitive` routes (165/165 backend tests) |
| WP7 | COMPLETED — OWNER AUTHORIZED; K1–K8 evaluation/trace redaction (D-10), evidence-backed reflection manager, controlled self-improvement sandbox/approval/rollback, and `/api/evaluation` routes (171/171 backend tests) |
| WP8 | COMPLETED — OWNER AUTHORIZED; Phase 2 integration/regression, `MEMORY_NORMALIZED_CUTOVER` & feature-flag rollback readiness, and full cross-layer verification (175/175 backend tests) |
| Gate B | OWNER ACCEPTED (2026-11-30) — WP1 execution authorized after WP0 completion |
| Decision D-14 | OWNER DEFERRED (confirmed 2026-11-30) — deletion/sanitization prohibited absent further owner disposition |
| Phase 2 — Implementation | Phase 2 COMPLETED (WP0–WP8 COMPLETED); Post-Phase 2 Backlog open for D-14 and deferred hardening |

R14A–R14E files do not exist in docs/.  The claim that R14E reported 96 tests passed, 0 failed, `NODE_EXIT_CODE=0` is traceable only to project context and is UNVERIFIED from docs/; it was not re-run for Step 6.

## 4. Current Architecture and Evidence Baseline

### 4.1 Current components

Current paths inspected or identified in prior audits; this documentation-only revision did not re-audit source behavior:

- `backend/src/app.js`: Express middleware and route composition; initializes HTTP handler tracking.
- `backend/src/server.js`: startup, HTTP closure, handler waiting, scheduler/service drain, conditional SQLite close.
- `backend/src/services/ai/aiService.js`: provider choice, prompt construction, memory processing, response call.
- `backend/src/services/memory/memoryService.js`: core/user/temporary memory, extraction and validation.
- `backend/src/services/memory/chatHistoryService.js`: actual chat history path (not under `services/ai/`).
- `backend/src/services/ai/proactiveThoughtService.js`: proactive eligibility/generation/scheduler/dispatch coordination.
- `backend/src/services/ai/proactiveOutbox.js`: durable proactive state and channel dispatch.
- `backend/src/storage/sqliteStorage.js`: `documents` table, WAL, busy timeout, document transactions.
- `backend/src/storage/jsonStorage.js`: legacy JSON compatibility backed by SQLite.
- `backend/src/middlewares/auth.middleware.js`, `role.middleware.js`: authentication and role authorization.
- `backend/src/services/reminder/reminderService.js`: persisted reminders and timer-based dispatch.

Current source has no established Cognitive Orchestrator, general goal lifecycle, human approval workflow for cognitive actions, structured cognitive trace store, general outcome evaluator, or reflection/learning engine. Target modules below remain PROPOSED.

### 4.2 Current chat behavior

`chat.controller.js` loads recent chat history, updates proactive activity, calls `aiService.generateReply()`, then appends the assistant reply. `aiService` processes memory actions, reloads core/user memory, builds the system prompt, calls provider, and returns cleaned text. This is implemented AI orchestration, not a structured multi-stage reasoning record.

### 4.3 Current memory behavior

SQLite `documents(key,value,updated_at)` holds JSON values. `memoryService` supports core, user, temporary memory, extraction, updates/deletes and sensitive-marker filtering. `chatHistoryService` stores bounded recent conversations. No normalized memory tables, semantic ranking, general provenance/verification/version history, or conflict-resolution engine are implemented.

### 4.4 Current proactive and reminder behavior

Proactive outbox is durable, channel-specific, deduplicated, leased, and retried with bounded attempts. It remains delivery infrastructure. Current proactive history insertion happens before channel acceptance. In-app notifications use process memory and are not restart-durable.

**Historical reports; source UNVERIFIED:** `PROACTIVE_RELIABILITY_IMPLEMENTATION.md` reports HTTP 429/5xx and network errors can retry; 60-second lease allows retry after worker loss; semantics described as bounded at-least-once. R7 §8 also reports retry after timeout/SIGKILL. If an external effect is ambiguous, automatic retry without verified safety evidence deviates from accepted D-09. WP0 must test this as a hypothesis, not assume current source behavior. WP4 acceptance includes replacing at-least-once retry on ambiguous outcomes with Section 8.1 Branch A/B authorization rules.

`reminderService.js` removes due reminders before asynchronous dispatch. A later dispatch failure may lose the reminder. This is a limitation reported by prior static audit, not independently re-verified during Review Cycle 5; durable reminder handoff is PROPOSED, not implemented.

External Telegram/Discord provider acceptance does not prove user read and does not guarantee exactly-once delivery.

### 4.5 Historical test evidence

No standalone R14A–R14E files exist in `docs/`. The 96-test claim is traceable only to project context and is UNVERIFIED from docs/; it is historical, not a fresh Step 6 test run.

`backend/test/r10ConcurrencyVerification.test.js` and `docs/lucy-development/PROACTIVE_RELIABILITY_R10_VERIFICATION.md` describe physical-file SQLite and forked-process tests. They were not rerun here.

### 4.6 Historical source and Git snapshot (historical baseline, unverified at Cycle 19)

- Inspected Git HEAD: `98063c4e31217b13971478c5a151282b7ff61bca` (`Harden proactive reliability and shutdown lifecycle`).
- Initial and final repository status: `?? docs/architecture/`; architecture documents are untracked in Git. `git diff` therefore does not represent their content changes. **SUPERSEDED — see current git status.**
- Tracked source diff at inspection: none. This identifies repository state only; it does not independently verify current source behavior.
- Source claims in Sections 4.1–4.5 remain based on prior source audits and historical reports unless explicitly stated otherwise. No full source audit or test run was performed for Cycle 19. Exact date/cycle of the initial source snapshot remains historical context.

## 5. Target System Architecture

### 5.1 Module responsibility matrix

| Module/boundary | Responsibility | Inputs → Outputs | Authoritative state | Current status | Permission/failure boundary |
|---|---|---|---|---|---|
| Interaction Layer | HTTP/UI/bot input and response transport | Request/event → normalized envelope/response | None | IMPLEMENTED partially (`app.js`, controllers, bots) | Authenticate/validate; return safe errors |
| Identity & Policy | Resolve caller, owner, role, policy | Credentials/context → identity/policy | Auth identity/config | IMPLEMENTED for route roles | Authorization is not per-action human approval |
| Memory subsystem | Validate, retrieve, persist memory | Candidate/query → record/reference | SQLite-backed documents today; normalized model PROPOSED | IMPLEMENTED baseline; target EXTEND | Owner scope, provenance, sensitivity, conflict checks |
| Context Assembler | Build bounded context | Input + memory/history/goal refs → context package | No durable authority | PROPOSED | Access-filter every source; budget context |
| Cognitive Orchestrator | Coordinate cognitive operation | Input/context → typed proposals and result refs | Operation state (future) | PROPOSED | LLM output remains non-authoritative |
| LLM adapters | Normalize provider calls/results | Typed request → provider result/error | None | IMPLEMENTED provider classes, EXTEND contract | Timeouts, budgets, output parsing; no direct tools |
| Curiosity Engine | Propose questions from knowledge gaps | Context/gaps → curiosity proposal | Curiosity state (future) | NOT IMPLEMENTED | Relevance/frequency/privacy validation |
| Goal Manager | Goal lifecycle and progress | Proposals/events → goal state | Goal records (future) | NOT IMPLEMENTED; reminders are not goals | Owner scope, transition validation |
| Decision Engine | Compare options, evidence, risks, expected outcomes | Context/proposals → decision record | Decision record (future) | NOT IMPLEMENTED | Cannot execute action |
| Approval Manager | Record explicit human decisions | Approval request → approved/rejected/expired | Approval record (future) | NOT IMPLEMENTED | Role authorization alone is insufficient |
| Action Executor | Execute validated side effects | Authorized action → attempt/result | Action/attempt records (future) | Integrations exist; common boundary NOT IMPLEMENTED | Revalidate permission, idempotency, limits |
| Outcome Evaluator | Compare expected and observed outcomes | Decision/action refs + results → outcome | Outcome record (future) | NOT IMPLEMENTED | Unknown stays unknown; no false success |
| Learning Manager | Create evidence-aware learning candidates | Outcomes/corrections → candidates | Candidate records (future) | NOT IMPLEMENTED | No automatic core identity/policy edits |
| Reflection Manager | Evaluate prior behavior/outcomes | Trace/outcome/evaluation refs → reflection proposal | Reflection history (future) | NOT IMPLEMENTED | Evidence-based; not self-themed chat |
| Runtime Manager | Schedule, queue, resume, cancel, recover operations | Events/deadlines → operation state | Operation/task state (future) | Partial runtime exists in reminders/proactive | Bounded concurrency, lease/recovery, kill switch |
| Proactive Outbox | Durable channel delivery | Logical message/target → dispatch attempts | Existing proactive SQLite tables | IMPLEMENTED for proactive delivery | Not universal task/goal engine |
| Evaluation & Observability | Structured traces, quality/regression metadata | Stage events/results → evaluation metadata | Future evaluation history | Logs/tests exist; cognitive evaluator NOT IMPLEMENTED | Minimize/redact; no private chain-of-thought |
| Persistence | SQLite transactions and compatibility | Domain operations → durable records | SQLite | IMPLEMENTED documents/outbox; normalized memory PROPOSED | Short transactions; FK checks; backups deferred |

### 5.2 Overall architecture diagram

```mermaid
flowchart TB
  UI[Web / Bots / API] --> INT[Interaction Layer]
  INT --> IP[Identity and Policy]
  INT --> ROUTE{Simple, Memory, Cognitive, Proactive}
  IP --> ROUTE

  ROUTE --> CTX[Context Assembler]
  CTX --> MEM[Memory and Retrieval]
  CTX --> COG[Cognitive Orchestrator]
  COG --> LLM[Provider Adapters]
  LLM --> EXT[OpenRouter / Gemini / OpenAI / Mock]
  COG --> CUR[Curiosity Proposals]
  COG --> GOAL[Goal Manager]
  COG --> DEC[Decision Engine]
  DEC --> APPROVAL[Approval Manager]
  APPROVAL --> EXEC[Action Executor]
  EXEC --> OUTCOME[Outcome Evaluator]
  OUTCOME --> LEARN[Learning Candidates]
  OUTCOME --> REFLECT[Reflection Manager]
  COG --> OBS[Evaluation and Observability]
  EXEC --> OBS
  OUTCOME --> OBS
  GOAL --> RUNTIME[Runtime Manager]
  RUNTIME --> OUTBOX[Proactive/Delivery Outbox]
  OUTBOX --> CHANNELS[Telegram / Discord / Web Projection]
  MEM --> DB[(SQLite)]
  GOAL --> DB
  DEC --> DB
  APPROVAL --> DB
  EXEC --> DB
  OBS --> DB
```

### 5.3 Minimal Module Communication Contracts

Proposed conceptual metadata contracts establishing minimum communication boundaries between cognitive modules before Phase 2. These define architectural shape without requiring premature code or concrete interface implementations.

#### 5.3.1 Reasoning Proposal

LLM-proposed payload: `proposal_type`, `schema_version`, `payload`, proposed evidence references, uncertainty metadata, model-output metadata, correlation hint. Backend-generated envelope: `proposal_id`, `operation_id`, authenticated owner scope, schema/evidence validation results, authoritative creation time, persistence result, lifecycle.
```text
LLM payload: proposal_type, schema_version, payload, proposed_evidence_references, uncertainty_metadata, model_output_metadata, correlation_hint
Backend envelope: proposal_id, operation_id, owner_scope, validation_results, created_at, persistence_result, lifecycle
```

#### 5.3.2 Memory Mutation Proposal

LLM-proposed payload: target memory reference, proposed change, provenance/evidence references, rationale summary. Backend-generated envelope: `candidate_id`, authenticated owner scope, target/evidence existence and ownership validation, sensitivity/conflict result, approval requirement, created time, persistence result.
```text
LLM payload: target_memory_reference, proposed_change, provenance_references, proposed_evidence_references, rationale_summary
Backend envelope: candidate_id, owner_scope, target/evidence_validation, sensitivity_conflict_result, approval_requirement, created_at, persistence_result
```

#### 5.3.3 Decision Proposal

LLM/module-proposed payload: alternatives, evidence references, risk hints, expected outcome, uncertainty metadata. Backend-generated envelope: `decision_id`, `operation_id`, authenticated owner scope, evidence/policy validation, authoritative risk classification, creation time, persistence and lifecycle.
```text
LLM payload: proposed_alternatives, proposed_evidence_references, proposed_risk_hints, expected_outcome, uncertainty_metadata
Backend envelope: decision_id, operation_id, owner_scope, evidence_policy_validation, authoritative_risk, created_at, persistence_result, lifecycle
```

#### 5.3.4 Action Proposal

LLM-proposed payload: action type, proposed target/resource scope, requested parameters, idempotency hint, risk hint. Backend-generated envelope: `action_id`, `operation_id`, authenticated owner scope, normalized resource, permission result, authoritative risk classification, approval requirement/status, attempt/claim references, creation time, persistence and lifecycle.
```text
LLM payload: action_type, proposed_target_scope, requested_parameters, idempotency_hint, risk_hint
Backend envelope: action_id, operation_id, owner_scope, normalized_resource, permission_result, authoritative_risk, approval_requirement/status, attempt_claim_reference, created_at, persistence_result, lifecycle
```

#### 5.3.5 Approval Request

Proposal-originated request may describe requested action and rationale only. Backend-generated envelope: `approval_id`, `operation_id`, `action_id`, authenticated owner scope, policy-derived requirement and scope, expiry, status, decision timestamp, and explicit human decision record. LLM cannot set approval status or requirement.
```text
LLM payload: requested_action_reference_hint, rationale_summary
Backend envelope: approval_id, operation_id, action_id, owner_scope, policy_requirement, approved_scope, expires_at, approval_status, human_decision_at
```

#### 5.3.6 Outcome Record

Observed-result claims/evidence may originate from provider or module but remain untrusted until validated. Backend-generated envelope: `outcome_id`, decision/action references, validated expected/observed result, evidence validation, result status, evaluation time, owner scope, persistence result.
```text
Untrusted observation: observed_result_claim, proposed_evidence_references
Backend envelope: outcome_id, decision_id, action_id, validated_expected_observed_result, evidence_validation, result_status, evaluated_at, owner_scope, persistence_result
```

#### 5.3.7 Learning Candidate

LLM/module-proposed payload: proposed update, evidence/outcome references, uncertainty/confidence hints. Backend-generated envelope: `candidate_id`, authenticated owner scope, evidence/outcome validation, validation status, approval requirement, creation time, persistence result and lifecycle.
```text
LLM payload: proposed_update, proposed_evidence_references, proposed_outcome_references, uncertainty_confidence_hints
Backend envelope: candidate_id, owner_scope, evidence_outcome_validation, validation_status, approval_requirement, created_at, persistence_result, lifecycle
```

#### 5.3.8 Field-level module authority matrix

| Field / Field category | Authoritative entity | Authority and validation rules |
|---|---|---|
| Proposal payload | LLM / module proposal | Untrusted proposal body; must pass strict schema validation |
| Alternatives and hypotheses | LLM proposal, backend validated | Proposed candidate options; backend validates structural sanity and policy constraints |
| Evidence references | Proposed references, backend verified | Proposed by LLM; backend strictly validates existence, tamper integrity, and owner scope |
| Owner ID / owner scope | Backend only | Derived strictly from authenticated session/caller context; LLM claims of owner scope are ignored |
| Permission result | Backend only | Evaluated strictly by backend policy engine based on caller identity and target resource |
| Validation result | Backend only | Deterministic schema and business rule validation performed strictly by backend validators |
| Approval requirement | Backend policy engine only | Computed authoritatively by backend risk policies; LLM cannot alter or bypass approval rules |
| Approval status | Approval Manager only | Recorded exclusively by Approval Manager from explicit human decision (`approved`, `rejected`, `expired`) |
| Risk classification | Backend authoritative classification | Backend sets authoritative risk level; LLM risk hints/scores are purely advisory metadata |
| Operation / action lifecycle | Backend only | Operation lifecycle (§7.1): `created`, `queued`, `running`, `awaiting_approval`, `completed`, `failed`, `cancelled`, `expired`. Action lifecycle (§8.5): `prepared`, `authorized`, `running`, `succeeded`, `failed`, `unknown`, `cancelled`. Backend owns both transition sets. |
| Created / decision timestamps | Backend UTC wall clock | Persisted authoritative timestamps use UTC wall-clock time. Monotonic clock is for in-process elapsed duration/timeout only; LLM timestamps are ignored. |
| Learning validation status | Backend only | Learning Manager and human review determine whether candidate updates are accepted |
| Authoritative persistence result | Backend only | Database transactions and repository boundaries establish whether any record is committed |

#### 5.3.9 Proposal Envelope and Backend Decision Metadata

Each artifact separates untrusted proposal content from authoritative backend metadata. Backend allocates authoritative `proposal_id`, `candidate_id`, `decision_id`, `action_id`, `approval_id`, `outcome_id`, and `operation_id`. LLM-provided IDs or ownership are correlation hints only and never identities or authorization.

**Proposal Envelope (LLM/module may propose):**

```text
proposal_payload
proposal_type
proposed_alternatives
proposed_risk_hints
proposed_evidence_references
uncertainty_metadata
model_output_metadata
correlation_hint
```

**Backend Decision Metadata (backend creates/decides):**

```text
backend_proposal_id
operation_id
authenticated_owner_scope
schema_validation_result
evidence_validation_result
authoritative_risk_classification
permission_result
approval_requirement
approval_status
authoritative_created_at
persistence_result
claim_or_execution_reference
```

| Contract | Proposal-originated fields | Backend-enriched metadata | Backend authority |
|---|---|---|---|
| Reasoning Proposal | proposal type/payload, alternatives/hypotheses, risk hints, evidence refs, uncertainty, model metadata, correlation hint | schema/evidence validation, operation linkage, created time | proposal ID, owner, persistence, lifecycle |
| Memory Mutation Proposal | target reference, proposed change, provenance/evidence refs, rationale summary | ownership and source verification, conflict/sensitivity validation | candidate ID, validation, approval requirement, memory write |
| Decision Proposal | alternatives, evidence refs, risks as hints, expected outcome, uncertainty | evidence scope/existence validation, policy checks | decision ID, authoritative risk class, lifecycle/persistence |
| Action Proposal | action type, target/parameters, idempotency hint, risk hint, correlation hint | permission/resource validation, idempotency assessment | action ID, owner, approval requirement/status, execution and attempt state |
| Approval Request | requested action/scope and reason | authenticated owner and policy evaluation | approval ID, scope, requirement, status from explicit human decision, timestamps |
| Outcome Record | observed-result claims and evidence refs | provider/reconciliation evidence validation, expected-vs-observed evaluation | outcome ID, result status, evaluation time, persistence |
| Learning Candidate | proposed update, evidence/outcome refs, uncertainty/confidence hints | owner/evidence validation, quality and safety validation | candidate ID, validation status, approval requirement, persistence |

Conceptual example (shape only; placeholder values are not production IDs/statuses):

```json
{
   "proposal": {
      "proposal_type": "action",
      "proposal_payload": { "action_type": "...", "requested_parameters": {} },
      "proposed_evidence_references": [],
      "proposed_risk_hints": ["..."],
      "correlation_hint": "model-local-reference"
   },
   "backend": {
      "proposal_id": "backend-generated-id",
      "operation_id": "backend-generated-id",
      "authenticated_owner_scope": "session-derived",
      "schema_validation_result": "backend-result",
      "evidence_validation_result": "backend-result",
      "authoritative_risk_classification": "backend-policy-result",
      "permission_result": "backend-policy-result",
      "approval_requirement": "backend-policy-result",
      "approval_status": "backend-managed",
      "authoritative_created_at": "backend-clock",
      "persistence_result": "backend-transaction-result"
   }
}
```

Raw proposal fields are untrusted. Backend alone validates evidence existence and owner scope, sets ownership, permissions, risk classification, approval requirements/status, authoritative timestamps and lifecycle, and decides persistence/execution. Proposals become no durable authoritative state until backend validates and persists them through authorized repository boundaries. No private chain-of-thought is included.

#### 5.3.10 Trust boundary and privacy invariants

1. **Untrusted input:** Raw LLM output is strictly untrusted data.
2. **Authoritative backend ownership:** Backend authoritative code alone establishes `owner_id` / owner scope, validates permissions and caller roles, computes approval requirements, enforces schemas and execution limits, controls operation and action lifecycles, and decides whether any proposal may be persisted or executed.
3. **No self-granted authority:** Never trust `owner_id`, approval status, role permissions, or authoritative state markers simply because they appear in LLM text output. Specifically:
   - LLM may provide advisory risk hints, but cannot assign authoritative risk classifications.
   - LLM cannot specify or modify its own approval requirements to circumvent policy.
   - LLM cannot claim or self-certify that an approval has been granted.
   - Any owner scope returned in LLM output is treated as untrusted metadata and overridden by session identity.
   - All proposed evidence references must be validated by backend to verify existence and confirm they reside within the authenticated owner's scope.
   - All authoritative timestamps are stamped by backend system time.
   - Proposals never become durable authoritative state merely because the LLM generated them.
4. **Privacy minimization:** Minimal module contracts omit private chain-of-thought (CoT) traces by default; only structured references, validation summaries, and minimized error/uncertainty descriptors are propagated. Concrete schema implementations remain deferred to respective Phase 2 work packages.

**Global timestamp authority:** Persisted authoritative timestamps and deadlines use backend UTC wall-clock time with explicit semantics. Monotonic clocks measure in-process elapsed durations/timeouts only; monotonic values are never persisted as cross-restart deadlines or compared as UTC. LLM-generated timestamps are untrusted metadata, never authority. Any contract exposing a time must identify source and meaning; provider dispatch fields follow Section 8.1.

## 6. Final Cognitive Pipeline

These paths are distinct. Not every request creates durable operation state.

### 6.1 Simple conversation

```text
Input
→ Identity/Policy
→ Bounded Context
→ Basic Memory Retrieval
→ LLM Response
→ Delivery
```

No mandatory hypothesis generation, uncertainty evaluation, decision engine, action executor, or durable cognitive operation. Use minimum provider calls and context budget.

### 6.2 Cognitive operation

```text
Input/Event
→ Identity/Policy
→ Context
→ Memory Retrieval
→ Reasoning Proposal
→ Uncertainty/Knowledge-Gap Metadata where needed
→ Proposal Validation
→ Decision
→ Approval if required
→ Authorized Action if required
→ Outcome
→ Reflection/Learning Candidate
```

LLM output is typed proposal. Backend validates every state mutation and action. Failure/rejection terminates or pauses operation with explicit reason.

### 6.3 Memory mutation

```text
LLM Memory Suggestion
→ Candidate
→ Ownership/Sensitive-Data/Provenance/Conflict Validation
→ Confirmation if required
→ Authorized Persistence
```

No direct LLM write to authoritative memory. Current SQLite document memory remains unchanged until separately designed/implemented migration.

### 6.4 Proactive operation

```text
Schedule/Event
→ Eligibility and Suppression
→ Thought Generation
→ Content/Policy Validation
→ Delivery Target Decisions
→ Durable Outbox Enqueue
→ Channel Dispatch
→ Attempt Result
→ Reconciliation if Ambiguous
→ Proactive State Update
```

Proactive text generation is not curiosity or general autonomous cognition. LLM never sends messages directly.

### 6.5 Cognitive sequence diagram

```mermaid
sequenceDiagram
  participant U as User/Event
  participant API as Interaction
  participant P as Identity/Policy
  participant C as Cognitive Orchestrator
  participant X as Context Assembler
  participant M as Memory
  participant L as LLM Adapter
  participant V as Proposal Validator
  participant A as Approval Manager
  participant E as Action Executor
  participant O as Outcome Evaluator

  U->>API: Input
  API->>P: Authenticate/authorize
  P-->>API: Identity and policy context
  API->>C: Simple request or cognitive operation
  C->>X: Request bounded context
  X->>M: Retrieve owner-authorized memories
  M-->>X: Memory/source references
  X-->>C: Context package
  C->>L: Request typed proposal
  L-->>C: Proposal
  C->>V: Validate schema, ownership, policy
  V-->>C: Accepted or rejected
  opt Action proposal accepted
    C->>A: Evaluate approval requirement
    A-->>C: Approval decision/state
    opt Approved and revalidated
      C->>E: Execute authorized action
      E-->>O: Attempt result
      O-->>C: Outcome/evaluation reference
    end
  end
  C-->>API: Response and operation references
  API-->>U: Deliver result
```

## 7. Cognitive Operation and Runtime

### 7.1 Operation lifecycle

```text
created
queued
running
awaiting_approval
completed
failed
cancelled
expired
```

Approval lifecycle remains separate:

```text
not_required
pending
approved
rejected
expired
cancelled
```

Invariant: operation `awaiting_approval` has active approval `pending`. Rejection ends operation as `cancelled`, reason `approval_rejected`; expiry ends it as `expired`, reason `approval_expired`. Proposal rejection is not action failure. Resume revalidates identity, permission, proposal, resource state, and approval validity.

### 7.2 Runtime responsibilities

Runtime Manager owns event/schedule triggers, queueing, bounded concurrency, deadlines, cancellation, leases, retry, restart recovery, kill switch, and drain. Cognitive Orchestrator owns cognitive work. Goal Manager owns goal lifecycle. Proactive Outbox owns channel dispatch only.

Use event/schedule-driven activity, no continuous LLM polling. Use resource-scoped serialization: owner state only where shared state conflicts; same memory/goal/action serialize or use optimistic concurrency; independent owners and read-only context can run concurrently. Bound provider concurrency and per-operation tokens/cost.

Keep SQLite transactions short. External calls occur outside transactions. Retry only safe/idempotent work, within budget and deadline, after permission revalidation.

### 7.3 Recovery

On restart: reload durable operations/dispatches, run the Section 8.1 recovery protocol, fence expired claims by advancing claim generation before any takeover, revalidate authorization/approval, resume only safe work, reconcile attempts with an external-call-start marker, avoid duplicate IDs, and record recovery metadata separately from terminal attempt evidence. A running attempt or expired lease is not proof of failure. Stale-worker completion is late evidence only; it cannot mutate authoritative state and must pass through reconciliation. Local fencing does not prevent an already-issued external side effect.

## 8. Messaging, Reminder, Action, and Learning Semantics

### 8.1 Logical message, dispatch model, and safe retry evaluation

**Timestamp names:** `authorization_decided_at` is UTC wall time captured after SQLite write serialization for lease/deadline decision. Successful commit establishes marker durability; no exact commit timestamp is claimed. `permit_observed_at` is optional UTC diagnostic time when worker observes commit. `provider_transmission_started_at` is adapter-observed request transmission start where available. `provider_response_observed_at` is adapter/backend observation time for response evidence. These are conceptual fields; physical schema is deferred. Generic `started_at` MUST NOT ambiguously represent more than one event.

#### Canonical four-layer outcome model (normative)

These four layers are distinct, immutable where stated, and evaluated in order; none substitutes for another.

| Layer | Meaning | Canonical values / mutability |
|---|---|---|
| **1. Attempt Result** | Result of one backend attempt under one backend invocation permit and its single initial adapter invocation. Preparation without a committed marker is not an invocation attempt. | `accepted`, `confirmed_failure`, `unknown`; terminal evidence immutable. A prepared/unmarked candidate has no attempt result. |
| **2. Attempt Evidence** | Provenance-bearing facts supporting a result: preparation, authorization marker, request/response, rejection, timeout, transport error, late response, reconciliation, provider IDs, verified deduplication evidence. | Append-only evidence records linked to attempt ID, generation, provider operation/replay-group ID, source, observed time, and authority level (`local_protocol`, `transport_observation`, `provider_authenticated`, `provider_contract_verified`, `reconciliation`). New evidence does not mutate prior evidence. |
| **3. Effective External Outcome** | Backend factual conclusion across all relevant started attempts/groups about provider-side effects. | `not_started`, `accepted`, `confirmed_failure`, `unknown`; rebuildable from complete evidence. |
| **4. Effective Target Delivery State** | Target-facing result, including eligibility, external outcome, live/retry operations, deadline and cancellation. This is sole input to message aggregation. | `pending`, `accepted`, `failed`, `unknown`, `suppressed`, `cancelled`, `not_deliverable`. Derived/rebuildable, never inferred from latest attempt alone. |

Definitions:
- **Proposition-Specific Evidence Evaluation:** Evaluated according to the specific factual question under review; no flat, unconditional total ranking replaces validation of provenance, exact request identity, and scope:
  1. *Was an invocation permit committed?* Proven only by authoritative SQLite transaction/marker commit and claim-generation/fencing history. Absence of marker proves no permit was granted; it does not prove non-execution.
  2. *Did backend invoke the adapter?* Proven only by trustworthy adapter invocation record tied to the exact attempt/permit.
  3. *Was a request handed to transport?* Proven only by transport handoff evidence. Pre-handoff errors prove the request did not reach transport on that path.
  4. *Could request bytes have been transmitted?* Proven by transport instrumentation, socket activity, or post-handoff error-stage evidence.
  5. *Did provider accept the operation?* Proven only by trusted provider acceptance identifying that exact operation and covering all potential submissions.
  6. *Did provider conclusively not execute the operation?* Proven only by trusted provider non-execution evidence covering that exact operation and all observable/hidden submissions.
  7. *Can an old worker still initiate a future invocation?* Proven by Pre-Marker Authorization Path and Committed Permit Exercise Path predicates.
  8. *Can the operation safely be replayed?* Proven by complete history, permit-path closure, verified provider idempotency covering all possible overlap, and all retry guards.
  *Critical Invariant:* The absence of a committed marker MUST NEVER override contradictory transport or provider evidence indicating that an external request may have been submitted. Absence of a marker is not proof of non-execution.
- **Protocol-Integrity Anomaly Framework & Deterministic Retry Gate:** An evidence/integrity classification (NOT a new dispatch lifecycle, target delivery, or aggregate state) triggered by trustworthy evidence of: (1) adapter invocation without a committed marker; (2) transport handoff without a committed marker; (3) actual transport submission/transmission without a committed marker; (4) network activity indicating a possible request without a committed marker; or (5) provider response or reconciliation evidence identifying an operation without a committed marker. The framework strictly separates three independent concepts:
  1. *Historical Anomaly Fact:* An immutable audit finding recording the observed protocol breach, missing marker, affected target, and raw contradictory evidence. This finding is preserved append-only during the applicable audit/retention period under explicitly approved owner policy (where unprovided, retention policy remains `NOT SPECIFIED — REQUIRES OWNER POLICY DECISION`), and is NEVER erased merely because the external outcome is subsequently resolved. This preservation does not assert infinite retention or bypass accepted R4.4 append-only memory invariants, nor does it authorize D-14 implicitly.
  2. *External-Effect Resolution:* A derived evidence conclusion determining whether every possible request/submission associated with the anomaly has been conclusively accounted for. Defaults to `unknown` (fails closed). Resolves to `accepted` only if trusted provider acceptance identifies the operation and covers all possible submissions across all paths; resolves to `confirmed_failure` only if trusted provider non-execution conclusively covers all possible submissions across all paths. A single provider response that does not account for all potential submissions/retries leaves the outcome `unknown`.
  3. *Protocol-Integrity Disposition:* An operational investigation and containment determination recording whether the cause, affected path, scope, and containment of the protocol violation have been established. Resolving the external effect does NOT automatically imply protocol containment.
  *Operational Containment Standard (Criteria & Authority):*
  - A protocol-integrity anomaly is classified as `contained` only when durable evidence satisfies all eight operational criteria: (1) anomaly identity (affected operation, target, attempt, permit, and claim generation) is unambiguous; (2) contradictory evidence, raw transport artifacts, and provenance records are durably preserved; (3) root cause is identified AND an effective mitigation has been implemented and its effectiveness verified; OR the affected execution path is reliably isolated, disabled, or fenced, with objective evidence that it cannot continue to create an uncontrolled integrity breach; (4) every relevant old claim and permit holder is accounted for: holder identity and generation are known, holder status is established as active, paused, terminated, fenced, or otherwise constrained, remaining invocation capability is explicitly evaluated, and no unaccounted holder can create a different or uncontrolled operation; (5) possible replay or overlap is evaluated under Replay Overlap Safety rules; (6) specific containment measures and objective evidence of their effectiveness are recorded; (7) remaining operational uncertainty and residual risk are documented; and (8) containment disposition is recorded with an authorized backend decision source and timestamp.
  - *Branch B Containment Interaction:* In Branch B (idempotent replay), old permit holders are not required to be terminated, but all relevant holders must be identified and accounted for. If a permit remains `POSSIBLY_EXERCISABLE`, all possible concurrent or late requests from that holder must be proven to map to the exact same logical operation under the verified provider deduplication contract (same key, exact payload, tenant/recipient/scope, and full overlap window). The applicable owner-approved policy must explicitly permit that containment approach, and no old holder may be capable of executing an unrelated or differently scoped operation under the same authorization. If these conditions cannot be established, containment is not established and Branch B must be denied.
  - *Authority Boundary & Operational Ownership (normative):*
    1. *Anomaly Detection Ownership:* Backend Runtime / SQLite write transaction monitor and adapter ingress observation own anomaly detection. Workers cannot suppress or ignore detected anomalies.
    2. *Protocol-Integrity Disposition Ownership:* Backend Policy / Decision Engine owns and enforces Protocol-Integrity Disposition under explicit owner-approved policy. An LLM may summarize evidence or propose dispositions, but CANNOT certify containment. Workers and provider adapters cannot self-declare containment. Provider acceptance confirms request acceptance, but does NOT establish protocol-integrity containment (the underlying execution path breach remains uncontained until independently isolated/mitigated). Provider non-execution confirms non-execution of covered requests, but does NOT establish protocol-integrity containment. If governing policy, authority, or required evidence is absent or ambiguous, the system MUST fail closed (disposition remains `uncontained` / `pending_investigation`, and retry is prohibited).
    3. *Recovery Authorization Ownership:* Backend Runtime Manager alone authorizes recovery via a serialized `BEGIN IMMEDIATE` transaction. No worker may self-authorize recovery or assume takeover based solely on lease expiration.
    4. *Mandatory Retained Evidence:* Raw transport artifacts, contradictory logs, adapter invocation records, claim generation / fencing tokens, and audit metadata MUST be preserved append-only during the retention period.
    5. *Conditions That Strictly Prevent Retry:* Uncontained anomaly (`disposition != contained`), unaccounted external submissions, permanent provider rejection uncorrected, `Retry-After` delay not elapsed, backoff/jitter schedule not satisfied, deadline expired, cancellation committed, any budget exhausted (provider-attempt, transport, operational recovery), or an unfenced old claim.
    6. *Conditions That Permit Safe Recovery / Re-Authorization:* Anomaly is contained under owner policy (`disposition == contained`) OR no anomaly exists, AND all external submissions are conclusively accounted for, AND either (a) Branch A passes all 17 safe retry guards (confirmed non-execution covering all submissions and permits resolved), or (b) Branch B establishes verified Replay Overlap Safety for the exact same logical operation/key/payload/scope while enforcing all applicable common retry guards.
  *Deterministic Anomaly Retry Gate:*
  - If a historical anomaly exists and possible submissions remain unaccounted for: external outcome remains `unknown`; retry is strictly prohibited.
  - If external outcome is resolved as `accepted`: no duplicate logical invocation for the accepted operation.
  - If external outcome is resolved as `confirmed_failure`, but required protocol-integrity investigation/containment remains incomplete (`disposition != contained`): retry is prohibited. In the absence of an explicit owner-approved policy permitting retry on an uncontained integrity breach, the system fails closed (retry prohibited pending owner decision).
  - If external outcome is resolved (`confirmed_failure` covering all submissions) AND required integrity containment is established (`disposition = contained` under owner policy) AND all standard retry guards pass (deadline active, budget remaining, cancellation absent, permission valid): retry may be authorized under existing policy.
  - The historical existence of an anomaly record in audit history alone does NOT block an otherwise authorized operation if both external-effect uncertainty is resolved AND the required protocol-integrity disposition is established.
- **`not_started` (External-Effect Outcome — Target-Level Evaluation):** A target-level historical conclusion, never inferred from a single operation group's absence of activity. Evaluation proceeds in two layers:
  - *Layer 1 — Operation Group Normalization (Group-Level Evidence Predicate: `no_authorized_invocation_for_group(group_id)`):* Each operation group is independently evaluated using its own permit history, adapter invocation, transport handoff, actual transmission, network activity, provider evidence, contradictory evidence, and protocol anomaly records. A group satisfies `no_authorized_invocation_for_group(group_id)` when: (1) no relevant backend invocation permit was ever successfully committed for any operation in this group; (2) complete and reliable durable protocol history exists for this group's execution paths; (3) NO adapter invocation occurred for this group; (4) NO transport handoff occurred for this group; (5) NO actual transport transmission/submission occurred for this group; (6) NO network activity indicates a possible provider request for this group; (7) NO provider response or reconciliation evidence indicates a possible request for this group; (8) no applicable protocol-integrity anomaly affects this group's determination; and (9) evidence for this group does not conflict. This group-level predicate contributes evidence toward the target-level conclusion but does NOT by itself establish target-level `not_started`. The term `no_authorized_invocation_for_group` MUST NOT be used interchangeably with target-level `not_started`.
  - *Layer 2 — Target-Level `not_started` Evaluation:* `not_started` is permitted at the target level only when ALL operation groups satisfy `no_authorized_invocation_for_group(group_id)` AND the following target-wide conditions hold: (1) no relevant backend invocation permit was ever successfully committed for any operation of this target across any group; (2) complete and reliable durable protocol history exists for all relevant operations and execution paths across all groups; (3) NO adapter invocation occurred across any group; (4) NO transport handoff occurred across any group; (5) NO actual transport transmission/submission occurred across any group; (6) NO network activity indicates a possible provider request across any group; (7) NO provider response or reconciliation evidence indicates a possible request across any group; (8) no applicable protocol-integrity anomaly affects this determination across any group; and (9) evidence does not conflict across any group. When any group fails `no_authorized_invocation_for_group`, or when history is incomplete or evidence conflicts, the target-level result MUST remain `unknown` (not `not_started`).
  - A committed marker followed by worker process termination, a permit becoming `RESOLVED`, or provider idempotency does NOT establish `not_started`. It is an external-effect conclusion, not proof that all local authorization paths are closed or that another worker may begin a replacement attempt.
- **Deterministic Authorization-Path and Fencing Safety Predicates (normative):** Rebuildable derived safety predicates evaluated across distinct operational and generational dimensions:
  1. *Prior-Generation Pre-Marker Path (`prior_generation_pre_marker_path` — Answers: Can any previous claim generation still successfully commit an invocation marker?):*
     - `CLOSED`: No prior claim generation can commit the marker or mutate SQLite dispatch state. Established by: (a) a dispatch never claimed (no prior worker history); (b) a dispatch in `queued` or `retry_wait` where all prior generations are proven fenced; or (c) prior claim generation G proven fenced by a confirmed committed SQLite `claim_generation` increment. `CLOSED` establishes that previous claims cannot create an uncoordinated permit; it allows fresh initial or replacement claim creation under ordinary claim policy.
     - `UNCERTAIN`: Lease expired for an older generation but fencing transaction has not committed or fencing commit result is unconfirmed. Fails closed: no replacement claim or permit until serialized fencing confirms `CLOSED`. (Note: `OPEN` is unreachable for a prior generation because advancing `claim_generation` in SQLite constitutes the fencing operation; while an older worker lease is unexpired and unfenced, that worker is the active claim holder, evaluated under `current_claim_pre_marker_path`).
  2. *Current-Claim Pre-Marker Path (`current_claim_pre_marker_path` — Answers: What is the pre-marker state of the currently active claim, if one exists?):*
     - `NOT_APPLICABLE` / `NONE`: When `current_claim == NONE` (dispatch is newly queued, in `retry_wait`, or awaiting a worker claim after prior generation fencing).
     - `OPEN`: Worker G holds an active, unexpired claim lease and valid fencing token before marker commit. Worker G is legitimately progressing toward marker CAS; replacement claim is prohibited, but Worker G is authorized to attempt marker CAS.
     - `CLOSED`: Worker G has successfully committed its start marker (the pre-marker stage is consumed and complete).
     - `UNCERTAIN`: Worker G's lease has expired or heartbeat dropped without marker commit, or fencing transaction is pending. Triggers recovery hold.
  3. *No-Current-Claim State (`current_claim == NONE`):*
     - Occurs when dispatch is newly queued, in `retry_wait`, or after recovery fencing has closed prior generations before a new worker claims the dispatch.
     - Evaluated deterministically: `current_claim.permit_exercise_path` is not dereferenced (evaluates as `NONE` for current claim); `current_claim_pre_marker_path` is not dereferenced.
     - Absence of a current claim does NOT trigger a recovery hold unless `prior_generation_pre_marker_path == UNCERTAIN`.
     - Absence of a current claim does NOT prove no permit was ever committed historically (historical attempts and permits are evaluated independently).
  4. *Committed Permit Exercise Path (`group.permit_exercise_path` — Answers: Can any holder of an already-committed permit still initiate the one authorized adapter invocation?):*
     - Evaluated across all historical attempts for the relevant operation group.
     - `NONE`: No relevant invocation permit was ever committed for this operation group.
     - `POSSIBLY_EXERCISABLE`: At least one committed permit holder may still initiate the authorized adapter invocation, or evidence is insufficient to prove it cannot (e.g. worker active with latch `armed`, worker paused/resumed, worker lease expired but process termination unproven, crash before confirmed socket creation). SQLite fencing alone does not revoke a committed permit.
     - `RESOLVED`: Every relevant committed permit for this group has been proven permanently unable to initiate an adapter invocation. **Strict Proof Standard:** Transitions to `RESOLVED` strictly upon: (a) verified OS-level process termination of the permit-holding worker (confirmed by process handle / supervisor); (b) an enforced, durably recorded single-use adapter boundary proving the latch is terminal (`invoked` where the single authorized invocation was consumed and a second is refused, or `voided` where recovery fenced the attempt before adapter handoff); or (c) verified worker process exit before initiating the adapter invocation call.
     - *What Does NOT Establish `RESOLVED`:* A provider response or acceptance alone (resolves provider external effect, but does NOT prove local worker cannot resume; the adapter latch `invoked` or process termination does); worker lease expiry (worker may be paused with latch `armed`); SQLite claim-generation advance alone (fences database writes, not worker memory, unless accompanied by latch CAS to `voided`); or normal return from an asynchronous function without durable boundary enforcement. Without verified proof (a), (b), or (c), a committed permit remains `POSSIBLY_EXERCISABLE`. The adapter latch will be built and verified in WP4; WP5 reuses it. If runtime evidence does not establish the verified boundary, fail-closed fallback applies (permit remains `POSSIBLY_EXERCISABLE`; target `unknown`; Branch A unavailable).
  *Multi-Permit Rule:* When multiple attempts/permits exist, `POSSIBLY_EXERCISABLE` applies if ANY relevant committed permit remains potentially exercisable; newer permits cannot conceal older exercisable permits.
- **Operation-Group-Scoped Replay Overlap Safety Predicate:** A derived safety predicate evaluating whether a replacement attempt can safely be transmitted under verified provider idempotency for a specific Operation Group (`operation_group_id`). Evaluated strictly per operation group; authorization for one group NEVER grants replay authority for any other group.
  - Requires: (1) same `target_id`, `operation_group_id`, logical operation identity, and stable idempotency key; (2) same exact payload or verified canonical payload identity (payload hash); (3) same tenant, recipient, channel, and provider scope; (4) provider contract explicitly guarantees deduplication covering concurrent requests, delayed requests, paused/resumed workers, old claims, late arrivals, and all potential overlap windows; (5) no possibility that a different operation or payload could execute under the same key; and (6) all possible requests from old permit holders are proven to map to the exact same logical operation. If any guarantee is missing, unverified, or ambiguous, Replay Overlap Safety is `false` (fails closed).
  - *Critical Semantic Invariant:* Replay Overlap Safety does NOT modify or falsify factual permit exercise state (a permit that is `POSSIBLY_EXERCISABLE` remains `POSSIBLY_EXERCISABLE`; it is never rewritten to `RESOLVED` by idempotency). Nor does it resolve external-effect uncertainty (the external outcome for that group remains `unknown` until resolving provider evidence arrives). It proves only that re-transmitting that exact logical operation is duplicate-safe.
- **Five Separated Operational Outputs:** The target normalization and retry evaluation procedures evaluate and emit five distinct, uncollapsed conceptual outputs:
  1. *Effective External Outcome:* Factual conclusion regarding provider-side execution (`not_started`, `accepted`, `confirmed_failure`, `unknown`). An unresolved protocol breach or pending integrity investigation does NOT force this to `unknown` if all external submissions across all paths are conclusively accounted for.
  2. *Effective Target Delivery State:* Target-facing delivery projection (`pending`, `accepted`, `failed`, `unknown`, `suppressed`, `cancelled`, `not_deliverable`). For Branch B idempotent replay, this state REMAINS `unknown`; it is NEVER converted to `pending` merely because replay is duplicate-safe.
  3. *Protocol-Integrity Disposition:* Operational status of the protocol breach investigation (`none_required`, `pending_investigation`, `uncontained`, `contained`). An external outcome of `accepted` or `confirmed_failure` does NOT prove containment.
  4. *Replay Overlap Safety:* Derived predicate (`true` / `false`) evaluating whether a duplicate request is guaranteed safe against all possible overlap windows under verified provider deduplication.
  5. *Replay Authorization Decision:* Operational scheduling decision (`PROHIBITED`, `ALLOWED_BRANCH_A`, `ALLOWED_BRANCH_B`, `DENIED`). Replay authorization is evaluated independently and is NOT hidden inside target lifecycle state.
- **Canonical Re-Authorization Guard (Operation-Group-Scoped):** Replay authorization is evaluated and emitted strictly per operation group (`replay_authorization(target_id, operation_group_id)`), never as an unconstrained target-wide blanket. A replacement invocation permit for an operation group can be authorized only under one of two mutually exclusive safe branches:
  - *Branch A (Standard non-execution path per operation group):* `prior_generation_pre_marker_path == CLOSED`; `current_claim == NONE` OR current claim is valid and unfenced; Committed Permit Exercise Path across all relevant attempts for this group is `NONE` or `RESOLVED`; External-Effect Resolution for this group is `confirmed_failure` covering all possible submissions across all paths; Protocol-Integrity Disposition is `contained` (or no anomaly exists); and all 17 safe retry requirements pass under `branch_a_retry_authorized(target, group)`. Replay authorization is `ALLOWED_BRANCH_A(group.id)`. (Target delivery state becomes `pending` if safe work is queued or in `retry_wait`, or `failed` if terminal).
  - *Branch B (Idempotent replay path per operation group):* `prior_generation_pre_marker_path == CLOSED`; `current_claim == NONE` OR current claim is valid and unfenced; Replay Overlap Safety is conclusively established for this exact operation group (`replay_overlap_safety(target_id, group_id) == true`); Protocol-Integrity Disposition is `contained` (or no anomaly exists); provider policy allows duplicate-safe replay under current response state (`group.provider_policy_allows_duplicate_safe_replay == true`, covering ambiguous outcomes such as timeouts without requiring a provider failure classification, while blocking uncorrected permanent rejection); group-scoped conflict check passes (`branch_b_evidence_and_policy_allows_group_replay(target, group) == true`); and all applicable common retry guards pass (`branch_b_replay_authorized(target, group)`). Replay authorization is `ALLOWED_BRANCH_B(group.id)`. In this branch, previous permits remain factually `POSSIBLY_EXERCISABLE`, external effect for this group remains `unknown`, and Effective Target Delivery State REMAINS `unknown` (NEVER `pending`); replay is duplicate-safe, not proof of prior non-execution. Replay authorization for this group strictly does NOT authorize replay for any other operation group on the target.
  If neither Branch A nor Branch B is fully satisfied for an operation group, re-authorization for that group is strictly `DENIED` (or `PROHIBITED` if the group is accepted).
- **After start-marker commit:** Worker termination or crash alone cannot return that operation to `not_started`; absent trusted provider outcome, the external effect remains `unknown`.
- **`accepted` (External Outcome):** Requires trusted acceptance covering all possible submissions and every other relevant operation group resolved.
- **`confirmed_failure` (External Outcome):** Requires every relevant started operation conclusively non-accepted covering all possible submissions, with no unresolved group/effect or conflicting trusted evidence.
- **`unknown` (External Outcome):** Means at least one operation group/effect remains unresolved, even if it is the only group, or trusted evidence conflicts, or an unaccounted submission exists under a protocol-integrity anomaly.
- **Six Separated Operational and Recovery Dimensions (normative):** The recovery and normalization logic strictly distinguishes six orthogonal dimensions; none may substitute for or be inferred from another:
  1. *Marker existence and commitment uncertainty:* Did a start-marker CAS transaction commit durably in SQLite? (Proven only by serialized transaction inspection under `BEGIN IMMEDIATE`).
  2. *Permit exercise uncertainty:* Can an authorized worker process still exercise its committed permit? (`NONE`, `POSSIBLY_EXERCISABLE`, `RESOLVED`; resolved only by verified process termination or adapter single-use boundary).
  3. *Worker lease validity:* Is the current worker's lease active, expired, or paused? (Lease expiry alone does NOT revoke a committed permit or prove process termination).
  4. *Claim ownership:* Which worker identity holds the current generation token? (Revocable write authority in SQLite, distinct from an external invocation permit).
  5. *Fencing state:* Has `claim_generation` been advanced and committed in SQLite? (`CLOSED`, `OPEN`, `UNCERTAIN`; closes pre-marker write authority, but cannot revoke an already-issued invocation permit or retract transmitted network bytes).
  6. *External effect uncertainty:* What did the external provider actually execute? (`not_started`, `accepted`, `confirmed_failure`, `unknown`; resolved solely by trusted provider contract evidence).
- **Target Delivery State Semantics (normative):**
  - **`pending` (Target Delivery State):** A target-facing delivery projection meaning eligible authorized work is safely progressing or waiting in recovery hold without violating concurrency/fencing guards, no unresolved possible external effect exists (all relevant operations are either `not_started` without anomaly or resolved `confirmed_failure` covering all submissions), no uncontained protocol-integrity condition blocks execution under the applicable policy, and all authorization and retry guards pass. **`pending` is NOT an execution authorization grant and MUST NEVER be used to bypass Branch A or Branch B guards.** It does not authorize a second worker, a replacement claim, or a duplicate invocation.
  - **`accepted` (Target Delivery State):** Requires effective external `accepted` and no unresolved group across the target.
  - **`failed` (Target Delivery State):** Terminal eligible-target failure requiring a valid failure conclusion: either every relevant operation group is conclusively `confirmed_failure` with no safe retry remaining under policy, or the immutable deadline has expired with no unresolved permit, external effect, or protocol-integrity anomaly and the pre-marker path is `CLOSED`.
  - **`unknown` (Target Delivery State):** Preserves unresolved external-effect uncertainty. Applies whenever a committed invocation permit has no resolved outcome, any operation group remains unresolved, trusted evidence conflicts, or an unresolved possible external effect exists under a protocol-integrity anomaly; it CANNOT be converted to `pending` by dispatch labels, worker pause, or cancellation.
  - **`suppressed` and `not_configured`:** Immutable pre-dispatch eligibility dispositions; they cannot conceal/erase an existing dispatch, permit, acceptance, or evidence. Later policy suppression records a separate policy event and leaves delivery state determined by history.
  - **`cancelled`:** Requires cancellation to win before any permit and no earlier unresolved possible effect. **`cancelled` MUST NOT imply that an already committed external operation was reversed;** once a permit is committed, cancellation metadata cannot claim non-execution.
  - **`not_deliverable`:** Applies only when no eligible dispatch was ever created and no external operation exists (`not_started` proven with no anomaly and claim paths `CLOSED`); it cannot override prior delivery history.

#### Canonical Effective Target Delivery State algorithm (normative)

This is the sole target-state precedence definition. A committed marker grants a permit; unresolved permit/effect evidence outranks dispatch lifecycle, retry state, new suppression, and cancellation. Attempt-level uncertainty is retained independently; a group outcome may resolve an attempt's uncertainty only at group level under verified provider deduplication, never by rewriting its attempt result.

Evaluate in strict order; stop at the first matching rule:

1. Load complete eligibility, immutable initial disposition, subsequent policy events, dispatch and claim history, all prepared attempts, marker commit outcomes, adapter invocation records, transport submission evidence, attempt results, replay groups, reconciliation evidence, cancellation events, deadline, claim fencing status, and retry authorization.
2. Check for protocol-integrity anomalies: if trustworthy evidence of adapter invocation, transport handoff, actual transport submission/transmission, network activity indicating a possible request, or provider response/reconciliation evidence exists without a corresponding committed start marker in durable SQLite history, flag a protocol-integrity anomaly and preserve the raw contradictory evidence.
3. Normalize every attempt and operation group using the Section 8.1 replay algorithm. Preserve each attempt's terminal result. Compute Effective External Outcome across all groups under canonical evidence precedence.
4. If any operation group is unresolved (including a single/only group), any trusted evidence conflict remains unresolved, any committed invocation permit for a relevant group is `POSSIBLY_EXERCISABLE` and `NOT late_invocation_covered_by_verified_dedupe(target)`, or an unresolved possible external effect exists under a protocol-integrity anomaly, set target `unknown`. **Required fail-closed rule:** A target MUST NOT become terminal `failed`, `cancelled`, or `not_deliverable` while any committed permit for a relevant group remains `POSSIBLY_EXERCISABLE`, unless trusted provider evidence covers all possible late invocations under verified deduplication (`late_invocation_covered_by_verified_dedupe(target) == true`). With Option A (owner-selected 2026-11-27), once the enforced adapter latch reaches `invoked` or `voided`, permit exercise is `RESOLVED` via proof (b), so this exception is rarely needed; no Telegram or Discord deduplication coverage is assumed without verified contract proof. This rule precedes cancellation, suppression, `retry_wait`, `sending`, deadline expiration, and other operational labels.
5. If Effective External Outcome is `accepted` and all relevant groups are resolved, set target `accepted`. Cancellation after acceptance is metadata only. (If an anomaly accompanied trusted acceptance, the historical anomaly fact and disposition are retained in audit metadata while target resolves `accepted`).
6. **Pre-marker UNCERTAIN recovery hold (Case A & B):** If external outcome is `not_started` or `confirmed_failure`, and either: (a) a current claim exists (`current_claim != NONE`), its `permit_exercise_path == NONE` (the current claim has not committed a marker), and its `current_claim_pre_marker_path == UNCERTAIN` (e.g. lease expired, waiting for serialized recovery fencing; or fencing commit ambiguous); or (b) no current claim exists (`current_claim == NONE`) and `prior_generation_pre_marker_path == UNCERTAIN` (previous worker lease expired, fencing transaction commit unconfirmed): set target `pending`. This recovery hold is determined using current claim and prior-generation evidence, NOT the target-wide aggregate permit state. A prior attempt's permit may have been committed and subsequently `RESOLVED` (e.g., process termination or single-use boundary verified after confirmed provider failure); that resolution does NOT suppress the recovery hold when pre-marker uncertainty exists. The hold authorizes NO new work, operates safely regardless of eligibility changes, takes precedence over cancellation and deadline expiry, and prevents a replacement worker or premature terminal failure until serialized fencing confirms the pre-marker path `CLOSED`. The recovery hold is released only when: (a) serialized fencing confirms the prior generation's pre-marker path is `CLOSED` (generation advanced and fencing committed); AND (b) the fencing transaction commit is positively confirmed; at which point deadline/cancellation/retry evaluation resumes. (If marker commit itself was ambiguous [Case C], `permit_exercise_path` is `POSSIBLY_EXERCISABLE` and Step 4 forces `unknown`, never a pre-marker hold).
7. **Cancellation linearization:** If cancellation committed before every permit and no earlier possible external effect or anomaly remains unresolved (and `prior_generation_pre_marker_path == CLOSED`): if outcome is `confirmed_failure`, set `failed`; otherwise set `cancelled`. Cancellation cannot erase prior attempts, anomalies, or effects.
8. **Pre-dispatch immutable dispositions:** If original disposition was pre-dispatch `suppressed` and no dispatch/permit/effect/anomaly exists, set `suppressed`. If original disposition was `not_configured` and no eligible dispatch/permit/effect/anomaly exists, set `not_deliverable`. Later suppression/configuration changes cannot override existing dispatch/effect/anomaly history; continue with external outcome and operational work.
9. **Safe active work and eligible Branch A retry:** This step explicitly separates initial work from retry work. For initial work (`not_started`): if external outcome is `not_started`, no committed permit exists, no anomaly, deadline is active, and safe initial work (queued, claimed, prepared, or `sending` before marker) is progressing under an active claim, set target `pending`. Initial work does not require Branch A authorization because no prior failure has occurred. For retry work (`confirmed_failure`): if external outcome is `confirmed_failure`, all prior permits are `NONE` or `RESOLVED`, no unaccounted external submission remains under a protocol anomaly, protocol-integrity disposition is contained where required by policy (or no anomaly), deadline is active, and at least one operation group passes `branch_a_retry_authorized` (proven non-execution with all 17 guards), set target `pending`. Retry work MUST NOT be projected as `pending` unless the relevant retry authorization is valid; `pending` is a target-state projection, NOT an authorization grant. (Branch B duplicate-safe replay does NOT set target state to `pending`; under Branch B, target delivery state remains `unknown` while replay authorization is independently evaluated and granted). Pre-marker `pending` acknowledges safe active progress by the current claim holder; it does not authorize a replacement worker or a concurrent permit. Every helper function used in these predicates is defined in this section or in the pseudocode above.
10. **Deadline expiration and terminal failure:** If deadline has expired, no unresolved permit/effect/anomaly exists, and `prior_generation_pre_marker_path == CLOSED`: set `failed` (with reason `delivery_deadline_expired` if no invocation occurred). If external outcome is `confirmed_failure` and no safe retry/work remains, set `failed`.
11. **Ineligible target non-deliverable:** Set `not_deliverable` for no eligible target only if no external operation/dispatch exists and `not_started` has been established with all claim paths `CLOSED` (`prior_generation_pre_marker_path == CLOSED`) and no anomaly. Otherwise fail closed to `unknown` for incomplete or inconsistent evidence.

- **Target Re-derivation After Anomaly Containment (note):** Because Effective Target Delivery State is a derived, rebuildable projection from complete durable history, if a target is projected as `failed` because an uncontained protocol-integrity anomaly blocks retry under policy (`disposition != contained`), once investigation completes and the anomaly is durably classified as `contained_under_owner_policy`, re-evaluating the canonical algorithm deterministically re-derives the target state to `pending` (if safe retry guards pass under Branch A) or permits safe re-authorization.

#### Helper Function, Predicate, and Variable Scope Definitions (normative)

All predicates, helpers, and variables used in the normative algorithm and reference pseudocode are formally defined below:

- `prior_generation_pre_marker_path`: Evaluates whether any prior claim generation can still commit an invocation permit. Returns `CLOSED` (never claimed, or previous generation confirmed fenced via committed generation advance) or `UNCERTAIN` (fencing unconfirmed or lease expired without fencing). (Note: `OPEN` is unreachable because advancing generation in SQLite is the fence).
- `current_claim`: The active worker lease and fencing token object for this dispatch, or `NONE` if dispatch is newly queued, in `retry_wait`, or never claimed.
- `current_claim_is_valid_and_unfenced`: Boolean; true iff `current_claim != NONE` and worker holds active lease and valid unrevoked fencing token.
- `current_claim_pre_marker_path`: Evaluates whether the currently active claim (if one exists) holds a valid lease before marker commit (`OPEN`), has committed marker (`CLOSED` / consumed), or has expired lease without fencing (`UNCERTAIN`). When `current_claim == NONE`, evaluates as `NOT_APPLICABLE` / `NONE`.
- `current_claim.permit_exercise_path`: Evaluates whether the *currently active claim* (generation G) has committed a marker (`NONE` before marker commit; `POSSIBLY_EXERCISABLE` after commit). Independent of prior attempts whose permits may be `RESOLVED`. Not dereferenced when `current_claim == NONE`.
- `group.permit_exercise_path`: Evaluates whether any committed permit for this operation group is potentially exercisable. Returns `NONE` (no permit ever committed), `POSSIBLY_EXERCISABLE` (holder may resume, latch is `armed`, or crash before socket creation unproven), or `RESOLVED`. Transitions from `POSSIBLY_EXERCISABLE` to `RESOLVED` strictly upon: (a) verified OS-level process termination of the permit-holding worker; (b) an enforced, durably recorded single-use adapter boundary (latch terminal `invoked` or `voided` per Option A); or (c) verified worker process exit before initiating the adapter call. Provider response alone or lease expiry does NOT establish `RESOLVED`.
- `late_invocation_covered_by_verified_dedupe(target)`: Boolean; true iff provider contract and deduplication window explicitly guarantee that any potential late or concurrent invocation from an active or paused permit holder maps to the exact same logical operation with no duplicate side effect. With Option A durable adapter latch, permit exercise is resolved via latch state `invoked` or `voided` so this exception is rarely needed; no Telegram or Discord deduplication coverage is assumed without contract proof.
- `group.external_effect`: The factual provider-side execution status for this group: `not_started`, `accepted`, `confirmed_failure`, or `unknown`.
- `group.integrity_disposition`: Operational protocol-integrity status: `none_required`, `pending_investigation`, `uncontained`, or `contained_under_owner_policy`.
- `group.provider_response_trustworthy`: Boolean; true iff response evidence has verified authenticity/provenance per provider contract.
- `group.failure_category_is_retryable`: Boolean; true iff provider failure classification is transient (e.g. rate limit, temporary upstream error), NOT permanent rejection.
- `group.permanent_rejection_resolved`: Boolean; true if no permanent rejection occurred, or if the underlying cause (e.g. malformed payload, invalid config) is verified corrected.
- `group.provider_policy_allows_duplicate_safe_replay`: Boolean; evaluates whether provider contract and policy permit duplicate-safe replay under current response state when external effect is unknown:
  * Permitted Replay Categories (External Effect genuinely unknown):
    1. No provider response received / request timeout / socket hang-up before response.
    2. Untrusted, malformed, or ambiguous response where provider execution is unconfirmed.
    3. Ambiguous HTTP 5xx where provider may have processed payload (unknown external effect per Section 8.1 taxonomy).
  * Replay Prohibited Categories:
    - Confirmed non-execution / confirmed transient failure (e.g. verified 429/503 non-execution): external effect is `confirmed_failure`; handled exclusively by **Branch A**, NOT Branch B.
    - Permanent provider rejection (e.g. 400/401/403): strictly FALSE until cause is verified corrected; blocks Branch B replay.
    - Confirmed acceptance: strictly FALSE (`PROHIBITED`; guard `group.status_not_accepted_or_resolved` fails).
- `branch_b_evidence_and_policy_allows_group_replay(target, group)`: Boolean; dedicated group-scoped predicate returning true iff:
  * For this specific group, evidence contains no unresolved self-contradiction (no conflicting trusted acceptance vs rejection).
  * This group's external effect is `unknown` (unresolved).
  * This group is NOT already accepted or terminal resolved.
  * No explicit target-level dependency rule blocks replaying this group while sibling groups are in their current states (by default groups are isolated).
  * Replaying this group cannot alter, duplicate, or invalidate any other operation group on the target.
- `branch_a_evidence_and_policy_allows_group_retry(target, group)`: Boolean; dedicated group-scoped predicate returning true iff:
  * For this specific group, evidence contains no unresolved self-contradiction.
  * No uncontained protocol-integrity anomaly affects this group.
  * No explicit target-level dependency rule blocks retrying this group based on sibling group states (by default, groups are isolated; an unresolved sibling group does not block this group's retry unless explicit target policy mandates atomic multi-group completion).
  * Retrying this group cannot alter or invalidate an already-accepted sibling group.
- `group.no_active_attempt_in_flight`: Boolean (OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation)); true iff NO attempt of this operation group is currently active: every prior attempt of this group has reached a non-active state (terminal attempt result recorded, attempt lease expired without activity, or attempt durably marked abandoned by recovery fencing). Equivalently `NOT EXISTS(attempt of this group that is active under an unexpired lease)`. Prevents concurrent duplicate replay while any earlier attempt is actively in flight under an unexpired lease.
- `group.retry_after_delay_satisfied`: Boolean; true iff `authorization_decided_at >= last_attempt_time + provider_retry_after_seconds`.
- `group.backoff_and_jitter_schedule_satisfied`: Boolean; true iff `authorization_decided_at >= last_attempt_time + computed_backoff_with_jitter`.
- `target.delivery_deadline_at > authorization_decided_at`: Evaluates whether the immutable message-level delivery deadline has not expired at the time of serialized authorization decision.
- `target.dispatch_not_cancelled`: Boolean; true iff no cancellation event has committed in SQLite write serialization for this dispatch.
- `target.permissions_and_configuration_valid`: Boolean; true iff recipient, channel, credentials, and bot permissions remain active and valid.
- `group.provider_attempt_count < group.max_provider_attempts`: Provider-attempt budget check per group.
- `dispatch.configured_transport_retransmissions_capacity_valid`: Boolean; true iff candidate parent attempt has configured finite `max_transport_retransmissions > 0` under active policy. (Distinguished from runtime counter `parent_attempt.transport_retransmission_count < parent_attempt.max_transport_retransmissions`, which is enforced when individual transport reservations are scheduled or handed off).
- `target.dispatch.recovery_cycle_count < target.dispatch.max_recovery_cycles`: Operational recovery budget check per dispatch.
- `all_concurrency_fencing_guards_pass`: Boolean; atomic CAS condition validating active fencing token and lease valid in SQLite write transaction.
- `group.replay_required`: Boolean; group external effect is `unknown` and completing target delivery requires replaying this group.
- `group.replay_overlap_safety`: Boolean; derived predicate requiring: same logical operation, stable idempotency key, identical payload hash, identical tenant/channel/scope, and provider contract guaranteed deduplication covering all possible concurrent, delayed, and late-arriving overlap windows.
- `group.status_not_accepted_or_resolved`: Boolean; `group.status != accepted AND group.external_effect != accepted`.
- `safe_initial_work_queued_claimed_or_pre_marker_sending`: Boolean; initial work (no prior attempt) is queued or claimed by active worker G with valid lease before marker commit.
- `any_group_branch_a_authorized`: Boolean; `exists group in target.operation_groups where branch_a_retry_authorized(target, group) == true`.
- `cancellation_won_before_all_permits`: Boolean; cancellation transaction committed before any start-marker CAS in SQLite write serialization.
- `deadline_active`: `target.delivery_deadline_at > authorization_decided_at`.
- `deadline_expired`: `target.delivery_deadline_at <= authorization_decided_at`.
- `integrity_gate_passed`: `(no_anomaly_exists OR all_anomalies_contained_under_owner_policy)`.
- `no_anomaly_exists(target)`: true iff no protocol-integrity anomaly is recorded for the target, i.e. Protocol-Integrity Disposition is `none_required`.
- `all_anomalies_contained_under_owner_policy(target)`: true iff every protocol-integrity anomaly recorded for the target has Protocol-Integrity Disposition `contained` under owner-approved policy; `pending_investigation` and `uncontained` make it false. An LLM, worker or provider adapter cannot establish it.
- `original_disposition`: the eligibility-filter outcome (`eligible`, `suppressed`, `not_configured`) recorded before any dispatch exists; it is immutable and is used only for the pre-dispatch terminal projections `suppressed` and `not_deliverable`.
- `no_authorized_invocation_for_group(group_id)`: Group-level evidence predicate requiring all 9 group-scoped conditions (no permit committed, complete history, no adapter/transport/network/provider activity, no anomaly, no conflict).

Equivalent reference pseudocode (the ordered rules above are normative):

```text
// Helper functions for safe retry and idempotent replay authorization
function branch_a_retry_authorized(target, group):
   // Verifies all 17 Safe Retry Requirements strictly for this operation group.
   // Returns ALLOWED_BRANCH_A only when every guard passes; any failure returns DENIED or PROHIBITED.
   // Evaluates prior-generation fencing separately from current-claim validity.
   return (
      prior_generation_pre_marker_path == CLOSED AND                      // 1. Prior claim generation fenced or never claimed
      (current_claim == NONE OR current_claim_is_valid_and_unfenced == true) AND // 1b. Current claim valid if active
      group.permit_exercise_path in (NONE, RESOLVED) AND                  // 2. All relevant prior permits resolved
      group.external_effect == confirmed_failure AND                      // 3. Confirmed failure covers all submissions
      (no_anomaly_exists OR group.integrity_disposition == contained_under_owner_policy) AND  // 4. Integrity contained
      group.provider_response_trustworthy == true AND                     // 5. Provider evidence trustworthy
      group.failure_category_is_retryable == true AND                     // 6. Retryable failure category
      group.permanent_rejection_resolved == true AND                      // 7. Permanent rejection cause corrected
      group.retry_after_delay_satisfied == true AND                       // 8. Retry-After respected as minimum
      group.backoff_and_jitter_schedule_satisfied == true AND             // 9. Backoff/jitter satisfied
      target.delivery_deadline_at > authorization_decided_at AND          // 10. Deadline active
      target.dispatch_not_cancelled == true AND                           // 11. Not cancelled
      target.permissions_and_configuration_valid == true AND              // 12. Permissions/config valid
      group.provider_attempt_count < group.max_provider_attempts AND      // 13. Provider-attempt budget (per group)
      dispatch.configured_transport_retransmissions_capacity_valid == true AND // 14. Finite transport capacity for candidate parent attempt
      target.dispatch.recovery_cycle_count < target.dispatch.max_recovery_cycles AND // 15. Operational recovery budget (per dispatch)
      all_concurrency_fencing_guards_pass == true AND                     // 16. Fencing/concurrency/idempotency guards
      branch_a_evidence_and_policy_allows_group_retry(target, group) == true // 17. Group-scoped retry policy and contradiction check
   )

function branch_b_replay_authorized(target, group):
   // Operation-group-scoped replay only when this group's effect is unresolved and replay is necessary.
   // Branch B replaces only Branch A's non-execution proof (permit NONE/RESOLVED + confirmed_failure)
   // with verified duplicate-safe overlap evidence; it does not replace common policy or budget guards.
   // Supports ambiguous outcomes (e.g. timeout/no response) without requiring a provider failure response.
   return (
      prior_generation_pre_marker_path == CLOSED AND                      // 1. Prior claim generation fenced or never claimed
      (current_claim == NONE OR current_claim_is_valid_and_unfenced == true) AND // 1b. Current claim valid if active
      group.external_effect == unknown AND                                // B2. This exact group remains unresolved
      group.replay_required == true AND                                   // B3. Replay is necessary to advance this group's operation
      group.replay_overlap_safety == true AND                             // B4. Exact operation/key/payload/scope; provider dedupe covers all overlap windows
      group.no_active_attempt_in_flight == true AND                       // B5. No attempt of this group is active; all prior attempts terminal/timed-out/abandoned (OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation))
      (no_anomaly_exists OR group.integrity_disposition == contained_under_owner_policy) AND  // 5. Integrity contained
      group.status_not_accepted_or_resolved == true AND                   // B6. Never replay accepted/resolved group
      group.provider_policy_allows_duplicate_safe_replay == true AND      // B7. Provider policy allows replay for ambiguous outcomes; blocks uncorrected permanent rejection
      group.retry_after_delay_satisfied == true AND                       // 8. Retry-After respected as minimum
      group.backoff_and_jitter_schedule_satisfied == true AND             // 9. Backoff/jitter satisfied
      target.delivery_deadline_at > authorization_decided_at AND          // 10. Deadline active
      target.dispatch_not_cancelled == true AND                           // 11. Not cancelled
      target.permissions_and_configuration_valid == true AND              // 12. Permissions/config valid
      group.provider_attempt_count < group.max_provider_attempts AND      // 13. Provider-attempt budget (per group)
      dispatch.configured_transport_retransmissions_capacity_valid == true AND // 14. Finite transport capacity for candidate parent attempt
      target.dispatch.recovery_cycle_count < target.dispatch.max_recovery_cycles AND // 15. Operational recovery budget (per dispatch)
      all_concurrency_fencing_guards_pass == true AND                     // 16. Fencing/concurrency guards
      branch_b_evidence_and_policy_allows_group_replay(target, group) == true // B17. Dedicated group-scoped conflict & policy predicate
   )

function evaluate_target_and_reauthorization(target):
   normalize all attempt evidence and operation groups

   // --- Output 1: Effective External Outcome ---
   // Evaluated from complete evidence across all operation groups under proposition-specific evaluation:
   // - Resolves to accepted if all possible submissions are conclusively accepted
   // - Resolves to confirmed_failure if all possible submissions are conclusively non-accepted
   // - Resolves to not_started if no permit was ever committed, history is complete, and no external activity occurred
   // - Otherwise resolves to unknown (if any submission unaccounted for, evidence conflicts, or history incomplete)

   // --- Output 2: Effective Target Delivery State ---
   // Evaluate in strict priority order; stop at first match:

   // 1. External effect uncertainty or committed permit POSSIBLY_EXERCISABLE (without late-invocation deduplication)
   // Required fail-closed rule: target MUST NOT become terminal failed, cancelled, or not_deliverable while any permit is POSSIBLY_EXERCISABLE
   if effective_external_outcome == unknown OR (any committed relevant permit is POSSIBLY_EXERCISABLE AND NOT late_invocation_covered_by_verified_dedupe(target)):
      target_state = unknown
   // 2. Conclusive external acceptance wins
   else if effective_external_outcome == accepted:
      target_state = accepted  // Note: if anomaly exists, anomaly fact and disposition retained in audit
   // 3. Pre-marker recovery hold for confirmed marker-absent situations (Case A & B)
   // Precedes cancellation and deadline to prevent premature action while old worker is unfenced
   // Does NOT require eligible as a prerequisite; applies safely regardless of eligibility/cancellation
   // Distinguishes active claim from no-current-claim:
   //   - If current_claim != NONE: evaluates current_claim.permit_exercise_path == NONE AND current_claim_pre_marker_path == UNCERTAIN
   //   - If current_claim == NONE: evaluates prior_generation_pre_marker_path == UNCERTAIN
   // A prior attempt's permit may have been committed and subsequently RESOLVED; that does NOT suppress
   // the recovery hold when pre-marker uncertainty exists.
   else if (current_claim != NONE AND current_claim.permit_exercise_path == NONE AND current_claim_pre_marker_path == UNCERTAIN) OR (current_claim == NONE AND prior_generation_pre_marker_path == UNCERTAIN):
      target_state = pending  // Recovery hold: authorizes NO new work; waits for serialized fencing to reach CLOSED
   // 4. Cancellation before any permit
   else if cancellation_won_before_all_permits:
      target_state = (effective_external_outcome == confirmed_failure) ? failed : cancelled
   // 5. Pre-dispatch immutable dispositions
   else if original_disposition == suppressed AND no dispatch/permit/effect/anomaly:
      target_state = suppressed
   else if original_disposition == not_configured AND no eligible dispatch/permit/effect/anomaly:
      target_state = not_deliverable
   // 6. Safe active progress or eligible Branch A retry before deadline
   // Explicitly separates initial work from retry work:
   //   - Initial work (not_started, no prior permit): safe work progressing under active claim or queued
   //   - Retry work (confirmed_failure, prior attempt): REQUIRES valid Branch A authorization for the relevant group
   // A target-state projection of `pending` is NOT an authorization grant; it reflects that
   // safe authorized work exists. pending does not bypass the authorization gate.
   else if eligible AND deadline_active AND integrity_gate_passed:
      if effective_external_outcome == not_started AND safe_initial_work_queued_claimed_or_pre_marker_sending:
         target_state = pending  // Initial work: no prior invocation; safe progress under first claim
      else if effective_external_outcome == confirmed_failure AND any_group_branch_a_authorized:
         target_state = pending  // Retry work: Branch A authorization verified for at least one group
      else if effective_external_outcome == not_started OR effective_external_outcome == confirmed_failure:
         target_state = failed   // No safe work and no authorized retry remaining
      else:
         target_state = failed
   // 7. Deadline expiration (after prior-generation pre-marker path is confirmed CLOSED)
   else if deadline_expired AND no unresolved permit/effect/anomaly AND prior_generation_pre_marker_path == CLOSED:
      target_state = failed  // delivery_deadline_expired if no invocation occurred
   // 8. Confirmed failure with no safe retry/work remaining
   else if effective_external_outcome == confirmed_failure:
      target_state = failed
   // 9. Ineligible target with proven non-execution
   else if no eligible target ever existed AND no external operation exists AND not_started_proven_without_anomaly AND prior_generation_pre_marker_path == CLOSED:
      target_state = not_deliverable
   else:
      target_state = unknown

   // --- Outputs 3, 4, 5: Protocol-Integrity, Replay Overlap Safety, and Replay Authorization (per Operation Group) ---
   // Evaluated independently per operation group (never target-wide):
   for each group in target.operation_groups:
      group.replay_overlap_safety = evaluate_replay_overlap_safety(target.id, group.id)

      if group.status == accepted:
         group.replay_authorization = PROHIBITED  // operation accepted; no duplicate logical invocation allowed
      else if branch_a_retry_authorized(target, group):
         group.replay_authorization = ALLOWED_BRANCH_A  // standard non-execution retry; target_state is pending
      else if branch_b_replay_authorized(target, group):
         group.replay_authorization = ALLOWED_BRANCH_B  // duplicate-safe replay for exact same logical operation; target_state REMAINS unknown; permit remains POSSIBLY_EXERCISABLE; external effect remains unknown
      else:
         group.replay_authorization = DENIED  // fails closed

   return {
      effective_external_outcome,
      effective_target_delivery_state: target_state,
      protocol_integrity_disposition,
      operation_group_evaluations: [
         for each group: {
            group_id: group.id,
            replay_overlap_safety: group.replay_overlap_safety,
            replay_authorization_decision: group.replay_authorization
         }
      ]
   }
```

#### Normative Algorithm to Pseudocode Equivalence Mapping

| Normative Algorithm Step | Pseudocode Condition / Output | Relevant State Table / Test Scenario |
|---|---|---|
| Step 1 (Load durable history) | Initialization & inputs to evaluation function | Complete dispatch and attempt history |
| Step 2 (Check anomaly evidence) | Anomaly flag, audit preservation, trigger evaluation | Table D.1, Table D.2 |
| Step 3 (Replay-group normalization) | Output 1 (`effective_external_outcome`) | Scenario 1–4, 18–20 |
| Step 4 (Unresolved effect / anomaly / permit POSSIBLY_EXERCISABLE) | Condition 1 -> `target_state = unknown` (fail-closed rule: `effective_external_outcome == unknown OR (any committed relevant permit is POSSIBLY_EXERCISABLE AND NOT late_invocation_covered_by_verified_dedupe(target))`) | Scenario 3, 5, 8, 9, 14, 26, 48, 49, 50 |
| Step 5 (Conclusive acceptance) | Condition 2 -> `target_state = accepted` | Scenario 1, Scenario 10, Scenario 46 |
| Step 6 (Pre-marker recovery hold) | Condition 3 -> `target_state = pending` (no `eligible` prerequisite) | Scenario 12, Scenario 13 |
| Step 7 (Cancellation linearization) | Condition 4 -> `target_state = cancelled` / `failed` | Scenario 15, Scenario 16 |
| Step 8 (Pre-dispatch dispositions) | Condition 5 -> `target_state = suppressed` / `not_deliverable` | Table row 1, 2 |
| Step 9 (Active work & Branch A retry) | Condition 6 -> `target_state = pending` (`branch_a_retry_authorized`) | Scenario 4, Scenario 6, Scenario 47 |
| Step 10 (Deadline expiry & terminal failure) | Condition 7, 8 -> `target_state = failed` | Scenario 17 |
| Step 11 (Ineligible non-deliverable) | Condition 9 -> `target_state = not_deliverable` | Table row 2 |
| Fallback | Default else -> `target_state = unknown` | Unclassified history |
| Re-Authorization Guard (Branch A) | `group.replay_authorization = ALLOWED_BRANCH_A` | Scenario 6 |
| Re-Authorization Guard (Branch B) | `group.replay_authorization = ALLOWED_BRANCH_B` | Scenario 7, Scenario 9 |
| Re-Authorization Guard (Denied) | `group.replay_authorization = DENIED` / `PROHIBITED` | Scenario 1, 2, 8, 11 |

| Complete target history / current facts | Effective External Outcome | Authorization-path / claim state | Operational dispatch / reconciliation | Effective Target Delivery State |
|---|---|---|---|---|
| Original pre-dispatch disposition `suppressed`; no dispatch/effect; no anomaly | `not_started` | `prior_generation_pre_marker_path: CLOSED` (never claimed); `current_claim = NONE`; permit `NONE` | none | `suppressed` |
| Original `not_configured` or empty target set; no dispatch/effect; no anomaly | `not_started` | `prior_generation_pre_marker_path: CLOSED` (never claimed); `current_claim = NONE`; permit `NONE` | none | `not_deliverable` |
| Eligible dispatch newly queued; no claim ever issued; deadline active | `not_started` | `prior_generation_pre_marker_path: CLOSED` (never claimed; initial claim allowed); `current_claim = NONE`; permit `NONE` | `queued` | `pending` |
| Eligible dispatch claimed/prepared; worker active; marker absent; deadline active | `not_started` | `prior_generation_pre_marker_path: CLOSED`; `current_claim_pre_marker_path: OPEN` (Worker G active); permit `NONE` | `sending` before marker | `pending` (worker G progressing; no replacement) |
| Marker CAS fails or rolls back; worker remains active under claim; deadline active | `not_started` | `prior_generation_pre_marker_path: CLOSED`; `current_claim_pre_marker_path: OPEN` (Worker G active); permit `NONE` | `sending` before marker | `pending` (worker G may retry CAS or yield) |
| Marker CAS fails or rolls back; worker fenced by generation advance; safe work requeued | `not_started` | `prior_generation_pre_marker_path: CLOSED` (fenced by G+1); `current_claim = NONE`; permit `NONE` | `queued` / `retry_wait` | `pending` (fresh claim permitted under G+1) |
| Confirmed marker-absent pre-marker path in recovery hold; lease expired or fencing ambiguous; deadline active | `not_started` or `confirmed_failure` | `current_claim_pre_marker_path: UNCERTAIN` (or prior gen `UNCERTAIN`); permit `NONE` | recovery hold (authorizes NO new work; waiting for serialized fencing) | `pending` (recovery hold until serialized fencing closes path) |
| Confirmed marker-absent pre-marker path in recovery hold; lease expired or fencing ambiguous; deadline expired | `not_started` or `confirmed_failure` | `current_claim_pre_marker_path: UNCERTAIN` (or prior gen `UNCERTAIN`); permit `NONE` | recovery hold (authorizes NO new work; waiting for serialized fencing) | `pending` (recovery hold until serialized fencing closes path, then `failed`) |
| Cancellation requested before marker; pre-marker path `UNCERTAIN` (recovery hold) | `not_started` or `confirmed_failure` | `current_claim_pre_marker_path: UNCERTAIN` (or prior gen `UNCERTAIN`); permit `NONE` | recovery hold (waits for serialized fencing to close path) | `pending` (recovery hold until serialized fencing closes path, then `cancelled`) |
| Worker G fenced before marker; generation advanced to G+1; safe work requeued | `not_started` | `prior_generation_pre_marker_path: CLOSED` (fenced); `current_claim = NONE`; G+1 eligible | `queued` / `retry_wait` | `pending` (replacement claim permitted after fencing) |
| No marker found; adapter invocation observed; transport status unknown | `unknown` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; adapter invoked; effect uncertain | anomaly pending investigation | `unknown` (fails closed; automatic retry prohibited) |
| No marker found; actual transport submission observed; result unknown | `unknown` (Protocol Anomaly) | Anomaly flagged; permit `NONE` but effect possible; submission unaccounted | anomaly pending investigation | `unknown` (fails closed; automatic retry prohibited) |
| No marker found; trusted provider acceptance covers all submissions | `accepted` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; acceptance covers all requests | terminal accepted; anomaly retained | `accepted` (metadata retains anomaly fact and disposition) |
| No marker found; trusted provider non-execution covers all submissions; integrity contained | `confirmed_failure` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; non-execution proven; integrity contained | anomaly resolved; retry guards apply | `pending` if safe retry guards pass; otherwise `failed` |
| No marker found; trusted provider non-execution covers all submissions; integrity uncontained | `confirmed_failure` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; non-execution proven; integrity uncontained | retry prohibited under policy | `failed` (fails closed to prevent retry without containment) |
| Attempt 1 unknown; Replay Overlap Safety established for exact same logical operation and key under Branch B; integrity contained; standard guards pass | `unknown` | `prior_generation_pre_marker_path: CLOSED`; permit `POSSIBLY_EXERCISABLE`; Replay Overlap Safety true | reconciliation pending / Branch B replay authorized | `unknown` (Replay Authorization: `ALLOWED_BRANCH_B`) |
| Attempt 1 `confirmed_failure`; retry queued, not claimed; no unresolved effect | `confirmed_failure` | Prior attempt permit `RESOLVED` via proof (a) or (b); `prior_generation_pre_marker_path: CLOSED`; `current_claim = NONE`; permit `NONE` | `queued` | `pending` |
| Attempt 1 `confirmed_failure`; retry in `retry_wait`, not claimed; no unresolved effect | `confirmed_failure` | Prior attempt permit `RESOLVED` via proof (a) or (b); `prior_generation_pre_marker_path: CLOSED`; `current_claim = NONE`; permit `NONE` | `retry_wait` | `pending` |
| Attempt 1 `confirmed_failure`; retry claimed/prepared, valid claim, marker absent; deadline active | `confirmed_failure` | Prior attempt permit `RESOLVED` via proof (a) or (b); `prior_generation_pre_marker_path: CLOSED`; `current_claim_pre_marker_path: OPEN` (Worker G active); permit `NONE` | `sending` before marker | `pending` (Worker G progressing; no replacement) |
| Any relevant marker committed; result absent/unknown, including retry marker | `unknown` | Permit `POSSIBLY_EXERCISABLE`; external effect possible | `sending`, `retry_wait`, `failed`, or reconciliation pending | `unknown` |
| Attempt 1 unknown; later independent attempt confirmed failure | `unknown` | Attempt 1 permit `POSSIBLY_EXERCISABLE`; unresolved | any | `unknown` |
| Marker committed; worker later terminated; call in flight or unobserved | `unknown` | `prior_generation_pre_marker_path: CLOSED`; permit `RESOLVED` via proof (a) process termination verified; external effect `unknown` | reconciliation pending | `unknown` (termination does not prove provider non-execution) |
| Only Group A exists; Attempt 1 unknown; no trusted resolution; possible effect remains | `unknown` | Unresolved external effect; permit `POSSIBLY_EXERCISABLE` | any | `unknown` |
| Same verified group has attempt unknown and trusted acceptance; no conflict or other unresolved group | `accepted` | Group resolved by provider deduplication | resolved | `accepted` |
| Trusted acceptance but conflicting trusted non-acceptance in same group | `unknown` until authoritative reconciliation resolves conflict | Conflicting evidence | any | `unknown` |
| Group A accepted; independent Group B unknown | `unknown` | Group B effect possible; permit `POSSIBLY_EXERCISABLE` | any | `unknown` |
| All relevant operation groups conclusively non-accepted; retry queued or in `retry_wait` (unclaimed); deadline active | `confirmed_failure` | Prior permits `RESOLVED` via proof (a) or (b); `prior_generation_pre_marker_path: CLOSED`; `current_claim = NONE`; permit `NONE` | `queued` or `retry_wait` | `pending` |
| All relevant operation groups conclusively non-accepted; retry claimed/prepared by Worker G; deadline active | `confirmed_failure` | Prior permits `RESOLVED` via proof (a) or (b); `prior_generation_pre_marker_path: CLOSED`; `current_claim_pre_marker_path: OPEN` (Worker G active); permit `NONE` | `sending` before marker | `pending` (Worker G progressing; no replacement) |
| All groups conclusively failed; no retry remains | `confirmed_failure` | All paths closed; prior permits `RESOLVED` via proof (a) or (b); terminal | terminal failure | `failed` |
| Deadline expired; no permit/effect unresolved; eligible work has no valid retry | `not_started` or `confirmed_failure` | Closed; `prior_generation_pre_marker_path: CLOSED`; no work permitted | terminal/no work | `failed` (`delivery_deadline_expired` if `not_started`) |
| Cancellation wins before marker; no earlier unresolved effect; no prior confirmed failure | `not_started` | All paths closed/cancelled; `prior_generation_pre_marker_path: CLOSED`; permit `NONE` | `cancelled` | `cancelled` |
| Cancellation after marker, outcome unresolved | `unknown` | External effect possible; permit `POSSIBLY_EXERCISABLE` | cancellation requested; reconciliation pending | `unknown` |
| Cancellation after marker, worker terminated, outcome unresolved | `unknown` | External effect possible; permit `RESOLVED` via proof (a) process termination verified; effect `unknown` | cancellation requested; reconciliation pending | `unknown` |
| Cancellation after accepted operation | `accepted` | Terminal accepted | terminal accepted; request metadata only | `accepted` |
| Cancellation after all groups confirmed failed and no retry allowed | `confirmed_failure` | Terminal failed; prior permits `RESOLVED` via proof (a) or (b) | cancelled/terminal; request metadata retained | `failed` |
| Later policy suppression after dispatch/permit exists | determined from full history, never reset by suppression | Determined by claim/permit history | unchanged or policy cancellation requested | derived by these rules; never `suppressed` solely due to later suppression |

This precedence is non-extensible by dispatch-state shortcuts. Specifically `sending`/`retry_wait` with marker absent and valid safe work is `pending`; either state with relevant committed marker and unresolved result is `unknown`.

#### Canonical replay-group normalization (normative)

Group attempts only when verified provider-specific evidence establishes one logical external operation: stable provider-supported idempotency identity plus contract covering key scope, exact payload, tenant/target scope, validity/retention interval, and late/concurrent requests; or another documented provider operation identity with equivalent guarantee. Same message ID, target ID, backend attempt ID, or application retry intent alone never establishes a group. Otherwise each authorized invocation is an independent possible side effect. Normalize every group independently; an unresolved group alone is sufficient to make overall Effective External Outcome `unknown`, including when it is the only group.

Attempt result is immutable and attempt-scoped: e.g., Attempt 1 timeout remains `unknown`; Attempt 2 trusted acceptance remains `accepted`. The operation-group outcome is a different derived value. Under verified provider deduplication, Attempt 2 acceptance may resolve the single operation represented by Attempt 1 even though Attempt 1 remains historically `unknown`; this is valid only if provider contract proves both requests map to one operation and acceptance identifies that operation. An attempt's `unknown` is not itself conflicting trusted evidence. Trusted evidence that the operation was not accepted and trusted acceptance are conflicting evidence; group remains `unknown` until authoritative reconciliation resolves the conflict.

For each target, backend MUST execute this single complete-history normalization, with no early return:

1. Load every prepared candidate, committed start-marker authorization, attempt result, evidence item, adapter invocation record, actual transport submission record, late response, provider operation identifier, reconciliation record, cancellation and dispatch transition.
2. Validate provenance, identity, authority level, and integrity; untrusted/local absence is not provider non-execution proof. Keep prepared/unmarked candidates separate from authorized invocations.
3. Check for protocol-integrity anomalies: if adapter invocation, transport handoff, actual transport submission, network activity, or provider response evidence exists without a corresponding committed start marker in durable SQLite history, flag a protocol-integrity anomaly and preserve the raw contradictory evidence.
4. Establish only verified provider operation/replay groups; treat all other authorized invocations as independent groups.
5. Resolve each group without rewriting attempts under proposition-specific evidence evaluation:
   - (a) If a protocol-integrity anomaly exists:
     - (i) If trusted provider acceptance identifies the operation and covers all potential submissions (including hidden SDK retries), resolve group `accepted`; the historical anomaly fact and protocol-integrity investigation disposition are retained in audit metadata.
     - (ii) If trusted provider evidence conclusively proves non-execution covering every possible submission across all paths, resolve group `confirmed_failure`; the historical anomaly fact is preserved, and retry remains subject to protocol containment and all re-authorization guards.
     - (iii) If one provider response resolves one request but other submissions/retries remain unaccounted for, or if provider evidence is incomplete/conflicting, resolve group `unknown`. An unresolved anomaly MUST NOT be resolved to `not_started`.
   - (b) Conflicting trusted acceptance and trusted non-acceptance -> group `unknown` until authoritative reconciliation;
   - (c) Trusted acceptance that identifies the group operation and covers all submissions, with no conflicting trusted evidence, resolves the group `accepted` even if an individual attempt in that verified group remains historically `unknown`;
   - (d) Every authorized transmission conclusively non-accepted covering all possible submissions -> `confirmed_failure`;
   - (e) Group satisfies `no_authorized_invocation_for_group(group_id)` (defined in Section 8.1 Layer 1): no relevant backend invocation permit was EVER successfully committed for any operation in this group, complete and reliable durable protocol history exists for this group's execution paths, NO adapter invocation occurred for this group, NO transport handoff occurred for this group, NO actual transmission/submission occurred for this group, NO network activity indicates a possible provider request for this group, NO provider response or reconciliation evidence exists for this group, and no protocol anomaly affects this group's determination -> group contributes `not_started` evidence; otherwise group `unknown`. Target-level `not_started` additionally requires ALL groups to satisfy this predicate (see Layer 2).
6. Examine **all** groups with strict overall precedence: (1) if at least one group is `unknown` (including any group where possible external submissions under an anomaly remain unaccounted for), overall Effective External Outcome is `unknown`; (2) unresolved trusted evidence conflict in any group also yields `unknown`; (3) if every group is resolved and at least one is `accepted`, overall outcome is `accepted`; (4) if none is accepted and all relevant started groups are conclusively non-accepted, outcome is `confirmed_failure`; (5) `not_started` at the target level only if every group satisfies `no_authorized_invocation_for_group(group_id)` AND all target-wide Layer 2 conditions hold (see `not_started` definition). A committed marker can never be reclassified `not_started` solely because worker terminated or request appears not to have reached network. Never early-return on acceptance.
7. Evaluate authorization-path safety and retry separately using the derived predicates:
   - (a) `not_started` proves only the absence of committed permits/external effects, not that another worker may safely obtain a new permit;
   - (b) Prior-Generation Pre-Marker Path must be proven `CLOSED` (`prior_generation_pre_marker_path == CLOSED`, by advancing `claim_generation` and invalidating old fencing tokens in a committed SQLite transaction, or by proving the dispatch was never claimed). An unclaimed dispatch has prior generation pre-marker path `CLOSED`, allowing initial claim creation under ordinary claim policy;
   - (c) Committed Permit Exercise Path across all relevant attempts must be evaluated independently: `NONE`, `POSSIBLY_EXERCISABLE`, `RESOLVED`. Advancing generation in SQLite revokes database write authority but cannot revoke a committed permit;
   - (d) Re-authorization follows the two-branch Canonical Re-Authorization Guard:
     - *Branch A (Non-execution):* Prior-Generation Pre-Marker Path is `CLOSED`; `current_claim == NONE` or valid/unfenced; Committed Permit Exercise Path is `NONE` or `RESOLVED` (via proof a, b, or c); External-Effect Resolution is `confirmed_failure` covering all potential submissions across all paths; Protocol-Integrity Disposition is `contained` (or no anomaly); and all 17 safe retry requirements pass;
     - *Branch B (Idempotent replay):* Prior-Generation Pre-Marker Path is `CLOSED`; `current_claim == NONE` or valid/unfenced; Replay Overlap Safety is established for the exact same logical operation and provider idempotency key; `group.no_active_attempt_in_flight == true` (all prior attempts terminal/abandoned, none active; OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation)); `group.provider_policy_allows_duplicate_safe_replay == true` (covering ambiguous outcomes without requiring a failure response); Protocol-Integrity Disposition is `contained` (or no anomaly); and all common retry guards pass. In Branch B, old permits remain factually `POSSIBLY_EXERCISABLE` and external outcome remains `unknown`; replay is duplicate-safe, not proof of prior non-execution;
   - (e) For retry after failure, retry is allowed only after trusted non-execution covering every relevant prior submission (or verified deduplication under Branch B); also recheck deadline, cancellation, permissions, budget and backoff. Retry does not resolve an unknown outcome.
8. Normalize Effective Target Delivery State from the table above, considering safe pending work and eligibility. Store late evidence against original attempt; stale workers never write authoritative state. Reconciliation accepts evidence and triggers deterministic recomputation only.

| History | Effective external outcome | Authorization-path / recovery safety | Effective target delivery state | Reason |
|---|---|---|---|---|
| Only Group A exists; its possible effect remains unresolved | `unknown` | Permit `POSSIBLY_EXERCISABLE`; possible in-flight call | `unknown` | One unresolved group is sufficient |
| Group A accepted; independent Group B unknown | `unknown` | Group B permit `POSSIBLY_EXERCISABLE` | `unknown` | Independent possible side effect remains unresolved |
| Same verified group: Attempt 1 result remains `unknown`; Attempt 2 result `accepted`; dedupe contract proves one operation; no conflict/other unresolved group | `accepted` | Single operation resolved by provider deduplication | `accepted` | Attempt 1 history unchanged; group acceptance resolves operation-level uncertainty |
| Attempt accepted in Group A; Attempt unknown in independent Group B | `unknown` | Group B effect unresolved | `unknown` | Acceptance cannot hide independent effect |
| Attempt 1 unknown; Replay Overlap Safety established for exact same logical operation and key under Branch B; integrity contained; standard guards pass | `unknown` | `prior_generation_pre_marker_path: CLOSED`; permit `POSSIBLY_EXERCISABLE` | `unknown` (Replay Authorization: `ALLOWED_BRANCH_B`) | Duplicate-safe replay authorized under Branch B; target state and prior attempt remain `unknown` until resolving evidence arrives |
| All authorized attempts conclusively failed; retry queued or in `retry_wait` (unclaimed); deadline active | `confirmed_failure` | Prior attempts `RESOLVED` via proof (a) or (b); `prior_generation_pre_marker_path: CLOSED` (ready for fresh claim); `current_claim = NONE`; permit `NONE` | `pending` | Failure is external conclusion; target reflects operational retry ready for fresh claim |
| All authorized attempts conclusively failed; retry claimed/prepared by Worker G; deadline active | `confirmed_failure` | Prior attempts `RESOLVED` via proof (a) or (b); `prior_generation_pre_marker_path: CLOSED`; `current_claim_pre_marker_path: OPEN` (Worker G active); permit `NONE` | `pending` | Failure is external conclusion; Worker G progressing under active claim |
| All authorized attempts conclusively failed; no retry remains | `confirmed_failure` | Prior attempts `RESOLVED` via proof (a) or (b); `prior_generation_pre_marker_path: CLOSED`; permit `NONE` | `failed` | Terminal failure; all groups non-accepted |
| No marker ever committed; dispatch newly queued; no adapter/transport/provider evidence | `not_started` | `prior_generation_pre_marker_path: CLOSED` (never claimed; initial claim allowed under policy); `current_claim = NONE`; permit `NONE` | `pending` | Factual external outcome is `not_started`; safe initial work queued |
| No marker ever committed; dispatch claimed/prepared by Worker G; no adapter/transport/provider evidence | `not_started` | `prior_generation_pre_marker_path: CLOSED`; `current_claim_pre_marker_path: OPEN` (Worker G active); permit `NONE` | `pending` | Factual external outcome is `not_started`; Worker G actively progressing |
| No marker ever committed; Worker G lease expired; G not yet fenced | `not_started` | `current_claim_pre_marker_path: UNCERTAIN`; permit `NONE`; Worker G not proven dead | `pending` (under hold / takeover protocol) | No replacement permit until generation advanced to G+1 and G fenced |
| No marker ever committed; Worker G fenced by advancing to G+1; requeued | `not_started` | `prior_generation_pre_marker_path: CLOSED`; `current_claim = NONE`; G+1 eligible to claim | `pending` | Replacement worker may now safely proceed |
| No marker found; actual transport submission observed; result unknown | `unknown` (Protocol Anomaly) | Anomaly unresolved; permit `NONE` | `unknown` | Absence of marker does not override transport evidence |
| No marker found; trusted provider acceptance for same operation | `accepted` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; acceptance validated | `accepted` | Acceptance resolves operation; anomaly preserved in audit |
| No marker found; trusted provider conclusive non-execution proven | `confirmed_failure` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; non-execution proven | `pending` or `failed` by retry guards | Non-execution proven; anomaly preserved; retry requires guards |
| Marker committed; worker later terminated; no trusted provider result | `unknown` | `prior_generation_pre_marker_path: CLOSED`; permit `RESOLVED` via proof (a) process termination verified; external effect `unknown` | `unknown` | Termination resolves permit exercise (cannot resume), but does not prove whether request reached provider |
| Late trusted acceptance from stale worker | Recompute all groups; may become `accepted` only if no other unresolved group | Stale token rejected for direct mutation; evidence accepted | Corresponding normalized state | Evidence only; reconciliation commits projection, stale worker cannot overwrite |

**Worked cases:** Same-group acceptance resolves group outcome only when provider contract proves identity/deduplication and no conflicting trusted evidence or other unresolved group exists; the earlier attempt remains `unknown`. Conflicting trusted evidence in that same group remains group `unknown` until reconciled. Independent unknown group always makes overall outcome unknown. All groups conclusively non-accepted yields `confirmed_failure`. `not_started` confirms no permit committed. Authorization-path fencing governs takeover and replacement attempts. Late acceptance adds evidence and triggers this algorithm; stale worker cannot mutate authoritative state or authorize retry.

#### Deadline authorization decision semantics (normative)

SQLite start-marker protocol:

```text
BEGIN IMMEDIATE
Acquire SQLite write serialization
Capture authorization_decided_at (UTC wall clock)
Validate dispatch, generation, fencing token, lease, deadline, cancellation, and all authorization guards
Perform conditional start-marker CAS using authorization_decided_at
COMMIT
Only after successful commit may worker use invocation permit
```

**`authorization_decided_at`** is a single UTC wall-clock timestamp captured after SQLite write serialization and used for all lease/deadline checks; require `delivery_deadline_at > authorization_decided_at`. **Marker durability** is established only by successful transaction commit; it is an outcome, not a timestamp, and no exact commit timestamp is inferred. A successful pre-deadline decision may commit after deadline; the permit is usable only after positively confirmed commit. Rollback or failed CAS means no permit. Unknown commit result means worker MUST NOT invoke; recovery inspects durable marker and fences claim. **`permit_observed_at`** is optional process-local diagnostic UTC timestamp after worker observes successful commit, not commit time. **`provider_transmission_started_at`** is adapter-observed transmission start where available. **`provider_response_observed_at`** is time trusted response evidence is observed. No generic `started_at` may conflate these events. Physical transmission may occur after deadline due to scheduling; no hard physical deadline absent provider-side expiry.

Deadlines persist as absolute UTC wall-clock timestamps. Monotonic time is for in-process elapsed durations/timeouts only, never cross-restart deadlines. Clock rollback may delay expiry; forward jumps may expire work early. Record clock source/decision timestamp; local UTC is not provider-authoritative. No expired authorization decision is permitted.

| Boundary | Required result |
|---|---|
| Initial marker authorization decision | `authorization_decided_at < delivery_deadline_at`; use Section 8.1 serialized CAS semantics. |
| Initial marker decision before deadline; commit completes after | Permit is valid only after positive commit confirmation. |
| Initial invocation use | One adapter invocation only after successful commit; may be late after process pause. |
| Retransmission scheduling | Must occur before immutable deadline and pass policy/budget/key/idempotency guards. |
| Retransmission reservation | Durable atomic slot allocation before handoff; valid only while all guards pass. |
| Transport handoff | Fresh final guard check; no handoff at or after deadline or after observed cancellation. |
| Transmission/arrival after handoff | May occur after deadline; no local hard-stop guarantee. |
| CAS decision just before deadline; commit just after | Commit grants permit because decision was eligible while serialized; worker may invoke only after commit. This is explicit authorization-decision semantics, not transmission guarantee. |
| Deadline expires while waiting for write serialization | Capture `authorization_decided_at` only after acquisition; CAS rejects; no permit. |
| Clock moves backward | UTC deadline can expire later in real elapsed time; detect/report discontinuity where measurable; never substitute persisted monotonic time. |
| Clock jumps forward | Work may expire early; fail closed, record decision timestamp, no permit after observed expiry. |
| Rollback after successful CAS statement before commit | No durable authorization; no permit/call. |
| Stale claim generation/token | CAS affects zero rows; no permit/call. |
| Cancellation commits before marker CAS | CAS fails; cancelled, no permit. |
| Marker CAS commits before cancellation | Permit remains; cancellation metadata cannot claim non-execution; normalize via attempt evidence/reconciliation. |
| Worker pauses after successful commit, resumes after deadline | Permit remains usable; it is already authorized. No new authorization/retransmission scheduling after observed expiry; initial physical transmission may occur late and no hard cutoff is claimed. |

The canonical claim, attempt-start, fencing, and recovery protocol below is the sole normative protocol for provider dispatches. Sections 7.3, 8.4, and 8.5 MUST reference it rather than defining alternate behavior.

An immutable message-level `delivery_deadline_at` is inherited by its targets and dispatches. It is an **initial-invocation authorization decision deadline**: marker CAS MUST require `delivery_deadline_at > authorization_decided_at`, where timestamp semantics and commit behavior are defined above. A successful pre-deadline decision may commit later and still grant a permit, usable only after positive commit confirmation. Initial physical transmission may occur after deadline due to scheduling; no hard physical deadline exists absent provider-side enforcement.

Retransmission has separate local scheduling/reservation and transport-handoff gates. Scheduling/reservation may occur only before deadline. Immediately before handing a reserved retransmission to adapter/transport, backend MUST recheck current UTC deadline, cancellation, claim/generation and parent-permit association, policy/permission, remaining budget, provider key validity, and verified coverage for every possible late arrival. If deadline or any guard fails before handoff, do not hand off, even if retransmission was previously scheduled/reserved. Once handed off, physical transmission/arrival may occur later and local code cannot claim it stopped absent verified transport/provider enforcement. Late responses remain evidence for reconciliation.

Keep six entities strictly separate:

1. **Logical outbound message:** Authoritative semantic intent and payload created by system.
2. **Delivery target:** Configured recipient/channel binding with policy (`required` vs `optional`).
3. **Channel dispatch:** Durable queue item representing dispatch intent to a specific target.
4. **Delivery attempt:** Execution record of an actual network call (mutable while running; permanently immutable once terminal).
5. **Delivery reconciliation:** Ambiguity-resolution workflow evaluating unconfirmed outcomes.
6. **Eligibility disposition:** Filter outcome (`eligible`, `suppressed`, `not_configured`).

Target identity uses stable non-null `target_id`; provider `target_key` is optional metadata. Required/optional policy is captured per message target at creation and never mutates retroactively. Ineligible targets create no dispatch.

#### Dispatch lifecycle

```text
queued, sending, retry_wait, accepted, failed, unknown, cancelled
```

#### Attempt result

```text
accepted, confirmed_failure, unknown
```

#### Delivery reconciliation

```text
not_required, pending, resolved_accepted, resolved_failed, unresolved
```

Action reconciliation remains separate from delivery reconciliation:

```text
not_required, pending, resolved_succeeded, resolved_failed, unresolved
```

#### Distinguishing failure categories and safe-to-retry boundaries

Retry budget alone is never sufficient evidence that an external side effect is safe to retry. The system strictly distinguishes four failure categories:

1. **Provider rejection:** Provider contract indicates request rejected before acceptance. Rejection may be permanent (e.g., malformed request or permission/configuration failure) or transient. HTTP 400, 403, 429, and other status codes are examples only; status code alone does not prove retryability or zero external effect. An invocation attempt may have `confirmed_failure` only when trusted evidence establishes its operation was not accepted; retryable rejection does not make target terminal while safe work remains.
2. **Confirmed non-execution:** Adequate transport/provider evidence confirms request was not received or acted upon (e.g., connection refused before request transmission, when adapter evidence supports that conclusion). This supports attempt result `confirmed_failure` only for the identified operation; safe retry remains subject to all guards below.
3. **Delivery failure after acceptance:** External provider accepted message but later failed internal dispatch (e.g., bot blocked by recipient, channel deleted, permission revoked). This is a terminal failure; blind resending is strictly prohibited.
4. **Unknown external effect:** Ambiguous network drop, socket hang-up, HTTP 5xx, or timeout where provider may have processed payload. Strictly not safe to retry without reconciliation evidence or verified provider idempotency.

Provider adapters return normalized evidence, not retry authority. Minimum adapter classification metadata:

```text
provider_response_classification
request_transmission_may_have_started
provider_acceptance_confirmed
non_execution_confirmed
external_effect_unknown
retryability_classification
evidence_reference
retry_after_or_backoff_metadata
```

Adapter classification must follow the specific provider contract; examples such as HTTP 400 (often request correction), 429 (possibly rate-limited), 403 (possibly permission/configuration), and 5xx (not proof of non-execution) are not universal rules. Backend alone decides retry eligibility and cannot delegate that decision to adapter.

#### Safe retry decision protocol and mandatory requirements

A dispatch is strictly prohibited from entering `retry_wait` unless all eight requirements are satisfied:

1. **Trusted non-execution or duplicate-safe evidence:** Either local durable protocol proves no invocation permit was granted or could still be exercised (no committed marker and old claim fenced), provider-specific evidence proves non-execution, or verified provider idempotency makes replay safe.
2. **Separate replay safety from outcome certainty:** If external effect is unresolved, Effective External Outcome and target remain `unknown`. A new backend attempt may proceed only if guard 1 and verified provider idempotency prove replay duplicate-safe, including any late invocation by an old permit holder; retry never resolves uncertainty by itself.
3. **Idempotency verification:** Where non-execution is not proven, provider idempotency MUST guarantee duplicate requests do not create separate effects for same key, exact payload, scope, and full possible arrival interval. Scheduling before key expiry is insufficient if a pause/delay can cause arrival after expiry; absent a proven bound/provider guarantee, retransmission is forbidden and outcome remains `unknown`.
4. **Consistent idempotency keys:** Action/message idempotency key is passed consistently where provider supports it; absence must be covered by proven non-execution.
5. **Remaining provider-attempt budget:** `provider_attempt_count < max_provider_attempts`. Claims, preparation records, and lease takeovers do not increment provider attempt count. A committed start marker increments it exactly once.
6. **Active authoritative deadline:** Backend creates one immutable `delivery_deadline_at` per logical message; all targets and dispatches inherit same deadline. New backend attempt authorization requires `delivery_deadline_at > authorization_decided_at`; each transport retransmission schedule requires current backend UTC wall time `< delivery_deadline_at`. Creating retries never extends or recomputes it. On expiry, schedule no new backend authorization/retransmission. A target with no unresolved permit/effect and no valid retry becomes `failed` with reason `delivery_deadline_expired`; a target with possible external effect remains `unknown` pending reconciliation. No new lifecycle state is added.
7. **Valid permissions and configuration:** Channel configuration, recipient identity, and bot permissions remain valid. Retry also requires no cancellation or terminal state that forbids replay.
8. **Bounded backoff policy:** Retry interval follows bounded exponential backoff with jitter, preventing infinite loops.

##### Mapping of 8 High-Level Dispatch Retry-Wait Preconditions to 17 Operational Branch A Guards

The 8 high-level dispatch preconditions for entering `retry_wait` map directly to the 17 operational guards evaluated by `branch_a_retry_authorized(target, group)`:

| 8 Dispatch Retry-Wait Preconditions | Corresponding Branch A Operational Guards (from `branch_a_retry_authorized`) |
|---|---|
| **1. Trusted non-execution or duplicate-safe evidence** | Guard 1 (`prior_generation_pre_marker_path == CLOSED`), Guard 2 (`group.permit_exercise_path in (NONE, RESOLVED)`), Guard 3 (`group.external_effect == confirmed_failure`), Guard 5 (`group.provider_response_trustworthy == true`) |
| **2. Separate replay safety from outcome certainty** | Guard 3 (`group.external_effect == confirmed_failure`; Branch B separates replay safety when effect is `unknown`) |
| **3. Idempotency verification** | Guard 16 (`all_concurrency_fencing_guards_pass == true`; for Branch B: `group.replay_overlap_safety == true`) |
| **4. Consistent idempotency keys** | Guard 16 (`all_concurrency_fencing_guards_pass == true`; for Branch B: Guard B4) |
| **5. Remaining provider-attempt budget** | Guard 13 (`group.provider_attempt_count < group.max_provider_attempts`) |
| **6. Active authoritative deadline & not cancelled** | Guard 10 (`target.delivery_deadline_at > authorization_decided_at`), Guard 11 (`target.dispatch_not_cancelled == true`) |
| **7. Valid permissions and configuration** | Guard 12 (`target.permissions_and_configuration_valid == true`) |
| **8. Bounded backoff policy & Retry-After** | Guard 8 (`group.retry_after_delay_satisfied == true`), Guard 9 (`group.backoff_and_jitter_schedule_satisfied == true`) |
| **Additional Operational Integrity & Budget Guards** | Guard 4 (Protocol anomaly contained: `group.integrity_disposition == contained_under_owner_policy`), Guard 6 (`group.failure_category_is_retryable == true`), Guard 7 (`group.permanent_rejection_resolved == true`), Guard 14 (`dispatch.configured_transport_retransmissions_capacity_valid == true`), Guard 15 (`target.dispatch.recovery_cycle_count < target.dispatch.max_recovery_cycles`), Guard 17 (`branch_a_evidence_and_policy_allows_group_retry(target, group) == true`) |

#### Enforced Single-Use Adapter Boundary (OWNER-SELECTED DESIGN CHOICE — Option A, 2026-11-27; WP4 prerequisite selected 2026-11-28, chat decision; implementation verification required in WP4)

OWNER-SELECTED DESIGN CHOICE (2026-11-27 and 2026-11-28, chat decisions) — implementation verification required: Option A uses a durable adapter latch in SQLite, recorded with the start marker, to make a committed permit `RESOLVED` under Lucy's default same-process modular-monolith architecture. The owner selected WP4 to implement and verify the latch as prerequisite; WP5 reuses it for general actions.

Under Lucy's modular-monolith architecture, workers run in the same OS process by default. Because SQLite transactions cannot revoke a permit held in process memory, the system defines an enforced single-use adapter boundary to make `group.permit_exercise_path == RESOLVED` reachable without requiring process restart:

1. **One-Way Tri-State Latch Model:** Each backend attempt maintains a durable, one-way three-state latch:
   ```text
   armed -> invoked
     │
     └───-> voided
   ```
   - Transitions are strictly one-way: `armed -> invoked` or `armed -> voided`. No other transitions exist; `invoked` and `voided` are permanently terminal.
   - *Design details — PROPOSED, owner review recommended:* Latch state names (`'armed'`, `'invoked'`, `'voided'`), specific table column names (`adapter_latch_state`, `adapter_invocation_consumed`, and unique `invocation_trace_id`), and exact `voided` state transition semantics.
2. **Latch Armed at Marker Commit:** The latch state `armed` is written in the **SAME** atomic SQLite write transaction (`BEGIN IMMEDIATE`) as the start-marker CAS. Committing the start marker grants the backend invocation permit and simultaneously arms the adapter latch. A start-marker commit without a corresponding armed latch row is strictly invalid.
3. **Atomic CAS Immediately Preceding Transport Handoff:** Immediately before handing off an outbound request to the network transport client, the single unified adapter entry point performs an atomic compare-and-set in SQLite:
   ```text
   UPDATE delivery_attempts
   SET adapter_latch_state = 'invoked', adapter_invocation_consumed = 1
   WHERE attempt_id = ? AND claim_generation = ? AND fencing_token = ? AND adapter_latch_state = 'armed'
   ```
   If the CAS affects zero rows (state is already `invoked`, was transitioned to `voided` by recovery, or fencing token is invalid), the adapter MUST refuse initial handoff for that attempt, failing closed locally. Transport retransmission is separate from invocation: it may proceed only after latch state is `invoked` for the same attempt, claim-generation and fencing-token validity remain current, a durable parent-attempt budget reservation exists, exact-request provider deduplication is verified, and deadline/Retry-After rules pass. No transport submission is allowed while latch state is `armed` or `voided`; unverified deduplication prohibits retransmission.
4. **Recovery Fencing Voids Latch:** When lease recovery or takeover occurs before transport handoff, the recovery transaction performs an atomic CAS:
   ```text
   UPDATE delivery_attempts
   SET adapter_latch_state = 'voided'
   WHERE attempt_id = ? AND adapter_latch_state = 'armed'
   ```
   After transitioning to `voided`, if a paused worker resumes, its CAS to `invoked` affects zero rows and fails, guaranteeing it cannot invoke the provider.
5. **Permit Exercise RESOLVED via Proof (b):** `group.permit_exercise_path == RESOLVED` is established via proof (b) when durable SQLite records prove the latch is in a terminal state:
   - `invoked`: The single authorized invocation has been consumed; a second invocation is refused by the latch CAS.
   - `voided`: The invocation was cancelled or fenced before transport handoff; invocation can never occur.
   - `armed`: Represents `POSSIBLY_EXERCISABLE` (the worker holds an active permit and may still invoke).
   - Proof (a) (verified OS-level process termination) and proof (c) (verified exit before adapter call) remain independent alternative proofs.
6. **Separation of Latch from External Effect:** The latch state resolves **ONLY** local permit-exercise capability. It does NOT by itself resolve provider-side external effects:
   - Latch `invoked` with no trusted provider response leaves external effect `unknown`.
   - Latch `voided` does NOT by itself prove provider non-execution (`confirmed_failure` or `not_started`) if an external request could have been transmitted prior to fencing (existing protocol anomaly and marker-committed-without-result rules remain unchanged; non-execution evidence is not widened).
7. **Impact Statement:** Without this enforced adapter latch boundary, no delivery attempt under the default same-process worker architecture could ever reach `accepted` (because a committed permit would remain `POSSIBLY_EXERCISABLE` in process memory, forcing target delivery state to `unknown` under Step 4 unless verified provider deduplication covers late arrivals), and Branch A safe retry would be permanently unreachable. With Option A, successful provider responses reach `accepted` upon latch `invoked`, and Branch A retry becomes fully reachable after verified non-execution.
8. **Implementation-Verification Requirement (WP4 Acceptance Criteria):** The adapter latch will be built and verified in WP4; WP5 reuses it for general actions. If the boundary is unverified in a deployed runtime, fail-closed fallback applies: `group.permit_exercise_path` MUST remain `POSSIBLY_EXERCISABLE` (forcing target `unknown` and denying Branch A retry). The recorded WP4 acceptance criteria require automated tests proving:
   - (i) Marker commit without armed latch is rejected;
   - (ii) A second initial adapter invocation after `invoked` affects zero rows and is refused, while qualified transport retransmission follows Section 8.2 rules;
   - (iii) A resumed worker attempting handoff after recovery CAS to `voided` is refused; and
   - (iv) Exactly one single adapter entry point exists across the codebase with no bypass path. WP5 reuses verified WP4 latch for general actions.

Reconciliation record is not the only valid non-execution evidence: local proof that no start-marker CAS committed and protocol forbade invocation can establish non-execution once the old claim is fenced. Provider evidence may independently establish non-execution or an outcome according to the verified provider contract. Permanent rejection cannot retry until its cause is corrected and backend policy permits. Provider acceptance followed by downstream failure is not zero-effect evidence. Unknown remains `unknown`; retry budget alone never permits retry. Retry is distinct from reconciliation: reconciliation gathers evidence/resolves outcome; retry creates a new provider attempt only after the guard is satisfied. Delivery remains best-effort under provider semantics; this design claims neither exactly-once nor universal at-least-once delivery.

#### Canonical claim, attempt-start, and fencing protocol

This is the single canonical protocol for dispatch claims and provider invocation. Sections 7.3, 8.4, and 8.5 refer to it; they MUST NOT define alternate marker or fencing behavior.

**Fencing authority and invocation permit are distinct:**

- **Fencing authority** is the worker's revocable right to mutate authoritative local dispatch/attempt state. It is bound to active `claim_generation` and fencing token; every authoritative update checks both in its SQLite compare-and-set. Takeover advances generation, invalidating prior fencing authority.
- **Backend invocation permit** is durable permission for exactly one initial provider-adapter invocation for a specific `(dispatch_id, attempt_id, claim_generation)` after the start-marker CAS transaction commits and worker positively confirms commit. It is not database-write authority and is not proof the adapter/network/provider was reached or accepted the request. One adapter invocation may cause multiple transport submissions only under Section 8.2's separate finite reservation protocol; those are retransmissions under the same adapter invocation, not additional adapter invocations or backend permits.
- A committed marker makes the invocation permit **irrevocable locally**. SQLite can fence writes but cannot revoke a permit from a paused/resumed process or retract network bytes already sent. Permit is single-use by protocol/process control, but local SQLite cannot prove a resumed worker has not already invoked after a crash. Thus crash/takeover after marker with no trusted result remains `unknown`; it MUST NOT create another invocation merely because lease expired.
- Provider-side fencing, capability expiry, or idempotency could constrain late invocation only if verified for that provider and key scope/window. No Telegram/Discord capability is assumed here. Without verified provider enforcement, recovery waits for worker termination/evidence or leaves outcome `unknown`; automatic replay is forbidden unless safe replay semantics are verified.

#### Execution-boundary alternatives and recommendation (single normative comparison)

| Capability | Same-process asynchronous worker | Isolated worker/process | Provider-enforced token/idempotency |
|---|---|---|---|
| Prevent stale database writes | SQLite claim-generation CAS can reject stale writes | Same local CAS plus supervised worker identity | Provider enforcement is additional; local CAS still required |
| Stop a paused old invocation | No. Promise cancellation, `AbortController`, timeout, or shutdown signal does not prove provider did not receive request or prevent a paused continuation | Parent can request termination; verified process termination prevents that process resuming, but cannot retract request already sent | Can reject stale generation only if provider explicitly checks it before effect |
| Prove worker termination | No durable proof across pause/restart from lease alone | OS process handle/supervisor can confirm process termination; PID alone is insufficient due to reuse and supervision races | Not applicable to local process; provider result/query still required |
| Prevent duplicate provider operation | Only verified provider idempotency can dedupe a replay | Same; process isolation alone does not dedupe prior request | Possible only within documented key scope, payload identity, and validity window |
| Crash recovery | Marker after crash is `unknown`; hold/reconcile or verified idempotent replay | Terminated process can be fenced locally; prior marked call still may have reached provider | Provider query/dedupe can improve recovery if verified |
| Resource cost | Lowest; no additional process service | Additional process lifecycle, IPC, monitoring, and Windows supervision complexity | Provider capability is not under Lucy's control and may not exist |
| Suitability for Lucy | Default architecture; fail closed after marker if permit holder can resume | Optional hardening only if measured need justifies process management | Use only after provider-specific contract/API verification |

**Recommendation:** Retain same-process modular-monolith worker as default. Before marker, SQLite CAS and fencing prevent stale authorization. After marker, local fencing cannot revoke a permit held by a paused worker. Isolated process termination proves only that process cannot resume, not whether request reached provider. Provider-side idempotency/fencing remains `UNKNOWN / REQUIRES VERIFICATION` for Telegram/Discord. No automated takeover solely on lease expiry; fail closed when safety cannot be established.

Process termination evidence means that worker can no longer resume; it does **not** prove whether its earlier request reached or was processed by provider. Provider non-execution evidence is a separate classification.

**Invocation, adapter, and transport boundaries**

1. One successful start-marker commit grants one backend invocation permit for one parent attempt.
2. A worker may invoke provider adapter at most once using that permit. A second adapter invocation requires a distinct backend attempt/permit; it is never authorized by reusing the existing permit.
3. Within that single adapter invocation, HTTP client/SDK may submit initial transport request and only explicitly reserved retransmissions. Every additional submission consumes one durable transport reservation from the parent attempt's finite budget; it does not increment `provider_attempt_count`.
4. Adapter invocation, transport handoff, transport transmission, provider receipt, and provider acceptance are distinct events. Instrumentation may observe some but not all; unknown transmission counts remain unknown.
5. Hidden retries at any stack layer are prohibited unless they consume the same global reservation budget and emit parent-linked evidence. If that cannot be verified or enforced, automatic retry is disabled.

**Separate entities and accounting**

- **Dispatch:** Stable logical target work item.
- **Claim:** Temporary worker ownership, carrying `dispatch_id`, monotonically increasing `claim_generation`, unforgeable fencing token, worker identity, and lease expiry. Claim is not an invocation and does not consume provider-attempt budget.
- **Attempt preparation:** Durable candidate invocation record with stable `attempt_id`, `dispatch_id`, generation/token reference, and preparation metadata. It is not an authorized attempt, is not evidence provider was called, and does not consume `provider_attempt_count`.
- **Provider invocation authorization:** Successful committed marker CAS grants one backend invocation permit and increments `provider_attempt_count` once. It counts authorizations, not confirmed physical calls; a crash before transmission still consumes it.
- **Operational recovery budget:** Separate bounded claim/recovery counter and backoff limits worker churn. It MUST NOT be conflated with `provider_attempt_count`; exhaustion may set a non-lifecycle operational hold condition, not provider failure.
- **Reconciliation:** Evidence resolution only. It never creates a provider invocation and never mutates terminal attempt result.

**Budget Scope and Ownership Definitions (normative):**

| Budget | Scope / Owner | What It Counts | Branch A Check | Branch B Check |
|---|---|---|---|---|
| **Provider-attempt budget** | Per operation group. Each group maintains `provider_attempt_count` (committed start markers for operations in this group) against `max_provider_attempts` (configured per group or inherited from dispatch policy). | Backend invocation authorizations (marker commits), not physical calls. Claims, preparation, lease takeover, and failed CAS do not increment. | `group.provider_attempt_count < group.max_provider_attempts` (guard 13) | `group.provider_attempt_count < group.max_provider_attempts` (guard 13) |
| **Transport retransmission budget** | Per parent backend attempt. Each committed backend attempt maintains `transport_retransmission_count` against `max_transport_retransmissions`. Multiple operation groups sharing the same parent attempt share the same transport budget. | Transport submissions under one adapter invocation (initial + retransmissions). Each submission consumes one durable reservation. | At authorization: `dispatch.configured_transport_retransmissions_capacity_valid == true` (guard 14); at transport retransmission: `parent_attempt.transport_retransmission_count < parent_attempt.max_transport_retransmissions` | At authorization: `dispatch.configured_transport_retransmissions_capacity_valid == true` (guard 14); at transport retransmission: `parent_attempt.transport_retransmission_count < parent_attempt.max_transport_retransmissions` |
| **Operational recovery budget** | Per claim/dispatch. Counts claim takeovers, recovery cycles, and worker churn for a dispatch. Shared across all groups of the same dispatch. | Claim generation advances, recovery fencing attempts, worker restarts. | `target.dispatch.recovery_cycle_count < target.dispatch.max_recovery_cycles` (guard 15) | `target.dispatch.recovery_cycle_count < target.dispatch.max_recovery_cycles` (guard 15) |

Neither branch may bypass a budget simply because the scope differs. Both Branch A and Branch B check all three budgets. Budget scope determines WHERE the counter is maintained; both branches enforce the counter against the configured limit. Distinct modeling separates the authorization boundary (verifying that the candidate attempt has configured finite transport capacity) from the runtime transport boundary (enforcing reservations against the parent attempt).

**Execution-boundary conclusion:** Keep same-process modular-monolith worker as default and fail closed after a committed permit with unresolved external effect. SQLite fencing does not revoke that permit. Isolated process termination proves only that process cannot resume, not whether earlier request reached provider. Provider-side fencing/idempotency remains conditional on verified semantics. No automatic takeover solely on lease expiry.

#### Invocation permit decision table

| Boundary event | Fencing authority | Invocation permit | Provider/effective outcome | Authorization-path / re-authorization status | Permitted action |
|---|---|---|---|---|---|
| Unclaimed dispatch newly queued | None issued yet | None | `not_started` | `prior_generation_pre_marker_path: CLOSED` (never claimed; initial claim allowed); `current_claim = NONE`; permit `NONE` | Scheduler may issue initial claim under ordinary policy |
| Before marker CAS (no adapter/transport/provider evidence) | Current claim token only | None | `not_started` | `prior_generation_pre_marker_path: CLOSED`; `current_claim_pre_marker_path: OPEN` (active worker G); permit `NONE` | CAS may grant one permit to active worker if all guards pass |
| Before marker CAS (adapter invocation observed) | Current claim token only | None (Protocol Anomaly) | `unknown` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; adapter invoked | CAS prohibited; investigate anomaly; automatic retry forbidden |
| Before marker CAS (actual transport submission observed) | Current claim token only | None (Protocol Anomaly) | `unknown` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; effect possible | CAS prohibited; investigate anomaly; automatic retry forbidden |
| Marker CAS fails/rolls back; worker remains active under claim | Token remains; no marker committed | None | `not_started` | `prior_generation_pre_marker_path: CLOSED`; `current_claim_pre_marker_path: OPEN` (Worker G active); permit `NONE` | No provider call; worker G may retry CAS or yield |
| Marker CAS fails/rolls back; worker fenced by generation advance | Old token fenced | None | `not_started` | `prior_generation_pre_marker_path: CLOSED` (fenced by G+1); `current_claim = NONE`; permit `NONE` | Fresh claim allowed under G+1 after guards pass |
| Marker commits, same worker active | Current generation can mutate state | Granted to one attempt ID; local storage cannot prove future single-use after pause/restart | `unknown` until result | Permit `POSSIBLY_EXERCISABLE`; holder active | Worker may invoke once by protocol |
| Lease takeover after marker | Old token fenced for DB writes | Old permit may still be held by paused worker; takeover cannot revoke it | `unknown` | Permit `POSSIBLY_EXERCISABLE`; old permit cannot be revoked | New worker sets non-lifecycle operational hold/reconciles; replay only if verified provider dedupe covers overlap |
| Old process termination verified after marker | Old process cannot resume | Permit holder gone, but request may already have been sent | Still `unknown` absent provider result | `prior_generation_pre_marker_path: CLOSED`; permit `RESOLVED` via proof (a) process termination verified; external effect `unknown` (call in flight) | Reconcile; termination alone is not provider non-execution evidence |
| Provider acceptance validated | Fencing token controls persistence only | Consumed/closed by attempt result | Provider operation `accepted` | Provider external effect `accepted`; permit `RESOLVED` via proof (b) (latch terminal `invoked`); target `accepted` reachable | Preserve result; no duplicate logical invocation |

**Protocol and linearization points**

1. **Claim transaction:** In one short SQLite write transaction, compare-and-set a dispatch from claimable `queued`/`retry_wait` to `sending`, increment `claim_generation`, create fencing token, bind worker/lease, and verify no cancellation or terminal state has won. Commit returns the claim to worker. Exactly one successful row update grants claim. Claim itself does not increment provider attempt count. A later generation fences stale database writes but cannot revoke an invocation permit already issued to an older process.
2. **Attempt preparation:** Under the current token, create stable `attempt_id` and preparation record. This is durable, but not provider-start evidence. If crash occurs here, takeover fences prior generation; prepared attempt remains abandoned/recovery metadata and consumes no provider attempt budget.
3. **Atomic deadline-and-start-marker CAS:** Begin `BEGIN IMMEDIATE`; acquire SQLite write serialization; capture `authorization_decided_at` once; validate expected `dispatch_id`/`attempt_id`, active claim generation/fencing token, `lease_expires_at > authorization_decided_at`, dispatch `sending`, prepared attempt, marker absent, cancellation absent, no terminal/invalidation state, `delivery_deadline_at > authorization_decided_at`, and all policy/retry/permission guards. Perform conditional marker CAS with this decision timestamp; set marker and generation, increment `provider_attempt_count` once. Require exactly one affected row. Zero rows or rollback means no permit. Commit establishes marker durability but not an exact commit timestamp. Unknown commit result means caller MUST NOT invoke; recovery inspects durable marker under write serialization and fences claim before deciding next state. Successful pre-deadline decision may commit after deadline; permit becomes usable only on positively confirmed commit.
4. **Provider invocation:** Only after worker positively confirms successful marker-CAS commit, invoke provider outside every SQLite transaction. Provider adapter returns normalized evidence; backend owns final classification. Marker commit grants an irrevocable local invocation permit, not proof the call occurred. Worker MUST invoke at most once per attempt ID by process protocol. Local SQLite cannot make this permit durable single-use against a paused/resumed or restarted process: if process may resume after takeover, local state cannot prove whether invocation already happened or will happen. Therefore no replacement attempt may be invoked after marker commit until either (a) old permit holder is proven terminated (making permit `RESOLVED`) and external effect status is known, or (b) verified provider-side idempotency/fencing covers the same key, payload, scope, retention interval, and possible overlap. If neither proof is available, set non-lifecycle operational hold condition while preserving dispatch `unknown`, Effective External Outcome `unknown`, and target `unknown`; availability is sacrificed to avoid unsafe duplicate. Deadline and optional transport retransmission policy are defined above.
5. **Result commit:** Worker writes attempt terminal result and dispatch operational state via a new short transaction guarded by the same active generation/token. Terminal result is immutable. If CAS fails because token stale, worker cannot update authoritative dispatch/attempt; store response as separate late evidence keyed to attempt and generation, then reconcile.
6. **Lease takeover/fencing:** Expiry alone does not prove non-execution or worker termination. A live paused worker whose lease expired might resume at any time. Therefore, recovery transaction increments `claim_generation` and issues a new fencing token before takeover, invalidating all old fencing authority for SQLite writes. Old worker cannot pass a not-yet-committed marker CAS or perform authoritative updates (it will affect zero rows and fail). This safely fences the pre-marker authorization path (`CLOSED`). However, if its marker already committed, its invocation permit was already issued locally and cannot be revoked by database fencing; takeover cannot stop a paused worker from later invoking externally (`POSSIBLY_EXERCISABLE`). New worker MUST NOT create a new provider invocation until old permit cannot still be exercised (trusted process termination/fencing at execution boundary) and effect status is known, or verified provider idempotency covers possible overlap. Local fencing cannot cancel an external call. If safety cannot be established, keep existing dispatch/effective outcome/target `unknown`; an operational hold condition blocks scheduling, not a new lifecycle state.
7. **Cancellation linearization:** Cancellation CAS and marker CAS serialize through SQLite write transaction. If cancellation commits first, it invalidates/marks dispatch cancelled; marker CAS affects zero rows and no invocation is allowed. If marker CAS commits first, cancellation cannot assert non-execution; it records cancellation request metadata and dispatch remains subject to provider result/reconciliation. After acceptance, accepted result remains; retraction requires verified provider-specific cancellation API and evidence.
   - Before marker commit, cancellation wins the serialized race and prevents initial permit; authorization path is closed.
   - After marker commit but before initial invocation, permit remains granted; cancellation cannot revoke it or prove non-execution. Worker SHOULD suppress an initial call not yet handed to adapter after observing cancellation, but target remains `unknown` until evidence proves no effect and no permit holder can resume. Worker MUST NOT schedule retransmissions after cancellation.
   - While initial request is in flight, no local cancellation claims external stop; retain `unknown` pending evidence.
   - Before retransmission scheduling, observed cancellation prohibits scheduling.
   - After scheduling but before transport handoff, cancel queued retransmission only if adapter boundary confirms it was not handed off; otherwise treat as uncertain and do not claim stopped.
   - After transport handoff or physical transmission, retransmission may be impossible to retract. Preserve evidence and reconcile.
   - After trusted acceptance, preserve `accepted`; only verified provider-side retraction can change downstream status and cannot erase accepted attempt history.
8. **Recovery and re-authorization decision:**
   - **Ambiguous marker/fencing commit recovery sequence (normative):** When a worker crashes or encounters an ambiguous commit result during marker CAS or fencing transactions:
     1. Recovery MUST NOT invoke the provider or issue a replacement permit based on ambiguity.
     2. Recovery executes `BEGIN IMMEDIATE` to obtain SQLite write serialization before inspecting or deciding marker absence. An ordinary read before write serialization is insufficient.
     3. Under this serialized boundary, recovery inspects the authoritative marker, attempt, dispatch, generation, and fencing records.
     4. If the marker is committed: the permit was granted; permit-exercise is `POSSIBLY_EXERCISABLE` unless holder process termination is verified (in which case permit-exercise becomes `RESOLVED`, while external effect remains `unknown`). Fencing the generation closes the pre-marker path but does not revoke the committed permit. Outcome defaults to `unknown`.
     5. If the marker is absent AND complete reliable history shows no adapter invocation, transport handoff, actual transmission, network activity, or provider evidence: recovery executes the fencing update (incrementing `claim_generation` and updating fencing token) within that serialized transaction.
     6. Only after confirmed commit of the fencing update is the pre-marker authorization path classified `CLOSED`. If the fencing transaction commit itself is ambiguous, recovery repeats serialized inspection; the path remains `UNCERTAIN` until confirmed.
     7. If the marker is absent BUT ANY adapter invocation, transport handoff, actual transmission, network activity indicating a possible request, or provider response/reconciliation evidence exists: flag a protocol-integrity anomaly; do NOT classify as `not_started`; external outcome is `unknown` unless trusted provider evidence conclusively covers all possible submissions across all paths; automatic retry is blocked until the anomaly's external effect and protocol-integrity disposition are resolved.
     8. Race and concurrency ordering analysis:
        - *Marker commits before recovery serializes:* Marker is durably detected; permit is granted; permit-exercise is `POSSIBLY_EXERCISABLE`; external effect defaults to `unknown`.
        - *Marker rolls back before recovery serializes:* Marker is absent; recovery can safely fence old generation if no external activity evidence exists.
        - *Recovery serializes first and fences before a late old marker CAS:* Recovery commits `claim_generation + 1`; when old worker subsequently attempts marker CAS under old generation, CAS affects zero rows and fails; no permit is granted.
        - *Fencing commit becomes ambiguous:* Recovery re-enters serialized `BEGIN IMMEDIATE` transaction to verify whether generation was incremented; path remains `UNCERTAIN` until verified.
        - *Provider evidence exists with marker absent:* Protocol-integrity anomaly flagged; external outcome resolved only if provider evidence covers all possible submissions across all paths, otherwise `unknown`; retry blocked until contained.
        - *Adapter invocation exists with transport status unknown:* Anomaly flagged; outcome `unknown` (fails closed); retry blocked.
        - *Transport handoff exists without reliable transmission observation:* Anomaly flagged; outcome `unknown` (fails closed); retry blocked.
        - *Multiple prior attempts and permits exist:* Multi-permit evaluation applies; all permits evaluated; `POSSIBLY_EXERCISABLE` if ANY permit remains potentially exercisable.
     9. Pre-Marker UNCERTAIN Recovery Hold cases & deadline/cancellation interaction:
        - *Case A (Step 6a: Active current claim with expired/uncertain lease before marker):* Marker absence is confirmed for the active claim (`current_claim != NONE`), but Worker G lease expired without marker commit (`current_claim_pre_marker_path == UNCERTAIN`; `current_claim.permit_exercise_path == NONE`). Target is held in `pending` recovery hold (authorizes NO new work). A prior attempt under a different claim generation may have committed a permit that was subsequently `RESOLVED` (via proof a, b, or c); that prior resolution does NOT release the current claim's recovery hold. No replacement claim, permit, or invocation is permitted. Serialized recovery must execute fencing before a fresh claim is considered.
        - *Case B (Step 6b: No current claim, ambiguous prior generation fencing commit):* No active worker holds the dispatch (`current_claim == NONE`), but commit confirmation for the fencing update transaction to advance generation G to G+1 is ambiguous (`prior_generation_pre_marker_path == UNCERTAIN`). Target remains held in `pending` recovery hold; system does not assume generation was advanced. Serialized recovery under `BEGIN IMMEDIATE` re-inspects durable generation state before permitting a fresh claim under G+1.
        - *Case C (Ambiguous marker CAS commit or marker found):* The system MUST NOT assume Permit Exercise Path is `NONE` and MUST NOT classify the situation as a harmless pre-marker hold. Serialized recovery under `BEGIN IMMEDIATE` must inspect whether the marker was committed. If committed, permit was granted (`POSSIBLY_EXERCISABLE`), external effect defaults to `unknown`, and target becomes `unknown` (fails closed; never `pending` or `not_started`).
        - *Deadline interaction with recovery hold:* Deadline expiration does NOT itself fence an old worker or close a pre-marker authorization path. While a confirmed marker-absent pre-marker path remains `UNCERTAIN` (Cases A & B), `pending` represents a recovery hold even after the delivery deadline expires. This recovery hold authorizes NO new work; it prevents premature terminal failure while fencing is executing. Once serialized recovery confirms the old generation is fenced and `prior_generation_pre_marker_path` becomes `CLOSED`, the immutable deadline is reevaluated: if the deadline has expired and no permit/effect remains unresolved, the target transitions to `failed` (`delivery_deadline_expired`). This hold does NOT extend or recompute the deadline.
        - *Cancellation interaction with recovery hold:* A cancellation request alone does not prove the old authorization path is closed. Cancellation serializes against marker authorization and fencing. If cancellation committed before marker CAS, but pre-marker path is `UNCERTAIN` (Cases A & B), target remains held in `pending` recovery hold until serialized fencing confirms `prior_generation_pre_marker_path == CLOSED`, then transitions to `cancelled`. If a marker was committed, cancellation cannot claim non-execution; outcome remains `unknown` pending provider evidence/reconciliation.
     10. SQLite driver and transaction behavior: SQLite `better-sqlite3` execution semantics, lock escalation, and write serialization require WP4 verification; no unverified runtime behavior is assumed here.
     11. If history is incomplete, inconsistent, or untrustworthy, fail closed: re-authorization is denied.
   - **No marker committed + no adapter/transport/network/provider evidence + prior generation fenced:** Durable SQLite state proves protocol prohibited provider invocation; no provider attempt budget was consumed. Prior-generation pre-marker path is `CLOSED` (`prior_generation_pre_marker_path == CLOSED`), `current_claim = NONE`, committed permit is `NONE`. This is a safe candidate for re-authorization / retry under generation G+1, subject to deadline, policy, and bounded recovery budget. Lease expiry alone is not enough: advancing `claim_generation` and fencing the old token is mandatory before re-authorization.
   - **No marker committed + adapter/transport/network/provider evidence observed (Protocol Anomaly):** External outcome is `unknown` (or resolved via trusted provider evidence covering all submissions). Re-authorization is strictly prohibited while the anomaly is unresolved. Anomaly must be investigated, external effects fully accounted for, and protocol-integrity disposition established before any replacement attempt can be authorized.
   - **Marker committed + no trusted result:** Means possible invocation/external effect. Committed permit is `POSSIBLY_EXERCISABLE` (or `RESOLVED` if worker termination verified). Effective outcome remains `unknown`. Backend MUST NOT reissue or re-authorize a new permit merely because old lease expired, old worker is fenced, or worker is believed dead. Local SQLite fencing advances generation for database writes but cannot revoke the committed permit. Wait for trustworthy termination/effect evidence, reconcile, or replay only if provider idempotency is verified for same key, identical payload, scope, retention window, and any possible concurrent late invocation. Idempotent replay may be replay-safe while outcome certainty remains unknown; it does not establish acceptance. Terminal attempt result remains immutable. Late response is evidence only; backend reconciliation may revise effective dispatch projection, never historical attempt. If neither termination proof nor provider deduplication exists, keep target `unknown` and unscheduled under non-lifecycle operational hold; do not mislabel hold as lifecycle state.

**Crash/race windows:** (a) before claim: no claim/attempt; dispatch remains queued/retry_wait; (b) after claim before preparation: takeover fences generation; no provider attempt; (c) after preparation before marker: preparation is abandoned; no provider attempt budget consumed; (d) during marker transaction: rollback/no affected row means no permit; unknown commit result means worker MUST NOT invoke and recovery reads durable marker; (e) after marker commit before socket: provider attempt budget is consumed, outcome `unknown`; original worker retains possible invocation permit even if lease is taken over; no second attempt without provider duplicate-safety proof; (f) during call or after provider acceptance before local result commit: `unknown` until trusted late/provider evidence is reconciled; (g) stale late response: separate evidence, no authoritative overwrite.

#### Operational dispatch projection and reconciliation (normative mapping is Section 8.1)

Dispatch state is an operational projection of canonical attempt and reconciliation records. Terminal attempt result remains immutable. This subsection does not define another external-outcome precedence; Section 8.1 complete-history normalization controls. In particular dispatch `failed`/`retry_wait` does not by itself set target delivery `failed`/`pending`. `held`/`hold` describes only a non-lifecycle operational control condition that prevents unsafe scheduling; conceptual example: dispatch `unknown`, reconciliation `pending`, retry not permitted, reason `unresolved_external_effect`. It does not alter dispatch lifecycle, Effective External Outcome, or Effective Target Delivery State, and clears only on valid reconciliation or authorization evidence.

1. **Reconciliation record integrity:** Stores ambiguity verdict (`resolved_accepted`, `resolved_failed`, `unresolved`) and corroborating evidence, without replacing attempts.
2. **Reconciliation evidence mapping:**
   - `reconciliation.status = resolved_accepted` contributes trusted acceptance evidence to its verified operation group; recompute all groups and target state under Section 8.1.
   - `reconciliation.status = resolved_failed` contributes trusted non-acceptance evidence only for the operation it resolves; do not clear independent unresolved groups. Retry scheduling is separate operational state.
   - `reconciliation.status = unresolved` contributes no resolution; any possible effect remains external `unknown`.
3. **Lease expiry is not automatic failure:** Apply recovery decision in canonical protocol above. Live stale worker loses mutation authority; late result is evidence, not authoritative state.
4. **Allowed vs. rejected transitions:**
   - *Allowed:* operational `queued → sending`; `sending → retry_wait` only after retry guards; `sending → failed`, `unknown`, `accepted`, or `cancelled` only when matching canonical evidence and Section 8.1 rules permit; `retry_wait → sending` only after fresh authorization. A control condition such as `operational_hold_reason=unresolved_external_effect` is not a lifecycle state and does not change dispatch, external outcome, or target state; it blocks worker scheduling until valid reconciliation or authorization evidence clears it.
   - *Rejected:* any new provider invocation without guards in Section 8.1; treating `resolved_failed` for one group as resolution of others; authoritative update from stale token; mutating terminal attempt result.
5. **Semantic boundaries:** `suppressed` is an eligibility disposition, not a delivery outcome. Provider acceptance (`accepted`) confirms provider acceptance, not recipient reading. Exactly-once delivery is never claimed without explicit provider guarantees and verified semantics.

#### Provider operation versus downstream delivery outcome

`accepted` is the provider-operation outcome: provider acceptance is confirmed by trusted response or reconciliation evidence. It does not mean downstream delivery is confirmed and never means the user read/acknowledged the message.

Where a provider exposes trustworthy downstream status, record it as a separate conceptual projection:

```text
not_observed
pending
delivered
failed
unknown
```

These are proposed downstream delivery semantics, not additions to dispatch lifecycle. If the provider supplies no downstream evidence, retain `not_observed`; do not infer `delivered`. A downstream failure after provider acceptance is recorded separately and does not overwrite the provider-operation attempt result `accepted`. Logical message aggregation is explicitly a **provider-acceptance aggregate**, computed from effective provider-operation outcomes; any downstream delivery aggregate, if later required, is a separate projection and must not redefine this aggregate. Conflicting provider acceptance/non-execution evidence for one operation remains unresolved/`unknown` pending reconciliation.

### 8.2 Attempt history, target normalization, and aggregate message status

Aggregate message status is a derived, fully rebuildable rollup calculated **only** from Effective Target Delivery State values defined in Section 8.1. It MUST NOT consume raw attempt results, latest attempt, Effective External Outcome alone, or unnormalized dispatch status. It never overrides child truth. Operational dispatch, attempt result/evidence, external outcome, and target delivery state remain separate dimensions.

#### Effective target delivery state normalization (summary; normative mapping is Section 8.1)

Normalize each target exactly once before aggregation:

```text
Eligibility
   + complete attempt/evidence history
   + Effective External Outcome
   + operational retry/deadline/cancellation state
   ↓
Effective Target Delivery State (Section 8.1)
   ↓
Aggregate Message Status (Section 8.3.2)
```

| Complete target history/current fact | Effective Target Delivery State | Rule |
|---|---|---|
| Original pre-dispatch `suppressed`, no dispatch/effect | `suppressed` | No prior delivery history exists |
| Original `not_configured`/empty target set, no dispatch/effect | `not_deliverable` | Not a delivery attempt result |
| Eligible `queued`, valid retry, no unresolved effect/permit | `pending` | Retry work remains before deadline |
| Eligible `sending`, claim/preparation valid, marker absent | `pending` | Protocol prohibits provider call before marker commit |
| Eligible `sending` or `retry_wait`, relevant marker committed and unresolved | `unknown` | Permit outranks operational labels |
| Earlier attempt `confirmed_failure`; later retry remains safe/active | `pending` | Historical failure retained |
| Any independent group unresolved or trusted conflict unresolved | `unknown` | Cannot be concealed by acceptance/failure elsewhere |
| Only one operation group exists and remains unresolved | `unknown` | Unresolved group alone is sufficient |
| Same verified group has unknown attempt plus trusted acceptance; no conflicting evidence or other unresolved group | `accepted` | Attempt result remains unknown; group outcome resolves logical operation |
| All relevant groups resolved accepted | `accepted` | Provider acceptance, not downstream delivery |
| All relevant groups confirmed non-accepted; safe retry work remains | `pending` | External outcome may stay `confirmed_failure`; no unresolved permit/effect |
| All relevant groups confirmed non-accepted; no retry remains | `failed` | Terminal eligible-target failure |
| Deadline expired; no unresolved permit/effect or valid retry | `failed` | Reason `delivery_deadline_expired` if no invocation occurred |
| Cancellation wins before any permit; no prior unresolved effect | `cancelled` | If prior groups are confirmed failure and retry disallowed, retain `failed` |
| Cancellation after marker with unresolved result | `unknown` | Cancellation cannot revoke permit or prove non-execution |
| Marker committed; worker terminated; no trusted provider result | `unknown` | Termination does not establish non-execution |
| Cancellation after trusted acceptance | `accepted` | Acceptance preserved; cancellation metadata only |
| Later policy suppression/config change after dispatch exists | Derived from complete history; never reset to `suppressed`/`not_deliverable` | Disposition cannot erase dispatch/evidence |

#### Full attempt-history normalization examples (non-normative summary; algorithm is Section 8.1)

Do not apply a competing precedence here. The Section 8.1 complete-history algorithm is normative. These examples restate its expected outcomes:

1. Group A accepted + independent Group B unknown → Effective External Outcome `unknown`, Effective Target Delivery State `unknown`.
2. Attempt 1 unknown + Attempt 2 accepted in same verified deduplicated group, no other unresolved group → external `accepted`, target `accepted`.
3. Attempt 1 accepted in Group A + Attempt 2 unknown in Group B → `unknown` / `unknown`.
4. All authorized attempts conclusively failed and no unresolved effect → external `confirmed_failure`; target `pending` if safe retry active, otherwise `failed`.
5. No invocation authorization, all permits fenced, eligible work can retry → external `not_started`, target `pending`.
6. Late response adds evidence; deterministic recomputation only after reconciliation, with no stale overwrite.

Historical attempt results remain immutable. An unresolved independent marker remains `unknown` despite later failures or acceptance elsewhere. Acceptance resolves only verified operation group; a separate unresolved possible effect keeps the target `unknown`.

Reconciliation adds evidence; it does not erase terminal attempt evidence. `pending` and `unknown` are mutually exclusive target states: `pending` requires safe work remains and no unresolved external effect; possible started call without resolved result is `unknown`. A stale worker result is late evidence and cannot alter authoritative projection directly. Ineligible targets have no dispatch or attempt.

#### WP4 reconciliation and target-state acceptance matrix (normative test cases; algorithm in Section 8.1)

WP4 MUST test these outcomes by normalizing every operation group before target state; attempt results remain immutable and reconciliation only adds evidence.

| Reconciliation/evidence case | Group-level outcome(s) | Effective External Outcome | Retry authorization | Effective Target Delivery State | Attempt-history mutation | Further reconciliation |
|---|---|---|---|---|---|---|
| No dispatch; original disposition `suppressed`/`not_configured`; no permit/effect and all claims unable to authorize | None; `not_started` proven | `not_started` | None | `suppressed` / `not_deliverable` | None | No |
| Eligible queued/prepared/claimed/sending before marker; no unresolved prior group; deadline/policy valid | Prior groups `confirmed_failure` or none | `confirmed_failure` or `not_started` | MAY after all guards | `pending` | Preparation/evidence append only | No |
| Any one operation group unresolved, and it is only group | Group A `unknown` | `unknown` | Duplicate-safe replay MAY only if verified; uncertainty remains | `unknown` | No terminal result rewrite | SHOULD, where provider lookup exists |
| Group A accepted; independent Group B unresolved | A `accepted`; B `unknown` | `unknown` | No new independent retry unless its own prior effect resolved/safe | `unknown` | No mutation | MUST pursue B evidence where available |
| Case A: reconciliation confirms acceptance for relevant group; no independent unresolved group | Group `accepted` | `accepted` | No further invocation for accepted operation | `accepted` | Attempt results immutable; append reconciliation evidence | No, absent conflict |
| Case B: reconciliation confirms non-acceptance for every unresolved group; no other unknown; deadline active; safe retry remains | All started groups `confirmed_failure`; all committed permits RESOLVED via proof (a)/(b)/(c), otherwise Step 4 keeps target `unknown` | `confirmed_failure` | MAY only after all committed permits RESOLVED via proof (a)/(b)/(c) and all budget/deadline/permission/idempotency guards rechecked | `pending` only when permit precondition holds; otherwise `unknown` | Prior `unknown` attempt stays `unknown`; reconciliation evidence appended | No, unless later conflicting/late evidence arrives |
| Case C: reconciliation confirms non-acceptance for all groups; no safe retry remains | All started groups `confirmed_failure`; all committed permits RESOLVED via proof (a)/(b)/(c), otherwise Step 4 keeps target `unknown` | `confirmed_failure` | MUST NOT | `failed` only when all committed permits RESOLVED via proof (a)/(b)/(c); otherwise `unknown` | Immutable attempts retained | No, absent new evidence |
| Case D: provider lookup/inconclusive evidence | At least one group `unknown` | `unknown` | Duplicate-safe replay MAY only if verified; does not resolve uncertainty | `unknown` | No mutation | MUST/SHOULD per provider lookup availability |
| Case E: Group A resolves `confirmed_failure`, Group B remains `unknown` | A `confirmed_failure`; B `unknown` | `unknown` | Only group-specific duplicate-safe replay may be considered; no inference across groups | `unknown` | No mutation | MUST pursue B evidence where available |
| Case F: Attempt 1 `unknown`, Attempt 2 `accepted` in same verified group; contract proves one logical operation; no conflict/other unresolved group | Group `accepted` | `accepted` | No further invocation for operation | `accepted` | Attempt 1 stays `unknown`; Attempt 2 stays `accepted` | No, absent conflict |
| Trusted acceptance conflicts with trusted non-acceptance in same group | Group `unknown` pending authority resolution | `unknown` | No retry absent verified duplicate-safety across conflict | `unknown` | Preserve both evidence records | MUST reconcile |
| Replay is verified duplicate-safe but has no resolving evidence yet | Same group remains `unknown` | `unknown` | MAY within finite retry/deadline/provider-validity constraints | `unknown` | Append each observed transmission evidence | SHOULD reconcile |
| Stale-worker late acceptance arrives | Recompute every group; no shortcut | Outcome per full-history precedence | No retry authority from late response alone | Derived from normalized history | Stale worker cannot overwrite; reconcile/add evidence | MUST reconcile before authoritative projection |
| Marker committed; worker terminated; provider result absent | Group remains `unknown` | `unknown` | No retry unless verified dedupe covers every possible late effect | `unknown` | Preserve marker/attempt evidence | MUST reconcile/hold |
| Cancellation before marker CAS; no prior unresolved effect | No permit; prior groups resolved | `not_started` or prior `confirmed_failure` | MUST NOT after cancellation | `cancelled` unless prior `confirmed_failure` and retry ends, then `failed` | Cancellation event appended | No |
| Cancellation after marker or after retransmission handed to transport | Any unresolved group stays `unknown`; acceptance still wins when trusted | `unknown` or `accepted` by canonical precedence | MUST NOT schedule new retransmission after observing cancellation | `unknown` unless accepted/resolved | Cancellation metadata appended; never erase attempt/evidence | MUST if effect unresolved |
| Deadline expires with no unresolved permit/group and no safe retry | All groups `confirmed_failure` or strict `not_started` | Same | MUST NOT | `failed` for eligible target; `delivery_deadline_expired` if no invocation | No mutation | No |
| Required/optional aggregation after normalization | Child targets already normalized | Not an input to aggregate | N/A | Aggregate only through Section 8.3.2 | No child mutation | Rebuild after dispatch/reconciliation recovery |

The `resolved_failed` reconciliation verdict maps only the operation group it resolves. If that resolves every relevant unresolved group and no group remains unknown, outcome becomes `confirmed_failure`; target is `pending` when safe retry work remains, otherwise `failed`. A confirmed failure for one group never clears another group's uncertainty. Verified replay safety permits a replay attempt but does not change the group's `unknown` outcome absent trusted resolving evidence.

#### Attempt-history and target-state examples (WP4; non-normative summary)

| Situation | Prior attempt evidence | Deadline | Effective external outcome | Authorization-path / fencing state | Effective Target Delivery State | New retry/replay allowed? | Reconciliation |
|---|---|---|---|---|---|---|---|
| Never claimed | No invocation | Active | `not_started` | Pre-marker `CLOSED` (never claimed; initial claim allowed); permit `NONE` | `pending` | MAY after policy/budget checks | No |
| Claimed, no marker, worker active; no transport evidence | Invocation forbidden by protocol | Active | `not_started` | Pre-marker `OPEN` (Worker G); permit `NONE` | `pending` (Worker G active) | MUST NOT issue replacement permit | No |
| Claimed, no marker, claim fenced; no transport evidence | Invocation forbidden by protocol | Active | `not_started` | Pre-marker `CLOSED` (G fenced by G+1); permit `NONE` | `pending` | MAY after revalidation and new claim | No |
| No marker found, adapter invocation observed | Contradictory evidence | Active | `unknown` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; adapter invoked | `unknown` | MUST NOT until anomaly resolved | Required; investigate anomaly |
| No marker found, actual transport submission observed | Contradictory evidence | Active | `unknown` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; effect possible | `unknown` | MUST NOT until anomaly resolved | Required; investigate anomaly |
| No marker found, trusted provider acceptance covers all submissions | Provider acceptance validated | Any | `accepted` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; accepted | `accepted` | MUST NOT create duplicate effect | Retain anomaly flag in audit |
| No marker found, conclusive provider non-execution covers all submissions | Provider non-execution validated | Active | `confirmed_failure` (Protocol Anomaly) | Anomaly flagged; permit `NONE`; non-execution | `pending` if safe retry guards pass | MAY only after all safe-retry guards | Retain anomaly in audit |
| Claimed, no marker | Invocation forbidden by protocol | Expired | `not_started` | Closed by deadline; permit `NONE` | `failed` (`delivery_deadline_expired`) | MUST NOT | No |
| Prepared attempt, no marker, old token fenced; no transport evidence | No provider call permitted | Active | Prior outcome unchanged; otherwise `not_started` | Pre-marker `CLOSED`; permit `NONE` | `pending` if retry valid; else prior normalized state | MAY after guards | No |
| Start-marker transaction rolled back; worker remains active under claim | No permit issued | Active | `not_started` | Pre-marker `OPEN` (Worker G active); permit `NONE` | `pending` (Worker G active) | Worker G may retry CAS or yield | No |
| Start-marker transaction rolled back; worker fenced by generation advance | No permit issued | Active | `not_started` | Pre-marker `CLOSED` (fenced by G+1); permit `NONE` | `pending` | MAY after new claim under G+1 and guards | No |
| Marker transaction commit result unknown | Durable marker may or may not exist; worker MUST NOT invoke | Any | Recover durable evidence under write serialization; marker → `unknown`, absent marker after fencing → `not_started` | `UNCERTAIN` until serialized inspection and fencing | `unknown` if marker; otherwise `pending` or `failed` by deadline | No until permit state established | Required if marker exists |
| Marker committed, crash before socket | Invocation permit issued; call may resume | Active | `unknown` | Permit `POSSIBLY_EXERCISABLE`; worker may resume | `unknown` | MUST NOT unless permit cannot be exercised and replay is provider-safe | MUST reconcile/hold |
| Marker committed, call may be in flight | Effect may occur | Active | `unknown` | Permit `POSSIBLY_EXERCISABLE`; in flight | `unknown` | Only verified duplicate-safe replay covering overlap | MUST reconcile when available |
| Marker committed, worker terminated, call in flight | Termination proves worker cannot resume; call may have been sent | Active | `unknown` | Permit `RESOLVED` via proof (a) process termination verified; external effect `unknown` | `unknown` | MUST NOT absent verified idempotency or provider non-execution | MUST reconcile/hold |
| Marker committed, no result | Effect may have occurred | Expired | `unknown` | Permit `POSSIBLY_EXERCISABLE` | `unknown` | MUST NOT start after deadline | MUST reconcile/hold |
| Trusted provider acceptance, no other unresolved group | Acceptance validated | Any | `accepted` | Permit `RESOLVED` via proof (b) latch terminal `invoked`; external effect `accepted` | `accepted` | MUST NOT create another logical effect | No unless conflict exists |
| Accepted operation has downstream failure | Provider accepted; downstream fails | Any | `accepted` | Permit `RESOLVED` via proof (b) latch terminal `invoked`; external effect `accepted` | `accepted` | MUST NOT blind resend | Provider-specific downstream reconciliation only |
| Attempt 1 confirmed failure; Attempt 2 queued/not claimed | No unresolved effect | Active | `confirmed_failure` | Attempt 1 permit `RESOLVED` via proof (a) or proof (b) latch terminal state `invoked`/`voided`; Attempt 2 pre-marker `CLOSED` | `pending` | MAY after guards | No |
| Attempt 1 confirmed failure; Attempt 2 claimed/prepared/sending before marker | No unresolved effect; protocol forbids invocation | Active | `confirmed_failure` | Attempt 1 permit `RESOLVED` via proof (a) or proof (b) latch terminal state `invoked`/`voided`; Attempt 2 held by Worker G (Pre-marker `OPEN`) | `pending` | MAY for Worker G only | No |
| Attempt 1 confirmed failure; Attempt 2 in `retry_wait` (unclaimed) | Attempt 1 failed; no unresolved effect | Active | `confirmed_failure` | Attempt 1 permit `RESOLVED` via proof (a) or proof (b) latch terminal state `invoked`/`voided`; Pre-marker `CLOSED`; permit `NONE` | `pending` | MAY after wait elapses and new claim guards pass | No |
| Attempt 1 confirmed failure; Attempt 2 in `retry_wait` (held by Worker G) | Attempt 1 failed; no unresolved effect | Active | `confirmed_failure` | Attempt 1 permit `RESOLVED` via proof (a) or proof (b) latch terminal state `invoked`/`voided`; Pre-marker `OPEN` (Worker G active); permit `NONE` | `pending` (Worker G active) | Worker G may execute after wait elapses | No |
| Attempt 1 confirmed failure; Attempt 2 marker committed, result absent | Permit granted; outcome unresolved | Active | `unknown` | Attempt 2 permit `POSSIBLY_EXERCISABLE` | `unknown` | Only verified deduplicated retransmission or safe reconciliation | MUST reconcile |
| Attempt 1 unknown; Attempt 2 confirmed failure outside verified group | Independent possible effect remains | Any | `unknown` | Attempt 1 permit `POSSIBLY_EXERCISABLE` | `unknown` | MUST NOT unless prior effect resolved or all possible effects replay-safe | MUST reconcile |
| Unknown attempt replayed in verified group | Same provider operation, key valid | Active | `unknown` until evidence resolves; then group may be `accepted` | Same logical operation | `unknown` until evidence; then `accepted` if no other unresolved group | MAY under all guards | SHOULD reconcile; preserve late results |
| Unknown attempt; key expired, scope/payload mismatch, semantics unverified | Replay safety unproven | Any | `unknown` | Pre-marker `CLOSED`/fenced; permit `POSSIBLY_EXERCISABLE`; external effect `unknown` | `unknown` | MUST NOT absent independent non-execution proof | MUST reconcile/hold |
| Trusted evidence conflicts | Conflicting operation results | Any | `unknown` | `unknown` | MUST NOT unless every possible effect replay-safe | MUST reconcile; retain all records |
| Late acceptance from stale worker | Response tied to old attempt/generation | Any | Re-normalize all groups after reconciliation | Based on full normalized history | No invocation authorization by itself | MUST reconcile |

`provider_attempt_count` counts each successfully committed start-marker CAS, including a crash before transmission. It measures backend invocation authorizations, not physical transmission count. Claims, preparation, lease takeover, and failed marker CAS do not increment it. A separate bounded operational recovery/claim budget controls worker churn; exhausting it may set an operational hold control condition, not a lifecycle/outcome state and not provider failure.

#### Transport retransmission accounting and handoff protocol (normative)

One backend invocation authorization does not imply one physical HTTP transmission. HTTP clients and provider SDKs MUST have automatic retries disabled unless provider-specific deduplication is verified for identical operation identity, exact payload, scope, key lifetime, concurrent requests, and every possible late arrival. WP4 MUST inspect/version-record client and SDK retry defaults and verify effective configuration; configuration alone is insufficient if middleware/interceptors can retry.

Conceptual per-attempt limits may be named `max_transport_retransmissions`, `transport_retransmission_count`, `transport_retransmission_backoff`, `transport_retry_after`, `transport_reservation_id`, `transport_reservation_status`, and `transport_retry_policy_version`; these are not physical schema commitments. `max_transport_retransmissions` MUST be finite/configured. Missing, invalid, or unbounded limit fails closed (zero retransmissions), never unlimited. The budget is global to one parent backend attempt across adapter, client, SDK, middleware, interceptor, and lower-level transport retries. It is distinct from `provider_attempt_count`, backend attempt records, observed transmission count, and claim/recovery budget.

**Stages:** `scheduled` means candidate only, no budget slot; `reserved/authorized` means one slot durably atomically allocated; `handed_off` means adapter/transport accepted the submission; `observed` means transmission/response/error evidence was collected. These stages have separate identities/evidence and need not coincide. A durable reservation is conservatively counted and remains consumed after crash, timeout, pause, or ambiguous handoff. Release only when durable evidence proves it was never handed off and the protocol can safely release; absent such proof, retain reservation. Exhaustion blocks further retransmissions but never turns an unresolved outcome into `confirmed_failure`.

**Atomic reservation protocol:** After a candidate is scheduled, worker validates parent attempt/permit, current generation, cancellation, policy/permission, deadline, provider idempotency identity/key validity/late-arrival coverage, backoff and `Retry-After`. In one SQLite serialized write transaction (`BEGIN IMMEDIATE`-style; driver semantics require WP4 verification), CAS `transport_retransmission_count < max_transport_retransmissions`, increment/reserve exactly one slot, and persist unique reservation ID linked to parent attempt, permit reference, claim generation, provider operation/replay group, exact payload identity, idempotency-key reference and retry-policy version. Require exactly one affected row and successful commit confirmation before reservation use. A concurrent loser reads current state and cannot reuse a reservation. Commit ambiguity means no handoff; recovery inspects durable reservation and conservatively counts it. Reservation alone is not transport handoff.

Before transport handoff, perform a fresh final check of immutable deadline (`now < delivery_deadline_at`), cancellation, current claim/generation and parent permit association, policy/permission, reservation ownership/status, remaining budget (including this reservation), provider idempotency key validity through all possible arrival windows, payload identity and backoff/`Retry-After`. If any check fails, do not hand off. A previously scheduled/reserved item MUST NOT be handed to transport after deadline. If already handed off, actual transmission/arrival may occur later; no local stop or hard physical deadline is claimed.

Transport retries use bounded exponential backoff with jitter: derive delay from configured finite base/cap and attempt ordinal, add bounded jitter. A valid provider `Retry-After` is a minimum wait, not a value to clip down to the local maximum. If provider wait is inside the automatic scheduling range, schedule no earlier than that wait. If it is below local minimum, raise to local minimum only when provider semantics allow; otherwise honor provider semantics. If valid wait exceeds local automatic maximum, defer or abandon automatic retry—never retry earlier by clipping. If provider wait exceeds remaining deadline, schedule nothing. Invalid/malformed/untrusted values are not retry authorization; fallback to safe configured policy only if provider contract permits, else do not automatically retry. Exact finite numeric bounds are WP4 parameters, not architectural constants. Recheck count/budget before scheduling; no immediate retry storm or unbounded loop.

Any permitted transport retransmission belongs to the same parent backend attempt, the same single adapter invocation, and its backend invocation permit. It MUST reuse the same provider operation/idempotency identity, exact payload, and scope, remain attributable to parent attempt and unique reservation, and be covered by verified provider idempotency. It MUST NOT create another backend attempt/adapter invocation or increment `provider_attempt_count`; it cannot bypass claim/fencing, cancellation, permission, provider-attempt budget, reconciliation, finite transport reservation budget, or deadline. Before scheduling and again at final transport handoff, recheck current backend UTC time (`now < delivery_deadline_at`), cancellation, current claim/generation/permit association, policy/permission, reservation and budget, payload identity, key validity/late-arrival coverage, and backoff. Monotonic time cannot authorize a cross-process/restart deadline.

Provider idempotency must cover stable operation identity, exact payload, tenant/recipient/target scope, key retention/validity, concurrent and late requests, and every retransmission's possible arrival including worker pause/resume and transport delay. Scheduling before expiry is insufficient if actual arrival may occur after provider key expiry. No maximum network delay may be assumed unless provider/transport contract guarantees it. If late-arrival deduplication cannot be proven through the entire possible arrival window, do not retransmit; preserve external/target `unknown` and reconcile where available. If deadline or key validity expires after scheduling but before transport handoff, cancel the queued retransmission if possible; otherwise do not hand it off and record uncertainty. Once handed to transport, it may transmit despite cancellation/deadline; no hard physical cutoff is claimed absent provider enforcement. Transport timeout is never proof of non-execution.

Adapter records each observable transmission/retry as append-only evidence linked to parent backend attempt ID, generation, provider, retry-policy/version, transmission ordinal when observable, request identity/digest, timestamps, response/error classification, and provenance. Evidence informs normalization but grants no retry authority. If actual transmission count is unobservable, record it as unknown; do not infer packet or transmission count.

| Counter/concept | Counts | Does not establish |
|---|---|---|
| `provider_attempt_count` | Successfully committed backend invocation authorizations (marker commits) | Physical network call or packet count |
| Backend attempt records | Durable attempt preparation/authorization history by lifecycle | That each record reached provider |
| `transport_retransmission_count` | Durable slots reserved for explicit retransmissions per parent backend attempt | New backend authorization, handoff, transmission, or provider receipt |
| Transport reservations | Unique durable slot IDs with states scheduled/reserved/handed_off/observed kept separately | Exact packets or guarantee that a handed-off request arrived |
| Known transport transmissions | Adapter-observed initial/retransmitted transmissions linked to parent attempt | Exact packets, unobserved sends, or provider receipt |
| Operational recovery budget | Claim/worker churn controls | Backend provider authorization or transport retry budget |
| Confirmed provider operations | Distinct verified provider operation identities accepted | Downstream delivery or user read |

Provider acceptance and replay groups are counted by verified provider operation identity, not application intent or transport retry count. These rules apply to all channel adapters and reminder outbox dispatch.

**Transport retransmission decision labels:** `ALLOWED_TRANSPORT_RETRANSMISSION` denotes an additional reserved submission under same `invoked` adapter attempt; `DENIED` denotes no retransmission. Authorization requires same attempt latch `invoked`, current claim-generation/fencing validity, durable parent-attempt reservation within finite budget, verified exact-request deduplication, and deadline/Retry-After compliance. Latch `armed` or `voided`, unknown latch state, or unverified deduplication yields `DENIED`; absent verified deduplication, maximum one outbound submission per invocation.

| Scenario | Required behavior |
|---|---|
| Initial marker authorization before deadline; commit after deadline | Permit becomes usable only after successful commit; pre-deadline decision remains valid. |
| First transmission occurs after permit; deadline expires | No new backend attempt authorization. |
| Timeout before deadline; provider deduplication verified for every possible arrival window; finite budget remains | Schedule/reserve before deadline only; before handoff recheck deadline, cancellation, generation, policy, key validity, and budget. |
| Timeout after deadline | No new transport retransmission scheduling. |
| Retransmission scheduled/reserved before deadline but worker resumes after deadline or key expiry | MUST NOT hand to transport; retain reservation conservatively and preserve `unknown` if effect unresolved. |
| Retransmission handed to transport before deadline/cancellation but transmission occurs afterward | Cannot guarantee stop; retain evidence and reconcile; no hard physical cutoff claim. |
| Provider deduplication or maximum late-arrival coverage unverified | No automatic retransmission after ambiguous result; retain `unknown` and reconcile. |
| Transport retransmission budget exhausted | MUST NOT retransmit; preserve current outcome (`unknown` if unresolved), reconcile. |
| Cancellation observed before schedule | MUST NOT schedule; preserve prior attempt/effect state. |
| Cancellation after schedule but before transport handoff | Cancel queued item if cancellation is reliable; otherwise do not hand off, do not claim stopped, retain uncertainty and no new schedule. |
| Valid `Retry-After` within configured permissible interval | MAY schedule no earlier than provider-requested wait, subject to all guards. |
| Valid `Retry-After` below configured minimum | May apply configured minimum only if provider semantics permit; otherwise honor provider wait and policy. |
| Valid `Retry-After` above local automatic maximum | MUST NOT shorten wait; defer or abandon automatic retry under explicit policy. |
| `Retry-After` extends beyond immutable delivery deadline | MUST NOT schedule; no retry window remains. |
| Invalid/malformed `Retry-After` | Not retry authorization; apply safe configured policy only if all other guards pass, otherwise no retry. |

### 8.3.1 Downstream delivery outcome projection

`accepted` in dispatch and logical-message aggregate means provider operation accepted request. It does not prove downstream delivery or user-read/acknowledgment.

Where provider supplies trustworthy downstream status, maintain a separate projection (not dispatch lifecycle):

```text
not_observed
pending
delivered
failed
unknown
```

If provider does not supply downstream evidence, keep `not_observed`; do not infer `delivered` or `read`. Downstream delivery failure after provider acceptance is recorded separately and MUST NOT overwrite provider-operation attempt result `accepted`. Conflicting provider acceptance/non-execution evidence remains unresolved/`unknown` pending reconciliation.

### 8.3.2 Canonical message aggregation (normative)

Inputs are exclusively normalized Effective Target Delivery State (`pending`, `accepted`, `failed`, `unknown`, `suppressed`, `cancelled`, `not_deliverable`) plus immutable required/optional designation. Never read raw attempt result, latest attempt, Effective External Outcome, or dispatch status directly. The output vocabulary is `pending`, `accepted`, `partially_failed`, `partially_delivered`, `unknown`, `failed`, `suppressed`, `cancelled`, `not_deliverable`. Aggregate labels are separate from child states; `pending` is not operational dispatch `active`.

Branch by required-target count. Evaluate required targets first. Empty-set checks precede any universal predicate.

**Required-target algorithm:**

```text
R = effective states of required targets
if |R| == 0: use optional-only algorithm
else if any R == unknown: unknown
else if any R == pending: pending
else if all R == accepted: accepted
else if any R == accepted and any R == failed: partially_failed
else if any R == accepted: partially_delivered
else if any R == failed: failed
else if all R == suppressed: suppressed
else if all R == cancelled: cancelled
else: not_deliverable
```

`pending` precedes terminal mixes: a confirmed failed target with active retry stays `pending` overall until work resolves. `unknown` outranks pending because an unresolved effect cannot be masked by other outstanding work. Accepted plus only non-deliverable/cancelled/suppressed states is `partially_delivered`; acceptance plus failure is `partially_failed`. Child states and failure metadata remain visible.

| Required normalized state multiset | Aggregate |
|---|---|
| Any `unknown` (with any other states) | `unknown` |
| No unknown; any `pending` (with any terminal states) | `pending` |
| All `accepted` | `accepted` |
| `accepted` + `failed`, no pending/unknown | `partially_failed` |
| `accepted` + any of `suppressed`, `cancelled`, `not_deliverable`, no failed/pending/unknown | `partially_delivered` |
| No accepted; any `failed`, no pending/unknown | `failed` |
| All `suppressed` | `suppressed` |
| All `cancelled` | `cancelled` |
| Other mix only among `suppressed`, `cancelled`, `not_deliverable` | `not_deliverable` |

**Optional-only algorithm** (when required count is zero):

```text
O = effective states of optional targets
if |O| == 0: not_deliverable
else if any O == accepted: accepted
else if any O == unknown: unknown
else if any O == pending: pending
else if any O == failed: failed
else if all O == suppressed: suppressed
else if all O == cancelled: cancelled
else: not_deliverable
```

Empty-set guard precedes all `all(...)`. Therefore `accepted + unknown` and `accepted + failed` are `accepted` in optional-only branch, while child metadata exposes ambiguity/failure. All failed → `failed`; all suppressed → `suppressed`; all cancelled → `cancelled`; mixed suppressed/cancelled/not-deliverable or zero targets → `not_deliverable`.

**Required + optional interaction:** optional states never alter required-branch result; preserve them in per-target metadata. Thus required all accepted + optional unknown → `accepted`; required accepted + pending → `pending`; required accepted + unknown → `unknown`; required accepted + failed terminal → `partially_failed`; required failed + optional accepted → `failed`.

| Required states | Optional states | Aggregate |
|---|---|---|
| accepted, accepted | unknown | `accepted` |
| accepted, pending | accepted | `pending` |
| accepted, unknown | failed | `unknown` |
| accepted, failed (terminal) | accepted | `partially_failed` |
| failed, failed | accepted | `failed` |
| all suppressed | any | `suppressed` |
| all cancelled | any | `cancelled` |
| all not-deliverable | any | `not_deliverable` |

Required acceptance cases: accepted + pending → `pending`; accepted + terminal failed → `partially_failed`; accepted + unknown → `unknown`; all required accepted + optional unknown → `accepted`. Retry-in-progress cannot yield terminal failure. Optional-only examples follow the algorithm above.

#### Aggregate invariants

1. **Derived state:** Aggregate status is never an authoritative persistent column that can drift from child records.
2. **Child truth preserved:** Aggregation never masks child attempt history or per-target terminal errors.
3. **Idempotence:** Rebuilding aggregate status from the database yields the identical result at all times.
4. **Crash safety:** Restart recovery recomputes aggregate status only after recovering dispatches and reconciliation records.

### 8.3.3 Authority and projection recovery

Logical message, delivery targets, and dispatches constitute the fixed delivery authority. User-facing chat history (`chatHistoryService`) and web notifications are projections keyed by stable message ID:

1. **Projection idempotence:** Projections are populated/updated idempotently and never duplicate on retry or restart.
2. **Projection isolation:** Projection failure cannot alter delivery truth.
3. **Cross-store transactions:** Cross-store atomicity is never claimed unless records participate in the same local SQLite transaction.
4. **Current limitation:** In current source, proactive history appends precede external channel acceptance, and in-app notifications are in-memory. Target architecture requires delivery-confirmed projection updates and restart reconstruction.

### 8.3.4 Privacy deletion and storage-sanitization proposal (D-14; pending owner acceptance)

**Authority:** D-14 remains not accepted and is OWNER DEFERRED (confirmed 2026-11-30) — non-blocking for WP0 baseline diagnosis and core non-deletion schema work; revisit before WP1 privacy-deletion/sanitization tasks. The following is a candidate scope for owner decision, not a normative accepted exception to R4.4, not implementation authorization, and not a claim that deletion is implemented. Owner must decide whether and how normal append-only memory design admits a privacy-deletion exception. Ordinary retention approval does not authorize append-only memory mutation. This proposal does not presume D-14's policy decision or create a new deletion policy before owner disposition.

Keep three assurance levels distinct:

1. **Logical deletion (candidate D-14 scope):** If owner accepts D-14, define which active logical records/projections are deleted or redacted, including normalized records/versions/evidence/relationships, documents projections, caches, traces, and retrieval indexes if selected. Report exactly which logical objects were processed and what operation completed on each. Logical deletion does not prove bytes are physically unrecoverable.
2. **SQLite storage sanitization — REQUIRES VERIFICATION:** SQLite `DELETE`, `UPDATE`, and `VACUUM` alone do not establish universal physical erasure. A future implementation design must examine active database pages, WAL, rollback journal when used, freelist, temporary files, indexes and virtual-table shadow structures (including FTS5 if enabled), cache copies, and actual SQLite build/driver/journal mode. `PRAGMA secure_delete` and other options are candidate mechanisms only; do not assume defaults, `FAST` behavior, or media coverage. Verify against chosen build and storage; no physical-erasure claim is made here.
3. **Backup and physical media — DEFERRED / NOT ESTABLISHED:** Backup retention, deletion replay/filtering after restore, cryptographic erasure, and media-level sanitization require owner policy and implementation verification. Restore workflow must not silently reintroduce logically deleted data if D-14 is accepted. No claim that every backup/media copy is destroyed or unrecoverable.

Current owner-accepted R4.4 continues to require append-only normal updates and the listed relational invariants. General retention schedule approval does not authorize mutating historical versions. D-14 proposes any exception and propagation rules; exact retention schedule, historical evidence deletion, cryptographic pruning, backup lifecycle, and physical media erasure remain deferred pending explicit owner decisions and verification.

### 8.4 Durable reminder handoff

*Prior review finding: durable reminder handoff (Cycles 3–9; separate from later aggregate finding P1-D).*

A reminder occurrence is an independent temporal entity, distinct from goals, cognitive operations, actions, or message dispatches.

Reminder attempts use the dispatch attempt-start marker and claim-generation fencing defined in Section 8.1; the reminder table does not duplicate provider attempt history or establish separate delivery authority.

Cancellation-versus-claim and cancellation-versus-marker linearization MUST use the Section 8.1 transactional compare-and-set protocol. No reminder-specific attempt-start or fencing protocol is defined.

#### Occurrence lifecycle

```text
scheduled
due
handed_off
cancelled
handoff_failed
```

`handoff_pending` is transient-in-transaction only, never a durable occurrence lifecycle state. Before handoff transaction, scheduler commits `scheduled -> due` when `scheduled_time <= now()`; handoff transaction then requires `status = 'due'`.

#### Occurrence identity

- **One-time reminder:** Occurrence ID equals stable `reminder_id`.
- **Recurring reminder:** Occurrence ID equals deterministic composite key: `{reminder_id}_{scheduled_epoch_iso}`.

#### Definition of handed_off

`handed_off` indicates that a durable delivery intent (logical message + target + outbox dispatch) has been successfully committed in the outbox storage. It **does not** imply provider transmission, provider acceptance, or recipient acknowledgement. After handoff, the proactive/delivery outbox owns all dispatch attempts, lease management, and retry policies.

#### Same-database atomic handoff protocol

To resolve the current source limitation where `reminderService.js` removes reminders before dispatch (risking reminder loss on failure):

1. **Scheduled-to-due transition:** Scheduler identifies occurrences where `scheduled_time <= now()` and state is `scheduled`, then persists `scheduled -> due` before starting handoff transaction.
2. **Stable identity assignment:** Occurrence is verified with its deterministic occurrence ID.
3. **Atomic SQLite transaction:** In a single local SQLite transaction:
   - Verify occurrence is still `due` and not cancelled (`status = 'due' AND cancelled_at IS NULL`).
   - `handoff_pending` may be used only as a transient in-transaction state, never persisted after commit.
   - Insert logical outbound message record.
   - Insert delivery target record(s).
   - Insert durable outbox dispatch record (`proactive_dispatches`).
   - Update occurrence state to `handed_off` with `handoff_at = now()`.
4. **Transaction commit:** The SQLite transaction commits atomically. Only now is the delivery intent durable.
   - *Crash safety guarantee:* If the process crashes before commit or the transaction rolls back, the durable database state remains `due`. On restart, the scheduler cleanly re-picks the occurrence as `due`. There is zero unrecovered dangling `handoff_pending` state outside of the active transaction.
5. **Channel dispatch outside transaction:** Outbox worker claims the dispatch leased row and executes external provider call **strictly outside** any database transaction.
6. **Future cross-boundary handoff:** If reminder storage and outbox ever reside in separate persistence boundaries, cross-store atomicity is not claimed; a two-phase idempotent handoff protocol with restart reconciliation is required.

#### Duplicate invocation and local idempotency guarantee

1. **Deterministic keys:** Each occurrence generates a deterministic outbox message key.
2. **Database unique constraints:** A unique constraint on occurrence ID in outbox records rejects duplicate handoff attempts.
3. **Safe no-op:** A duplicate scheduler invocation attempting handoff on an already handed-off occurrence is a safe no-op.
4. **Scope of guarantee:** Local database invariants guarantee exactly one durable delivery intent per occurrence; they do not guarantee exactly-once external channel delivery across untrusted transport networks.

#### Expired leases and unknown external calls

An expired worker lease (`lease_expires_at < now()`) does **not** automatically indicate execution failure and must not blindly transition to `retry_wait`:

1. **No durable start marker:** If marker never committed and old claim is fenced, protocol proves no invocation permit; dispatch may be a safe retry candidate under Section 8.1 rules.
2. **Marker committed:** If `external_call_may_have_started` is present with unresolved result, dispatch/effective target outcome is `unknown` and reconciliation is required, even if crash may have occurred before socket creation.
3. **Provider idempotency verified:** If provider supports message idempotency and safe replay, operational dispatch may transition to `retry_wait` only after the eight safe-to-retry requirements. A committed unresolved permit keeps target state `unknown` while retry proceeds.
4. **Live stale worker:** Lease takeover advances claim generation; old worker loses authoritative update rights. Any late external result is recorded separately and reconciled.
5. **Lease duration operational parameter:** Lease duration is a bounded, configurable operational parameter, calibrated and tested during implementation; no specific value is an architectural invariant.

#### Cancellation race boundaries

1. **Cancellation before dispatch starts:** If cancelled while dispatch is `queued`, dispatch transitions to `cancelled` without external side effects.
2. **Cancellation while dispatch is sending:** If cancelled while network call is in-flight, backend cannot assume request stopped; dispatch outcome must be reconciled before final state resolution.
3. **Cancellation after provider acceptance:** If provider already accepted message, backend cannot retract it unless provider exposes a cancellation API; status remains `accepted`, never falsely changed to `cancelled`.
4. **Post-handoff cancellation semantics:** Cancelling a reminder after handoff is best-effort against unsent outbox dispatches, not a guarantee to retract transmitted messages.

#### Reminder handoff failure and recovery matrix

Before handoff commit there is no logical message, target, dispatch, or message aggregate. Such rows report occurrence/handoff state separately and aggregate as `N/A — NO DURABLE LOGICAL MESSAGE EXISTS`. After commit, aggregation consumes only Effective Target Delivery State per Section 8.3.2.

| Failure / race window | Durable state | Attempt/claim evidence and fencing | Recovery action | Retry safety | Expected logical-message aggregate |
|---|---|---|---|---|---|
| Crash before handoff transaction | Occurrence `due`; no logical message | No transaction/outbox row | Scheduler rechecks occurrence and starts transaction | Handoff retry safe; no message aggregate | N/A — NO DURABLE LOGICAL MESSAGE EXISTS |
| Crash during handoff transaction | SQLite rollback leaves occurrence `due`; no partial message/targets/dispatch | Transaction rollback; no attempt/claim | Scheduler retries atomic handoff | Safe; no provider call possible | N/A — NO DURABLE LOGICAL MESSAGE EXISTS |
| Transient transaction rollback | Occurrence `due`; no handoff intent | SQLite transient error; no outbox row | Bounded DB retry policy; otherwise leave due for later scheduler | Safe handoff retry | N/A — NO DURABLE LOGICAL MESSAGE EXISTS |
| Permanent schema/configuration failure | Handoff transaction rolled back; no message/dispatch | Constraint/configuration error recorded outside rolled-back transaction | Separate transaction records `handoff_failed` and reason | No retry until cause corrected/authorized | N/A — NO DURABLE LOGICAL MESSAGE EXISTS |
| Duplicate scheduler invocation | One committed occurrence/message identity, or transaction still serialized | Unique occurrence/message key plus transactional compare-and-set | Matching existing intent is safe no-op; mismatched payload is conflict, never silent overwrite | No second intent | Existing message aggregate unchanged; otherwise N/A |
| Crash after handoff commit, before claim | Occurrence `handed_off`; message/target/dispatch `queued` | No attempt claim or call-start marker | Worker loads queued dispatch | Safe to claim; message aggregate `pending` | `pending` |
| Worker claim/attempt creation; crash before call-start marker | Dispatch `sending` under generation G; attempt prepared; marker absent | Generation G/token and attempt ID durable; protocol forbids provider invocation before marker commit | New claim advances generation to G+1; stale G fenced; mark/recover prepared attempt separately; queue for new attempt after checks | Safe retry candidate because marker absent and protocol proves no call; advancing generation to G+1 safely fences stale G before new permit is issued | `pending` after valid requeue |
| Crash after marker, before socket creation | Dispatch claim/attempt durable; `external_call_may_have_started` committed | Marker present; socket may or may not exist; generation may expire | Fence old token; set effective outcome `unknown`; reconcile | Unsafe absent verified provider idempotency | `unknown` |
| Crash during network call | Dispatch may have reached provider; no terminal local result | Marker present; request/response evidence incomplete | Fence old token; reconcile provider evidence; stale response only late evidence | Unsafe absent verified provider idempotency | `unknown` |
| Provider accepted, crash before local persistence | Provider may have accepted; local attempt has marker but no terminal result | Provider response may arrive late; stable provider/message references if available | Late response becomes evidence; reconcile; accepted only on validated evidence | Unsafe blind resend | `unknown` until resolved, then `accepted` |
| Lease expires while old worker remains alive | Dispatch lease expired; new generation may be claimed | Old token stale; marker determines unknown-vs-no-call candidate | Fence old worker updates by advancing generation; reconcile if marker exists; late result stored separately | No retry if marker exists absent idempotency; if marker absent, re-authorization safe only after old generation is fenced | `unknown` if marker exists; `pending` during safe fenced no-marker recovery |
| Stale worker completion | Newer claim generation active or dispatch terminal | Completion bears stale generation | Persist late evidence separately; reconciliation evaluates it; no authoritative overwrite | Not itself retry authorization | Existing normalized aggregate unchanged until reconciliation |
| Cancellation wins before worker claim | Occurrence/dispatch `cancelled`; no call-start marker | Transactional CAS changes queued state before claim | Worker claim CAS fails; no provider call | No retry; intentionally cancelled | `cancelled` |
| Worker claim wins cancellation race, cancellation before marker | Dispatch claimed with generation/token; no marker | Cancellation CAS sees current claim; invalidate/fence claim and set cancelled atomically if marker absent | Worker marker CAS fails; provider invocation prohibited | No retry; cancellation won before call | `cancelled` |
| Cancellation after call-start marker | Cancellation request metadata; dispatch effect may be unknown | Marker present; current claim/token tracked | Do not claim provider stopped; reconcile call result | No blind retry | `unknown` until resolved |
| Cancellation after provider acceptance | Dispatch effective `accepted`; cancellation request audit only | Terminal accepted attempt/provider evidence | Preserve accepted; retract only via verified provider-specific cancellation API and evidence | No delivery retry | `accepted` |
| Restart reconciliation | Dispatch effective `unknown` | Marker/attempt history and reconciliation evidence retained; claims fenced | Query provider only if contract supports; record resolution; retry only after safe guards | Only with proven non-execution/idempotency and all retry guards | `accepted`, `failed`, `unknown`, or `pending` after safe retry |

#### Durable reminder invariants

1. **No reminder loss:** A due reminder occurrence is never removed or marked complete until its delivery intent is safely committed to durable outbox storage.
2. **Idempotent occurrence keys:** Exactly one outbox message exists per occurrence ID; duplicate handoffs are rejected by unique constraints.
3. **No network calls in transactions:** All external bot/API calls occur outside database transaction boundaries.
4. **Outbox ownership:** Outbox owns all delivery retries and channel tracking once handoff reaches `handed_off`.
5. **Valid cancellation:** Cancellation and dispatch races adhere to strict state transition validation.

### 8.5 Action and attempt lifecycle

Action lifecycle:

```text
prepared, authorized, running, succeeded, failed, unknown, cancelled
```

Attempts have stable action ID, unique attempt ID/number, and result history. Attempt is mutable only while running; terminal result is immutable. On restart, running attempt becomes recovery/reconciliation candidate, not presumed failure.

Unknown external side effects require trusted evidence before retry; reconciliation is one possible evidence path, not a prerequisite when local durable protocol proves invocation never started. Action execution MUST use Section 8.1's canonical claim/marker/fencing protocol when an external dispatch is involved. Reconciliation does not execute another action. Retry creates a new attempt only after non-execution or provider idempotency establishes replay safety; retry budget, deadline, and permissions are rechecked. Unknown non-idempotent action is not automatically retried.

### 8.6 Goals, decisions, learning

Goal Manager owns goal lifecycle; reminder is not a goal. Decision Engine owns alternatives/evidence/risk/expected outcome; decision proposal is not execution. Action Executor owns side effect. Outcome Evaluator compares expected/actual; successful execution is not necessarily successful decision. Learning Manager proposes evidence-aware updates; no automatic identity/policy mutation. Reflection evaluates prior behavior using traces/outcomes, not self-themed messages.

## 9. Memory & Database Design R4.4, Evaluation, and Safety

### 9.1 Memory & Database Design R4.4 Specification

WP1 implementation status: **COMPLETED — OWNER AUTHORIZED (2026-11-30), Alternative B; no denormalized text snapshot.** See `backend/src/services/memory/memoryRepository.js` and its tests for implementation evidence.

The target memory subsystem transitions from unstructured key-value JSON documents to a normalized, owner-scoped relational model in SQLite. This consolidates accepted Step 4 R4.4 invariants while labeling unaccepted schema details as proposals. WP1 migration and repository implementation are recorded as completed above; D-14 deletion/sanitization remains unimplemented.

#### 9.1.1 Five core structures and conceptual responsibilities

1. **`memory_records` (Current-State Snapshot Projection and Active Pointer):** Stores memory identity, owner scope, and pointer (`current_version_id`) to the active canonical version. A denormalized read-optimized factual/text snapshot is `PROPOSED SCHEMA DETAIL — PENDING OWNER ACCEPTANCE`; it is not a second source of truth and, if accepted, is derived from and rebuilt from the pointed-to canonical version.
2. **`memory_versions` (Canonical Historical Record):** The sole canonical record of truth for memory content, factual attributes, and modifications over time. It is append-only during normal operations.
3. **`memory_sources` (Source Provenance):** Tracks the originating context, interaction, external document, or event that produced the memory.
4. **`memory_evidence` (Evidence-to-Version Mapping):** Associates specific evidentiary excerpts, message IDs, or validation artifacts with individual memory versions.
5. **`memory_relationships` (Memory Graph Relationships):** Captures semantic and causal links between distinct memory entities (e.g., contradicts, refines, derives_from).

#### 9.1.2 Owner-accepted relational invariants and proposed implementation details

**OWNER-ACCEPTED R4.4 INVARIANTS:** Five structures and responsibilities in 9.1.1; owner-scoped composite relationships; explicit `NOT NULL` on primary-key/foreign-key child columns; `memory_records.current_version_id NOT NULL`; the specified current-version deferred composite FK; canonical `memory_versions` and projected `memory_records`; atomic version/pointer updates; null-safe equality; stale-pointer rejection; append-only normal updates; separate lifecycle/verification/validity/retention/deletion attributes; and per-connection SQLite foreign-key activation/verification. The owner-accepted append-only invariant applies to normal memory updates; it does not by itself establish a privacy-deletion exception.

**PROPOSED D-14 — NOT OWNER-ACCEPTED; OWNER DEFERRED (confirmed 2026-11-30):** An authorized privacy-deletion/minimization exception and its propagation scope. D-14 does not block WP0 baseline diagnosis or core non-deletion schema work; revisit before any WP1 privacy-deletion/sanitization tasks. No deletion exception, retention policy, or physical-erasure requirement is asserted as owner-approved here. This section records candidate design considerations only; it does not grant implementation authority or choose privacy policy on the owner's behalf.

**PROPOSED IMPLEMENTATION DETAILS — NOT OWNER-ACCEPTED:** Exact SQL types, surrogate-vs-natural identifiers beyond required owner-scoped tuple semantics, identifier encoding, extra indexes, concrete delete actions, optional reverse FK, extra denormalized snapshot columns, repository method signatures, and any D-14 privacy-deletion exception/propagation beyond owner-accepted R4.4. No normalized schema or privacy-deletion implementation is authorized by this proposal.

The five structure responsibilities, owner-scoped key relationships, referenced tuple uniqueness, and referential integrity duties in the matrix are conceptual design requirements. Candidate PK form, exact FK declarations beyond the accepted current-version FK, column sets, and delete actions are not accepted SQL DDL.

Exact SQL types, surrogate-vs-natural identifiers, delete actions, and index names are implementation details, not accepted schema facts. The following conceptual candidate keys and ownership relationships preserve R4.4 invariants; concrete DDL remains WP1 design work.

| Table | Candidate primary key / referenced unique key | Owner scope and required `NOT NULL` columns | Parent-child relationships and required FK responsibilities | Proposed referential update/delete behavior |
|---|---|---|---|---|
| `memory_records` | Candidate PK `(owner_id, memory_id)`; referenced key `(owner_id, memory_id)` | Accepted owner-scoped identity and non-null current pointer; exact column DDL is proposed | Accepted current-version FK `(owner_id, memory_id, current_version_id)` → `memory_versions(owner_id, memory_id, version_id)` | No implicit history cascade. Any D-14 deletion action awaits owner disposition; exact SQL action proposed. |
| `memory_versions` | Required referenced key UNIQUE `(owner_id, memory_id, version_id)`; candidate PK may use same tuple | Exact column DDL proposed; all key components non-null required | Accepted pointer-FK target. Under recommended Alternative B, repository transaction enforces memory identity and prevents orphan versions. Reverse FK is not required by accepted R4.4. | Normal version rows append-only. Any D-14 exception and delete action remain proposed. |
| `memory_sources` | Candidate PK `(owner_id, source_id)` | Candidate schema `owner_id`, `source_id` NOT NULL | Owner-scoped source identity; source may be shared by multiple same-owner evidence records | Never delete shared source on one memory deletion; exact restrict/orphan cleanup action proposed subject to privacy policy. |
| `memory_evidence` | Candidate PK `(owner_id, evidence_id)` | Candidate FK components `owner_id`, `evidence_id`, `memory_id`, `version_id`, `source_id` NOT NULL | Candidate composite FKs to same-owner `memory_versions(owner_id, memory_id, version_id)` and `memory_sources(owner_id, source_id)` | Repository coordinates authorized deletion; no unapproved cascade. Exact DDL proposed. |
| `memory_relationships` | Candidate PK `(owner_id, relationship_id)` | Candidate schema `owner_id`, `relationship_id`, `source_memory_id`, `target_memory_id`, `relationship_type` NOT NULL | Two same-owner endpoint references to `memory_records(owner_id, memory_id)` | No implicit cascade; authorized deletion explicitly removes affected edges. Self-link policy/detail proposed; default recommendation rejects self-links. |

**Key constraints and deferred pointer:** SQLite referenced columns must be a declared PRIMARY KEY or compatible UNIQUE key. Therefore target design explicitly requires `UNIQUE(owner_id, memory_id, version_id)` (or that exact tuple as `memory_versions` PK); name differences do not imply uniqueness. The accepted current-version FK is:

```sql
FOREIGN KEY (owner_id, memory_id, current_version_id)
   REFERENCES memory_versions(owner_id, memory_id, version_id)
   DEFERRABLE INITIALLY DEFERRED
```

This accepted current-version relationship is one direction. SQLite checks its deferred constraint at transaction commit. `current_version_id NOT NULL` remains mandatory. A failed COMMIT due to deferred foreign-key violation does not itself roll back; the transaction remains open, so repository MUST catch the error and issue explicit `ROLLBACK`. Behavior of SQLite bundled with `better-sqlite3` and its `db.transaction()` wrapper is UNVERIFIED and must be confirmed in WP1. WP1 acceptance test: trigger failed COMMIT, explicitly roll back, assert no partial rows remain, then verify same connection remains usable. Alternative B requires repository transaction to validate same-owner parent identity and reject orphan versions; Alternative A's reverse FK and both-direction deferral remain `PROPOSED — PENDING OWNER ACCEPTANCE`. All composite key/FK components on child relationships remain explicitly `NOT NULL` to prevent SQLite's nullable-FK bypass.

**Owner and connection invariants:** Every relationship carries `owner_id` through parent and child keys, making cross-owner references fail composite FK validation. Every SQLite connection enables `PRAGMA foreign_keys = ON` and verifies active value (`1`) before domain queries. Memory Repository remains the single authoritative read/write/projection boundary.
**OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation):** Per-memory lifecycle, retention, and deletion attributes (`status`, `deletion_requested_at`, `deleted_at`, `retention_expires_at`) live on mutable `memory_records` projection; per-version verification, validity, and provenance attributes live on immutable `memory_versions`. Updating lifecycle attributes on `memory_records` does not mutate canonical history; D-14 remains the sole proposed exception for altering historical versions. Invariant `status = 'deleted' IFF deleted_at IS NOT NULL` applies to `memory_records`. Rejected alternative: store lifecycle attributes on versions and represent changes by appending new versions.

#### Reverse identity relationship alternatives — proposed recommendation

| Alternative | Referential integrity | SQLite/lifecycle complexity | Migration and test implications |
|---|---|---|---|
| A — Bidirectional deferred FK | Database directly prevents orphan versions and mismatched memory identity | Creates a deferred cycle; initial insert/delete ordering and both deferred constraints require careful handling | More complex DDL and migrations; tests must cover commit/rollback in both directions and delete behavior |
| B — Accepted one-way current-version FK plus repository invariant | Database guarantees every record points to a unique same-owner version; repository transaction enforces that every inserted version belongs to an existing same-owner record and prevents orphan creation | Simpler SQLite graph; record/version creation ordering follows accepted pointer FK deferral; any D-14 deletion behavior remains separately pending | Easier migration and lifecycle testing; tests must prove repository invariant under concurrent writes and rollback |

**Technical recommendation:** Prefer Alternative B unless owner-accepted R4.4 material explicitly requires reverse FK. Accepted R4.4 requires the current pointer FK and one authoritative repository; it does not explicitly require reverse FK. Repository MUST create record/version in a transaction, verify same-owner identity, and reject orphan versions; tests MUST cover this invariant. This recommendation is `PROPOSED — PENDING OWNER ACCEPTANCE` only if a new schema-level reverse FK is desired. Retaining the accepted one-way FK plus repository invariant does not add a new owner decision. Privacy deletion/deletion cascades are not part of this accepted recommendation; they require explicit D-14 disposition and separately approved scope.

#### 9.1.3 Version, canonical authority, and projection consistency

1. **Single source of truth:** `memory_versions` is the immutable canonical record of truth. `memory_records` is a current-state projection. There is only one source of content truth; `memory_records` cannot diverge from the version designated by `current_version_id`.
2. **Snapshot contents and rebuildability:** Denormalized retrieval content in `memory_records` is a proposed schema detail pending owner acceptance. If retained, repository writes derive it from the exact `current_version_id`, verify null-safe field equality, and can rebuild it from that pointed-to canonical version. Projection reconstruction must not use `MAX(created_at)`.
3. **Deterministic version ordering:** Each memory's versions have deterministic, owner-scoped ordering via `version_id` sequence/order assigned by repository (or another explicitly accepted monotonic version ordinal); timestamps are metadata, not ordering authority. Exact key representation remains proposed schema detail.
4. **Transactional atomicity:** Creating a new `memory_versions` row and updating the `memory_records` snapshot pointer must occur in the exact same SQLite transaction.
5. **Null-safe equality (`IS`):** Snapshot comparison and update queries must use SQLite's null-safe equality operator (`IS` / `IS NOT`) for all nullable columns to prevent silent false negatives on `NULL` comparisons.
6. **Stale version pointer rejection:** Stale current-version updates are rejected using optimistic concurrency checks (matching expected previous `current_version_id`).
7. **Append-only normal operation:** Normal memory edits never mutate historical `memory_versions` rows; they insert a new version.
8. **D-14 proposal status:** D-14 design remains proposed and not accepted. OWNER DEFERRED (2026-11-28) — does not block Phase 1 completion; blocks privacy-deletion implementation, including any deletion/sanitization behavior in WP1 until owner accepts D-14. This accepted memory invariant list does not authorize deletion behavior.

Evidence/source integrity requirements: every `memory_evidence` row references exactly one same-owner canonical version and one same-owner source; its provenance can be traced through `(owner_id, memory_id, version_id)` and `(owner_id, source_id)`. A shared source remains while any valid reference exists. `memory_relationships` has two same-owner endpoint references; endpoint validity and owner equality are mandatory, with exact FK implementation subject to proposed schema detail. Self-link policy remains a proposed schema detail. Any endpoint unlink/removal as privacy deletion is contingent on explicit owner acceptance of D-14 and approved scope; no deletion cascade is accepted here.

#### 9.1.4 Lifecycle, verification, and epistemic dimensions

1. **Lifecycle states:**
   ```text
   active, disputed, deleted
   ```
2. **Verification states:**
   ```text
   unverified, user_confirmed, externally_verified
   ```
3. **Four distinct epistemic attributes:**
   - **Provenance:** Originating source, event, or author of the claim.
   - **Verification:** Inspection/attestation status (`unverified`, `user_confirmed`, `externally_verified`).
   - **Confidence:** Calibrated statistical or model probability score (strictly nullable unless backend has defensible measurement; never fabricated).
   - **Uncertainty:** Explicit identification of missing evidence, contradictory data, or knowledge boundaries.
   *Invariant:* These four attributes are orthogonal and must never be substituted for one another. User confirmation is human verification, not a calibrated mathematical confidence score. `externally_verified` indicates external attestation, not infallible objective truth.

#### 9.1.5 Validity, retention, and deletion invariants

1. **Separation of validity and retention:**
   - **Factual validity window:** `valid_from`, `valid_until` define the temporal period during which the asserted fact was true in reality.
   - **Retention and deletion timestamps:** `retention_expires_at`, `deletion_requested_at`, `deleted_at` define data management and compliance lifecycles.
   - These fields describe distinct metadata dimensions; exact retention policy by data class requires explicit owner approval.
2. **Deletion invariant:**
   ```text
   status = 'deleted' IF AND ONLY IF deleted_at IS NOT NULL
   ```
   - This invariant defines a logical lifecycle consistency condition only; it is not deletion authorization or evidence of physical erasure.
3. **Pending deletion:** Pending deletion is a transient, derived state indicated by `deletion_requested_at IS NOT NULL AND deleted_at IS NULL`; it records a request/pending state and is not authorization to execute deletion.
4. **Authority boundary:**
   - `deletion_requested_at`, `deleted_at`, or `status='deleted'` do not independently authorize logical deletion, propagation, mutation of accepted append-only history, SQLite storage sanitization, backup deletion/filtering, or physical-media erasure.
   - Any operation that changes, removes, rewrites, or invalidates canonical historical `memory_versions` records in a way that violates normal append-only R4.4 behavior strictly requires: (a) explicit owner acceptance of D-14 for the applicable scope; or (b) a separate explicit owner decision that directly and unambiguously amends the relevant accepted R4.4 invariant.
   - General owner-approved data-access or retention policies that do not violate accepted R4.4 invariants (e.g. archiving projections, setting retention metadata, or applying view-level filters) do NOT authorize an exception to normal append-only memory history. Approval of a general retention schedule, deletion timestamp, or privacy principle must never be interpreted as implicit acceptance of D-14 or an append-only exception. D-14 remains not accepted; OWNER DEFERRED (2026-11-28) — does not block Phase 1 completion; blocks privacy-deletion implementation, including any deletion/sanitization behavior in WP1 until owner accepts D-14.
5. **Physical assurance:** Logical lifecycle state does not prove SQLite page/WAL/journal/freelist/temp-file sanitization or backup/media erasure. Such mechanisms remain `REQUIRES VERIFICATION` or `DEFERRED / NOT ESTABLISHED` as specified in Section 8.3.4.

#### 9.1.6 Five-stage migration strategy

To transition from legacy JSON document storage (`documents` table) to the normalized schema safely:

1. **Stage 1 (Normalized copy):** Define a consistent initial snapshot boundary. Copy legacy `documents` state into normalized tables while legacy storage remains the sole authority. Detect post-snapshot changes using reliable change capture only if verified in current storage; no such sequence is assumed available. WP1 implements idempotent per-owner catch-up on initialization and memory access, with legacy document remaining read authority before later cutover.
2. **Stage 2 (Catch-up and parity):** Catch up every legacy write after snapshot using a verified monotonic change sequence/high-water mark and replay through final high-water mark; alternatively, if reliable tracking is unavailable, quiesce/serialize legacy writes, perform final copy and parity over stable state, then maintain quiescence through cutover. Verify normalized data exactly matches the stable authoritative legacy state; a moving/unbounded copy is not parity evidence.
3. **Stage 3 (Normalized authority cutover):** At a defined write boundary, atomically route all mutations to the normalized repository. Before boundary legacy is sole authority; after boundary normalized repository is sole authority. Never allow independent concurrent writable authorities. Cutover requires verified parity and no unprocessed legacy changes.
4. **Stage 4 (Compatibility projection):** After cutover, normalized repository remains sole authority. Legacy `documents` compatibility projection is emitted from normalized writes; if same SQLite transaction/boundary applies, projection is atomic with authority write. If not, a durable projection/recovery protocol is required. It is not a second authority. Legacy readers may continue; legacy writes must be routed through repository, rejected, or quiesced—not independently accepted.
5. **Stage 5 (Deprecate compatibility layer):** After all consumers/readers are migrated and verified, retire compatibility projection and legacy document storage.

*Migration invariants:* SQLite remains primary. Legacy is authoritative before cutover; normalized repository is authoritative after cutover. Stage 1 needs an initial snapshot boundary plus catch-up or controlled quiescence. If current storage lacks reliable change sequence, that capability is unresolved until source inspection; controlled write quiescence is safer fallback. Cutover cannot occur with stale copy or in-flight unaccounted writes. Rollback selects one authority at a time, preserves both datasets and replays/validates writes; it must never enable two independent writers. Exact snapshot/change-capture mechanism, parity criteria, quiescence, and rollback checkpoint remain WP1 requirements, not implementation claims.

### 9.2 Evaluation and Observability

Domain K1–K8 is accepted. Structured metadata may include trace/operation IDs, memory/source references, proposal validation, decision/action/outcome references, errors, suppression reason, and evaluation state. Do not store private chain-of-thought by default.

Data minimization, redaction, owner access, and human review are general design principles; LLM self-evaluation is not independent ground truth. Retention and deletion propagation MUST follow an explicitly owner-approved policy for the applicable data class. An owner-approved retention policy for operational or evaluation data classes does not authorize an exception to normal append-only memory history; any mutation, deletion, or rewriting of canonical `memory_versions` records requires explicit owner acceptance of D-14 or a direct amendment to accepted R4.4 invariants. This statement does not independently authorize a D-14 exception, logical deletion scope, propagation across memory/evidence/source/relationship/evaluation records, physical erasure or SQLite sanitization, backup deletion/restore filtering, cryptographic erasure, or media sanitization. D-14 remains not accepted; OWNER DEFERRED (2026-11-28) — does not block Phase 1 completion; blocks privacy-deletion implementation, including deletion/sanitization behavior in WP1 until accepted. The design remains proposed for the memory append-only exception and candidate propagation scope. Where applicable policy or scope is pending, implementation MUST NOT infer deletion authority or invent policy on the owner's behalf. Existing owner-approved controls and applicable obligations remain distinct; no unprovided obligation is specified here.

### 9.3 Safety, Pre-Action Validation, and Trust Boundaries

Before action: validate schema, owner, policy, permissions, risk, approval, idempotency, target scope, and execution limits. Revalidate authorization before execution and after approval wait. Prompt injection and memory content are untrusted input.

## 10. Implementation Roadmap Proposal

This is a Phase 2 proposal, not implementation authorization. Work may be reordered only with dependency evidence and owner approval.

| Package | Scope/dependencies | Likely areas (verify before edit) | Acceptance evidence | Rollback/safety |
|---|---|---|---|---|
| WP0 Baseline and known-issue diagnosis | First; all later work depends on a reproducible baseline. Reproduce unresolved automatic messaging and reminder-loss risks without assuming symptoms. | Existing proactive/reminder sources and tests; no new path assumed | Fresh test baseline; event/dispatch timing; attempt/state records; exact reproduced symptom or explicit non-reproduction. HYPOTHESIS to test, not conclusion: historical reports describe HTTP 429/5xx/network retry and 60-second lease retry after worker loss as bounded at-least-once; source UNVERIFIED. This may deviate from D-09 for ambiguous outcomes. | No production changes; isolated temp DB/mock transports; preserve user data |
| WP1 Memory/identity foundation | Step 4 design; provenance, versions, validation, migration parity during legacy writes | Existing memory/storage modules; exact new modules not chosen | Owner-scoped relational matrix; referenced-key uniqueness; FK enforcement; evidence/source and relationship integrity; concurrent-write catch-up or controlled quiescence; stable parity/cutover/rollback | Documents remain sole authority before cutover; normalized repository sole authority after; compatibility projection is never second writer/authority |
| WP2 Context assembler/orchestrator | Depends WP1 retrieval contract and policy context | Existing `aiService.js`, memory/history boundaries | Simple path skips expensive stages; context ownership/budget tests; provider mock tests | Preserve current chat API; feature-gated transition |
| WP3 Reasoning/hypothesis/uncertainty | Depends WP2 typed context and trace metadata | Cognitive boundary; names/paths TBD | Schema validation, missing-evidence and uncertainty cases, no direct mutation | Proposals only; no tools/actions |
| WP4 Proactive/delivery/reminder reliability | Depends WP0 diagnosis; reuse accepted outbox | Existing proactive/reminder/outbox services | Scope includes latch design, implementation, verification prerequisite; delivery reliability. | Temporary DB; conservative finite bounds; fail closed if late-arrival safety unknown; no exactly-once claim |
| WP5 Runtime/approval/action | Depends WP2–4 proposals, identity/policy, attempt model; reuses verified WP4 adapter latch | Runtime and integration boundaries; exact paths TBD | Approval reject/expire/resume; permission revalidation; unknown non-idempotent action remains unscheduled under non-lifecycle operational hold | Kill switch, bounded concurrency, no unapproved side effects |
| WP6 Goals/curiosity/decision/learning | Depends context, reasoning, outcome semantics | Conceptual modules in modular monolith | Goal lifecycle, evidence references, outcome-linked learning tests | Candidates only until validated |
| WP7 Reflection/evaluation | Depends trace metadata, decisions/outcomes, privacy policy | Evaluation boundary; exact paths TBD | Regression/evaluator integrity/privacy tests | No self-modification; human review for consequential changes |
| WP8 Integration/regression | Depends completed accepted modules | Existing Node test runner and isolated SQLite patterns | Full required suites plus capability, recovery, security, and regression evidence | Rollback by feature flag/migration checkpoint; no data-destructive rollout |

#### Required sequencing clarification

WP0 baseline diagnosis precedes implementation work. WP1–WP3 may define contracts in dependency order. WP4 designs, implements, and verifies durable adapter latch prerequisite. WP4 acceptance for `accepted` projection and Branch A retry depends on WP4 latch tests; until verified, fail-closed fallback keeps permit `POSSIBLY_EXERCISABLE`, target `unknown`, and Branch A unavailable. WP5 reuses verified WP4 latch for general actions; no WP4-to-WP5 dependency exists. WP6 and WP7 follow listed dependencies. WP8 integrates only accepted work-package outputs. This sequencing is proposal, not implementation authorization.
### Work-package test expectations

- Unit: deterministic validators, state transitions, aggregation, policy decisions.
- Provider adapter: mocked success, rejection, timeout, malformed output; no live credentials in tests.
- SQLite: transaction rollback, composite ownership/FKs, version/snapshot equality, migration idempotency/parity.
- Concurrency: independent connections/processes where claim behavior requires it.
- Runtime: restart, leases, cancellation, approval expiry, shutdown drain.
- Delivery: per-channel partial success, unknown result, no unsafe resend, idempotent projection recovery.
- Reminder: stable occurrence key, durable handoff, recoverable failure.
- Cognitive: retrieval quality, context relevance, uncertainty, behavior regression; establish datasets and expected outcomes before claiming scores.
- Privacy: redaction/access checks as applicable; retention and any deletion propagation only under explicit owner-approved policy for the data class. D-14 is pending; physical sanitization/backup/media erasure remain separate verification/deferred matters.

No test results are asserted by this specification. WP4 acceptance authority is consolidated only in the following checklist; the roadmap row above gives scope, not a separate acceptance test plan.

### WP4 Source Acceptance Evidence Checklist (canonical; future implementation gate)

This is the sole consolidated WP4 acceptance checklist. It is a future evidence plan, not a claim that source inspection or tests ran in Cycle 19. Each requirement must be reported with the following fields: `Requirement | Test method | Evidence (test/assertion/artifact) | Expected result | Actual result | Status (PASS/FAIL/BLOCKED/NOT RUN) | Limitation | Follow-up`.

| Domain | Required acceptance evidence |
|---|---|
| **A. SQLite authorization semantics** | Verify selected `better-sqlite3`/SQLite driver versions and transaction behavior; `BEGIN IMMEDIATE` write serialization; CAS success and zero-row behavior; rollback and failed commit; ambiguous commit recovery under serialized `BEGIN IMMEDIATE`; permit unavailable before positive commit confirmation; `authorization_decided_at` captured after write serialization; deadline/lease guard; cancellation-vs-marker ordering. |
| **B. HTTP/SDK retry audit and actual transport** | Inventory every active HTTP client/SDK, middleware, interceptor and lower-level transport; record versions/defaults and inspect effective behavior. Verify no hidden retry outside global reservation budget. Without verified dedupe, use controlled transport observation/mock server/request-dispatch instrumentation/fault injection to prove actual outbound request submissions are at most one per single adapter invocation. Distinguish pre-handoff failure from potential transmission. Adapter call count alone is insufficient. When enabled under verified dedupe, account each extra submission by durable reservation ID and parent attempt. If actual count cannot be observed, report `UNKNOWN`, never assume one. |
| **C. Retransmission budget/concurrency** | Verify finite maximum and fail-closed invalid/omitted limits; atomic durable reservation with unique ID and parent-attempt/permit/key/payload/generation linkage; concurrent reservation race; distinct counter accounting; crash before/after reservation and restart; ambiguous reservation; cancellation after reservation; exhaustion; bounded jittered backoff and correct `Retry-After` as minimum wait: never shorten valid wait, defer if beyond local cap, do not schedule past deadline. |
| **D. Provider idempotency/late-arrival validity** | Verify operation identity, exact payload, recipient/tenant scope, key retention, concurrent duplicates, late arrivals and worker pause/resume coverage through every possible arrival window. No maximum delay may be assumed without contract. Verify that provider evidence accounts for every possible submission across all paths before non-execution is established. If coverage cannot be proven, no ambiguous retransmission; outcome/target stay `unknown`. |
| **E. Cancellation boundaries** | Test before marker; after marker/before adapter invocation; request in flight; before schedule; scheduled/pre-handoff; handed to transport; physically transmitted; after acceptance. Verify no unsupported stop/retraction claim and no new retransmission after cancellation is observed. |
| **F. Outcome/group normalization** | Test sole unresolved group; accepted + independent unresolved group; same verified group unknown then accepted; trusted conflicting evidence; all groups conclusively non-accepted; strict conjunctive `not_started`; protocol-integrity anomaly handling across adapter, transport, and provider evidence (including partial coverage where some submissions remain unaccounted for); worker termination after marker; immutable attempt results; stale/late evidence and reconciliation. |
| **G. Target/reconciliation mapping** | Test `accepted` covering all submissions; confirmed non-execution covering all submissions + safe retry → external `confirmed_failure`, target `pending`; confirmed failure with no work or uncontained anomaly → `failed`; unresolved group, unaccounted submission under anomaly, or conflicting evidence → external outcome `unknown`; duplicate-safe replay leaves outcome `unknown` absent resolving evidence; cancellation/deadline precedence. |
| **H. Message aggregation** | Test required and optional-only branches, empty-set guard, `accepted + pending`, `accepted + terminal failed`, `accepted + unknown`, all required accepted with optional unknown, retry-in-progress not terminal, deterministic rebuild and crash recovery from normalized targets only. |
| **I. Durable reminder handoff** | Test stable occurrence identity, atomic same-database handoff, duplicate invocation, rollback, crash before/after commit, claim/cancellation CAS, shared Section 8.1 attempt marker/fencing and Section 8.2 retransmission reservation accounting, no reminder-specific retry implementation, aggregate N/A before durable handoff and normalized aggregation after it. |
| **J. Adapter latch prerequisite** | WP4 implements durable tri-state latch with start marker; test marker without armed latch rejected, duplicate initial invocation CAS refused while qualified retransmission follows §8.2, resumed worker after `voided` refused, exactly one adapter entry point, and `accepted`/Branch A projections remain unavailable until latch evidence verified. |

For each domain, actual evidence must be recorded before marking PASS. Provider-specific domains may be BLOCKED until contracts/capabilities are verified. No current test result is implied by this checklist.

### WP4 Enforced Adapter Boundary Acceptance Evidence (canonical; future implementation gate)

OWNER-SELECTED DESIGN CHOICE (2026-11-28, chat decision, owner delegated to reviewer recommendation) — the Enforced Single-Use Adapter Boundary (Option A, selected 2026-11-27) is implemented and verified in WP4 as prerequisite; WP5 reuses it for general actions. The WP4 adapter latch is built and verified; WP5 reuses it. If runtime evidence does not establish the verified boundary, fail-closed fallback applies: `group.permit_exercise_path` MUST remain `POSSIBLY_EXERCISABLE` (target `unknown`; Branch A unavailable; no `accepted` projection based solely on latch).

WP4 acceptance strictly requires automated empirical tests proving:
1. **Marker CAS without Latch Rejected:** Attempting to commit a start-marker CAS without an accompanying armed latch row in the same transaction is strictly rejected.
2. **Duplicate Initial Invocation Refused:** A second initial invocation CAS from `armed` to `invoked` on already `invoked` latch affects zero rows and is refused; qualified transport retransmission follows Section 8.2.
3. **Resumed Worker After Voided Refused:** A paused worker resuming after recovery fencing transitioned latch to `voided` fails CAS to `invoked` and cannot hand off.
4. **Single Unified Entry Point:** Exactly one adapter entry point exists across codebase, with no bypass path capable of initiating outbound network requests.

### 10.1 Phase 1 Completion and Phase 2 Authorization Gate

#### Gate A — Phase 1 Completion

Phase 1 is officially complete only if all of the following conditions are satisfied. This gate does not require Phase 2 authorization:

1. **Owner-accepted Steps 1–5:** Steps 1 through 5 remain owner-accepted with zero unapproved modifications.
2. **Independent review of Step 6:** Final specification has undergone independent review with zero unresolved P1 findings and all P2 items resolved or explicitly owner-deferred by owner decision.
3. **Master context consistency:** Complete internal consistency between this final technical specification and `docs/architecture/LUCY_PROJECT_MASTER_CONTEXT.md`.
4. **Preserved decisions:** All accepted architectural decisions (D-01 through D-11) are fully preserved.
5. **Visible risks and unresolved items:** All technical risks, deferred debt, and open policy decisions are explicitly exposed.
6. **Explicit owner acceptance of Step 6:** Project owner explicitly reviews and approves Step 6.
7. **D-12–D-15 dispositions:** D-12, D-13, and D-15 OWNER ACCEPTED; D-14 OWNER DEFERRED (confirmed 2026-11-30), no deletion/sanitization behavior implemented. WP0 COMPLETED; WP1 COMPLETED — OWNER AUTHORIZED (Alternative B, no denormalized snapshot); WP2–WP6 NOT AUTHORIZED.
8. **Owner decision:** Basis is chat decision; owner explicitly delegated 100% to reviewer recommendations. Guard B5 and memory lifecycle attribute location (`memory_records`) are OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation). Step 6 acceptance is recorded 2026-11-29; Phase 2 authorization is NOT RECORDED.

Phase 1 Step 6 is OWNER ACCEPTED (2026-11-29, chat decision) — verified baseline hashes recorded in the Revision Report. Gate A COMPLETE (2026-11-29). WP0 COMPLETED; WP1 COMPLETED — OWNER AUTHORIZED (2026-11-30; Alternative B, no denormalized snapshot); WP2–WP6 NOT AUTHORIZED; D-14 OWNER DEFERRED.

Phase 1 completion does not require Phase 2 authorization.

#### Gate B — Phase 2 Authorization

After Gate A is complete, Phase 2 still requires separate explicit owner authorization. Phase 1 completion alone never authorizes implementation.

Phase 1 completion does not require Phase 2 authorization.

*Crucial governance distinctions:*
- **`READY FOR INDEPENDENT REVIEW` is NOT equivalent to `OWNER ACCEPTED`.**
- **`OWNER ACCEPTED STEP 6` is NOT automatically equivalent to `AUTHORIZATION TO START PHASE 2`.**
- **Review proposals D-12–D-15:** D-12, D-13, D-15 accepted; D-14 OWNER DEFERRED (confirmed 2026-11-30), no deletion/sanitization implemented. Current status: WP0 and WP1 COMPLETED; WP2–WP6 NOT AUTHORIZED.
- Phase 2 status: **WP0 and WP1 COMPLETED; WP2–WP6 NOT AUTHORIZED.**

## 11. Risk, Security, and Deferred Technical Debt

| Item | Risk | Deferred reason/status | Revisit when |
|---|---|---|---|
| TTS authentication | Public resource use/abuse | Explicitly deferred; not resolved | Before exposing TTS beyond trusted network |
| Osu allowed-root validation | Authenticated arbitrary path access risk | Explicitly deferred; not resolved | Before accepting user-controlled paths in production |
| Distributed rate limiting | Per-process limits do not aggregate | Deferred absent multi-process requirement | Deployment scales beyond one process |
| Durable web notifications | In-memory loss/competing consumers | Deferred | Reliable web delivery is required |
| Validity correction events | Historical factual boundary cannot be corrected append-only | Deferred by Step 4 design | Historical validity correction becomes required |
| FTS5/retrieval strategy | Search quality/SQLite build uncertainty | Deferred pending corpus/query evidence; if D-14 is accepted, deletion propagation must be designed and verified | Keyword retrieval is measurably inadequate |
| Backup/restore | Data recovery risk | Policy not verified | Before normalized memory migration/production reliance |
| D-14 privacy-deletion exception and storage sanitization | Conflict between accepted normal append-only memory and proposed deletion/minimization; lifecycle metadata does not grant authority or prove physical erasure | OWNER DEFERRED (2026-11-28) — does not block Phase 1 completion; blocks privacy-deletion implementation. SQLite sanitization requires build/driver/journal verification; backup lifecycle, cryptographic pruning, media erasure deferred/not established | Before any privacy-deletion implementation or deletion/sanitization behavior in WP1; also before large-scale sensitive episodic storage |
| Provider idempotency/reconciliation | Duplicate or unknown external result | Not guaranteed today | Before stronger delivery claims/retry automation |
| Runtime resource locks | Duplicate cross-operation state changes | Exact mechanism deferred | Before concurrent goals/actions share resources |
| Automatic messaging defect — ROOT CAUSE UNKNOWN | User-visible wrong content/timing/frequency/delivery unknown | Root cause UNKNOWN; not claimed solved | Work Package 0 requires owner symptom/reproduction |
| Adapter latch not yet implemented/verified | Without verified latch, permit remains `POSSIBLY_EXERCISABLE`; `accepted` projection and Branch A retry unavailable | WP4 implementation and verification prerequisite; fail closed until evidence passes | Before WP4 claims `accepted` or retry readiness |
| Historical at-least-once retry behavior; source UNVERIFIED | Historical implementation/R7 reports describe HTTP 429/5xx/network/timeout retry and 60-second lease retry after worker loss; ambiguous automatic retry may deviate from D-09 | WP0 tests hypothesis against source; WP4 replaces ambiguous retry with Branch A/B safety rules | WP0 diagnosis and before WP4 acceptance |

Never claim exactly-once channel or action execution without provider guarantees and verified use.

## 12. Final Traceability Matrix

| Accepted requirement | Target module | Work package | Persistence need | Permission boundary | Acceptance evidence | Current status |
|---|---|---|---|---|---|---|
| SQLite precedence/legacy safety | Memory repository | WP1 | Existing docs, then normalized records | Owner-scoped | Restart/import/idempotency tests | IMPLEMENTED; historical tests |
| Core facts in prompt | Context/AI service | WP2 | Existing core document | Policy outranks facts | Sanitization/cap/prompt tests | IMPLEMENTED; historically tested |
| Provenance/version integrity | Memory repository | WP1 | Versions/sources/evidence | Same-owner composite keys | FK, rollback, stale-write, referenced-key uniqueness, shared-source and relationship endpoint tests | PROPOSED; schema not implemented |
| Simple chat stays lightweight | Context/Cognitive Orchestrator | WP2 | Usually no durable operation | Request identity/policy | Stage-skipping/provider-call tests | PROPOSED |
| Reasoning proposals are non-authoritative | Cognitive Orchestrator/Validator | WP2–3 | Operation/proposal metadata | Backend validates | Invalid/unsafe proposal rejection tests | PROPOSED |
| Approval distinct from roles | Approval Manager | WP5 | Approval lifecycle | Human decision and scope | Reject/expiry/resume tests | PROPOSED; workflow absent in prior audit |
| Decision separated from execution | Decision Engine/Action Executor | WP5 | Decision/action/attempt/outcome refs | Permission/approval before action | Side-effect boundary tests | PROPOSED |
| Durable proactive delivery | Proactive Outbox | WP0/WP4 | Existing SQLite outbox | Owner/target policy | Existing historical suite; fresh baseline required | IMPLEMENTED; historical evidence |
| Message targets and aggregation | Message/Target/Dispatch boundary | WP4 | Logical message/targets/attempts/evidence/effective target states | Per-target policy | Full attempt/group history, normalized-state aggregate matrix, empty-set guard, aggregate-before-handoff N/A | PROPOSED |
| Reminder not lost on failure | Reminder handoff/Outbox | WP0/WP4 | Stable occurrence and handoff | Owner scope/cancellation | Crash-window/handoff tests | OPEN current limitation; target proposed |
| Durable reminder atomic handoff | Reminder/Outbox boundary | WP4 | Occurrence lifecycle/atomic SQLite tx | Owner-scoped | Crash-window, claim/cancel CAS, attempt marker, fencing, restart recovery tests | PROPOSED |
| Deterministic delivery aggregation | Dispatch/Reconciliation boundary | WP4 | Canonical target delivery state and required/optional aggregation | Channel target policy | Strict group precedence, conjunctive `not_started`, reconciliation confirmed-failure/retry→`pending` case, two-branch aggregate matrix, bounded transport safety | PROPOSED |
| Memory R4.4 relational integrity | Memory repository | WP1 | 5 tables, owner-scoped PK/FK, referenced UNIQUE key, deferred FK | Same-owner composite keys | FK activation, referenced-key uniqueness, evidence/source links, endpoint constraints, `IS` equality, migration parity tests | PROPOSED; schema not implemented |
| Privacy deletion/sanitization proposal | Memory/Data boundary | No implementation until owner revisits and accepts D-14 | Candidate logical deletion scope; SQLite artifacts; backup/media policy | D-14 acceptance required before any privacy-deletion or deletion/sanitization behavior in WP1 | Logical object inventory; separately verified SQLite sanitization; backup/restore filtering; no unsupported physical-erasure claim | D-14 OWNER DEFERRED (confirmed 2026-11-30); sanitization/backup/media policy deferred |
| Minimal module communication contracts | Orchestrator/Module boundaries | WP2–WP6 | Proposal envelope + backend decision metadata | Backend authoritative trust boundary | Seven-contract mapping, backend-ID allocation, evidence/owner checks, non-authority tests | PROPOSED |
| Outcome-based learning | Outcome/Learning Managers | WP6 | Expected/actual/evidence refs | No automatic core mutation | Outcome mismatch and candidate validation tests | NOT STARTED |
| Structured cognitive evaluation | Evaluation boundary | WP7 | Minimized trace/evaluation metadata | Owner access/retention | Reproducibility/privacy/regression tests | NOT STARTED |
| Controlled self-improvement | Proposal/evaluation/approval | WP7 | Proposal/test/deployment references | Explicit production approval | Sandbox, approval, rollback tests | NOT STARTED |

## 13. Final Specification Decision Register

### 13.1 Owner-Accepted Architectural Decisions (D-01 through D-11)

| ID | Decision | Origin | Owner status | Implementation readiness | Deferred condition |
|---|---|---|---|---|---|
| D-01 | SQLite remains primary; legacy JSON compatibility remains during migration | Steps 1, 3, 4 | OWNER ACCEPTED | Implement incrementally after Step 6 acceptance | Any storage replacement needs evidence/approval |
| D-02 | Lightweight modular monolith | Step 3 | OWNER ACCEPTED | Ready as architecture constraint | Distribution only with measured need |
| D-03 | LLM proposes; backend owns state/actions | Steps 3, 5 | OWNER ACCEPTED | Ready as safety constraint | None; applies throughout |
| D-04 | Decision Engine separate from Action Executor | Step 3 | OWNER ACCEPTED | Ready | None |
| D-05 | Memory records/versions/sources/evidence/relationships with owner integrity (R4.4) | Step 4 R4.4 | OWNER ACCEPTED design | Requires Step 6/API/migration plans before implementation | Validity correction/FTS/backup deferred |
| D-06 | Simple chat does not require full cognitive operation | Step 5 R6 | OWNER ACCEPTED 2026-11-16 | Ready as routing constraint | Detailed cognitive contracts follow implementation planning |
| D-07 | Approval is separate from role authorization | Steps 3, 5 | OWNER ACCEPTED | Approval workflow not implemented | Define per-action risk policy before WP5 |
| D-08 | Outbox handles channel delivery, not all tasks/goals | Steps 3, 5 | OWNER ACCEPTED | Existing outbox retained | General task lifecycle requires separate design realization |
| D-09 | Unknown external side effects are not automatically retried absent safety | Step 5 R6 | OWNER ACCEPTED | Ready as safety constraint | Provider reconciliation remains limited |
| D-10 | No private chain-of-thought storage by default | Steps 2, 3, 5 | OWNER ACCEPTED | Ready as privacy constraint | Trace field policy before WP7 |
| D-11 | Step 5 R6 owner acceptance | Project owner approval, 2026-11-16 | OWNER ACCEPTED | Phase 2 is still not authorized by this approval | Step 6 remains separate gate |

### 13.2 Review-Generated Proposed Decisions (D-12 through D-15)

*Notice: These items originated as proposals during independent review cycles. Their 2026-11-28 owner dispositions are recorded below; no disposition constitutes Phase 2 implementation authorization.*

| ID | Decision proposal | Origin | Status | Implementation readiness | Deferred condition |
|---|---|---|---|---|---|
| D-12 | Delivery aggregation, effective outcome/replay normalization, transport retry and safe retry proposal | Step 6 Review Cycles 3–13 | OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation) | Ready for WP4 planning after independent review and provider verification | Maintains immutable attempt history; provider capabilities unresolved |
| D-13 | Durable reminder atomic SQLite handoff prior to async dispatch | Step 6 Review Cycles 3–13 | OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation) | Ready for WP0 diagnosis and WP4 planning | Addresses current `reminderService.js` deletion risk |
| D-14 | Proposed authorized privacy-deletion/minimization exception to normal append-only operations, including candidate propagation scope | Step 6 Review Cycles 3–13 | OWNER DEFERRED (confirmed 2026-11-30) — non-blocking for WP0 and core non-deletion schema work | Revisit before any WP1 privacy-deletion/sanitization tasks; physical sanitization/backup scope also requires verification/policy | No deletion exception inferred; retention, backup and physical media policy deferred |
| D-15 | Minimal conceptual module contracts (7 artifacts) governed by strict backend field-authority matrix | Step 6 Review Cycles 3–13 | OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation) | Ready for WP2–WP6 planning | Concrete JSON/TS interfaces deferred to work packages |

### 13.3 Review-Generated Owner Decision Checklist — D-12 through D-15

Dispositions are recorded below. Step 6 acceptance recorded 2026-11-29. Current status: WP0 COMPLETED; WP1 COMPLETED — OWNER AUTHORIZED (Alternative B, no denormalized snapshot); WP2–WP6 NOT AUTHORIZED; D-14 OWNER DEFERRED.

| Decision ID | Proposal/version reference | Owner decision | Actual decision date | Accepted scope | Deferred details | Rationale |
|---|---|---|---|---|---|---|
| D-12 | Cycle 3–13 delivery aggregation, attempt outcome, reconciliation and safe retry proposal | OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation) | 2026-11-28 | As proposed | — | Owner delegated 100% to reviewer recommendations |
| D-13 | Cycle 3–13 durable reminder handoff, attempt-start and fencing proposal | OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation) | 2026-11-28 | As proposed | — | Owner delegated 100% to reviewer recommendations |
| D-14 | Cycle 3–13 privacy deletion/minimization, logical scope, and retention boundary proposal | OWNER DEFERRED (confirmed 2026-11-30) — non-blocking for WP0 and core non-deletion schema work | 2026-11-30 | None until accepted | Revisit before any WP1 privacy-deletion/sanitization tasks | Owner confirmed deferral; no deletion exception accepted |
| D-15 | Cycle 3–13 seven module contracts and field-authority proposal | OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation) | 2026-11-28 | As proposed | — | Owner delegated 100% to reviewer recommendations |

Any rejection requires revising/removing proposal from normative requirements. Any deferral must identify scope and owner-approved rationale, and explicitly classify whether it blocks Step 6/Phase 1 completion. Step 6 cannot be submitted for owner acceptance while a required proposal lacks an explicit disposition.

### 13.4 Review Procedure and Gate Status

- Cycle 19 technical amendments are drafted for independent review. Telegram/Discord provider idempotency/key retention and late-arrival guarantees, downstream status, cancellation, SDK/HTTP retry behavior, selected SQLite sanitization behavior, and backup/media policies remain `UNKNOWN / REQUIRES VERIFICATION` or `DEFERRED`. No maximum late-arrival window is assumed. This process status does not claim implementation, runtime verification, independent-review approval, or owner acceptance.

## 14. Categorized Unresolved Decisions and Conflicts

### 14.1 Target design defined; implementation pending

- **Normalized memory schema & 5-stage migration:** Target design defined in Section 9.1; physical table creation, schema migration, and parity testing are pending Phase 2 Work Package 1 (WP1).
- **Durable reminder atomic handoff & failure recovery:** Target design defined in Section 8.4; implementation and reproduction of current `reminderService.js` deletion risk are pending WP0 and WP4.
- **Deterministic delivery aggregation & reconciliation:** Target design defined in Sections 8.1–8.3.2; implementation of normalized target-state computation and aggregation worker is pending WP4.
- **Minimal module communication contracts & field-authority matrix:** Conceptual contracts and field-authority rules defined in Section 5.3; concrete interfaces and schema validators are pending WP2 through WP6.

### 14.2 Provider-specific details unresolved

- **Provider idempotency, reconciliation, and transport retransmission:** Telegram/Discord duplicate-key semantics, operation lookup, cancellation, and SDK/client automatic retry behavior remain unknown pending provider-contract and WP4 client inspection. No automatic retransmission after ambiguity absent verified deduplication.

### 14.3 Owner policy decisions pending

- **D-14 privacy-deletion exception:** D-14 remains OWNER DEFERRED (confirmed 2026-11-30); its design text remains proposed. This deferral does not block WP0 baseline diagnosis or core non-deletion schema work. Revisit D-14 before any privacy-deletion/sanitization tasks in WP1. Normal append-only R4.4 invariants remain accepted. Logical deletion scope is not owner-approved. Ordinary retention policy approval does not grant authority to mutate historical `memory_versions`. `deletion_requested_at` is request metadata; `deleted_at`/`status='deleted'` describe logical lifecycle only, not authority or physical erasure. SQLite storage sanitization requires build/driver/journal verification; backup retention/restore filtering, cryptographic erasure, and physical-media sanitization are `DEFERRED / NOT ESTABLISHED`.
- **Automatic messaging symptom reproduction:** The exact user-visible symptom, trigger, and root cause of the owner-reported automatic messaging issue remain `UNKNOWN`. Diagnosis and reproduction are assigned to Work Package 0 (WP0) before any code modifications.
- **D-12–D-15 disposition:** D-12, D-13, D-15 OWNER ACCEPTED; D-14 OWNER DEFERRED (confirmed 2026-11-30), no deletion/sanitization implemented. Current status: WP0 and WP1 COMPLETED; WP2–WP6 NOT AUTHORIZED.
- **Optional reverse memory FK:** Technical recommendation is Alternative B (accepted current-version FK plus repository invariant). A reverse `memory_versions` → `memory_records` FK is not explicit in accepted R4.4 and is not required under the recommended invariant. If owner requires it, that schema addition remains `PROPOSED — PENDING OWNER ACCEPTANCE`; otherwise no owner action is needed to retain accepted one-way design.

### 14.4 Governance and baseline boundary

- **Step 5 R6 owner acceptance boundary:** Step 5 R6 was owner-accepted on 2026-11-16; this does not authorize Step 6 or Phase 2.
- **Standalone Step 2–5 documentation files:** Formal standalone Markdown design documents for Steps 2 through 5 were not found in the inspected repository tree; design requirements were provided via owner-accepted session context and are consolidated here.

## 15. Owner Acceptance Matrix

| Work | Exact status |
|---|---|
| Phase 0 — Task 01B | OWNER ACCEPTED |
| Phase 1 — Step 1 | OWNER ACCEPTED |
| Phase 1 — Step 2 R1–R4 | OWNER ACCEPTED |
| Phase 1 — Step 3 | OWNER ACCEPTED |
| Phase 1 — Step 4 R1–R4.4 | OWNER ACCEPTED |
| Phase 1 — Step 5 R6 | OWNER ACCEPTED (2026-11-16) |
| Phase 1 — Step 6 | OWNER ACCEPTED (2026-11-29, chat decision) — verified baseline hashes recorded in the Revision Report |
| Phase 2 — Implementation | WP1 COMPLETED — OWNER AUTHORIZED (2026-11-30); WP2–WP6 NOT AUTHORIZED |
| Gate B | OWNER ACCEPTED (2026-11-30) — WP1 authorization followed WP0 completion |
| Decision D-14 | OWNER DEFERRED (confirmed 2026-11-30 — non-blocking for WP0; required before WP1 deletion/sanitization scope) |

Owner statuses are supplied by project context; no further approval is inferred.

### 15.1 Review finding disposition and historical traceability

#### A. Cycle 14 finding regression status (resolved in Cycle 14; regression-protected)

- **P1-1 (Deadline and retransmission handoff):** Section 8.1–8.2 enforces that one deadline rule distinguishes the initial marker decision from transport retransmission handoff. Scheduled or reserved retransmissions cannot hand off after deadline; post-handoff local stop is not claimed. *Status:* Regression-protected in documentation.
- **P1-2 (Atomic transport retransmission reservation):** Section 8.2 defines a global finite per-parent-attempt transport budget, durable atomic reservations, unique reservation IDs, serialized CAS, stages, conservative crash recovery, and whole-stack retry control. *Status:* Regression-protected in documentation.
- **P1-3 (Invocation permit vs adapter invocation vs transport transmission):** Section 8.1–8.2 establishes that one backend permit authorizes exactly one initial adapter invocation. Additional transport submissions require separate reservations under that invocation and do not create permits or backend attempts. *Status:* Regression-protected in documentation.
- **P2-1 (Retry-After handling):** Section 8.2 and Section 10 mandate that provider-requested `Retry-After` minimum wait is never clipped shorter; waits exceeding local caps defer or abandon; deadline still applies. *Status:* Regression-protected in documentation.
- **P2-2 (Actual transport transmission evidence):** Section 10 WP4 checklist verifies actual outbound transport submissions across the full stack; unobservable count is `UNKNOWN`. *Status:* Regression-protected in documentation.

#### B. Cycle 15 finding disposition (resolved in Cycle 15; refined in Cycle 16)

- **Privacy and deletion authority boundary:** Cycle 15 separated general privacy principles from owner-approved operational retention/deletion policy. Clarified that `deletion_requested_at` is request metadata, `deleted_at`/`status='deleted'` represent logical lifecycle only (not erasure proof or execution authority), and D-14 remains not accepted; OWNER DEFERRED (2026-11-28) — does not block Phase 1 completion; blocks privacy-deletion implementation, including any deletion/sanitization behavior in WP1 until owner accepts D-14. Physical sanitization and backup/media policies remain deferred or unverified. *Status:* Resolved in documentation; refined in Cycle 16 to close implicit bypass loophole.

#### C. Cycle 16 finding disposition (refined in Cycle 17; pending independent review)

- **P1 (`not_started`, active pre-marker claims, authorization-path safety, and target state):** Section 8.1 separated factual external-effect outcome (`not_started` = no invocation permit committed) from authorization-path safety (claim held by active worker, lease expiry, fencing). Pre-marker active claims keep target `pending` without falsely proving authorization paths are closed to replacement workers; takeover requires advancing `claim_generation` and fencing stale tokens. Worker termination after marker never returns to `not_started` (remains `unknown`). *Status:* Addressed in Cycle 16 draft; refined in Cycle 17 to prevent missing markers from overriding external-effect evidence; pending independent review.
- **P2 (General retention approval must not implicitly bypass D-14 or R4.4 append-only):** Sections 9.1.5, 9.2, 8.3.3, and 14 clarify that ordinary retention schedule approval does not authorize mutating canonical historical `memory_versions`. An exception strictly requires explicit owner acceptance of D-14 or a direct amendment to accepted R4.4 invariants. *Status:* Addressed in Cycle 16 draft; pending independent review.
- **P2 (Review traceability and cycle disposition accuracy):** Section 15.1 restructured to separate Cycle 14 regression status, Cycle 15 disposition, and Cycle 16 disposition into distinct subsections with exact finding IDs and scopes. *Status:* Addressed in Cycle 16 draft; updated in Cycle 17 to avoid premature resolution labels.

#### D. Cycle 17 finding disposition (refined in Cycle 18; pending independent review)

- **Finding C17-P1 (Evidence precedence & protocol anomaly framework):** Section 8.1 established that missing marker cannot override contradictory transport/provider evidence; defined protocol-integrity anomaly defaulting to `unknown`. *Status:* Addressed in Cycle 17 draft; refined in Cycle 18 with canonical resolution rules (C18-P1) and proposition-specific evidence model (C18-P2E); pending independent review.
- **Finding C17-P2A (Derived Authorization-Path Safety Predicate):** Section 8.1 formalized the derived predicate separating pre-marker path and committed permit exercise. *Status:* Addressed in Cycle 17 draft; refined in Cycle 18 to clarify never-claimed dispatch semantics (C18-P2A) and separate permit exercise capability from external effects (C18-P2B); pending independent review.
- **Finding C17-P2B (Review traceability status correction):** Corrected premature `RESOLVED` status labels to `ADDRESSED IN DRAFT — PENDING INDEPENDENT REVIEW`. *Status:* Addressed in Cycle 17 draft; preserved in Cycle 18.

#### E. Cycle 18 finding disposition (drafted in Cycle 18; pending independent review)

- **Finding C18-P1 (Canonical resolution semantics for Protocol-Integrity Anomalies):** Section 8.1 strictly separates the immutable historical anomaly fact, derived external-effect resolution, and protocol-integrity investigation disposition. An external outcome resolves only when provider evidence accounts for every possible submission across all paths; resolving the outcome never deletes the historical anomaly fact.
- **Finding C18-P2A (Contradictory semantics for unclaimed dispatch pre-marker path):** Section 8.1 clarifies that Pre-Marker Authorization Path answers whether an existing old claim can commit a marker. For a never-claimed dispatch, the old path is `CLOSED`, which safely permits initial claim creation under normal policy without confusing old-path status with authorization grants.
- **Finding C18-P2B (Separating permit exercise capability from possible provider-side effects):** Section 8.1 defines `Committed Permit Exercise Path` (`NONE`, `POSSIBLY_EXERCISABLE`, `RESOLVED`) strictly as the capability of a worker process to initiate the authorized adapter call. Verified process termination makes permit exercise `RESOLVED` (cannot resume), while external-effect status remains independently `unknown` if the request was in flight. Multi-permit aggregation requires all permits to be evaluated.
- **Finding C18-P2C (Classifying adapter and transport evidence by event observed):** Section 8.1 explicitly extends protocol-integrity anomaly detection to adapter invocations without a marker, and classifies transport errors by observed stage (pre-handoff vs post-handoff).
- **Finding C18-P2D (Recovery sequence after ambiguous marker or fencing transaction):** Section 8.1 formalizes the serialized recovery sequence under `BEGIN IMMEDIATE` write serialization, ensuring durable marker inspection before fencing and requiring confirmed fencing commit before classifying pre-marker path as `CLOSED`.
- **Finding C18-P2E (Proposition-specific evidence evaluation):** Section 8.1 replaces flat ranking with a proposition-specific evidence evaluation model where each evidence item proves only the factual proposition supported by its provenance and contract.
- **Finding C18-P2F (Cycle 18 traceability identifiers & snapshot labeling):** Unique C18 identifiers assigned; Section 4.6 relabeled as historical snapshot with unverified runtime behavior; distinct cycle sections maintained.

#### F. Cycle 19 finding disposition (drafted in Cycle 19; pending independent review)

- **Finding C19-IR-P1-01 (External outcome normalization vs. protocol-integrity disposition):** Section 8.1 Replay-group normalization Step 6(1) and Target Delivery State algorithm Step 4 decouple factual external-effect outcome from integrity disposition. An unresolved integrity anomaly does not force external outcome to `unknown` if all external submissions are conclusively accounted for (e.g. accepted covering all submissions yields `accepted` with anomaly preserved in audit). An unaccounted submission forces external outcome `unknown`. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-IR-P1-02 (Strict not_started definition):** Section 8.1 Definitions, Step 5(e), and Step 6(5) strictly require that no relevant backend invocation permit was ever successfully committed for any operation of this target, complete and reliable durable protocol history exists across all execution paths, and NO adapter invocation, transport handoff, actual transmission, network activity, or provider evidence occurred. A committed marker followed by process termination or a permit becoming `RESOLVED` does not establish `not_started`. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-IR-P1-03 (Master Context Branch B idempotent replay exception):** `LUCY_PROJECT_MASTER_CONTEXT.md` Sections 10 and 11 aligned with Final Specification Section 8.1 Canonical Re-Authorization Guard, explicitly detailing Branch A (proven non-execution) and Branch B (verified idempotent replay for exact same logical operation and provider key), preserving that in Branch B old permits remain factually `POSSIBLY_EXERCISABLE` and external outcome remains `unknown`. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-IR-P1-04 (Strengthened operational containment standard):** Section 8.1 Definitions strengthens containment criteria: root cause must be identified AND an effective mitigation implemented/verified, OR the affected execution path must be reliably isolated/fenced with objective proof; every old claim and permit holder must be accounted for (status, generation, invocation capability); Branch B containment requires all possible requests from holder to map to the same logical operation; backend owns disposition under explicit owner policy, failing closed if absent or ambiguous. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-IR-P2-01 (Pre-Marker UNCERTAIN recovery hold, deadline, and cancellation precedence):** Section 8.1 algorithm Step 6 & 8, pseudocode, decision tables, and Point 8 detail Cases A, B, and C. While a confirmed marker-absent pre-marker path is `UNCERTAIN`, target remains `pending` in recovery hold even after deadline expires (authorizing NO new work); once fencing confirms path `CLOSED`, target transitions to `failed` (`delivery_deadline_expired`) or `cancelled` without extending deadline. Ambiguous marker commit is never treated as marker-absent recovery. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-IR-P2-02 (Authoritative reference pseudocode equivalence):** Section 8.1 retains exactly one clean, authoritative reference pseudocode block 1-to-1 equivalent to the 11-step normative algorithm, covering all states, helper predicates, recovery holds, and precedence rules. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-IR-P2-03 (Normative scope within proposed blueprint):** Added Section 1.3 explicitly distinguishing internal normative consistency of the proposed blueprint from owner acceptance of D-12–D-15 and Phase 2 implementation authorization. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-FR-P1-01 (Branch B replay authorization must be operation-group-scoped):** Section 8.1 Definitions, Pseudocode, and state tables explicitly scope Replay Overlap Safety and Replay Authorization to `operation_group_id`. Authorization for one group never grants authority for another. Group A accepted / Group B unknown scenario explicitly represented. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-FR-P1-02 (Branch A must enforce every safe retry requirement):** Section 8.1 `branch_a_retry_authorized` expanded to 17 individually numbered guards with three distinct budgets (provider-attempt, transport retransmission, operational recovery). Guard 17 covers unresolved groups/anomalies blocking retry. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-FR-P2-01 (Recovery hold, cancellation, deadline, and pseudocode equivalence):** Section 8.1 Algorithm Step 6 and Pseudocode Condition 3 enforce recovery hold without eligibility prerequisite; hold precedes cancellation and deadline; once `CLOSED`, re-evaluate per canonical precedence. 11-step equivalence mapping verified. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-FR-P2-02 (Strict `not_started` must be evaluated at target level):** Section 8.1 Definitions restructured `not_started` into Layer 1 (operation-group normalization) and Layer 2 (target-level, all nine conditions across all groups). One group's absence of activity does not establish target `not_started`. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-FR-P2-03 (Correct test matrix execution status):** Revision Report Section E relabeled all consistency statuses; Section E.2 added Logical Walkthrough Matrix (historical C19-R5 total: 50; current delivery total: 54) labeled `AUTHORING-AGENT LOGICAL WALKTHROUGH — NOT EXECUTED — PENDING INDEPENDENT REVIEW`. No runtime execution claimed. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-FR-P2-04 (Document integrity report consistency):** Revision Report Section H cleaned: duplicate subsections removed, hashes recomputed, paths consistent, Git state accurately described, Revision Report SHA-256 reported externally. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.

#### G. Cycle 19 Round 3 finding disposition (drafted in Cycle 19 R3; pending independent review)

- **Finding C19-R3-P1-01 (Branch B ambiguous outcomes without requiring failure response):** Section 8.1 replaced `failure_category_is_retryable` in Branch B with `provider_policy_allows_duplicate_safe_replay(target, group)`, which allows replay when absence of a response (e.g. timeout, network drop) leaves outcome `unknown`, provided provider deduplication contract covers all overlap windows, while continuing to block uncorrected permanent rejection. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R3-P1-02 (Separating prior-generation fencing from current-claim authorization):** Section 8.1 separated `prior_generation_pre_marker_path` (`CLOSED`, `UNCERTAIN`) from `current_claim_pre_marker_path` (`NOT_APPLICABLE`, `OPEN`, `CLOSED`, `UNCERTAIN`). Branch A and Branch B require prior generation fencing to be `CLOSED`, while allowing an active current worker G to legitimately hold an `OPEN` pre-marker path before marker commit. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R3-P2-01 (Dedicated Branch B group-scoped conflict predicate):** Section 8.1 defined `branch_b_evidence_and_policy_allows_group_replay(target, group)` to evaluate evidence consistency, unresolved status, and absence of target-level blocking rules for that specific group, without incorrectly blocking on the fact that the group itself is unresolved. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R3-P2-02 (Scenario 41 title & permit semantics):** Revision Report Section E.2 Scenario 41 added as the authoritative protocol anomaly scenario titled "No permit committed, but transport handoff observed (Protocol Anomaly)" with permit state `NONE`, eliminating the contradiction of claiming a permit committed without a marker. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R3-P2-03 (Deterministic no-current-claim state):** Section 8.1 formally defined `current_claim = NONE` for queued, retry_wait, or never-claimed dispatches, preventing null dereferencing and ensuring recovery hold evaluates prior-generation uncertainty when no current claim exists. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R3-P2-04 (Deterministic budget ownership and candidate references):** Section 8.1 explicitly modeled budget ownership: provider-attempt budget owned by operation group, transport retransmission budget owned by parent backend attempt, and operational recovery budget owned by dispatch. Clarified that backend-attempt authorization checks configured transport policy capacity, while transport reservation counters are enforced per parent attempt during retransmissions. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R3-P2-05 (Revision report structure cleanup):** Revision Report cleaned to remove orphaned definition fragment after Finding 16; restored clean sequential Section B structure and cross-section mapping. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R3-P2-06 (Permit exercise resolution proof standard):** Section 8.1 defined that a committed permit becomes `RESOLVED` strictly upon verified process termination, an enforced single-use adapter boundary, or verified exit before adapter invocation. Provider response, lease expiry, or SQLite fencing alone does not establish `RESOLVED`. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.

#### H. Cycle 19 Round 4 finding disposition (drafted in Cycle 19 R4; pending independent review)

- **Finding C19-R4-P1-01 (Normative Step 4 vs pseudocode equivalence & fail-closed permit rule):** Section 8.1 Step 4 and pseudocode Condition 1 synchronized with explicit fail-closed rule: a target MUST NOT become terminal `failed`, `cancelled`, or `not_deliverable` while any committed permit for a relevant group remains `POSSIBLY_EXERCISABLE` (unless trusted provider deduplication covers all possible late invocations). Scenario 26 re-derived: HTTP 500 is unknown external effect under Section 8.1 taxonomy, permit remains `POSSIBLY_EXERCISABLE`, target outcome is `unknown` (fails closed, not `failed`). *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R4-P1-02 (Permit RESOLVED proof standard & single-use adapter boundary definition):** Corrected invocation permit decision table row "Provider acceptance validated" (resolves external effect, not permit exercise). Added normative subsection defining Enforced Single-Use Adapter Boundary (`OWNER-SELECTED DESIGN CHOICE (Option A, 2026-11-27; WP4 prerequisite, 2026-11-28, chat decision) — implementation verification required in WP4`). Explicitly stated that without proof (a) or (b), Branch A retry is unavailable and target stays fail-closed. Every table and walkthrough row showing `RESOLVED` specifies proof (a), (b), or (c). *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R4-P2-01 (Branch B provider-policy scope alignment):** Restricted `provider_policy_allows_duplicate_safe_replay` to genuinely unresolved external effect cases (no response/timeout, untrusted response, ambiguous 5xx). Confirmed transient failures (429/503) and corrected rejections moved to Branch A. Re-derived Scenarios 12–14 to match pseudocode. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R4-P2-02 (Walkthrough matrix protocol anomalies & Scenario 3 correction):** Added 5 dedicated protocol anomaly scenarios (Scenarios 41–45) covering uncommitted permits with transport handoff, adapter invocation without marker, provider acceptance under anomaly, and contained vs uncontained non-execution. Renumbered walkthrough matrix to 53 scenarios total after C19-R6 additions. Corrected Scenario 3 (DENIED while backoff timer active; target pending only as projection). *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R4-P2-03 (Pre-marker path naming and generational scoping):** Replaced all unscoped `pre_marker_path` with `prior_generation_pre_marker_path` and `current_claim_pre_marker_path`. Removed unreachable `OPEN` state from prior generation. Aligned Protocol Case A and B with Step 6(a) and 6(b). Split Report Table D.3 into D.3a and D.3b. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R4-P2-04 (Residual budget aliases & Branch A guard 17):** Replaced residual budget aliases in budget table and report with exact owner references. Defined `branch_a_evidence_and_policy_allows_group_retry(target, group)`. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R4-P2-05 (Branch B concurrency ambiguity resolution):** Added Guard B5 `group.no_active_attempt_in_flight == true` (OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation)) prohibiting concurrent in-flight replay while an earlier attempt of the same group is actively progressing under an unexpired lease. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R4-P3 (Cleanup & cross-document consistency):** Mapped 8 dispatch retry-wait preconditions to 17 Branch A guards; formalized target re-derivation from uncontained anomaly `failed` to `pending` upon containment; updated Section 18 document index to include Step 6 reports, audit report, and `docs/README.md`. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.

#### I. Cycle 19 Round 5 finding disposition (drafted in Cycle 19 R5; pending independent review)

- **Finding C19-R5-P1-01 (Enforced single-use adapter boundary Option A owner decision & delivery model):** Recorded owner selection of Option A (2026-11-27, chat decision): durable tri-state adapter latch in SQLite (`armed -> invoked` or `armed -> voided`) committed with start marker is the mechanism establishing permit `RESOLVED` via proof (b). Updated invocation permit decision table row "Provider acceptance validated" to show permit `RESOLVED` via proof (b) (`invoked`), making target `accepted` reachable on normal delivery. Defined tri-state latch transitions, atomic CAS handoff, recovery voiding CAS, impact statement, and explicit WP4 automated verification criteria. Until WP4 verifies in production code, fail-closed fallback applies (permit `POSSIBLY_EXERCISABLE` -> target `unknown`; Branch A unavailable). Added walkthrough scenarios 46–50. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R5-P2-01 (Pseudocode Condition 1 late-invocation dedupe helper alignment):** Defined `late_invocation_covered_by_verified_dedupe(target)` helper in Section 8.1; updated pseudocode Condition 1 and Equivalence Mapping table to textually match Step 4 fail-closed rule (`effective_external_outcome == unknown OR (any committed relevant permit is POSSIBLY_EXERCISABLE AND NOT late_invocation_covered_by_verified_dedupe(target))`). *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **Finding C19-R5-P3 (Algorithm structure and documentation consistency cleanup):** Moved bullet "Target Re-derivation After Anomaly Containment" to a note directly after Step 11, preserving 1–11 contiguous numbering. Historical C19-R5 walkthrough total was 50; C19-R7 current delivery total is 54. Aligned Master Context §10 to concise summary pointing to Section 8.1. Added historical banners across all 9 historical documents. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.

#### J. C19-R6/R7 dispositions (authoring-agent draft; pending independent review)

Reviewer-supplied text: Independent review (reviewer: Claude, not the authoring agent), 2026-11-28: CONDITIONAL PASS — no P1 or P2 open in the reviewed scope. Reviewed: Specification §1–§18 normative sections (§15.1 G–I by search only), Revision Report, docs/README.md, audit report. Historical reports (Cycle 17–18, R7–R14) were checked by search only. Source code was not verified. This is not owner acceptance of Step 6 and not Phase 2 authorization.

- **C19-R6 dispositions:** WP sequencing, transport retransmission semantics, reconciliation-table permit preconditions, and scenario additions recorded in Cycle 19 report. Scenario total remains 54. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.
- **C19-R7 dispositions:** Latch ownership and reuse, proof preconditions, deferred-FK rollback handling, memory lifecycle location, historical at-least-once limitation, scenarios 51–54, and documentation consistency updates recorded. *Status:* ADDRESSED IN CYCLE 19 DRAFT — PENDING INDEPENDENT REVIEW.

#### K. Post-acceptance clarifications (2026-11-30; reviewer-supplied wording; no rule added or removed; owner awareness requested)

- Guard B5 wording: `group.no_active_attempt_in_flight` now states explicitly that NO attempt of the group is active (`NOT EXISTS`), matching the owner-accepted intent recorded in section I and section 8.1. No rule was added or removed.
- Helper definitions added for `no_anomaly_exists`, `all_anomalies_contained_under_owner_policy` and `original_disposition`, which section 8.1 already used. Their meaning follows existing text (Protocol-Integrity Disposition values and the eligibility filter outcome).
- The finding-disposition labels in sections C through J record authoring-time review status. Step 6 acceptance is recorded in sections 3 and 16.

## 16. Current Project Status and Next Authorized Task

**Phase 2 Closure (2026-12-02):** Phase 2 is **COMPLETED (`WP0–WP8 COMPLETED`)**. WP0–WP8 are implemented and verified (`npm test` 175/175 backend tests passed; frontend `lint` and `build` passed). `D-14` remains **OWNER DEFERRED** (no deletion, sanitization, or retention purge behavior implemented). Feature-flag rollback controls (`CONTEXT_ASSEMBLER_ENABLED`, `REASONING_ENABLED`, `RUNTIME_KILL_SWITCH`, `MEMORY_NORMALIZED_CUTOVER`) are centralized in `backend/src/config/env.js`.

**Post-Phase 2 Backlog:**
1. **D-14 Disposition & SQLite Sanitization:** Owner disposition and physical SQLite page/WAL scrubbing, backup retention, and restore filtering.
2. **Deferred Security & Validation Hardening:** TTS authentication review and Osu allowed-root path validation.
3. **Operational & Channel Hardening:** Durable web notification delivery, backup/restore policy, and provider-specific Telegram/Discord idempotency & cancellation verification.
4. **Optional Frontend UI Panels:** Dedicated UI views for `/api/runtime`, `/api/cognitive`, and `/api/evaluation`.

**Historical baseline note (2026-11-30):** Step 5 R6 and Phase 1 Step 6 were OWNER ACCEPTED (2026-11-29). D-12, D-13, and D-15 are OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation). Historical R14E test evidence (96 pass, 0 fail, `NODE_EXIT_CODE=0`) has been superseded by Phase 2 WP0–WP8 verification (`175/175` backend tests).

## 17. Future AI Session Handoff

When starting a new AI session for Lucy Personal AI:

1. Read `docs/architecture/LUCY_PROJECT_MASTER_CONTEXT.md` first.
2. Read the detailed design references in Section 18.
3. Inspect current Git status before modifications.
4. Verify source behavior instead of assuming reports remain current.
5. Respect owner-accepted decisions and distinguish them from proposals.
6. Do not repeat completed work unnecessarily.
7. Do not start a later phase without explicit owner authorization.
8. Keep design separate from implementation.
9. Never reset, clean, or discard user changes without authorization.
10. Report uncertainty instead of fabricating context.

## 18. Detailed Design Document Index

Index authority: reports below were inspected during this task. “Historical” means useful evidence, not current behavior or owner acceptance. No standalone Step 2–5 design files were found under inspected `docs/`.

### Phase 0 — Task 01B

| Work | Document title | Exact path | Revision | Authority status |
|---|---|---|---|---|
| 01B-3A | Lucy Proactive Reliability Audit & Design | `docs/lucy-development/PROACTIVE_RELIABILITY_AUDIT.md` | Revision unstated | Supporting design; owner acceptance is separately supplied |
| 01B-3B | Proactive Reliability Implementation (Task 01B-3B) | `docs/lucy-development/PROACTIVE_RELIABILITY_IMPLEMENTATION.md` | Implementation report | Historical implementation evidence; source is current implementation authority |
| 01B-3B | Proactive Reliability — R7 Final Hardening Report | `docs/lucy-development/PROACTIVE_RELIABILITY_R7_FINAL.md` | R7 | Historical implementation/test report |
| 01B-3B | Proactive Reliability — R9 Concurrency & Shutdown Verification | `docs/lucy-development/PROACTIVE_RELIABILITY_R9_VERIFICATION.md` | R9 | Historical audit; earlier limits superseded by R10 where covered |
| 01B-3B | Proactive Reliability — R10 Final Concurrency & Shutdown Verification | `docs/lucy-development/PROACTIVE_RELIABILITY_R10_VERIFICATION.md` | R10 | Historical test evidence for forked OS-process tests; not rerun here |
| 01B-3B | Proactive Reliability — R11 HTTP Graceful Shutdown Final Report | `docs/lucy-development/PROACTIVE_RELIABILITY_R11_FINAL.md` | R11 | Historical shutdown-order report; R12/R13 clarify handler Promise limitation |
| 01B-3B | Proactive Reliability — R12 Shutdown Timeout Audit | `docs/lucy-development/PROACTIVE_RELIABILITY_R12_VERIFICATION.md` | R12 | Historical socket/handler lifecycle audit |
| 01B-3B | Proactive Reliability — R13 Final Report | `docs/lucy-development/PROACTIVE_RELIABILITY_R13_FINAL.md` | R13 | Historical; later R14 amendments correct issues |
| 01B-3B | Proactive Reliability — R14 Read-Only Verification | `docs/lucy-development/PROACTIVE_RELIABILITY_R14_VERIFICATION.md` | R14 | Historical 91-test report; superseded for final post-fix status by R14A–R14E context |
| 01B-1/2 | Standalone detailed final reports | — | — | No separate authoritative file found under inspected `docs/`; milestone counts remain historical claims |

### Phase 1 — Step 1

| Step | Document title | Exact path | Revision | Authority status |
|---|---|---|---|---|
| Step 1 | Lucy Existing Architecture Audit | `docs/lucy-development/LUCY_EXISTING_ARCHITECTURE.md` | Revision unstated | Inspected static audit; owner accepted per supplied status; current source may differ |

### Phase 1 — Step 2

| Step | Document title | Exact path | Revision | Authority status |
|---|---|---|---|---|
| Step 2 R1–R4 | Standalone gap-analysis documents | — | R1–R4 conversation amendments | No separate authoritative file found under inspected `docs/`; owner acceptance supplied in project context |

### Phase 1 — Step 3

| Step | Document title | Exact path | Revision | Authority status |
|---|---|---|---|---|
| Step 3 | Standalone target architecture document | — | Conversation design | No separate authoritative file found under inspected `docs/`; owner acceptance supplied in project context |

### Phase 1 — Step 4

| Step | Document title | Exact path | Revision | Authority status |
|---|---|---|---|---|
| Step 4 R1–R4.4 | Standalone memory/database design document | — | R4.4 final reviewed reference per supplied context | No separate authoritative file found under inspected `docs/`; owner acceptance supplied in project context |

### Phase 1 — Step 5

| Step | Document title | Exact path | Revision | Authority status |
|---|---|---|---|---|
| Step 5 R1–R6 | Standalone cognitive pipeline/runtime design document | — | R6 latest per supplied context | No separate authoritative file found under inspected `docs/`; independently reviewed and owner accepted 2026-11-16 per supplied status |

### Phase 1 — Step 6 & Project Governance Records

| Step / Scope | Document title | Exact path | Revision | Authority status |
|---|---|---|---|---|
| Step 6 Blueprint | Lucy Personal AI — Phase 1 / Step 6: Final Technical Specification | `docs/architecture/LUCY_FINAL_SPECIFICATION.md` | Cycle 19 | Primary normative blueprint; OWNER ACCEPTED (2026-11-29, chat decision) |
| Step 6 Context | Lucy Personal AI — Master Project Context | `docs/architecture/LUCY_PROJECT_MASTER_CONTEXT.md` | Cycle 19 | Authoritative durable handoff summary; references Final Specification for normative rules |
| Step 6 Review (C17) | Lucy Personal AI — Step 6 Cycle 17 Revision Report | `docs/architecture/LUCY_STEP6_CYCLE17_REVISION_REPORT.md` | Cycle 17 | Historical review and remediation report; retained for traceability |
| Step 6 Review (C18) | Lucy Personal AI — Step 6 Cycle 18 Revision Report | `docs/architecture/LUCY_STEP6_CYCLE18_REVISION_REPORT.md` | Cycle 18 | Historical review and remediation report; retained for traceability |
| Step 6 Review (C19) | Lucy Personal AI — Step 6 Cycle 19 Revision Report | `docs/architecture/LUCY_STEP6_CYCLE19_REVISION_REPORT.md` | Cycle 19 | Active authoring-agent report; 54-scenario delivery walkthrough; Step 6 OWNER ACCEPTED (2026-11-29, chat decision) |
| Project Index | Lucy Personal AI — Documentation Directory Index & Navigation Guide | `docs/README.md` | Initial | Supporting navigation index and authority hierarchy guide |
| Documentation Audit | Lucy Personal AI — Comprehensive Documentation Audit & Cleanup Report | `docs/DOCUMENTATION_AUDIT_AND_CLEANUP_REPORT.md` | Initial | Supporting repository-wide audit, command verification, and inventory record |

No filename containing “FINAL” establishes authority by itself. Later amendments supersede earlier decisions only where they explicitly change them.
