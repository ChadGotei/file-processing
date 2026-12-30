import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deleteFile, getFile, getFileStreamUrl } from "../api/files";
import { getApiErrorMessage } from "../api/errors";
import toast from "react-hot-toast";
import { Brand } from "../components/brand";
import { Button } from "../components/ui/Button";
import { LoadingState } from "../components/ui/loading-state";
import { Modal } from "../components/ui/Modal";
import { Compression } from "../features/files/compression";
import { FilePreview } from "../features/files/file-preview";
import { fileTypeLabel, formatDate, formatFileSize } from "../utils/file-utils";
import { isViewable } from "../utils/utils";
import { storageQueryKey } from "../features/user/storage-usage";
import { folderPath, invalidateDirectory } from "../features/folders/use-directory";
import { MoveFile } from "../features/folders/move-file";

export function FileDetailPage() {
  const { fileId = "" } = useParams();
  const id = Number(fileId);
  const validId = /^\d+$/.test(fileId) && Number.isSafeInteger(id) && id > 0;
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: file, error, isPending, refetch } = useQuery({ queryKey: ["file", id], queryFn: () => getFile(id), enabled: validId, retry: false });
  const deletion = useMutation({ mutationFn: () => deleteFile(id), onSuccess: () => {
    void queryClient.invalidateQueries({ queryKey: ["file", id], refetchType: "none" });
    invalidateDirectory(queryClient, file?.folderId ?? null);
    void queryClient.invalidateQueries({ queryKey: storageQueryKey });
    toast.success("File deleted.");
    navigate(folderPath(file?.folderId ?? null), { replace: true });
  } });

  return <section className="mx-auto max-w-6xl">
    <Brand />
    <Link to={folderPath(file?.folderId ?? null)} className="mt-5 inline-block text-sm font-medium text-slate-600 underline underline-offset-4">← Back to files</Link>
    {!validId ? <p role="alert" className="mt-6 text-sm text-red-700">Invalid file address.</p>
      : isPending ? <LoadingState message="Loading file" />
      : error || !file ? <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6"><p role="alert" className="text-sm text-slate-600">Unable to load this file. It may no longer exist, or you may not have access.</p><Button className="mt-4" size="sm" variant="secondary" onClick={() => void refetch()}>Try again</Button></div>
      : <>
        <header className="mt-6 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="min-w-0"><p className="text-sm font-medium text-slate-500">File details</p><h1 className="mt-1 break-all text-2xl font-semibold tracking-tight text-slate-900">{file.filename}</h1><p className="mt-2 text-sm text-slate-600">{fileTypeLabel(file.mimeType)} · {formatFileSize(file.size)} · Uploaded {formatDate(file.createdAt)}</p></div>
          <div className="flex flex-wrap items-center gap-2">{isViewable(file.mimeType) && <Button size="sm" variant="secondary" onClick={() => setPreviewOpen(true)}>View file</Button>}<a href={getFileStreamUrl(file.id, "download")} className="inline-flex items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-50">Download</a><MoveFile file={file} /><Button size="sm" variant="danger" onClick={() => { deletion.reset(); setConfirmDelete(true); }}>Delete</Button></div>
        </header>
        <section className="mt-7" aria-labelledby="operations-heading"><h2 id="operations-heading" className="text-lg font-semibold text-slate-900">Operations</h2><p className="mt-1 text-sm text-slate-600">Choose an operation for this file.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {file.mimeType.startsWith("image/") && <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-semibold text-slate-900">Compress image</h3><p className="mt-2 text-sm text-slate-600">Adjust image quality and output format.</p><div className="mt-4"><Compression file={file} /></div></article>}
            {[1, 2].map((item) => <article key={item} className="rounded-xl border border-dashed border-slate-300 bg-white p-5"><h3 className="font-semibold text-slate-700">Future operation</h3><p className="mt-2 text-sm text-slate-500">More file operations will appear here.</p><span className="mt-4 inline-block text-xs font-medium text-slate-500">Coming soon</span></article>)}
          </div>
        </section>
        <FilePreview file={file} open={previewOpen} onClose={() => setPreviewOpen(false)} />
        <Modal isOpen={confirmDelete} onClose={() => { if (!deletion.isPending) setConfirmDelete(false); }} title="Delete file" description={`Are you sure you want to delete “${file.filename}”? This cannot be undone.`}>
          {deletion.error && <p role="alert" className="mb-4 text-sm text-red-700">{getApiErrorMessage(deletion.error, "Unable to delete this file. Please try again.")}</p>}
          <div className="flex justify-end gap-2"><Button variant="secondary" disabled={deletion.isPending} onClick={() => setConfirmDelete(false)}>Cancel</Button><Button variant="danger" isLoading={deletion.isPending} onClick={() => deletion.mutate()}>Delete</Button></div>
        </Modal>
      </>}
  </section>;
}
