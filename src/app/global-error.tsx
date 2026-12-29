"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body className="flex min-h-screen items-center justify-center bg-[#FBF8FC] px-4 text-[#1B1B1E]">
        <div className="max-w-md space-y-4 rounded-[16px] border border-[#C5C6CF] bg-white p-6 text-center">
          <h2 className="text-xl font-bold text-[#0A1F44]">
            Terjadi Kesalahan Aplikasi
          </h2>
          <p className="text-sm text-[#44464E]">
            Silakan muat ulang halaman. Jika error muncul saat development
            setelah build, restart server <code>npm run dev</code>.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-[12px] bg-[#0A1F44] px-4 py-2 text-sm font-semibold text-white"
          >
            Coba Lagi
          </button>
        </div>
      </body>
    </html>
  );
}
