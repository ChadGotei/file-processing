import { getApiErrorMessage, getApiErrorStatus } from "../../api/errors";

export type UploadStatus = "waiting" | "uploading" | "processing" | "completed" | "failed" | "cancelled";
export type UploadItem = { id: string; file: File; name: string; folderId: number | null; status: UploadStatus; progress: number | null; started?: boolean; error?: string };
type UploadRequest = (file: File, name: string, onProgress: (percent: number) => void, signal: AbortSignal, folderId: number | null) => Promise<void>;

export class UploadQueue {
  private items: UploadItem[] = [];
  private active = new Map<string, AbortController>();
  private listeners = new Set<() => void>();
  private sequence = 0;
  private enabled = false;
  private generation = 0;

  constructor(private request: UploadRequest, private onSuccess: (folderId: number | null) => void, private onUncertain: (folderId: number | null) => void) {}

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  getSnapshot = () => this.items;
  isActive(id: string) { return this.active.has(id); }
  private emit() { for (const listener of this.listeners) listener(); }
  private update(id: string, changes: Partial<UploadItem>) { this.items = this.items.map((item) => item.id === id ? { ...item, ...changes } : item); this.emit(); }
  activate() { this.enabled = true; this.pump(); }
  deactivate() {
    this.enabled = false;
    this.generation++;
    for (const controller of this.active.values()) controller.abort();
    this.active.clear();
    this.items = [];
    this.emit();
  }
  add(files: { file: File; name: string }[], folderId: number | null = null) {
    if (!this.enabled) return;
    const entries: UploadItem[] = files.map(({ file, name }) => ({ id: `${Date.now()}-${++this.sequence}`, file, name, folderId, status: "waiting", progress: null }));
    this.items = [...this.items, ...entries];
    this.emit();
    this.pump();
  }
  cancel(id: string) {
    const item = this.items.find((entry) => entry.id === id);
    if (!item || !["waiting", "uploading", "processing"].includes(item.status)) return;
    this.update(id, { status: "cancelled", error: undefined });
    const controller = this.active.get(id);
    if (controller) { controller.abort(); this.onUncertain(item.folderId); }
    this.pump();
  }
  retry(id: string) {
    const item = this.items.find((entry) => entry.id === id);
    if (!item || item.status !== "failed" || this.active.has(id)) return;
    this.update(id, { status: "waiting", progress: null, error: undefined });
    this.pump();
  }
  clearCompleted() { this.items = this.items.filter((item) => item.status !== "completed"); this.emit(); }
  private pump() {
    while (this.enabled && this.active.size < 3) {
      const item = this.items.find((entry) => entry.status === "waiting" && !this.active.has(entry.id));
      if (!item) break;
      const controller = new AbortController();
      const generation = this.generation;
      this.active.set(item.id, controller);
      this.update(item.id, { status: "uploading", started: true });
      void this.request(item.file, item.name, (percent) => {
        if (generation !== this.generation || controller.signal.aborted) return;
        const previous = this.items.find((entry) => entry.id === item.id)?.progress ?? 0;
        const progress = Math.max(previous, Math.min(100, Math.max(0, percent)));
        this.update(item.id, { progress, status: progress >= 100 ? "processing" : "uploading" });
      }, controller.signal, item.folderId).then(() => {
        if (generation !== this.generation) return;
        if (!controller.signal.aborted) this.update(item.id, { status: "completed" });
        this.onSuccess(item.folderId);
      }).catch((error: unknown) => {
        if (generation !== this.generation || controller.signal.aborted) return;
        const uncertain = getApiErrorStatus(error) === undefined;
        if (uncertain) this.onUncertain(item.folderId);
        this.update(item.id, { status: "failed", error: getApiErrorMessage(error, "Unable to upload this file. Please try again.") + (uncertain ? " Check your files before retrying; the server may have saved it." : "") });
      }).finally(() => {
        if (generation !== this.generation) return;
        this.active.delete(item.id);
        this.pump();
      });
    }
  }
}
