// src/components/files/FileActions.tsx
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { deleteFile, getFileStreamUrl, renameFile, type UserFile } from "../../api/files";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { isViewable } from "../../utils/utils";
import { FilePreview } from "../../features/files/file-preview";
import { MoveFile } from "../../features/folders/move-file";

const menuItemClasses = "block w-full rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600";

export default function FileActions({ file, onChanged }: { file: UserFile; onChanged: () => void }) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [name, setName] = useState(file.filename);
  const [renameError, setRenameError] = useState<string | null>(null);

  useEffect(() => {
    if (!menuPosition) return;
    menuRef.current?.querySelector<HTMLElement>("button, a[href]")?.focus();
    function outside(event: Event) {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setMenuPosition(null);
    }
    function keydown(event: KeyboardEvent) {
      if (event.key === "Escape") { setMenuPosition(null); triggerRef.current?.focus(); }
    }
    function dismiss(event: Event) { if (event.target instanceof Node && menuRef.current?.contains(event.target)) return; setMenuPosition(null); }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", keydown);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); document.removeEventListener("keydown", keydown); window.removeEventListener("scroll", dismiss, true); window.removeEventListener("resize", dismiss); };
  }, [menuPosition]);

  function toggleMenu() {
    if (menuPosition) { setMenuPosition(null); return; }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const height = isViewable(file.mimeType) ? 216 : 176;
    const top = rect.bottom + height + 6 <= window.innerHeight ? rect.bottom + 6 : Math.max(8, rect.top - height - 6);
    setMenuPosition({ top, left: Math.max(8, Math.min(rect.right - 176, window.innerWidth - 184)) });
  }

  function choose(action: () => void) {
    setMenuPosition(null);
    triggerRef.current?.focus();
    action();
  }

  const renameMutation = useMutation({
    mutationFn: () => renameFile(file.id, name.trim()),
    onSuccess: () => {
      setIsRenaming(false);
      setRenameError(null);
      onChanged();
      toast.success("File renamed.");
    },
    onError: () => {
      setRenameError("Unable to rename this file.");
      toast.error("Unable to rename this file.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteFile(file.id),
    onSuccess: () => {
      setIsConfirmingDelete(false);
      onChanged();
      toast.success("File deleted.");
    },
    onError: () => toast.error("Unable to delete this file. Please try again."),
  });

  function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setRenameError("Enter a file name.");
      return;
    }
    setRenameError(null);
    renameMutation.mutate();
  }

  function openRename() {
    setName(file.filename);
    setRenameError(null);
    setIsRenaming(true);
  }

  function closeRename() {
    setName(file.filename);
    setRenameError(null);
    setIsRenaming(false);
  }

  return (
    <>
      <button ref={triggerRef} type="button" aria-label={`Options for ${file.filename}`} title="File options" aria-expanded={Boolean(menuPosition)} aria-controls={menuPosition ? menuId : undefined} onClick={toggleMenu} className="inline-flex h-9 w-9 items-center justify-center rounded-md text-xl leading-none text-slate-500 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">⋯</button>
      {menuPosition && createPortal(<div id={menuId} ref={menuRef} role="group" style={{ top: menuPosition.top, left: menuPosition.left }} className="fixed z-40 max-h-[calc(100vh-1rem)] w-44 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg" aria-label={`Actions for ${file.filename}`}>
        {isViewable(file.mimeType) && <button type="button" className={menuItemClasses} onClick={() => choose(() => setIsPreviewing(true))}>View</button>}
        <a href={getFileStreamUrl(file.id, "download")} className={menuItemClasses} onClick={() => setMenuPosition(null)}>Download</a>
        <button type="button" className={menuItemClasses} onClick={() => choose(() => setIsMoving(true))}>Move to folder</button>
        <button type="button" className={menuItemClasses} onClick={() => choose(openRename)}>Rename</button>
        <button type="button" className="block w-full rounded-md px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600" onClick={() => choose(() => setIsConfirmingDelete(true))}>Delete</button>
      </div>, document.body)}

      <FilePreview file={file} open={isPreviewing} onClose={() => setIsPreviewing(false)} />
      <MoveFile file={file} open={isMoving} onOpenChange={setIsMoving} />
      <Modal isOpen={isRenaming} onClose={closeRename} title="Rename file" description="Choose a new name for this file.">
        <form className="space-y-3" onSubmit={submitRename}>
          <input
            aria-label="New file name"
            autoFocus
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
          {renameError && <p className="text-xs text-red-700">{renameError}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button onClick={closeRename} type="button" variant="secondary">
              Cancel
            </Button>
            <Button isLoading={renameMutation.isPending} type="submit">
              Save
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        description={`Are you sure you want to delete “${file.filename}”? This cannot be undone.`}
        isOpen={isConfirmingDelete}
        onClose={() => setIsConfirmingDelete(false)}
        title="Delete file"
      >
        <div className="flex justify-end gap-2">
          <Button onClick={() => setIsConfirmingDelete(false)} type="button" variant="secondary">
            Cancel
          </Button>
          <Button isLoading={deleteMutation.isPending} onClick={() => deleteMutation.mutate()} type="button" variant="danger">
            Delete
          </Button>
        </div>
      </Modal>
    </>
  );
}
