import { Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

export function AppLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    function expireSession() {
      queryClient.clear();
      toast.error("Your session has expired. Please sign in again.", { id: "session-expired" });
      navigate("/login", { replace: true });
    }
    window.addEventListener("session-expired", expireSession);
    return () => window.removeEventListener("session-expired", expireSession);
  }, [navigate, queryClient]);
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("theme");
    return saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <main className="min-h-screen bg-gray-100 px-5 py-8 text-slate-900 sm:px-8 sm:py-12">
      <div className="fixed bottom-4 right-4 z-40">
        <button type="button" onClick={() => setDark((value) => !value)} aria-label={`Switch to ${dark ? "light" : "dark"} theme`} title={`Switch to ${dark ? "light" : "dark"} theme`} className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white text-lg text-slate-700 shadow-sm hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
          <span aria-hidden="true">{dark ? "☀" : "☾"}</span>
        </button>
      </div>
      <Outlet />
    </main>
  );
}
