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

  async generateCompletion({ systemPrompt, messages, model = config.aiModel, maxTokens = 700 }) {
    if (!this.isAvailable()) {
      throw new Error("OpenRouter API key is not configured");
    }

    try {
      const request = async (tokenLimit) => {
        const response = await axios.post(config.openRouterUrl, {
          model,
          max_tokens: Math.max(512, tokenLimit),
          reasoning: { effort: "none", exclude: true },
          messages: [
            { role: "system", content: systemPrompt },
            ...messages,
          ],
        }, {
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

      let choice = await request(maxTokens);
      if (choice?.finish_reason === "length" && (typeof choice.message?.content !== "string" || !choice.message.content.trim())) {
        choice = await request(1024);
      }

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
