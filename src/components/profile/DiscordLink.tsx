"use client";

import { useEffect, useState } from "react";
import {
  createDiscordLinkCode,
  getDiscordLinkStatus,
  unlinkDiscordAccount,
} from "@/lib/actions/discord";
import { Button } from "@/components/ui/button";

export function DiscordLink() {
  const [linkedCount, setLinkedCount] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getDiscordLinkStatus()
      .then(setLinkedCount)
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
      setLinkedCount(0);
      setCode("");
    } catch {
      setError("Discord-kontona kunde inte kopplas från. Försök igen.");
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

      {linkedCount === null ? (
        <p className="text-sm text-muted-foreground">Kontrollerar koppling…</p>
      ) : linkedCount > 0 ? (
        <div className="space-y-3">
          <p className="text-sm">
            {linkedCount} Discord-konto{linkedCount === 1 ? "" : "n"}{" "}
            {linkedCount === 1 ? "är kopplat." : "är kopplade."}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={unlink}
          >
            Koppla från alla Discord-konton
          </Button>
        </div>
      ) : null}

      {linkedCount !== null && (
        <div className="space-y-3">
          <Button type="button" disabled={busy} onClick={generateCode}>
            {busy
              ? "Skapar kod…"
              : linkedCount > 0
                ? "Länka ytterligare Discord-konto"
                : "Skapa engångskod"}
          </Button>
          {code && (
            <div className="rounded-lg bg-muted p-3">
              <p className="text-sm">
                Kör <code>/account link</code> från Discord-kontot som ska
                länkas och ange koden inom 15 minuter:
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
