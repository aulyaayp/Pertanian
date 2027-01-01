export default function Card({ as: Element = "div", interactive = false, className = "", children, ...props }) {
  return (
    <Element {...props} className={`rounded-2xl border border-[#ECECD9] bg-white shadow-card ${interactive ? "transition hover:border-[#AAA35D] hover:bg-[#FDFDF8]" : ""} ${className}`}>
      {children}
    </Element>
  );
}
