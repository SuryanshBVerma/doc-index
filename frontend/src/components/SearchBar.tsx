import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";

export function SearchBar({ autoFocus }: { autoFocus?: boolean }) {
  const [value, setValue] = useState("");
  const navigate = useNavigate();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    navigate(`/search?q=${encodeURIComponent(value.trim())}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Ask anything in your library..."
        className="min-h-12 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm shadow-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
      />
      <button className="min-h-12 rounded-xl bg-[#d7a84f] px-5 text-sm font-semibold text-[#17212b] transition hover:bg-[#e7bd68]">Ask library</button>
    </form>
  );
}
