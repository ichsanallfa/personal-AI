# Lucy Personal AI — Documentation Directory Index & Navigation Guide

**Document Purpose:** Primary navigation index, reading order, and authority classification for all files in the `docs/` tree.

---

## 1. Authority Hierarchy (Normative Reference: `LUCY_FINAL_SPECIFICATION.md` §1.1)

When interpreting requirements, architecture, or behavior, conflicts are resolved in strict order of authority:

1. **Explicit owner decisions and approvals** (highest authority).
2. **Latest accepted design and amendments** within their stated scope.
3. **Earlier accepted design** where a later amendment does not replace it.
4. **Current repository source code** for actual implementation behavior.
5. **Current test runs and test output** for tested behavior only.
6. **Historical reports and context** for historical claims and review traceability.
7. **Agent inference is not authority.**

A document being named `FINAL` does not automatically make it authoritative. Historical documents remain historical records and do not override newer canonical specifications.

---

## 2. "Read This First" Recommended Navigation Order

For new developers or AI agents joining the project, read documents in this exact order:

1. **[docs/README.md](README.md)** (this file): Directory map and authority rules.
2. **[LUCY_PROJECT_MASTER_CONTEXT.md](architecture/LUCY_PROJECT_MASTER_CONTEXT.md)**: Concise project context, governance status, and durable session handoff.
3. **[LUCY_FINAL_SPECIFICATION.md](architecture/LUCY_FINAL_SPECIFICATION.md)**: Authoritative proposed technical blueprint for Phase 1 Step 6 (normative reference).
4. **[LUCY_STEP6_CYCLE19_REVISION_REPORT.md](architecture/LUCY_STEP6_CYCLE19_REVISION_REPORT.md)**: Active review report detailing findings, root causes, and verification for Cycle 19.
5. **[DOCUMENTATION_AUDIT_AND_CLEANUP_REPORT.md](DOCUMENTATION_AUDIT_AND_CLEANUP_REPORT.md)**: Comprehensive repository-wide documentation audit and inventory.
6. **Supporting and Historical Documents** (as needed for historical context on Phase 0 and Step 1).

---

## 3. Complete Documentation Directory Inventory

### A. Active Canonical Documents (Current Proposed Blueprint & Handoff)

| Document | Relative Path | Purpose & Authority |
|---|---|---|
| **Final Specification** | [LUCY_FINAL_SPECIFICATION.md](architecture/LUCY_FINAL_SPECIFICATION.md) | **ACTIVE CANONICAL.** Sole normative technical blueprint for Phase 1 Step 6 proposed delivery model, cognitive runtime, and recovery protocols. |
| **Master Project Context** | [LUCY_PROJECT_MASTER_CONTEXT.md](architecture/LUCY_PROJECT_MASTER_CONTEXT.md) | **ACTIVE CANONICAL.** Concise durable handoff summary for AI sessions; references the Final Specification for normative logic. |

### B. Active Supporting Documents (Current Audits & Baseline Designs)

| Document | Relative Path | Purpose & Authority |
|---|---|---|
| **Documentation Index** | [docs/README.md](README.md) | **ACTIVE SUPPORTING.** Navigation guide and directory authority map. |
| **Documentation Audit Report** | [DOCUMENTATION_AUDIT_AND_CLEANUP_REPORT.md](DOCUMENTATION_AUDIT_AND_CLEANUP_REPORT.md) | **ACTIVE SUPPORTING.** Authoritative repository-wide documentation audit and inventory record. |
| **Existing Architecture Audit** | [LUCY_EXISTING_ARCHITECTURE.md](lucy-development/LUCY_EXISTING_ARCHITECTURE.md) | **BASELINE SNAPSHOT — HISTORICAL SUPPORTING.** Static audit of pre-Step 1 baseline; startup-seeding data-loss and core-facts-missing-from-prompt findings were remediated in Task 01B-1/01B-2 per owner-accepted status; current source governs. |
| **Proactive Reliability Audit & Design** | [PROACTIVE_RELIABILITY_AUDIT.md](lucy-development/PROACTIVE_RELIABILITY_AUDIT.md) | **ACTIVE SUPPORTING.** Task 01B-3A durable outbox architecture design; owner-accepted baseline. |
| **Proactive Reliability Implementation** | [PROACTIVE_RELIABILITY_IMPLEMENTATION.md](lucy-development/PROACTIVE_RELIABILITY_IMPLEMENTATION.md) | **ACTIVE SUPPORTING.** Task 01B-3B implementation overview; source code governs actual behavior. |

### C. Active Review & Remediation Records

| Document | Relative Path | Purpose & Authority |
|---|---|---|
| **Cycle 19 Revision Report** | [LUCY_STEP6_CYCLE19_REVISION_REPORT.md](architecture/LUCY_STEP6_CYCLE19_REVISION_REPORT.md) | **ACTIVE SUPPORTING / GOVERNANCE RECORD.** Authoring-agent record of Cycle 19 findings/remediations and 54-scenario delivery walkthrough; Step 6 OWNER ACCEPTED (2026-11-29, chat decision). |

### D. Historical Review & Verification Records (Retained for Traceability)

| Document | Relative Path | Purpose & Status |
|---|---|---|
| **Cycle 17 Revision Report** | [LUCY_STEP6_CYCLE17_REVISION_REPORT.md](architecture/LUCY_STEP6_CYCLE17_REVISION_REPORT.md) | **HISTORICAL RECORD.** Cycle 17 review remediations; retained for audit traceability. |
| **Cycle 18 Revision Report** | [LUCY_STEP6_CYCLE18_REVISION_REPORT.md](architecture/LUCY_STEP6_CYCLE18_REVISION_REPORT.md) | **HISTORICAL RECORD.** Cycle 18 review remediations and serialized recovery sequence. |
| **Task 01B-3B R7 Final Report** | [PROACTIVE_RELIABILITY_R7_FINAL.md](lucy-development/PROACTIVE_RELIABILITY_R7_FINAL.md) | **HISTORICAL RECORD.** R7 hardening report covering SQLite migration catch-all fix. |
| **Task 01B-3B R9 Verification** | [PROACTIVE_RELIABILITY_R9_VERIFICATION.md](lucy-development/PROACTIVE_RELIABILITY_R9_VERIFICATION.md) | **HISTORICAL RECORD.** R9 concurrency and shutdown audit; superseded by R10 for OS-process tests. |
| **Task 01B-3B R10 Verification** | [PROACTIVE_RELIABILITY_R10_VERIFICATION.md](lucy-development/PROACTIVE_RELIABILITY_R10_VERIFICATION.md) | **HISTORICAL RECORD.** R10 physical SQLite and forked child process concurrency verification. |
| **Task 01B-3B R11 Final Report** | [PROACTIVE_RELIABILITY_R11_FINAL.md](lucy-development/PROACTIVE_RELIABILITY_R11_FINAL.md) | **HISTORICAL RECORD.** R11 HTTP graceful shutdown order; clarified by R12 and R13. |
| **Task 01B-3B R12 Verification** | [PROACTIVE_RELIABILITY_R12_VERIFICATION.md](lucy-development/PROACTIVE_RELIABILITY_R12_VERIFICATION.md) | **HISTORICAL RECORD.** R12 shutdown timeout audit revealing un-awaited Express handler Promises. |
| **Task 01B-3B R13 Final Report** | [PROACTIVE_RELIABILITY_R13_FINAL.md](lucy-development/PROACTIVE_RELIABILITY_R13_FINAL.md) | **HISTORICAL RECORD.** R13 HTTP handler tracking middleware; superseded by R14 verification. |
| **Task 01B-3B R14 Verification** | [PROACTIVE_RELIABILITY_R14_VERIFICATION.md](lucy-development/PROACTIVE_RELIABILITY_R14_VERIFICATION.md) | **HISTORICAL RECORD.** R14 static verification of 91 tests; no standalone R14A–R14E files exist under docs/. The 96-test claim is traceable only to project context and UNVERIFIED from docs/. |

---

## 4. Owner Decisions and Current Gates (updated 2026-11-30)

Owner delegated 100% to reviewer recommendations in chat. Guard B5, memory lifecycle attribute location (`memory_records`), D-12, D-13, and D-15 are OWNER ACCEPTED (2026-11-28, chat decision, delegated to reviewer recommendation). D-14 remains OWNER DEFERRED (confirmed 2026-11-30) — non-blocking for WP0 baseline diagnosis and core non-deletion schema work; required before any WP1 privacy-deletion or sanitization tasks.

Phase 1 Step 6 is OWNER ACCEPTED (2026-11-29, chat decision) — verified baseline hashes recorded in the Revision Report. Gate A COMPLETE (2026-11-29). Gate B: OWNER ACCEPTED (2026-11-30) — Phase 2 authorized strictly for WP0 (Baseline & Diagnosis). Do not begin WP1+ implementation until WP0 findings are reviewed and signed off.

Adapter latch is built and verified in WP4; WP5 reuses it. This design decision does not expand current authorization beyond WP0.
## 5. Notable Historical & Structural Notes

1. **Absence of Standalone Step 2–5 Design Files:** Standalone Markdown design documents for Phase 1 Steps 2 through 5 were not created in the repository tree. Those owner-accepted designs were established via conversation context and are consolidated in `LUCY_FINAL_SPECIFICATION.md` Sections 7 through 10 and `LUCY_PROJECT_MASTER_CONTEXT.md` Sections 6 through 10 (see `LUCY_FINAL_SPECIFICATION.md` §18).
2. **Absence of Report R8 in Task 01B-3B Series:** Report R8 is absent from the numbered series (`PROACTIVE_RELIABILITY_R7_FINAL.md` is followed directly by `PROACTIVE_RELIABILITY_R9_VERIFICATION.md`). Its reason and whether it was a conversation review milestone are UNVERIFIED from docs/.
3. **No-Deletion Governance Invariant:** All historical reports are strictly retained to preserve empirical test evidence, regression protection, and decision traceability.
