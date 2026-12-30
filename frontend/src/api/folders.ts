import { api } from "./http";

export type Folder = { id: number; name: string; desc: string | null; parentId: number | null; ownerId: number; createdAt: string; updatedAt: string };
export type FolderContents = { currentFolder: Folder | null; subfolders: Folder[]; files: { id: number; filename: string; folderId: number | null; mimeType: string; size: number; createdAt: string }[] };
export type Breadcrumb = { id: number; name: string };

export async function getFolderContents(id: number | null) {
  const response = await api.get<{ data: FolderContents }>(id === null ? "/folder/contents" : `/folder/${id}/contents`);
  return response.data.data;
}
export async function getBreadcrumbs(id: number) {
  const response = await api.post<{ data: Breadcrumb[] }>(`/folder/${id}/breadcrumbs`);
  return response.data.data;
}
export async function createFolder(name: string, desc: string | null, parentId: number | null) {
  const response = await api.post<{ data: { id: number; name: string; desc: string | null } }>("/folder/", { name, desc, parentId });
  return response.data.data;
}
export async function renameFolder(id: number, name: string) {
  const response = await api.patch<{ data: { id: number; name: string } }>(`/folder/rename/${id}`, { name });
  return response.data.data;
}
export async function deleteFolder(id: number) { await api.delete(`/folder/${id}`); }
export async function moveFile(fileId: number, folderId: number | null) {
  const response = await api.post<{ data: { id: number; filename: string; folderId: number | null } }>(`/folder/${fileId}/move`, { folderId });
  return response.data.data;
}
