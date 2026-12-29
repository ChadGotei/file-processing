import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage, getApiErrorStatus } from "../../api/errors";
import { removeAvatar, uploadAvatar } from "../../api/user";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { getInitials } from "../../utils/utils";
import toast from "react-hot-toast";
import { avatarQueryKey, useAvatar, useObjectUrl } from "./use-avatar";

export function AvatarManager({ userId, name }: { userId: number; name: string }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const key = avatarQueryKey(userId);
  const avatar = useAvatar(userId);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const avatarUrl = useObjectUrl(avatar.data);
  const previewUrl = useObjectUrl(file);
  const upload = useMutation({ mutationFn: uploadAvatar, onSuccess: async (_result, uploadedFile) => {
    queryClient.setQueryData(key, uploadedFile);
    setFile(null); setError("");
    if (input.current) input.current.value = "";
    toast.success("Profile picture updated.");
    await queryClient.invalidateQueries({ queryKey: key });
  }, onError: (reason) => setError(getApiErrorStatus(reason) === 400 ? "This image could not be used. Choose a valid JPEG, PNG, or WebP image under 25 megapixels." : getApiErrorStatus(reason) === 409 ? "Your picture changed elsewhere. Please try again." : getApiErrorMessage(reason, "Unable to upload your picture.")) });
  const remove = useMutation({ mutationFn: removeAvatar, onSuccess: () => {
    queryClient.setQueryData(key, null);
    setConfirmRemoval(false); setFile(null); setError("");
    if (input.current) input.current.value = "";
  }, onError: (reason) => setError(getApiErrorStatus(reason) === 409 ? "Your picture changed elsewhere. Please try again." : getApiErrorMessage(reason, "Unable to remove your picture.")) });
  const busy = upload.isPending || remove.isPending;

  function chooseFile(selected: File | undefined) {
    setError("");
    if (!selected) { setFile(null); return; }
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) { setFile(null); if (input.current) input.current.value = ""; setError("Choose a JPEG, PNG, or WebP image."); return; }
    if (selected.size > 10 * 1024 * 1024) { setFile(null); if (input.current) input.current.value = ""; setError("The image must be 10 MB or smaller."); return; }
    setFile(selected);
  }

  return <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="avatar-heading">
    <h2 id="avatar-heading" className="font-semibold text-slate-900">Profile picture</h2>
    <div className="mt-4 flex flex-wrap items-center gap-4">
      {previewUrl || (avatar.data && avatarUrl) ? <img src={previewUrl || avatarUrl} alt={previewUrl ? "New profile picture preview" : "Your profile picture"} className="h-20 w-20 rounded-full object-cover" /> : <span aria-label="No profile picture" className="flex h-20 w-20 items-center justify-center rounded-full bg-cyan-500 text-xl font-semibold text-white">{getInitials(name)}</span>}
      <div className="min-w-0 flex-1 space-y-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" tabIndex={-1} aria-label="Choose a profile picture" onChange={(event) => chooseFile(event.target.files?.[0])} />
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>{avatar.data ? "Change picture" : "Choose picture"}</Button>
        {file && <p className="break-all text-sm text-slate-600">Selected: {file.name}</p>}
        <p className="text-xs text-slate-500">JPEG, PNG or WebP · Up to 10 MB and 25 megapixels</p>
      </div>
    </div>
    {avatar.isLoading && <p className="mt-3 text-sm text-slate-500">Loading picture…</p>}
    {avatar.error && <p className="mt-3 text-sm text-red-700" role="alert">{getApiErrorMessage(avatar.error, "Unable to load your picture.")} <button type="button" className="underline" onClick={() => void avatar.refetch()}>Retry</button></p>}
    {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
    <div className="mt-4 flex flex-wrap gap-2">
      {file && <><Button size="sm" isLoading={upload.isPending} disabled={busy} onClick={() => upload.mutate(file)}>Save picture</Button><Button size="sm" variant="secondary" disabled={busy} onClick={() => { setFile(null); setError(""); if (input.current) input.current.value = ""; }}>Cancel</Button></>}
      {avatar.data && <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirmRemoval(true)}>Remove picture</Button>}
    </div>
    <Modal isOpen={confirmRemoval} onClose={() => { if (!remove.isPending) setConfirmRemoval(false); }} title="Remove profile picture" description="Your initials will be shown instead.">
      <div className="flex justify-end gap-2"><Button variant="secondary" disabled={remove.isPending} onClick={() => setConfirmRemoval(false)}>Cancel</Button><Button variant="danger" isLoading={remove.isPending} onClick={() => remove.mutate()}>Remove</Button></div>
    </Modal>
  </section>;
}
