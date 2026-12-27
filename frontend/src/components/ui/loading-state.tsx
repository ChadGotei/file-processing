type LoadingStateProps = {
  message?: string;
  compact?: boolean;
  showMessage?: boolean;
};

export function LoadingState({ message = "Loading", compact = false, showMessage = !compact }: LoadingStateProps) {
  return <span role="status" aria-label={message} className={compact ? "inline-flex items-center gap-2 align-middle" : "flex min-h-40 flex-col items-center justify-center gap-3 px-6 py-8 text-slate-600"}>
    <span aria-hidden="true" className={`${compact ? "h-4 w-4 border-2" : "h-8 w-8 border-[3px]"} inline-block shrink-0 rounded-full border-current border-r-transparent motion-safe:animate-spin`} />
    {showMessage && <span aria-hidden="true" className="text-sm font-medium">{message}</span>}
  </span>;
}
