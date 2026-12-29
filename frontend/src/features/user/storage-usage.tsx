import { useQuery } from "@tanstack/react-query";
import { getStorage } from "../../api/user";
import { formatFileSize } from "../../utils/file-utils";
import { LoadingState } from "../../components/ui/loading-state";

export const storageQueryKey = ["storage"] as const;

export function StorageUsage() {
  const { data, error, isPending, refetch } = useQuery({ queryKey: storageQueryKey, queryFn: getStorage });
  return <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="storage-heading">
    <h2 id="storage-heading" className="text-base font-semibold text-slate-900">Storage</h2>
    {isPending ? <div className="mt-3 text-slate-600"><LoadingState compact showMessage message="Loading storage" /></div>
      : error || !data ? <p className="mt-3 text-sm text-slate-600">Unable to load storage usage. <button type="button" className="underline" onClick={() => void refetch()}>Try again</button></p>
      : <div className="mt-3 space-y-2 text-sm text-slate-600">
        <p>{formatFileSize(data.used)} used of {formatFileSize(data.limit)}</p>
        <progress aria-label="Storage used" className="block w-full accent-blue-600" max={100} value={data.limit > 0 ? Math.min(100, Math.max(0, data.used / data.limit * 100)) : 0} />
        <p>{formatFileSize(data.available)} available · {data.limit > 0 ? (data.used / data.limit * 100).toFixed(1) : "0.0"}% used</p>
      </div>}
  </section>;
}
