import StateFeedback from "./StateFeedback.jsx";
import FarmIllustration from "./FarmIllustration.jsx";

export default function EmptyErrorState({ variant = "error", title, description, primaryLabel, onPrimary, secondaryLabel, onSecondary, className = "" }) {
  return (
    <div className={`space-y-3 ${className}`}>
      <FarmIllustration variant="header" className="mx-auto max-h-28 max-w-48 object-contain" />
      <StateFeedback variant={variant} title={title} description={description} primaryLabel={primaryLabel} onPrimary={onPrimary} secondaryLabel={secondaryLabel} onSecondary={onSecondary} />
    </div>
  );
}
