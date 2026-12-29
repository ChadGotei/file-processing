import { api } from "./http";
import { getApiErrorStatus } from "./errors";

export type StorageUsage = { used: number; limit: number; available: number };

export async function changePassword(oldPassword: string, newPassword: string) {
  await api.post("/user/change-password", { oldPassword, newPassword });
}

export async function updateName(name: string) {
  const response = await api.patch<{ message: string; data: { id: number; name: string } }>("/user/name", { name });
  return response.data.data;
}

export async function getAvatar(signal?: AbortSignal): Promise<Blob | null> {
  try {
    const response = await api.get<Blob>("/user/avatar", { responseType: "blob", signal });
    return response.data;
  } catch (error) {
    if (getApiErrorStatus(error) === 404) return null;
    throw error;
  }
}

export async function uploadAvatar(file: File) {
  const body = new FormData();
  body.append("avatar", file);
  await api.post("/user/avatar", body);
}

export async function removeAvatar() {
  await api.delete("/user/avatar");
}

export async function getStorage() {
  const response = await api.get<{ message: string; data: StorageUsage }>("/user/storage");
  return response.data.data;
}
