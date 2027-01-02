import { useId } from "react";

export default function Input({ id, label, error, hint, className = "", inputClassName = "", ...inputProps }) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId, inputProps["aria-describedby"]].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={inputId} className="block text-sm font-medium text-[#374521]">
        {label}
      </label>
      <input
        {...inputProps}
        id={inputId}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={`min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#141414] placeholder:text-[#6B7565] transition-colors focus:border-[#374521] focus:outline-none focus:ring-2 focus:ring-[#374521]/15 ${error ? "border-[#D83333] focus:border-[#D83333] focus:ring-[#D83333]/15" : "border-[#C9D1BC]"} ${inputClassName}`}
      />
      {hint && (
        <p id={hintId} className="text-xs leading-relaxed text-[#6B7565]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs leading-relaxed text-[#D83333]">
          {error}
        </p>
      )}
    </div>
  );
}
