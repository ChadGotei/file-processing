import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { uploadFile } from "../../api/files";
import { getStorage } from "../../api/user";
import { getApiErrorMessage } from "../../api/errors";
import { storageQueryKey } from "../user/storage-usage";
import { UploadQueue, type UploadItem } from "./upload-queue";
import { invalidateDirectory } from "../folders/use-directory";

type SelectedFile = { file: File; name: string };
type UploadContextValue = { items: UploadItem[]; enqueue: (files: SelectedFile[], folderId: number | null) => Promise<string | null>; cancel: (id: string) => void; retry: (id: string) => void; clearCompleted: () => void };
const UploadContext = createContext<UploadContextValue | null>(null);
export function useUploads() {
  const value = useContext(UploadContext);
  if (!value) throw new Error("Upload provider is missing");
  return value;
}

function fileKey(file: File) { return `${file.name}\0${file.size}\0${file.lastModified}\0${file.type}`; }

export function UploadsProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const changedFolders = useRef(new Set<number | null>());
  const mounted = useRef(false);
  const submitting = useRef(false);
  const [queue] = useState(() => {
    function refresh(folderId: number | null) {
      changedFolders.current.add(folderId);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        for (const id of changedFolders.current) invalidateDirectory(queryClient, id);
        changedFolders.current.clear();
        void queryClient.invalidateQueries({ queryKey: storageQueryKey });
      }, 600);
    }
    return new UploadQueue(uploadFile, refresh, refresh);
  });
  const items = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  useEffect(() => {
    mounted.current = true;
    queue.activate();
    return () => { mounted.current = false; clearTimeout(timer.current); changedFolders.current.clear(); queue.deactivate(); };
  }, [queue]);

  async function enqueue(files: SelectedFile[], folderId: number | null) {
    if (submitting.current) return "Please wait while the selection is checked.";
    submitting.current = true;
    try {
      const storage = await queryClient.fetchQuery({ queryKey: storageQueryKey, queryFn: getStorage, staleTime: 0 });
      if (!mounted.current) return "Upload cancelled.";
      const pending = queue.getSnapshot().filter((item) => ["waiting", "uploading", "processing"].includes(item.status) || queue.isActive(item.id));
      const existing = new Set(pending.map((item) => fileKey(item.file)));
      for (const entry of files) {
        const key = fileKey(entry.file);
        if (existing.has(key)) return "A selected file is already selected, waiting or uploading.";
        existing.add(key);
      }
      const required = [...pending.map((item) => item.file), ...files.map((entry) => entry.file)].reduce((sum, file) => sum + file.size, 0);
      if (required > storage.available) return "The selected files and pending uploads exceed your available storage.";
      queue.add(files, folderId);
      return null;
    } catch (error) {
      return getApiErrorMessage(error, "Unable to check available storage. Please try again.");
    } finally { submitting.current = false; }
  }

  return <UploadContext.Provider value={{ items, enqueue, cancel: (id) => queue.cancel(id), retry: (id) => queue.retry(id), clearCompleted: () => queue.clearCompleted() }}>{children}</UploadContext.Provider>;
}
