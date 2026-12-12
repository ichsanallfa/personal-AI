import axios from "axios";
import { BaseAIProvider } from "./baseProvider.js";
import { config } from "../../../config/env.js";
import { logger } from "../../../utils/logger.js";

export class OpenAIProvider extends BaseAIProvider {
  constructor() {
    super("openai");
  }

  isAvailable() {
    return Boolean(config.openaiApiKey);
  }

  async generateCompletion({ systemPrompt, messages, model = "gpt-4o-mini", maxTokens = 700, temperature = 0.70, frequencyPenalty = 0, presencePenalty = 0 }) {
    if (!this.isAvailable()) {
      throw new Error("OpenAI API key is not configured");
    }

    const payload = {
      model,
      max_tokens: Math.max(1, maxTokens),
      temperature,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages,
      ],
    };
    if (frequencyPenalty > 0) payload.frequency_penalty = frequencyPenalty;
    if (presencePenalty > 0) payload.presence_penalty = presencePenalty;

    try {
      const response = await axios.post("https://api.openai.com/v1/chat/completions", payload, {
        headers: {
          Authorization: `Bearer ${config.openaiApiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      });

      const reply = response.data?.choices?.[0]?.message?.content;
      if (!reply) {
        throw new Error("Empty response returned by OpenAI");
      }
      return reply;
    } catch (error) {
      logger.error("OpenAI provider error:", error.response?.data || error.message);
      throw error;
    }
  }
}
