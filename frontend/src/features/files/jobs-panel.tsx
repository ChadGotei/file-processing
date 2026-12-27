import { JobItem } from "./job-item";
import type { JobRecord } from "./jobs";

type Props = {
  jobs: JobRecord[];
  completed: string[];
  onDismiss: (id: string) => void;
  onCompleted: (id: string) => void;
  onQueuedChange: (id: string, queued: boolean) => void;
  onClearCompleted: () => void;
};

export function JobsPanel({ jobs, completed, onDismiss, onCompleted, onQueuedChange, onClearCompleted }: Props) {
  return <aside className="fixed bottom-16 right-4 z-30 w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-xl" aria-label="Compression jobs">
    <details open>
      <summary className="cursor-pointer font-semibold text-slate-900">Compression jobs ({jobs.length})</summary>
      {completed.length > 0 && <button type="button" className="mt-3 text-sm text-blue-700 underline" onClick={onClearCompleted}>Clear completed</button>}
      <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">{jobs.map((job) => <JobItem key={job.id} job={job} onDismiss={onDismiss} onCompleted={onCompleted} onQueuedChange={onQueuedChange} />)}</ul>
    </details>
  </aside>;
}
