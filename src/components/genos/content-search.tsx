import { Search } from "lucide-react";
import { useLanguage } from "@/lib/language";

export function ContentSearchBar({
  value,
  onChange,
  studioOnly = false,
}: {
  value: string;
  onChange: (value: string) => void;
  studioOnly?: boolean;
}) {
  const { t } = useLanguage();

  return (
    <label className="genos-content-search">
      <Search aria-hidden="true" size={19} />
      <input
        type="search"
        inputMode="search"
        enterKeyHint="search"
        aria-label={t("search.contentLabel")}
        placeholder={t(studioOnly ? "search.studioPlaceholder" : "search.homePlaceholder")}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
