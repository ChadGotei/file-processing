import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { startCompression, type UserFile } from "../../api/files";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { useAddJob } from "./jobs";

export function Compression({ file }: { file: UserFile; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [quality, setQuality] = useState(80);
  const addJob = useAddJob();
  const start = useMutation({ mutationFn: () => startCompression(file.id, quality), onSuccess: (id) => { addJob({ id: String(id), filename: file.filename }); setOpen(false); } });
  return <><Button size="sm" variant="secondary" onClick={() => { start.reset(); setOpen(true); }}>Compress</Button>
    <Modal isOpen={open} onClose={() => setOpen(false)} title="Compress image" description={file.filename}>
      <form onSubmit={(event) => { event.preventDefault(); start.mutate(); }} className="space-y-4">
        <label className="block text-sm text-slate-700">Quality (5–95)<input className="mt-1 block w-full rounded border border-slate-300 p-2" type="number" min={5} max={95} value={quality} onChange={(event) => setQuality(Number(event.target.value))} required /></label>
        {start.error && <p role="alert" className="text-sm text-red-700">{start.error instanceof AxiosError ? start.error.response?.data?.message ?? start.error.message : start.error.message}</p>}
        <Button type="submit" isLoading={start.isPending}>Start compression</Button>
      </form>
    </Modal></>;
}
