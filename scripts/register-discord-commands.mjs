import { readFile } from "node:fs/promises";

const applicationId = process.env.DISCORD_APPLICATION_ID;
const botToken = process.env.DISCORD_BOT_TOKEN;
const guildId = process.env.DISCORD_GUILD_ID;

if (!applicationId || !botToken || !guildId) {
  throw new Error(
    "Set DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN, and DISCORD_GUILD_ID before registering commands."
  );
}

const commands = JSON.parse(
  await readFile(
    new URL("../src/lib/discord/commands.json", import.meta.url),
    "utf8"
  )
);
const response = await fetch(
  `https://discord.com/api/v10/applications/${applicationId}/guilds/${guildId}/commands`,
  {
    method: "PUT",
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  }
);

if (!response.ok) {
  const details = await response.text();
  throw new Error(
    `Discord command registration failed (${response.status}): ${details}`
  );
}

console.log(
  `Registered ${commands.length} Discord commands for guild ${guildId}.`
);
