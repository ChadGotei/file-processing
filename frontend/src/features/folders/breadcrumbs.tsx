import { Link } from "react-router-dom";
import { folderPath, useBreadcrumbs } from "./use-directory";

export function Breadcrumbs({ folderId, onNavigate }: { folderId: number | null; onNavigate?: (id: number | null) => void }) {
  const breadcrumbs = useBreadcrumbs(folderId);
  const items = [{ id: null, name: "Home" }, ...(breadcrumbs.data ?? [])];
  return <nav aria-label="Folder path" className="min-w-0 text-sm text-slate-600">
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">{items.map((item, index) => <li key={item.id ?? "root"} className="flex min-w-0 items-center gap-2">
      {index > 0 && <span aria-hidden="true" className="text-slate-400">/</span>}
      {item.id === folderId ? <span aria-current="page" className="break-all font-semibold text-slate-900">{item.name}</span> : onNavigate ? <button type="button" className="break-all underline-offset-4 hover:underline" onClick={() => onNavigate(item.id)}>{item.name}</button> : <Link className="break-all underline-offset-4 hover:underline" to={folderPath(item.id)}>{item.name}</Link>}
    </li>)}</ol>
    {folderId !== null && breadcrumbs.isPending && <p className="mt-1 text-xs">Loading path…</p>}
    {breadcrumbs.error && <p role="alert" className="mt-1 text-xs text-red-700">Unable to load path. <button type="button" className="underline" onClick={() => void breadcrumbs.refetch()}>Retry</button></p>}
  </nav>;
}
