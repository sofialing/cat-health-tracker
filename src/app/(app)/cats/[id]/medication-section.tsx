import Link from "next/link";
import { Pill } from "lucide-react";
import { getMedications } from "@/lib/actions/medications";
import { getMedicationStatus } from "@/lib/utils";

export async function MedicationSection({ catId }: { catId: string }) {
  const medications = await getMedications(catId);

  const visibleMedications = medications.filter(
    (medication) => getMedicationStatus(medication) !== "completed"
  );

  if (visibleMedications.length === 0) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold flex items-center gap-2">
          <Pill className="size-4" /> Medications
        </h3>
        <Link href={`/cats/${catId}/medical`} className="text-sm text-primary">
          See all
        </Link>
      </div>
      <div className="space-y-2">
        {visibleMedications.slice(0, 3).map((med) => {
          const isUpcoming = getMedicationStatus(med) === "upcoming";
          return (
            <div
              key={med.id}
              className="flex items-center gap-3 p-3 rounded-xl border bg-card text-sm"
            >
              <div className="size-8 rounded-lg bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center text-violet-600 flex-shrink-0">
                <Pill className="size-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{med.name}</p>
                <p className="text-xs text-muted-foreground">{med.dose}</p>
              </div>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full font-medium flex-shrink-0 ${
                  isUpcoming
                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                    : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                }`}
              >
                {isUpcoming ? "Upcoming" : "Active"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
