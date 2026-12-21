import Link from "next/link";
import { ArrowLeft, Users } from "lucide-react";

export interface LobbyParticipant {
  studentId: string;
  displayName: string;
  participantId: string | null;
  joinedAt: string;
}

export function ParticipantsList(props: {
  participants: LobbyParticipant[];
  currentParticipantId: string | null;
  currentStudentId: string | null;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-zinc-900/15 bg-white dark:border-white/15 dark:bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-900/10 bg-zinc-50/70 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-600 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-300">
        <span className="flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" />
          Joined Participants
        </span>
        <span className="font-semibold tabular-nums">
          {props.participants.length}
        </span>
      </div>

      {props.participants.length === 0 ? (
        <div className="px-4 py-6 text-center font-mono text-xs text-zinc-500">
          No participants have joined yet.
        </div>
      ) : (
        <ul className="max-h-80 divide-y divide-zinc-900/10 overflow-y-auto dark:divide-white/10">
          {props.participants.map((p) => {
            const isYou =
              (props.currentParticipantId &&
                p.participantId === props.currentParticipantId) ||
              (props.currentStudentId && p.studentId === props.currentStudentId);
            return (
              <li
                key={p.studentId}
                className={`flex items-center justify-between gap-2 px-4 py-2.5 text-sm ${
                  isYou ? "bg-zinc-950/[0.04] dark:bg-white/[0.06]" : ""
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium text-zinc-950 dark:text-zinc-100">
                      {p.displayName}
                    </span>
                    {isYou && (
                      <span className="rounded-sm border border-zinc-950/20 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider dark:border-white/20">
                        You
                      </span>
                    )}
                  </div>
                  <div className="truncate font-mono text-[11px] text-zinc-500">
                    {p.studentId}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
                  {new Date(p.joinedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="border-t border-zinc-900/10 bg-zinc-50/60 px-4 py-2.5 dark:border-white/10 dark:bg-zinc-900/40">
        <Link
          href="/"
          className="inline-flex w-full items-center justify-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Switch Lobby or Participant
        </Link>
      </div>
    </section>
  );
}
