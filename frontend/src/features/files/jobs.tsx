import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useCurrentUser } from "../auth/use-current-user";
import { JobsPanel } from "./jobs-panel";
import { UploadPanel } from "./upload-panel";
import { useUploads } from "./uploads";

export type JobRecord = { id: string; filename: string; originalSize?: number; submittedAt?: number; queuedSince?: number };
const JobsContext = createContext<(job: JobRecord) => void>(() => {});
export const useAddJob = () => useContext(JobsContext);

export function JobsProvider({ children }: { children: ReactNode }) {
  const { items: uploads } = useUploads();
  const { data: user } = useCurrentUser();
  const key = `compression-jobs:${user?.id}`;
  const [completed, setCompleted] = useState<string[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "[]");
      return Array.isArray(saved) ? saved.filter((job) => typeof job?.id === "string" && typeof job?.filename === "string") : [];
    } catch { return []; }
  });

  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(jobs)); } catch { /* Storage may be unavailable. */ }
  }, [key, jobs]);

  const dismiss = useCallback((id: string) => {
    setJobs((current) => current.filter((job) => job.id !== id));
    setCompleted((current) => current.filter((item) => item !== id));
  }, []);
  const markCompleted = useCallback((id: string) => setCompleted((current) => current.includes(id) ? current : [...current, id]), []);
  const updateQueuedSince = useCallback((id: string, queued: boolean) => {
    setJobs((current) => current.map((job) => job.id !== id || Boolean(job.queuedSince) === queued ? job : { ...job, queuedSince: queued ? Date.now() : undefined }));
  }, []);

  return <JobsContext.Provider value={(job) => setJobs((current) => [job, ...current.filter((item) => item.id !== job.id)])}>
    {children}
    {(jobs.length > 0 || uploads.length > 0) && <div className="fixed bottom-16 right-4 z-30 flex max-h-[calc(100dvh-5rem)] w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 overflow-y-auto">
      <UploadPanel />
      {jobs.length > 0 && <JobsPanel jobs={jobs} completed={completed} onDismiss={dismiss} onCompleted={markCompleted} onQueuedChange={updateQueuedSince} onClearCompleted={() => {
        setJobs((current) => current.filter((job) => !completed.includes(job.id)));
        setCompleted([]);
      }} />}
    </div>}
  </JobsContext.Provider>;
}
