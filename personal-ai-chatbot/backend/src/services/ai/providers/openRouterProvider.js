import axios from "axios";
import { BaseAIProvider } from "./baseProvider.js";
import { config } from "../../../config/env.js";
import { logger } from "../../../utils/logger.js";

export class OpenRouterProvider extends BaseAIProvider {
  constructor() {
    super("openrouter");
  }

  isAvailable() {
    return Boolean(config.openRouterApiKey);
  }

  async generateCompletion({ systemPrompt, messages, model = config.aiModel, maxTokens = 700, temperature = 0.70, frequencyPenalty = 0, presencePenalty = 0 }) {
    if (!this.isAvailable()) {
      throw new Error("OpenRouter API key is not configured");
    }

    try {
      const request = async (tokenLimit) => {
        const payload = {
          model,
          max_tokens: Math.max(1, tokenLimit),
          temperature,
          reasoning: { effort: "none", exclude: true },
          messages: [
            { role: "system", content: systemPrompt },
            ...messages,
          ],
        };
        if (frequencyPenalty > 0) payload.frequency_penalty = frequencyPenalty;
        if (presencePenalty > 0) payload.presence_penalty = presencePenalty;
        const response = await axios.post(config.openRouterUrl, payload, {
          headers: {
            Authorization: `Bearer ${config.openRouterApiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://github.com/ichsanallfa/personal-ai-chatbot",
            "X-Title": "Lucy AI Assistant",
          },
          timeout: 30000,
        });
        return response.data?.choices?.[0];
      };

      const choice = await request(maxTokens);

      const reply = choice?.message?.content;
      if (typeof reply !== "string" || !reply.trim()) {
        const reason = choice?.finish_reason || "no text content returned";
        throw new Error(`OpenRouter returned no text for model ${model}: ${reason}`);
      }
      return reply.trim();
    } catch (error) {
      logger.error("OpenRouter provider error:", error.response?.data || error.message);
      throw error;
    }
  }
}
