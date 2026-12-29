"use client";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md space-y-4 rounded-[16px] border border-outline-variant bg-surface-card p-6 text-center">
        <h2 className="font-heading text-xl font-bold text-primary">
          Terjadi Gangguan Sementara
        </h2>
        <p className="text-sm text-on-surface-variant">
          Halaman gagal dimuat dengan sempurna. Silakan muat ulang untuk mencoba
          lagi.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-[12px] bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:opacity-90"
        >
          Muat Ulang Halaman
        </button>
      </div>
    </div>
  );
}
