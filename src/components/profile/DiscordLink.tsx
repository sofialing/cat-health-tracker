"use client";

import { useEffect, useState } from "react";
import {
  createDiscordLinkCode,
  getDiscordLinkStatus,
  unlinkDiscordAccount,
} from "@/lib/actions/discord";
import { Button } from "@/components/ui/button";

export function DiscordLink() {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDiscordLinkStatus()
      .then(setLinked)
      .catch(() => setError("Discord-kopplingen kunde inte läsas."));
  }, []);

  async function generateCode() {
    setBusy(true);
    setError("");
    setCode("");
    try {
      setCode(await createDiscordLinkCode());
    } catch {
      setError("Länkkoden kunde inte skapas. Försök igen.");
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    setBusy(true);
    setError("");
    try {
      await unlinkDiscordAccount();
      setLinked(false);
      setCode("");
    } catch {
      setError("Discord-kontot kunde inte kopplas från. Försök igen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border p-5">
      <div>
        <h2 className="font-semibold">Discord</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Koppla Discord för att logga hälsoinformation och läsa kattens
          uppgifter via slash-kommandon.
        </p>
      </div>

      {linked === null ? (
        <p className="text-sm text-muted-foreground">Kontrollerar koppling…</p>
      ) : linked ? (
        <div className="space-y-3">
          <p className="text-sm">Ett Discord-konto är kopplat.</p>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={unlink}
          >
            Koppla från Discord
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <Button type="button" disabled={busy} onClick={generateCode}>
            {busy ? "Skapar kod…" : "Skapa engångskod"}
          </Button>
          {code && (
            <div className="rounded-lg bg-muted p-3">
              <p className="text-sm">
                Kör <code>/link</code> i Discord och ange koden inom 15 minuter:
              </p>
              <p className="mt-2 font-mono text-lg font-semibold tracking-wider">
                {code}
              </p>
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
