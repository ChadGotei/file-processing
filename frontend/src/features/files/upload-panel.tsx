import { useUploads } from "./uploads";
import { formatFileSize } from "../../utils/file-utils";

export function UploadPanel() {
  const { items, cancel, retry, clearCompleted } = useUploads();
  if (!items.length) return null;
  const completed = items.filter((item) => item.status === "completed").length;
  const totalBytes = items.reduce((sum, item) => sum + item.file.size, 0);
  const knownBytes = items.reduce((sum, item) => sum + item.file.size * (item.status === "completed" ? 1 : (item.progress ?? 0) / 100), 0);
  const overall = totalBytes ? Math.floor(knownBytes / totalBytes * 100) : 0;
  const unknownProgress = items.some((item) => item.started && item.status !== "completed" && item.progress === null);
  const labels = { waiting: "Waiting", uploading: "Uploading", processing: "Processing", completed: "Completed", failed: "Failed", cancelled: "Cancelled" } as const;
  return <aside className="w-full rounded-xl border border-slate-200 bg-white p-4 shadow-xl" aria-label="File uploads">
    <details open><summary className="cursor-pointer font-semibold text-slate-900">Uploads ({completed}/{items.length} completed)</summary>
      <div className="mt-3"><p className="text-xs text-slate-600">Overall transfer progress: {unknownProgress ? "Not available" : `${overall}%`}</p><progress aria-label="Overall upload transfer progress" className="mt-1 block w-full" max={100} value={unknownProgress ? undefined : overall} /></div>
      {completed > 0 && <button type="button" className="mt-2 text-sm text-blue-700 underline" onClick={clearCompleted}>Clear completed</button>}
      <ul className="mt-3 max-h-[28vh] space-y-2 overflow-y-auto">{items.map((item) => <li key={item.id} className="rounded-lg border border-slate-200 p-3 text-sm">
        <div className="flex justify-between gap-3"><div className="min-w-0"><p className="break-all font-medium text-slate-900">{item.name}</p><p className="mt-1 text-xs text-slate-600">{formatFileSize(item.file.size)} · {labels[item.status]}</p></div>
          {["waiting", "uploading", "processing"].includes(item.status) && <button type="button" className="self-start text-slate-500 underline" onClick={() => cancel(item.id)} aria-label={`Cancel upload of ${item.name}`}>Cancel</button>}
          {item.status === "failed" && <button type="button" className="self-start text-blue-700 underline" onClick={() => retry(item.id)} aria-label={`Retry upload of ${item.name}`}>Retry</button>}
        </div>
        {item.progress !== null && <div className="mt-2"><progress aria-label={`Upload progress for ${item.name}`} className="w-full" value={item.progress} max={100} /><span className="text-xs text-slate-600">{item.progress}%</span></div>}
        {item.error && <p role="alert" className="mt-2 text-red-700">{item.error}</p>}
        {item.status === "cancelled" && item.started && <p className="mt-2 text-xs text-slate-500">Cancellation requested; the server may still finish saving this file.</p>}
      </li>)}</ul>
    </details>
  </aside>;
}
