import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { startCompression, type CompressionFormat, type UserFile } from "../../api/files";
import { getApiErrorMessage } from "../../api/errors";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useAddJob } from "./jobs";

export function Compression({ file }: { file: UserFile; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [quality, setQuality] = useState(80);
  const [format, setFormat] = useState<CompressionFormat | "">("");
  const addJob = useAddJob();
  const start = useMutation({ mutationFn: () => startCompression(file.id, quality, format || undefined), onSuccess: (id) => { addJob({ id: String(id), filename: file.filename, originalSize: file.size, submittedAt: Date.now() }); setOpen(false); } });
  return <><Button size="sm" variant="secondary" onClick={() => { start.reset(); setOpen(true); }}>Compress</Button>
    <Modal isOpen={open} onClose={() => setOpen(false)} title="Compress image" description={file.filename}>
      <form onSubmit={(event) => { event.preventDefault(); start.mutate(); }} className="space-y-4">
        <label className="block text-sm text-slate-700">Quality (5–95)<input className="mt-1 block w-full rounded border border-slate-300 p-2" type="number" min={5} max={95} value={quality} onChange={(event) => setQuality(Number(event.target.value))} required /></label>
        <label className="block text-sm text-slate-700">Adjust quality<input className="mt-2 block w-full" type="range" min={5} max={95} value={quality} onChange={(event) => setQuality(Number(event.target.value))} /></label>
        <label className="block text-sm text-slate-700">Output format<select className="mt-1 block w-full rounded border border-slate-300 bg-white p-2" value={format} onChange={(event) => setFormat(event.target.value as CompressionFormat | "")}><option value="">Original</option><option value="jpeg">JPEG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>
        {start.error && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(start.error, "Unable to start compression. Please try again.")}</p>}
        <Button type="submit" isLoading={start.isPending}>Start compression</Button>
      </form>
    </Modal></>;
}
