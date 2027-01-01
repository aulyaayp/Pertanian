import gradientFarmScene from "../assets/Ilustrasi-gradient.png";

export default function FarmerScreenFooter() {
  return (
    <div className="-mx-4 mt-auto -mb-px w-[calc(100%+2rem)] shrink-0 overflow-hidden leading-0">
      <img src={gradientFarmScene} alt="" aria-hidden="true" className="block h-auto w-full select-none pointer-events-none" />
    </div>
  );
}
