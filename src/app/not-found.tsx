import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-on-background">
      <Card className="max-w-md space-y-4 text-center">
        <p className="font-code text-sm font-semibold text-secondary">404</p>
        <h1 className="font-heading text-2xl font-bold text-primary">
          Halaman Tidak Ditemukan
        </h1>
        <p className="text-sm text-on-surface-variant">
          Konten yang Anda cari mungkin belum dipublikasikan, sudah dipindahkan,
          atau tautannya tidak valid.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button href="/" variant="primary">
            Ke Beranda
          </Button>
          <Button href="/blog" variant="outline">
            Buka Blog
          </Button>
        </div>
      </Card>
    </div>
  );
}
