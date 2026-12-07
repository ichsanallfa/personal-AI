import { randomUUID } from "crypto";
import { buildLucyPersonaPriorityBlock } from "../../config/constants.js";

const DEFAULT_BUDGET = Object.freeze({ memories: 2400, history: 3000, turns: 6 });
const SIMPLE_MESSAGE = /^(?:p|pp|oi|woi|test|hi|hello|hey|halo|hai|pagi|siang|sore|malam|assalamualaikum|apa kabar|makasih|terima kasih|thanks|oke|ok|sip)[.!?\s]*$/i;

export function isSimpleChatMessage(message) {
  return typeof message === "string" && message.trim().length <= 40 && SIMPLE_MESSAGE.test(message.trim());
}

export class ContextAssembler {
  constructor({ memory = null, budget = {} } = {}) {
    this.memory = memory;
    this.budget = { ...DEFAULT_BUDGET, ...budget };
  }

  assemble({ ownerId, message, chatHistory = [], systemPrompt, memories = [], coreMemory = null, personaSpec = null, metadata = {} }) {
    if (typeof ownerId !== "string" || !ownerId) throw new TypeError("ownerId is required");
    const priority1Persona = typeof personaSpec === "string" && personaSpec.trim()
      ? personaSpec
      : buildLucyPersonaPriorityBlock(coreMemory);
    const ownedMemories = this.memory
      ? this.memory.getUserMemory(ownerId).items
      : memories.filter((item) => item.ownerId === undefined || item.ownerId === ownerId);
    let remainingMemory = this.budget.memories;
    const selectedMemories = [];
    for (const item of ownedMemories) {
      const text = `${item.category || "info"}: ${item.content}`;
      const size = text.length;
      if (size <= remainingMemory) {
        selectedMemories.push(item);
        remainingMemory -= size;
      }
    }
    const history = chatHistory.slice(-this.budget.turns * 2);
    let remainingHistory = this.budget.history - (message?.length || 0);
    const selectedHistory = [];
    for (const entry of history.slice().reverse()) {
      const size = `${entry.role}: ${entry.content}`.length;
      if (size <= remainingHistory) {
        selectedHistory.unshift(entry);
        remainingHistory -= size;
      }
    }
    const availableEvidenceIds = selectedMemories.flatMap((item) => Array.isArray(item.evidenceIds) ? item.evidenceIds : item.id ? [item.id] : []);
    return {
      persona: priority1Persona,
      policy: systemPrompt,
      history: selectedHistory,
      memories: selectedMemories,
      prioritySections: [
        { priority: 1, key: "persona", locked: true, content: priority1Persona },
        { priority: 2, key: "policy", locked: true, content: systemPrompt },
      ],
      metadata: {
        traceId: randomUUID(),
        ownerId,
        assembledAt: new Date().toISOString(),
        isSimpleChat: Boolean(metadata.simpleChat),
        priority1Locked: true,
        availableEvidenceIds,
        ...metadata,
      },
    };
  }
}

export const contextAssembler = new ContextAssembler();
export { DEFAULT_BUDGET as DEFAULT_CONTEXT_BUDGET };
