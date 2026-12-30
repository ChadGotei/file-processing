import { type ChangeEvent, type DragEvent, type FormEvent, useRef, useState } from "react";
import { Button } from "../../components/ui/Button";
import { fileTypeLabel, formatFileSize } from "../../utils/file-utils";
import { useUploads } from "./uploads";
import { Modal } from "../../components/ui/Modal";

const allowedTypes = new Set(["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/jpeg", "image/png", "image/webp"]);
const maxFileSize = 10 * 1024 * 1024;
type Selection = { id: number; file: File; name: string };
function fileKey(file: File) { return `${file.name}\0${file.size}\0${file.lastModified}\0${file.type}`; }

export function FileUpload({ folderId, open, onClose }: { folderId: number | null; open: boolean; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const checking = useRef(false);
  const [selected, setSelected] = useState<Selection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const { enqueue } = useUploads();

  function addFiles(files: File[]) {
    const seen = new Set(selected.map((item) => fileKey(item.file)));
    const added: Selection[] = [];
    const problems: string[] = [];
    for (const file of files) {
      if (seen.has(fileKey(file))) { problems.push(`${file.name}: already selected.`); continue; }
      if (!allowedTypes.has(file.type)) { problems.push(`${file.name}: unsupported file type.`); continue; }
      if (file.size > maxFileSize) { problems.push(`${file.name}: exceeds 10 MB.`); continue; }
      seen.add(fileKey(file));
      added.push({ id: ++sequence.current, file, name: file.name });
    }
    setSelected((current) => [...current, ...added]);
    setError(problems.length ? problems.join(" ") : null);
    if (input.current) input.current.value = "";
  }

  function selectFile(event: ChangeEvent<HTMLInputElement>) { addFiles(Array.from(event.target.files ?? [])); }
  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault(); setIsDragging(false);
    if (!checking.current) addFiles(Array.from(event.dataTransfer.files));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking.current) return;
    if (!selected.length) { setError("Choose at least one file to upload."); return; }
    if (selected.some((item) => !item.name.trim())) { setError("Enter a name for each file."); return; }
    checking.current = true;
    setIsChecking(true);
    setError(null);
    const result = await enqueue(selected.map((item) => ({ file: item.file, name: item.name.trim() })), folderId);
    if (result) setError(result);
    else { setSelected([]); onClose(); }
    checking.current = false;
    setIsChecking(false);
  }

  return <Modal isOpen={open} onClose={() => { if (!isChecking) onClose(); }} title="Upload files" description="Add documents or images to this folder." medium>
    <form onSubmit={submit}>
    <label className={`block rounded-lg border border-dashed p-4 transition ${isDragging ? "border-blue-600 bg-blue-50" : "border-slate-300 bg-slate-50"}`}
      onDragEnter={(event) => { event.preventDefault(); if (!isChecking && Array.from(event.dataTransfer.types).includes("Files")) setIsDragging(true); }}
      onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = isChecking ? "none" : "copy"; }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false); }} onDrop={handleDrop}>
      <span className="text-sm font-medium text-slate-700">{isDragging ? "Drop your files here" : "Drag and drop files, or choose files"}</span>
      <input ref={input} multiple disabled={isChecking} type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp" onChange={selectFile} className="mt-2 block w-full cursor-pointer rounded-md border border-slate-300 bg-white text-sm text-slate-600 file:mr-3 file:border-0 file:border-r file:border-slate-200 file:bg-slate-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-100" />
      <span className="mt-2 block text-xs text-slate-500">PDF, Word, JPEG, PNG or WebP · Max 10 MB per file</span>
    </label>
    {selected.length > 0 && <ul className="mt-4 space-y-3">{selected.map((item) => <li key={item.id} className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 p-3">
      <label className="min-w-0 flex-1 text-sm font-medium text-slate-700">File name<input value={item.name} disabled={isChecking} onChange={(event) => setSelected((current) => current.map((entry) => entry.id === item.id ? { ...entry, name: event.target.value } : entry))} className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900" /></label>
      <div className="min-w-0 text-xs text-slate-500"><p className="break-all">{item.file.name}</p><p>{formatFileSize(item.file.size)} · {fileTypeLabel(item.file.type)}</p></div>
      <Button size="sm" variant="secondary" disabled={isChecking} onClick={() => setSelected((current) => current.filter((entry) => entry.id !== item.id))} aria-label={`Remove ${item.file.name}`}>Remove</Button>
    </li>)}</ul>}
    {error && <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    <div className="mt-5 flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={isChecking} onClick={onClose}>Cancel</Button><Button type="submit" isLoading={isChecking} loadingText="Checking storage">Upload {selected.length > 1 ? `${selected.length} files` : "file"}</Button></div>
    </form>
  </Modal>;
}
