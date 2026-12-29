import { GradientSpinner } from "@/components/ui/GradientSpinner";

export default function AdminLoading() {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center bg-background px-4">
      <GradientSpinner size="lg" />
    </div>
  );
}
