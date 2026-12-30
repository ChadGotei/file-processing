import { api } from "./http";

export type FileTypeFilter = "pdf" | "docs" | "img";

export type UserFile = {
  id: number;
  filename: string;
  folderId: number | null;
  mimeType: string;
  size: number;
  driveFileId: string;
  createdAt: string;
};

type FilesResponse = {
  message: string;
  metadata: {
    total: number;
    page: number;
    limit: number;
  };
  data: UserFile[];
};

export type FileListParams = {
  page: number;
  limit: number;
  search?: string;
  type?: FileTypeFilter;
  folderId?: number | "root";
};

export async function getFiles(params: FileListParams) {
  const response = await api.get<FilesResponse>("/file/my-files", { params });
  return response.data;
}

export async function getFile(fileId: number) {
  const response = await api.get<{ message: string; data: UserFile }>(`/file/${fileId}/res`);
  return response.data.data;
}

export async function uploadFile(file: File, fileName: string, onProgress?: (percent: number) => void, signal?: AbortSignal, folderId?: number | null) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("fileName", fileName);
  if (folderId != null) formData.append("folderId", String(folderId));

  await api.post("/file/upload-file", formData, { signal, onUploadProgress: (event) => { if (event.total) onProgress?.(Math.floor(event.loaded / event.total * 100)); } });
}

export async function renameFile(fileId: number, fileName: string) {
  await api.patch(`/file/${fileId}`, { fileName });
}

export async function deleteFile(fileId: number) {
  await api.delete(`/file/${fileId}`);
}

export async function deleteFiles(fileIds: number[]) {
  await api.post('/file/del-multiple', { fileIds: fileIds.join(',') });
}

export type CompressionStatus = "waiting" | "waiting-children" | "delayed" | "active" | "completed" | "failed" | "paused" | "prioritized" | "unknown";
export type CompressionFormat = "jpeg" | "png" | "webp";
export type CompressionJob = { jobId: string; status: CompressionStatus; progress: number; result: UserFile | null; failedReason?: string };
export async function startCompression(fileId: number, quality: number, format?: CompressionFormat) {
  const response = await api.post<{ jobId: string }>(`/file/${fileId}/compress`, { quality, ...(format ? { format } : {}) });
  return response.data.jobId;
}
export async function getCompressionJob(jobId: string) {
  const response = await api.get<{ data: CompressionJob }>(`/jobs/compression/${jobId}`);
  return response.data.data;
}

export function getFileStreamUrl(fileId: number, mode: "view" | "download") {
  const baseUrl = api.defaults.baseURL?.replace(/\/$/, "") ?? "";
  return `${baseUrl}/file/${fileId}?mode=${mode}`;
}

export async function getFilePreview(fileId: number, signal?: AbortSignal) {
  const response = await api.get<Blob>(`/file/${fileId}`, { params: { mode: "view" }, responseType: "blob", signal });
  return response.data;
}
