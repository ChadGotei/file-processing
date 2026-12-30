import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { moveFile } from "../../api/folders";
import { getApiErrorMessage } from "../../api/errors";
import type { UserFile } from "../../api/files";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { LoadingState } from "../../components/ui/loading-state";
import { Breadcrumbs } from "./breadcrumbs";
import { FolderIcon } from "./folder-section";
import { invalidateDirectory, useDirectory } from "./use-directory";

export function MoveFile({ file, open: controlledOpen, onOpenChange }: { file: UserFile; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  function setOpen(value: boolean) { if (onOpenChange) onOpenChange(value); else setInternalOpen(value); }
  const [destination, setDestination] = useState<number | null>(null);
  const client = useQueryClient();
  const directory = useDirectory(destination, open);
  const mutation = useMutation({ mutationFn: (folderId: number | null) => moveFile(file.id, folderId), onSuccess: (moved) => {
    invalidateDirectory(client, file.folderId ?? null);
    invalidateDirectory(client, moved.folderId);
    void client.invalidateQueries({ queryKey: ["file", file.id] });
    toast.success("File moved."); setDestination(null); setOpen(false);
  } });
  function close() { if (!mutation.isPending) { setDestination(null); mutation.reset(); setOpen(false); } }
  return <>
    {controlledOpen === undefined && <button type="button" title="Move to folder" aria-label={`Move ${file.filename} to folder`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 md:h-9 md:w-9" onClick={() => { mutation.reset(); setDestination(null); setOpen(true); }}><FolderIcon /></button>}
    <Modal isOpen={open} onClose={close} title="Move file" description={`Choose a destination for “${file.filename}”.`}>
      <Breadcrumbs folderId={destination} onNavigate={setDestination} />
      <div className="mt-4 max-h-60 overflow-y-auto rounded-md border border-slate-200">
        {directory.isPending ? <LoadingState message="Loading folders" /> : directory.error ? <p role="alert" className="p-4 text-sm text-red-700">Unable to load folders. <button type="button" className="underline" onClick={() => void directory.refetch()}>Retry</button></p> : directory.data?.subfolders.length ? <ul>{directory.data.subfolders.map((folder) => <li key={folder.id}><button type="button" className="flex w-full items-center gap-2 border-b border-slate-100 px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50" onClick={() => setDestination(folder.id)}><FolderIcon /><span className="break-all">{folder.name}</span><span aria-hidden="true" className="ml-auto">›</span></button></li>)}</ul> : <p className="p-4 text-sm text-slate-500">No subfolders here.</p>}
      </div>
      {mutation.error && <p role="alert" className="mt-3 text-sm text-red-700">{getApiErrorMessage(mutation.error, "Unable to move this file. Please try again.")}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={mutation.isPending} onClick={close}>Cancel</Button><Button isLoading={mutation.isPending} disabled={destination === (file.folderId ?? null) || !!directory.error || directory.isPending} onClick={() => mutation.mutate(destination)}>Move here</Button></div>
    </Modal>
  </>;
}
