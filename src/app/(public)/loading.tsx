import { GradientSpinner } from "@/components/ui/GradientSpinner";

export default function PublicLoading() {
  return (
    <div className="flex min-h-[55vh] w-full items-center justify-center px-4">
      <GradientSpinner size="lg" />
    </div>
  );
}
