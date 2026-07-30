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
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Ask a question about your documents..."
        className="flex-1 border rounded px-4 py-2 shadow-sm"
      />
      <button className="bg-blue-600 text-white px-4 py-2 rounded font-medium">Search</button>
    </form>
  );
}
