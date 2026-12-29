import axios from "axios";

export function getApiErrorStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function isTemporaryApiError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === undefined || status === 408 || status === 429 || status >= 500;
}

export function getApiErrorMessage(error: unknown, fallback: string, sessionExpired = true): string {
  if (!axios.isAxiosError(error)) return fallback;
  const status = error.response?.status;
  if (status === undefined) return "Unable to connect. Check your connection and try again.";
  if (status === 401) return sessionExpired ? "Your session has expired. Please sign in again." : fallback;
  if (status === 403) return "You don't have access to this item.";
  if (status === 409) return "An account with this email already exists.";
  if (status === 429) return "Too many requests. Please try again shortly.";
  if (status === 413 && error.response?.data?.message === "Storage limit exceeded") return "Not enough storage space. Delete files to free up space and try again.";
  if (status >= 500) return "The service is temporarily unavailable. Please try again.";
  return fallback;
}
