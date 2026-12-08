import { after } from "next/server";
import {
  DiscordCommandError,
  handleDiscordInteraction,
  type DiscordCommandInteraction,
} from "@/lib/discord/handler";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyDiscordSignature } from "@/lib/discord/signature.mjs";

export const runtime = "nodejs";

type VerifiedCommandInteraction = DiscordCommandInteraction & {
  application_id: string;
  token: string;
};

export async function POST(request: Request): Promise<Response> {
  const publicKey = process.env.DISCORD_PUBLIC_KEY;
  if (!publicKey) {
    return Response.json(
      { error: "Discord interaction verification is not configured" },
      { status: 503 }
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 64 * 1024) {
    return Response.json(
      { error: "Request body is too large" },
      { status: 413 }
    );
  }

  const body = await request.text();
  if (Buffer.byteLength(body, "utf8") > 64 * 1024) {
    return Response.json(
      { error: "Request body is too large" },
      { status: 413 }
    );
  }

  const signature = request.headers.get("x-signature-ed25519") ?? "";
  const timestamp = request.headers.get("x-signature-timestamp") ?? "";
  if (!verifyDiscordSignature(publicKey, signature, timestamp, body)) {
    return Response.json(
      { error: "Invalid request signature" },
      { status: 401 }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return Response.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    typeof (payload as Record<string, unknown>).type !== "number"
  ) {
    return Response.json(
      { error: "Invalid Discord interaction" },
      { status: 400 }
    );
  }

  const interactionType = (payload as Record<string, unknown>).type;
  if (interactionType === 1) {
    return Response.json({ type: 1 });
  }
  if (interactionType !== 2) {
    return Response.json(
      { error: "Unsupported Discord interaction type" },
      { status: 400 }
    );
  }

  const interactionPayload = payload as Record<string, unknown>;
  if (
    typeof interactionPayload.id !== "string" ||
    typeof interactionPayload.application_id !== "string" ||
    typeof interactionPayload.token !== "string" ||
    !interactionPayload.token
  ) {
    return Response.json(
      { error: "Invalid Discord interaction" },
      { status: 400 }
    );
  }

  const interaction = payload as VerifiedCommandInteraction;
  if (
    !/^\d{17,20}$/.test(interaction.id) ||
    !/^\d{17,20}$/.test(interaction.application_id) ||
    interaction.token.length > 2048 ||
    /[\u0000-\u001f]/.test(interaction.token)
  ) {
    return Response.json(
      { error: "Invalid Discord interaction" },
      { status: 400 }
    );
  }

  after(async () => {
    let content: string;
    try {
      const supabase = createAdminClient();
      const { data: claimed, error: claimError } = await supabase.rpc(
        "claim_discord_interaction",
        { p_interaction_id: interaction.id }
      );
      if (claimError) {
        console.error("Discord interaction claim failed", claimError.message);
        content =
          "The command could not be processed right now. Please try again.";
      } else if (!claimed) {
        content = "This command has already been received.";
      } else {
        content = await handleDiscordInteraction(interaction);
      }
    } catch (error) {
      if (!(error instanceof DiscordCommandError)) {
        console.error("Discord interaction processing failed", error);
      }
      content =
        error instanceof DiscordCommandError
          ? error.message
          : "An unexpected error occurred. Please try again later.";
    }

    try {
      if (content.length > 2000) {
        content = `${content.slice(0, 1980)}\n… (truncated)`;
      }
      const response = await fetch(
        `https://discord.com/api/v10/webhooks/${encodeURIComponent(interaction.application_id)}/${encodeURIComponent(interaction.token)}/messages/@original`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content,
            allowed_mentions: { parse: [] },
          }),
        }
      );
      if (!response.ok) {
        console.error(
          "Discord interaction response update failed",
          response.status
        );
      }
    } catch (error) {
      console.error("Discord interaction response update failed", error);
    }
  });

  return Response.json({ type: 5, data: { flags: 64 } });
}
