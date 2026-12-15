import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { eq } from "drizzle-orm";
import type { z } from "zod";
import { open } from "@/lib/crypto";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";

type BetaMessage = Anthropic.Beta.BetaMessage;
type MessageParam = Anthropic.Beta.BetaMessageParam;
type Effort = "low" | "medium" | "high";

/** An error whose message is written for the person using the product. */
export class UserFacingError extends Error {}

export class NotConnectedError extends UserFacingError {
  constructor() {
    super("Claude isn’t connected yet. Add an API key in Settings, then try again.");
  }
}

// If the first model’s safety check declines a request, the API retries it on another model.
const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
  fallbacks: "default" as const,
};

export const MODELS = { deep: env.SPOTCHECK_MODEL_DEEP, fast: env.SPOTCHECK_MODEL_FAST };

async function resolveKey(userId: string): Promise<string | null> {
  const settings = await db.query.userSettings.findFirst({
    where: eq(schema.userSettings.userId, userId),
    columns: { apiKeyCipher: true },
  });
  if (settings?.apiKeyCipher) {
    const key = open(settings.apiKeyCipher, userId);
    if (key) return key;
  }
  return env.ANTHROPIC_API_KEY ?? null;
}

export async function hasClaude(userId: string): Promise<boolean> {
  return (await resolveKey(userId)) !== null;
}

export interface Claude {
  structured<S extends z.ZodType>(input: {
    task: string;
    model: string;
    effort: Effort;
    system: string;
    content: string | Anthropic.Beta.BetaContentBlockParam[];
    schema: S;
    onText?: (delta: string) => void;
  }): Promise<z.infer<S>>;
  message(input: {
    task: string;
    model: string;
    effort: Effort;
    system: string;
    messages: MessageParam[];
    tools?: Anthropic.Beta.BetaToolUnion[];
    maxTokens?: number;
  }): Promise<BetaMessage>;
}

export async function connect(
  userId: string,
  scope: { reviewId?: string; signal?: AbortSignal } = {},
): Promise<Claude> {
  const apiKey = await resolveKey(userId);
  if (!apiKey) throw new NotConnectedError();
  const client = new Anthropic({ apiKey, maxRetries: 3, timeout: 8 * 60_000 });
  const options = { signal: scope.signal };

  const finish = async (task: string, message: BetaMessage) => {
    await db.insert(schema.usageEvents).values({
      userId,
      reviewId: scope.reviewId ?? null,
      task,
      model: message.model,
      inputTokens: message.usage.input_tokens + (message.usage.cache_creation_input_tokens ?? 0),
      cachedTokens: message.usage.cache_read_input_tokens ?? 0,
      outputTokens: message.usage.output_tokens,
    });
    if (message.stop_reason === "refusal") {
      throw new UserFacingError(
        "Claude declined to read this document. If it covers a sensitive topic, try a shorter extract.",
      );
    }
    if (message.stop_reason === "max_tokens") {
      throw new UserFacingError("The document was too long to finish in one go. Try splitting it.");
    }
  };

  return {
    async structured({ task, model, effort, system, content, schema: shape, onText }) {
      const stream = client.beta.messages.stream(
        {
          ...FALLBACK,
          model,
          max_tokens: 48_000,
          system,
          messages: [{ role: "user", content }],
          output_config: { effort, format: betaZodOutputFormat(shape) },
        },
        options,
      );
      if (onText) stream.on("text", (delta) => onText(delta));
      const message = await stream.finalMessage();
      await finish(task, message);
      const text = message.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join("");
      return shape.parse(JSON.parse(text)) as z.infer<typeof shape>;
    },

    async message({ task, model, effort, system, messages, tools, maxTokens = 16_000 }) {
      const message = await client.beta.messages
        .stream(
          {
            ...FALLBACK,
            model,
            max_tokens: maxTokens,
            system,
            messages,
            ...(tools ? { tools } : {}),
            output_config: { effort },
          },
          options,
        )
        .finalMessage();
      await finish(task, message);
      return message;
    },
  };
}

/** Confirms a key works before it is stored. Listing models costs nothing. */
export async function checkKey(apiKey: string): Promise<void> {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 15_000 });
  await client.models.list({ limit: 1 });
}

export function explain(error: unknown): string {
  if (error instanceof UserFacingError) return error.message;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return "Claude rejected the API key. Check it in Settings, then try again.";
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "Claude is at its usage limit right now. Wait a minute, then try again.";
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return "We couldn’t reach Claude. Check the connection, then try again.";
  }
  if (error instanceof Anthropic.BadRequestError && /credit balance/i.test(error.message)) {
    return "The Claude account has run out of credit. Top it up, then try again.";
  }
  if (error instanceof Anthropic.APIError && (error.status ?? 500) >= 500) {
    return "Claude is temporarily unavailable. Try again in a few minutes.";
  }
  return "Something went wrong on our side. Your document is saved, so you can try again.";
}
