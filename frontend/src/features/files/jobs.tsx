import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCompressionJob } from "../../api/files";
import { useCurrentUser } from "../auth/use-current-user";
import { FilePreview } from "./file-preview";

type JobRecord = {
  id: string;
  filename: string;
};

type JobItemProps = {
  job: JobRecord;
  remove: () => void;
  setFailedState: (value: boolean) => void;
};

const JobsContext = createContext<(job: JobRecord) => void>(() => {});

export const useAddJob = () => useContext(JobsContext);

function JobItem({ job, remove, setFailedState }: JobItemProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const queryClient = useQueryClient();

  const status = useQuery({
    queryKey: ["compression", job.id],
    queryFn: () => getCompressionJob(job.id),
    retry: false,
    refetchInterval: (query) =>
      query.state.error ||
      ["completed", "failed"].includes(query.state.data?.status ?? "")
        ? false
        : 2000,
  });

  const data = status.data;

  useEffect(() => {
    if (data?.status === "completed") {
      void queryClient.invalidateQueries({ queryKey: ["files"] });
    }

    if (data?.status === "failed") {
      const timeout = setTimeout(() => {
        setFailedState(true);
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [data?.status, queryClient, setFailedState]);

  const label = ["waiting", "delayed", "waiting-children"].includes(
    data?.status ?? ""
  )
    ? "Queued"
    : data?.status === "active"
      ? "Processing"
      : data?.status ?? "Checking status";

  return (
    <li className="rounded-lg border border-slate-200 p-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-all font-medium text-slate-900">
            {job.filename}
          </p>

          <p className="mt-1 text-slate-600">
            {label} · Job {job.id}
          </p>
        </div>

        <button
          type="button"
          onClick={remove}
          aria-label={`Remove job for ${job.filename}`}
          className="text-slate-500 underline"
        >
          Remove
        </button>
      </div>

      {typeof data?.progress === "number" && (
        <div className="mt-2">
          <progress
            aria-label={`Compression progress for ${job.filename}`}
            className="w-full"
            max={100}
            value={data.progress}
          />

          <span className="text-xs text-slate-600">
            {data.progress}%
          </span>
        </div>
      )}

      {status.error && (
        <p role="alert" className="mt-2 text-red-700">
          Could not load job status.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void status.refetch()}
          >
            Retry
          </button>
        </p>
      )}

      {data?.status === "failed" && (
        <p role="alert" className="mt-2 text-red-700">
          {data.failedReason || "Compression failed."}
        </p>
      )}

      {data?.status === "completed" && data.result?.id && (
        <>
          <button
            type="button"
            className="mt-2 inline-block text-blue-700 underline"
            onClick={() => setPreviewOpen(true)}
          >
            View compressed file
          </button>

          <FilePreview
            file={data.result}
            open={previewOpen}
            onClose={() => setPreviewOpen(false)}
          />
        </>
      )}
    </li>
  );
}

export function JobsProvider({ children }: { children: ReactNode }) {
  const { data: user } = useCurrentUser();
  const key = `compression-jobs:${user?.id}`;

  const [failedState, setFailedState] = useState(false);

  const [jobs, setJobs] = useState<JobRecord[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "[]");

      return Array.isArray(saved)
        ? saved.filter(
            (job) =>
              typeof job?.id === "string" &&
              typeof job?.filename === "string"
          )
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    sessionStorage.setItem(key, JSON.stringify(jobs));
  }, [key, jobs]);

  return (
    <JobsContext.Provider
      value={(job) => {
        setFailedState(false);
        setJobs((current) => [
          job,
          ...current.filter((item) => item.id !== job.id),
        ]);
      }}
    >
      {children}

      {jobs.length > 0 && !failedState && (
        <aside
          className="fixed bottom-16 right-4 z-30 w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
          aria-label="Compression jobs"
        >
          <details open>
            <summary className="cursor-pointer font-semibold text-slate-900">
              Compression jobs ({jobs.length})
            </summary>

            <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">
              {jobs.map((job) => (
                <JobItem
                  key={job.id}
                  job={job}
                  setFailedState={setFailedState}
                  remove={() =>
                    setJobs((current) =>
                      current.filter((item) => item.id !== job.id)
                    )
                  }
                />
              ))}
            </ul>
          </details>
        </aside>
      )}
    </JobsContext.Provider>
  );
}