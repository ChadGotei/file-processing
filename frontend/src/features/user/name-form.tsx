import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateName } from "../../api/user";
import { getApiErrorMessage } from "../../api/errors";
import type { User } from "../../api/auth";
import { currentUserQueryKey } from "../auth/use-current-user";
import { Button } from "../../components/ui/Button";
import toast from "react-hot-toast";

export function NameForm({ user }: { user: User }) {
  const [name, setName] = useState(user.name);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const mutation = useMutation({ mutationFn: updateName, onSuccess: (updated) => {
    queryClient.setQueryData<User>(currentUserQueryKey, (current) => current ? { ...current, name: updated.name } : current);
    setName(updated.name);
    toast.success("Name updated.");
  }, onError: (reason) => setError(getApiErrorMessage(reason, "Unable to update your name.")) });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 100) { setError("Name must be between 2 and 100 characters."); return; }
    setError(""); mutation.mutate(trimmed);
  }
  return <form className="mt-4 space-y-3" onSubmit={submit}>
    <label className="block text-sm font-medium text-slate-700">Display name<input className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900" value={name} maxLength={100} onChange={(event) => { setName(event.target.value); setError(""); }} aria-invalid={!!error} aria-describedby={error ? "name-error" : undefined} /></label>
    {error && <p id="name-error" role="alert" className="text-sm text-red-700">{error}</p>}
    <Button type="submit" size="sm" isLoading={mutation.isPending} disabled={name.trim() === user.name}>Save name</Button>
  </form>;
}
