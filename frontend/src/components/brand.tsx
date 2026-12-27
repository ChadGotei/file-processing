import logo from "../assets/logo.png";

export function Brand() {
  return <div className="flex items-center gap-2">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white" aria-hidden="true">
      <img src={logo} alt="" className="h-full w-full scale-[2.3] object-contain" />
    </span>
    <span className="text-sm font-medium text-slate-500">File Processing Platform</span>
  </div>;
}
