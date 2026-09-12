import { Card } from "@/components/ui/Card";

const TONE_CLASSES: Record<"default" | "good" | "warn" | "bad", string> = {
  default: "text-ink",
  good: "text-good",
  warn: "text-warn",
  bad: "text-bad",
};

export function StatCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "good" | "warn" | "bad";
}) {
  return (
    <Card>
      <p className="text-xs text-muted font-mono uppercase">{label}</p>
      <p className={`text-2xl font-semibold mt-1 ${TONE_CLASSES[tone]}`}>{value}</p>
    </Card>
  );
}
