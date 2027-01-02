import FarmerScreenFooter from "./FarmerScreenFooter.jsx";

export default function FooterIllustration({ className = "" }) {
  return (
    <div className={`pointer-events-none mt-auto shrink-0 ${className}`} aria-hidden="true">
      <FarmerScreenFooter />
    </div>
  );
}
