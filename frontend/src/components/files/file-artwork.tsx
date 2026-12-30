export function FileArtwork({ mimeType, size = "large" }: { mimeType: string; size?: "small" | "large" }) {
  const image = mimeType.startsWith("image/");
  const pdf = mimeType === "application/pdf";
  const word = mimeType === "application/msword" || mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const color = image ? "#40A99A" : pdf ? "#E06F77" : word ? "#6A91DD" : "#92A1B5";
  const fold = image ? "#A0DCD2" : pdf ? "#F5B7BC" : word ? "#B5CBF2" : "#D5DDE8";
  const label = pdf ? "PDF" : word ? "DOC" : "FILE";

  return <svg aria-hidden="true" viewBox="0 0 104 80" className={size === "small" ? "h-7 w-9 shrink-0" : "h-16 w-20"} fill="none">
    <path d="M23 8a7 7 0 0 1 7-7h34l17 17v54a7 7 0 0 1-7 7H30a7 7 0 0 1-7-7V8Z" fill={color} />
    <path d="M64 1v11a6 6 0 0 0 6 6h11L64 1Z" fill={fold} />
    {image ? <><circle cx="63" cy="35" r="5" fill="white" fillOpacity=".9" /><path d="m35 62 12-14 8 8 7-9 9 15H35Z" fill="white" fillOpacity=".9" /></> : <><path d="M35 31h34M35 38h28" stroke="white" strokeOpacity=".75" strokeWidth="3" strokeLinecap="round" /><text x="52" y="62" textAnchor="middle" fill="white" fontSize="12" fontWeight="700" fontFamily="system-ui, sans-serif">{label}</text></>}
  </svg>;
}
