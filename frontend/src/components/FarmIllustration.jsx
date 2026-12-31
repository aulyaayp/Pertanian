import farmScene from "../assets/Ilustrasi.png";

/** Displays the supplied farm illustration asset without recreating its artwork. */
export default function FarmIllustration({ variant = "footer", className = "" }) {
  return <img src={farmScene} alt="" aria-hidden="true" data-variant={variant} className={`w-full h-auto object-cover block select-none pointer-events-none ${className}`} />;
}
