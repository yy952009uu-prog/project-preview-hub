import { TriangleAlert } from "lucide-react";
import { useLanguage } from "@/quran/components/language-provider";

/** Shown at the top of features that are still being developed. */
export function BetaNotice({ className = "" }: { className?: string }) {
  const { t: tr } = useLanguage();
  return (
    <p role="note" data-testid="beta-notice" className={`flex items-start gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2.5 font-sans text-sm leading-6 text-foreground ${className}`}>
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
      <span className="min-w-0">{tr("اعلم أن هذه الميزة قيد التطوير لذا قد تحدث أخطاء أو تتعطل")}</span>
    </p>
  );
}
