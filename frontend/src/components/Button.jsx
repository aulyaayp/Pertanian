const VARIANTS = {
  primary: "bg-[#374521] text-white hover:bg-[#2B3719] active:bg-[#232D14]",
  secondary: "bg-[#E8E7C4] text-[#374521] hover:bg-[#DDDCAB] active:bg-[#D3D29F]",
  action: "bg-[#5C7030] text-white hover:bg-[#4A5B25] active:bg-[#3F4E20]",
  destructive: "bg-[#D83333] text-white hover:bg-[#B92323] active:bg-[#A91E1E]",
  outline: "border border-[#C9D1BC] bg-white text-[#374521] hover:bg-[#F4F2D3]",
  disabled: "bg-[#D5D7CF] text-[#666960]",
  ghost: "bg-transparent text-[#374521] hover:bg-[#F4F2D3]",
};

export default function Button({ variant = "primary", loading = false, disabled = false, type = "button", className = "", children, ...props }) {
  const isDisabled = disabled || loading || variant === "disabled";
  const styles = VARIANTS[variant] || VARIANTS.primary;

  return (
    <button
      {...props}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D] disabled:cursor-not-allowed disabled:opacity-70 ${styles} ${className}`}
    >
      {loading && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {children}
    </button>
  );
}
