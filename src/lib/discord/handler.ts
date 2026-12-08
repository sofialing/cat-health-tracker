import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

type DiscordOption = {
  name: string;
  type?: number;
  value?: string | number;
  options?: DiscordOption[];
};

type DiscordInteraction = {
  id: string;
  type: number;
  user?: { id: string };
  member?: { user?: { id: string } };
  data?: {
    name?: string;
    options?: DiscordOption[];
  };
};

type CatRow = {
  id: string;
  name: string;
  birthday: string;
  initial_weight: number;
  weight_unit: "kg" | "lbs";
};

export class DiscordCommandError extends Error {}

export type DiscordCommandInteraction = DiscordInteraction;

function commandName(interaction: DiscordInteraction): string | undefined {
  const command = interaction.data?.name;
  const subcommand = interaction.data?.options?.find(
    (option) => option.type === 1
  );
  return command && subcommand ? `${command}.${subcommand.name}` : command;
}

function commandOptions(interaction: DiscordInteraction): DiscordOption[] {
  const subcommand = interaction.data?.options?.find(
    (option) => option.type === 1
  );
  return subcommand?.options ?? interaction.data?.options ?? [];
}

function optionValue(
  interaction: DiscordInteraction,
  name: string
): string | number | undefined {
  return commandOptions(interaction).find((option) => option.name === name)
    ?.value;
}

function requiredString(interaction: DiscordInteraction, name: string): string {
  const value = optionValue(interaction, name);
  if (typeof value !== "string" || value.trim() === "") {
    throw new DiscordCommandError(`The "${name}" option is required.`);
  }
  return value.trim();
}

function optionalDate(interaction: DiscordInteraction): string {
  const value = optionValue(interaction, "date");
  if (value === undefined) return new Date().toISOString().slice(0, 10);
  if (typeof value !== "string" || !isValidDate(value)) {
    throw new DiscordCommandError("Date must use the YYYY-MM-DD format.");
  }
  return value;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

async function findCat(
  supabase: ReturnType<typeof createAdminClient>,
  userId: string,
  catName: string
): Promise<CatRow> {
  const { data, error } = await supabase
    .from("cats")
    .select("id, name, birthday, initial_weight, weight_unit")
    .eq("user_id", userId)
    .order("name");

  if (error) {
    console.error("Discord cat lookup failed", error.message);
    throw new DiscordCommandError(
      "Cat information is temporarily unavailable."
    );
  }

  const matches = (data ?? []).filter(
    (cat) => cat.name.trim().toLowerCase() === catName.toLowerCase()
  );
  if (matches.length === 0) {
    throw new DiscordCommandError(
      `No cat named "${catName}" was found. Use /cats list to see your cats.`
    );
  }
  if (matches.length > 1) {
    throw new DiscordCommandError(
      `More than one cat is named "${catName}". Rename them in the app first.`
    );
  }
  return matches[0] as CatRow;
}

async function executeCommand(
  interaction: DiscordInteraction,
  discordUserId: string
): Promise<string> {
  const supabase = createAdminClient();
  const command = commandName(interaction);
  if (!command) throw new DiscordCommandError("The command name is missing.");

  if (command === "account.link") {
    const code = requiredString(interaction, "code").toUpperCase();
    if (!/^[A-F0-9]{32}$/.test(code)) {
      throw new DiscordCommandError("The link code is invalid or expired.");
    }

    const tokenHash = createHash("sha256").update(code).digest("hex");
    const { error } = await supabase.rpc("redeem_discord_link_code", {
      p_token_hash: tokenHash,
      p_discord_user_id: discordUserId,
    });

    if (error) {
      if (error.message.includes("already linked")) {
        throw new DiscordCommandError(
          "This Discord account or app account is already linked to another account."
        );
      }
      if (error.message.includes("Invalid or expired")) {
        throw new DiscordCommandError("The link code is invalid or expired.");
      }
      console.error("Discord account linking failed", error.message);
      throw new DiscordCommandError(
        "The account could not be linked right now."
      );
    }
    return "Account linked. You can now view and log health data with Discord commands.";
  }

  if (command === "cats.list") {
    const { data, error } = await supabase
      .from("cats")
      .select("name")
      .eq("user_id", await linkedUserId(supabase, discordUserId))
      .order("name");

    if (error) {
      console.error("Discord cat list failed", error.message);
      throw new DiscordCommandError(
        "Your cat list is temporarily unavailable."
      );
    }
    const names = (data ?? []).map((cat) => cat.name);
    return names.length
      ? `Your cats: ${names.join(", ")}`
      : "There are no cats on your app account yet.";
  }

  const userId = await linkedUserId(supabase, discordUserId);
  const cat = await findCat(
    supabase,
    userId,
    requiredString(interaction, "cat")
  );

  if (command === "cats.info") {
    const { data: latestWeight, error } = await supabase
      .from("weight_logs")
      .select("weight, unit, date")
      .eq("cat_id", cat.id)
      .eq("user_id", userId)
      .order("date", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Discord cat weight lookup failed", error.message);
      throw new DiscordCommandError(
        "Cat information is temporarily unavailable."
      );
    }

    const weight = latestWeight
      ? `${latestWeight.weight} ${latestWeight.unit} (${latestWeight.date})`
      : `${cat.initial_weight} ${cat.weight_unit} (initial weight)`;
    return `**${cat.name}**\nDate of birth: ${cat.birthday}\nLatest weight: ${weight}`;
  }

  if (command === "cats.medications") {
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabase
      .from("medication_logs")
      .select("name, dose, start_date, end_date")
      .eq("cat_id", cat.id)
      .eq("user_id", userId)
      .lte("start_date", today)
      .or(`end_date.is.null,end_date.gte.${today}`)
      .order("start_date", { ascending: false });

    if (error) {
      console.error("Discord medication lookup failed", error.message);
      throw new DiscordCommandError(
        "Medication details are temporarily unavailable."
      );
    }
    const medications = data ?? [];
    if (medications.length === 0) {
      return `${cat.name} has no active medications on record.`;
    }
    return `**Active medications for ${cat.name}:**\n${medications
      .map(
        (medication) =>
          `• ${medication.name}: ${medication.dose} (Start: ${medication.start_date}; End: ${medication.end_date ?? "ongoing"})`
      )
      .join("\n")}`;
  }

  if (command === "incidents.log") {
    const type = requiredString(interaction, "type");
    const description = requiredString(interaction, "description");
    const severity = requiredString(interaction, "severity");
    const date = optionalDate(interaction);
    if (
      !["vomiting", "symptom", "illness", "cough"].includes(type) ||
      !["low", "medium", "high"].includes(severity)
    ) {
      throw new DiscordCommandError(
        "The incident type or severity is invalid."
      );
    }

    const { error } = await supabase.from("incidents").insert({
      cat_id: cat.id,
      user_id: userId,
      type,
      description,
      severity,
      date,
    });
    if (error) {
      console.error("Discord incident logging failed", error.message);
      throw new DiscordCommandError(
        "The incident could not be saved right now."
      );
    }
    return `Incident logged for ${cat.name}.`;
  }

  if (command === "weight.log") {
    const weight = optionValue(interaction, "weight");
    const unit = requiredString(interaction, "unit");
    const date = optionalDate(interaction);
    if (
      typeof weight !== "number" ||
      !Number.isFinite(weight) ||
      weight <= 0 ||
      !["kg", "lbs"].includes(unit)
    ) {
      throw new DiscordCommandError("The weight or unit is invalid.");
    }

    const { error } = await supabase.from("weight_logs").insert({
      cat_id: cat.id,
      user_id: userId,
      weight,
      unit,
      date,
    });
    if (error) {
      console.error("Discord weight logging failed", error.message);
      throw new DiscordCommandError("The weight could not be saved right now.");
    }
    return `Logged ${weight} ${unit} for ${cat.name}.`;
  }

  if (command === "breathing.log") {
    const rate = optionValue(interaction, "rate");
    const date = optionalDate(interaction);
    const notes = optionValue(interaction, "notes");
    if (
      typeof rate !== "number" ||
      !Number.isInteger(rate) ||
      rate < 1 ||
      rate > 1000 ||
      (notes !== undefined && typeof notes !== "string")
    ) {
      throw new DiscordCommandError("The breathing rate or note is invalid.");
    }

    const { error } = await supabase.from("breathing_logs").insert({
      cat_id: cat.id,
      user_id: userId,
      breaths_per_minute: rate,
      date,
      notes: notes || null,
    });
    if (error) {
      console.error("Discord breathing logging failed", error.message);
      throw new DiscordCommandError(
        "The breathing rate could not be saved right now."
      );
    }
    return `Logged breathing rate of ${rate}/min for ${cat.name}.`;
  }

  throw new DiscordCommandError("That command is not supported.");
}

async function linkedUserId(
  supabase: ReturnType<typeof createAdminClient>,
  discordUserId: string
): Promise<string> {
  const { data, error } = await supabase
    .from("discord_account_links")
    .select("user_id")
    .eq("discord_user_id", discordUserId)
    .maybeSingle();

  if (error) {
    console.error("Discord account lookup failed", error.message);
    throw new DiscordCommandError(
      "The account link is temporarily unavailable."
    );
  }
  if (!data) {
    throw new DiscordCommandError(
      "Link your app account from your profile first, then run /account link."
    );
  }
  return data.user_id;
}

export async function handleDiscordInteraction(
  interaction: DiscordInteraction
): Promise<string> {
  const discordUserId = interaction.member?.user?.id ?? interaction.user?.id;
  if (!discordUserId || !/^\d{17,20}$/.test(discordUserId)) {
    throw new DiscordCommandError("Could not identify the Discord user.");
  }

  return executeCommand(interaction, discordUserId);
}
