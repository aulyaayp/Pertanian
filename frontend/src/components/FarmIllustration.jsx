import farmScene from "../assets/Ilustrasi.png";
import gradientFarmScene from "../assets/Ilustrasi-gradient.png";

/** Displays the supplied farm illustration asset without recreating its artwork. */
export default function FarmIllustration({ variant = "footer", className = "" }) {
  const image = variant === "footer" ? gradientFarmScene : farmScene;
  return <img src={image} alt="" aria-hidden="true" data-variant={variant} className={`w-full h-auto object-cover block select-none pointer-events-none ${className}`} />;
}
