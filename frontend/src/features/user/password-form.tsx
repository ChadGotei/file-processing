import { useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import TextField from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { changePassword } from "../../api/user";
import { logout } from "../../api/auth";
import { getApiErrorMessage, getApiErrorStatus } from "../../api/errors";

const emptyValues = { oldPassword: "", newPassword: "", confirmPassword: "" };
type PasswordField = keyof typeof emptyValues;

export function PasswordForm() {
  const [values, setValues] = useState(emptyValues);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<PasswordField, string>>>({});
  const [message, setMessage] = useState("");
  const [passwordChanged, setPasswordChanged] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const signOut = useMutation({ mutationFn: logout, onSuccess: () => {
    queryClient.clear();
    toast.success("Password changed. Please sign in again.");
    navigate("/login", { replace: true });
  }, onError: () => setMessage("Your password was changed, but we couldn't sign you out. Please retry signing out.") });
  const mutation = useMutation({ mutationFn: () => changePassword(values.oldPassword, values.newPassword), onSuccess: () => {
    setValues(emptyValues);
    setPasswordChanged(true);
    setMessage("");
    signOut.mutate();
  }, onError: (error) => {
    const status = getApiErrorStatus(error);
    setMessage(status === 404 ? "Your current password is incorrect." : status === 409 ? "Your password was changed elsewhere. Please try again." : getApiErrorMessage(error, "Unable to change your password. Please try again."));
  } });
  const busy = mutation.isPending || signOut.isPending;
  function change(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setMessage("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Partial<Record<PasswordField, string>> = {};
    if (values.oldPassword.length < 8) next.oldPassword = "Enter your current password (at least 8 characters).";
    if (values.newPassword.length < 8) next.newPassword = "New password must be at least 8 characters.";
    if (values.confirmPassword !== values.newPassword || !values.confirmPassword) next.confirmPassword = "Passwords do not match.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setMessage("");
    mutation.mutate();
  }
  function close() {
    if (busy || passwordChanged) return;
    setOpen(false); setValues(emptyValues); setErrors({}); setMessage("");
  }
  return <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="password-heading">
    <h2 id="password-heading" className="font-semibold text-slate-900">Change password</h2>
    <p className="mt-2 text-sm text-slate-600">Manage your account password.</p>
    <Button className="mt-4" size="sm" variant="secondary" onClick={() => setOpen(true)}>Change password</Button>
    <Modal isOpen={open} onClose={close} title="Change password" description="You'll be asked to sign in again after changing your password.">
      {passwordChanged ? <div className="space-y-4"><p className="text-sm text-slate-600">Your password has been changed.</p>{message && <p role="alert" className="text-sm text-red-700">{message}</p>}<Button isLoading={signOut.isPending} onClick={() => signOut.mutate()}>Retry sign out</Button></div> : <form className="space-y-3" onSubmit={submit} noValidate>
        <TextField label="Current password" name="oldPassword" type="password" autoComplete="current-password" value={values.oldPassword} error={errors.oldPassword} onChange={change} />
        <TextField label="New password" name="newPassword" type="password" autoComplete="new-password" value={values.newPassword} error={errors.newPassword} onChange={change} />
        <TextField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" value={values.confirmPassword} error={errors.confirmPassword} onChange={change} />
        {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
        <div className="flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={close}>Cancel</Button><Button type="submit" isLoading={mutation.isPending}>Change password</Button></div>
      </form>}
    </Modal>
  </section>;
}
