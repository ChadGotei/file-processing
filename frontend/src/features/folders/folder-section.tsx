import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { createFolder, deleteFolder, renameFolder, type Breadcrumb, type Folder } from "../../api/folders";
import { getApiErrorMessage, getApiErrorStatus } from "../../api/errors";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { directoryKey, folderPath } from "./use-directory";
import { FileUpload } from "../files/file-upload";

export function FolderIcon() {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9l-.81-1.2A2 2 0 0 0 7.94 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></svg>;
}

function FolderArtwork() {
  return <svg aria-hidden="true" viewBox="0 0 104 80" className="h-16 w-20" fill="none"><path d="M7 18a8 8 0 0 1 8-8h25l8 9h41a8 8 0 0 1 8 8v39a8 8 0 0 1-8 8H15a8 8 0 0 1-8-8V18Z" fill="#6656C6" /><path d="M7 33a8 8 0 0 1 8-8h74a8 8 0 0 1 8 8v33a8 8 0 0 1-8 8H15a8 8 0 0 1-8-8V33Z" fill="#9B8CE9" /><path d="M15 25h74a8 8 0 0 1 8 8v2H7v-2a8 8 0 0 1 8-8Z" fill="#B5AAF1" /></svg>;
}

export function FolderSection({ folderId, folders, view, onViewChange }: { folderId: number | null; folders: Folder[]; view: "grid" | "list"; onViewChange: (view: "grid" | "list") => void }) {
  const client = useQueryClient();
  const [mode, setMode] = useState<"create" | "rename" | "delete" | null>(null);
  const [target, setTarget] = useState<Folder | null>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [error, setError] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [menuId, setMenuId] = useState<number | null>(null);
  const mutation = useMutation({ mutationFn: async () => {
    if (mode === "create") return createFolder(name.trim(), desc.trim() || null, folderId);
    if (mode === "rename" && target) return renameFolder(target.id, name.trim());
    if (mode === "delete" && target) return deleteFolder(target.id);
    throw new Error("No folder selected");
  }, onSuccess: () => {
    void client.invalidateQueries({ queryKey: directoryKey(folderId) });
    if (mode === "rename" && target) {
      void client.invalidateQueries({ queryKey: ["breadcrumbs"], predicate: (query) => query.queryKey[1] === target.id || (query.state.data as Breadcrumb[] | undefined)?.some((item) => item.id === target.id) === true });
      void client.invalidateQueries({ queryKey: ["directory", target.id] });
    }
    if (mode === "delete") {
      void client.invalidateQueries({ queryKey: ["directory"] });
      void client.invalidateQueries({ queryKey: ["files"] });
      void client.invalidateQueries({ queryKey: ["breadcrumbs"] });
    }
    toast.success(mode === "create" ? "Folder created." : mode === "rename" ? "Folder renamed." : "Folder deleted.");
    setMode(null); setTarget(null);
  }, onError: (reason) => setError(getApiErrorStatus(reason) === 409 ? "A folder with this name already exists here." : getApiErrorMessage(reason, "Unable to update the folder. Please try again.")) });

  function open(next: "create" | "rename" | "delete", folder?: Folder) {
    mutation.reset(); setMenuId(null); setTarget(folder ?? null); setName(folder?.name ?? ""); setDesc(""); setError(""); setMode(next);
  }
  function close() { if (!mutation.isPending) setMode(null); }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || name.trim().length > 255 || /[/\\]/.test(name)) { setError("Enter a folder name of up to 255 characters without slashes."); return; }
    setError(""); mutation.mutate();
  }
  return <section className="mt-6" aria-labelledby="folder-heading">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-baseline gap-2"><h2 id="folder-heading" className="text-base font-semibold text-slate-900">Folders</h2><span className="text-xs text-slate-500">{folders.length}</span></div><div className="flex flex-wrap items-center gap-2"><div role="group" aria-label="File and folder view" className="flex rounded-md border border-slate-300 bg-white p-0.5"><button type="button" aria-label="Grid view" title="Grid view" aria-pressed={view === "grid"} onClick={() => onViewChange("grid")} className={`rounded px-2 py-1 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${view === "grid" ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50"}`}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg></button><button type="button" aria-label="List view" title="List view" aria-pressed={view === "list"} onClick={() => onViewChange("list")} className={`rounded px-2 py-1 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 ${view === "list" ? "bg-blue-50 text-blue-700" : "text-slate-500 hover:bg-slate-50"}`}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg></button></div><Button size="sm" variant="secondary" onClick={() => open("create")}><span aria-hidden="true" className="text-base leading-none">＋</span> New folder</Button><Button size="sm" aria-haspopup="dialog" onClick={() => setUploadOpen(true)}><span aria-hidden="true">↑</span> Upload files</Button></div></div>
    <FileUpload folderId={folderId} open={uploadOpen} onClose={() => setUploadOpen(false)} />
    {folders.length > 0 ? <ul className={view === "grid" ? "mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" : "mt-4 space-y-2"}>{folders.map((folder) => <li key={folder.id} className="relative min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300 hover:shadow-md">
      <Link to={folderPath(folder.id)} aria-label={`Open folder ${folder.name}`} className={view === "grid" ? "group flex min-h-36 flex-col items-start rounded-xl p-4 pr-9 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600" : "flex min-w-0 items-center gap-3 rounded-xl px-4 py-3 pr-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"}>
        {view === "grid" ? <><FolderArtwork /><span className="mt-3 w-full truncate text-sm font-semibold text-slate-900" title={folder.name}>{folder.name}</span><span className="mt-1 text-xs text-slate-500">Folder</span></> : <><span className="shrink-0 text-blue-700"><FolderIcon /></span><span className="min-w-0 truncate text-sm font-medium text-slate-900" title={folder.name}>{folder.name}</span><span className="ml-auto text-xs text-slate-500">Folder</span></>}
      </Link>
      <div className="absolute right-2 top-2" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMenuId(null); }} onKeyDown={(event) => { if (event.key === "Escape") { setMenuId(null); event.currentTarget.querySelector<HTMLButtonElement>("button")?.focus(); } }}>
        <button type="button" aria-label={`Options for ${folder.name}`} aria-expanded={menuId === folder.id} className="flex h-8 w-8 items-center justify-center rounded-md text-lg leading-none text-slate-500 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600" onClick={() => setMenuId((current) => current === folder.id ? null : folder.id)}>⋯</button>
        {menuId === folder.id && <div className="absolute right-0 z-20 mt-1 w-32 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"><button type="button" className="block w-full rounded px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100" onClick={() => open("rename", folder)}>Rename</button><button type="button" className="block w-full rounded px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50" onClick={() => open("delete", folder)}>Delete</button></div>}
      </div>
    </li>)}</ul> : <p className="mt-4 text-sm text-slate-500">No folders here yet.</p>}
    <Modal isOpen={mode !== null} onClose={close} title={mode === "create" ? "New folder" : mode === "rename" ? "Rename folder" : "Delete folder"} description={mode === "delete" ? `Delete “${target?.name}” and its subfolders? Files inside them will be moved to Home. This cannot be undone.` : undefined}>
      {mode === "delete" ? <><p className="text-sm text-red-700" role="alert">{error}</p><div className="mt-4 flex justify-end gap-2"><Button variant="secondary" disabled={mutation.isPending} onClick={close}>Cancel</Button><Button variant="danger" isLoading={mutation.isPending} onClick={() => mutation.mutate()}>Delete</Button></div></> : <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm text-slate-700">Folder name<input autoFocus value={name} maxLength={255} onChange={(event) => { setName(event.target.value); setError(""); }} className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900" /></label>
        {mode === "create" && <label className="block text-sm text-slate-700">Description (optional)<textarea value={desc} maxLength={512} onChange={(event) => setDesc(event.target.value)} className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900" /></label>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" disabled={mutation.isPending} onClick={close}>Cancel</Button><Button type="submit" isLoading={mutation.isPending} disabled={mode === "rename" && name.trim() === target?.name}>{mode === "create" ? "Create" : "Save"}</Button></div>
      </form>}
    </Modal>
  </section>;
}
