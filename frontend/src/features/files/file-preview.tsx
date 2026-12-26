import { useEffect, useState } from "react";
import { AxiosError } from "axios";
import { getFilePreview, getFileStreamUrl } from "../../api/files";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";

type PreviewFile = { id: number; filename: string; mimeType: string };

export function FilePreview({ file, open, onClose }: { file: PreviewFile; open: boolean; onClose: () => void }) {
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setUrl(undefined);
    setError(undefined);
    void getFilePreview(file.id, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      setError(reason instanceof AxiosError && reason.response?.status === 401 ? "Your session has expired. Please sign in again." : "Unable to load this preview. Please try again.");
    });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [open, file.id, attempt]);

  return <Modal isOpen={open} onClose={onClose} title={file.filename} wide>
    <div className="mb-4 flex flex-wrap justify-end gap-2">
      <a className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" href={getFileStreamUrl(file.id, "download")}>Download</a>
      <Button variant="secondary" size="sm" onClick={onClose}>Close</Button>
    </div>
    <div className="flex h-[min(65vh,700px)] items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
      {error ? <div className="p-6 text-center" role="alert"><p className="text-sm text-red-700">{error}</p><Button className="mt-3" size="sm" variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Try again</Button></div>
        : !url ? <p role="status" className="text-sm text-slate-600">Loading preview…</p>
        : file.mimeType === "application/pdf" ? <iframe className="h-full w-full" src={url} title={`Preview of ${file.filename}`} />
        : <img className="max-h-full max-w-full object-contain" src={url} alt={`Preview of ${file.filename}`} onError={() => setError("Unable to display this image.")} />}
    </div>
  </Modal>;
}
