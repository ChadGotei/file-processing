import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage, getApiErrorStatus, isTemporaryApiError } from "../../api/errors";
import { getFileStreamUrl } from "../../api/files";
import { formatFileSize } from "../../utils/file-utils";
import { FilePreview } from "./file-preview";
import type { JobRecord } from "./jobs";
import { useCompressionJob } from "./use-compression-job";
import { LoadingState } from "../../components/ui/loading-state";
import { storageQueryKey } from "../user/storage-usage";
import { invalidateDirectory } from "../folders/use-directory";

type Props = { job: JobRecord; onDismiss: (id: string) => void; onCompleted: (id: string) => void; onQueuedChange: (id: string, queued: boolean) => void };

export function JobItem({ job, onDismiss, onCompleted, onQueuedChange }: Props) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [queueDelayed, setQueueDelayed] = useState(false);
  const queryClient = useQueryClient();
  const status = useCompressionJob(job.id);
  const data = status.data;
  const queued = data?.status === "waiting" || data?.status === "delayed" || data?.status === "waiting-children" || data?.status === "prioritized" || data?.status === "paused";

  useEffect(() => {
    if (getApiErrorStatus(status.error) === 404) onDismiss(job.id);
  }, [status.error, job.id, onDismiss]);

  useEffect(() => {
    if (data?.status === "completed" && getApiErrorStatus(status.error) !== 404) {
      onCompleted(job.id);
      if (data.result) invalidateDirectory(queryClient, data.result.folderId ?? null);
      else void queryClient.invalidateQueries({ queryKey: ["files"] });
      void queryClient.invalidateQueries({ queryKey: storageQueryKey });
    }
  }, [data?.status, data?.result, status.error, job.id, onCompleted, queryClient]);

  useEffect(() => { if (data) onQueuedChange(job.id, queued); }, [data, job.id, queued, onQueuedChange]);
  useEffect(() => {
    if (!queued || !job.queuedSince) { setQueueDelayed(false); return; }
    const remaining = Math.max(0, 60000 - (Date.now() - job.queuedSince));
    const timeout = setTimeout(() => setQueueDelayed(true), remaining);
    return () => clearTimeout(timeout);
  }, [queued, job.queuedSince]);

  const label = queued ? "Queued" : data?.status === "active" ? "Processing" : data?.status === "completed" ? "Completed" : data?.status === "failed" ? "Failed" : "Checking status";
  const fetchError = status.error ?? status.failureReason;
  const compressedSize = data?.result?.size;
  const originalSize = job.originalSize;
  const saved = typeof originalSize === "number" && originalSize > 0 && typeof compressedSize === "number" ? (1 - compressedSize / originalSize) * 100 : undefined;

  return <li className="rounded-lg border border-slate-200 p-3 text-sm">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-all font-medium text-slate-900">{job.filename}</p><p className="mt-1 text-slate-600">{!data && !status.error ? <LoadingState compact showMessage message="Checking status" /> : label} · Job {job.id}</p></div><button type="button" onClick={() => onDismiss(job.id)} aria-label={`Dismiss job for ${job.filename}`} className="text-slate-500 underline">Dismiss</button></div>
    {typeof data?.progress === "number" && <div className="mt-2"><progress aria-label={`Compression progress for ${job.filename}`} className="w-full" max={100} value={data.progress} /><span className="text-xs text-slate-600">{data.progress}%</span></div>}
    {queueDelayed && <p className="mt-2 text-slate-600">Processing is taking longer than expected. This job is still queued.</p>}
    {Boolean(fetchError) && getApiErrorStatus(fetchError) !== 404 && <p role="alert" className="mt-2 text-red-700">{getApiErrorMessage(fetchError, "Could not check job status.")} {isTemporaryApiError(fetchError) && "We'll keep trying."} <button type="button" className="underline" onClick={() => void status.refetch()}>Retry now</button></p>}
    {data?.status === "failed" && <p role="alert" className="mt-2 text-red-700">Compression failed. Please try submitting the image again.</p>}
    {data?.status === "completed" && data.result?.id && <>
      {(typeof originalSize === "number" || typeof compressedSize === "number") && <p className="mt-2 text-slate-600">{typeof originalSize === "number" && <>Original: {formatFileSize(originalSize)}{typeof compressedSize === "number" && " · "}</>}{typeof compressedSize === "number" && <>Compressed: {formatFileSize(compressedSize)}</>}{saved !== undefined && <> · {saved >= 0 ? `${saved.toFixed(1)}% saved` : `${Math.abs(saved).toFixed(1)}% larger`}</>}</p>}
      <div className="mt-2 flex flex-wrap gap-3"><button type="button" className="text-blue-700 underline" onClick={() => setPreviewOpen(true)}>View compressed file</button><a className="text-blue-700 underline" href={getFileStreamUrl(data.result.id, "download")}>Download</a></div>
      <FilePreview file={data.result} open={previewOpen} onClose={() => setPreviewOpen(false)} />
    </>}
  </li>;
}
