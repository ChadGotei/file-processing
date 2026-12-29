import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAvatar } from "../../api/user";

export const avatarQueryKey = (userId: number) => ["avatar", userId] as const;

export function useAvatar(userId: number) {
  return useQuery({ queryKey: avatarQueryKey(userId), queryFn: ({ signal }) => getAvatar(signal), retry: false });
}

export function useObjectUrl(blob: Blob | null | undefined) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) { setUrl(undefined); return; }
    const nextUrl = URL.createObjectURL(blob);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [blob]);
  return url;
}
