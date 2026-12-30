import { useQuery, type QueryClient } from "@tanstack/react-query";
import { getBreadcrumbs, getFolderContents } from "../../api/folders";
import type { FileListParams } from "../../api/files";

export const directoryKey = (id: number | null) => ["directory", id] as const;
export const breadcrumbsKey = (id: number | null) => ["breadcrumbs", id] as const;
export const folderPath = (id: number | null) => id === null ? "/files" : `/folders/${id}`;
export function useDirectory(id: number | null, enabled = true) {
  return useQuery({ queryKey: directoryKey(id), queryFn: () => getFolderContents(id), enabled, retry: false });
}
export function useBreadcrumbs(id: number | null, enabled = true) {
  return useQuery({ queryKey: breadcrumbsKey(id), queryFn: () => getBreadcrumbs(id!), enabled: enabled && id !== null, retry: false });
}
export function invalidateDirectory(client: QueryClient, id: number | null) {
  void client.invalidateQueries({ queryKey: directoryKey(id) });
  void client.invalidateQueries({ queryKey: ["files"], predicate: (query) => (query.queryKey[1] as FileListParams | undefined)?.folderId === (id ?? "root") });
}
