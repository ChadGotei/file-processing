import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { logout } from "../../api/auth";
import { LoadingState } from "../../components/ui/loading-state";
import { getInitials } from "../../utils/utils";
import { useAvatar, useObjectUrl } from "./use-avatar";

export function ProfileLink({ userId, name }: { userId: number; name: string }) {
  const avatar = useAvatar(userId);
  const url = useObjectUrl(avatar.data);
  const [failedUrl, setFailedUrl] = useState<string>();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signOut = useMutation({ mutationFn: logout, onSuccess: () => {
    queryClient.clear();
    toast.success("Signed out successfully.");
    navigate("/login", { replace: true });
  }, onError: () => toast.error("Unable to sign out. Please try again.") });

  useEffect(() => {
    if (!open) return;
    function handlePointer(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); }
    }
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("pointerdown", handlePointer); document.removeEventListener("keydown", handleKey); };
  }, [open]);

  return <div ref={containerRef} className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button ref={triggerRef} type="button" aria-label={`Account options for ${name}`} aria-expanded={open} aria-controls={menuId} title="Account options" onClick={() => setOpen((current) => !current)} className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-cyan-500 text-sm font-semibold text-white ring-2 ring-transparent transition hover:ring-blue-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
      {avatar.data && url && failedUrl !== url ? <img src={url} alt="" className="h-full w-full object-cover" onError={() => setFailedUrl(url)} /> : <span aria-hidden="true">{getInitials(name)}</span>}
    </button>
    {open && <div id={menuId} className="absolute right-0 z-20 mt-2 w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
      <Link to="/profile" onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">Profile</Link>
      <button type="button" disabled={signOut.isPending} onClick={() => signOut.mutate()} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-60">
        {signOut.isPending && <LoadingState compact message="Signing out" />}{signOut.isPending ? "Signing out" : "Sign out"}
      </button>
    </div>}
  </div>;
}
