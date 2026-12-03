import { useId, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

// Every import control looks like a real button labelled "Ajouter …"; the native input stays hidden.
export function FileButton({ label, accept, onFile, required, disabled, variant = "outline", className }: {
  label: string; accept: string; onFile: (file: File | null) => void; required?: boolean; disabled?: boolean;
  variant?: "outline" | "default" | "secondary"; className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  const [name, setName] = useState("");
  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-3 ${className ?? ""}`}>
      <Button type="button" variant={variant} disabled={disabled} onClick={() => ref.current?.click()} aria-controls={id}>
        <Plus />{label}
      </Button>
      {name && <span className="min-w-0 truncate text-sm text-muted-foreground">{name}</span>}
      <input id={id} ref={ref} type="file" accept={accept} required={required} aria-label={label}
        className="sr-only" tabIndex={-1}
        onChange={(e) => { const f = e.currentTarget.files?.[0] ?? null; setName(f?.name ?? ""); onFile(f); }} />
    </div>
  );
}
