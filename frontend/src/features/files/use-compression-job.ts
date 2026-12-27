import { useQuery } from "@tanstack/react-query";
import { getCompressionJob, type CompressionJob } from "../../api/files";
import { isTemporaryApiError } from "../../api/errors";

export const compressionJobKey = (id: string) => ["compression", id] as const;
export const shouldRetryCompression = (count: number, error: unknown) => isTemporaryApiError(error) && count < 3;
export function compressionPollInterval(state: { error: unknown; errorUpdateCount: number; data?: CompressionJob }) {
  if (state.error) return isTemporaryApiError(state.error) ? Math.min(2000 * 2 ** Math.min(state.errorUpdateCount, 4), 30000) : false;
  return state.data?.status === "completed" || state.data?.status === "failed" ? false : 2000;
}

export function useCompressionJob(id: string) {
  return useQuery({
    queryKey: compressionJobKey(id),
    queryFn: () => getCompressionJob(id),
    retry: shouldRetryCompression,
    retryDelay: (attempt) => Math.min(2000 * 2 ** attempt, 30000),
    refetchInterval: (query) => compressionPollInterval(query.state),
    refetchIntervalInBackground: true,
  });
}
