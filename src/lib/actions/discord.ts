"use server";

import { createHash, randomBytes } from "node:crypto";
import { getSessionUser } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";

export async function getDiscordLinkStatus(): Promise<boolean> {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthenticated");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("discord_account_links")
    .select("discord_user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data !== null;
}

export async function createDiscordLinkCode(): Promise<string> {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthenticated");

  const code = randomBytes(16).toString("hex").toUpperCase();
  const tokenHash = createHash("sha256").update(code).digest("hex");
  const supabase = await createClient();
  const { error: deleteError } = await supabase
    .from("discord_link_codes")
    .delete()
    .eq("user_id", user.id);
  if (deleteError) throw new Error(deleteError.message);

  const { error } = await supabase.from("discord_link_codes").insert({
    token_hash: tokenHash,
    user_id: user.id,
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  });

  if (error) throw new Error(error.message);
  return code;
}

export async function unlinkDiscordAccount(): Promise<void> {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthenticated");

  const supabase = await createClient();
  const { error } = await supabase
    .from("discord_account_links")
    .delete()
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);
}
