import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';
import { env } from '../config/env';
import { AiMessageRole, StatusCodes } from '../constants';

export interface AiTurn {
  role: AiMessageRole;
  text: string;
}

export interface IAiClient {
  /** The assistant's answer to `message`, given the earlier turns of the same chat. */
  generate(input: { systemPrompt: string; history: AiTurn[]; message: string }): Promise<string>;
}

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
}

const TIMEOUT_MS = 25_000;
const FALLBACK_ANSWER =
  'Sorry, I cannot answer that one. Could you ask it in a different way, or ask about something else on Connect?';

/** Talks to Gemini over its REST API. The key stays on the server and is never sent to browsers. */
export class GeminiClient implements IAiClient {
  private readonly url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;

  async generate(input: {
    systemPrompt: string;
    history: AiTurn[];
    message: string;
  }): Promise<string> {
    const contents = [
      ...input.history.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
      { role: AiMessageRole.USER, parts: [{ text: input.message }] },
    ];

    let res: Response;
    try {
      res = await fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 700,
            // short support answers do not need extra "thinking", which only costs free-tier quota
            ...(env.GEMINI_MODEL.startsWith('gemini-2.5') && {
              thinkingConfig: { thinkingBudget: 0 },
            }),
          },
        }),
      });
    } catch (err) {
      logger.error('Gemini request failed', err);
      throw this.unavailable();
    }

    if (res.status === 429) {
      logger.warn('Gemini free-tier limit reached');
      throw new ApiError(
        StatusCodes.TOO_MANY_REQUESTS,
        'The assistant is very busy right now. Please try again in a minute',
        'AI_BUSY'
      );
    }
    if (!res.ok) {
      logger.error(`Gemini answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
      throw this.unavailable();
    }

    const data = (await res.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();
    // a blocked or empty answer is shown as a polite fallback instead of an error
    return text || FALLBACK_ANSWER;
  }

  private unavailable() {
    return new ApiError(
      StatusCodes.BAD_GATEWAY,
      'The assistant is not available right now. Please try again shortly',
      'AI_UNAVAILABLE'
    );
  }
}
