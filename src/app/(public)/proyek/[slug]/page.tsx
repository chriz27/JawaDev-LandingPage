import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ArticleBody } from "@/components/public/ArticleBody";
import { CopyCodeButton } from "@/components/public/CopyCodeButton";
import { FavoriteButton } from "@/components/public/FavoriteButton";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { ProjectAttachmentsGallery } from "@/components/public/ProjectAttachmentsGallery";
import { ShareButton } from "@/components/public/ShareButton";
import { getProjectAttachments } from "@/lib/cms/project-attachments-db";
import { renderSafeMarkdown } from "@/lib/content/markdown";
import {
  getPublicProjectBySlug,
  parseProjectFeatures,
  parseStringArray,
} from "@/lib/public/queries";

export const dynamic = "force-dynamic";

interface ProjectDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProjectDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicProjectBySlug(slug);
  if (!result) return { title: "Proyek Tidak Ditemukan" };
  return {
    title: `${result.project.title} — Detail Proyek`,
    description: result.project.summary,
    alternates: { canonical: `/proyek/${result.project.slug}` },
    openGraph: {
      title: `${result.project.title} — JawaDev`,
      description: result.project.summary,
      url: `/proyek/${result.project.slug}`,
      type: "website",
    },
  };
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const { slug } = await params;
  const result = await getPublicProjectBySlug(slug);

  if (!result) {
    notFound();
  }

  const { project, relatedProjects } = result;
  const features = parseProjectFeatures(project.featuresJson);
  const techStack = parseStringArray(project.techStackJson);
  const attachments = await getProjectAttachments(project.id);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <PageViewTracker
        path={`/proyek/${project.slug}`}
        targetType="project"
        targetId={project.id}
      />
      {/* Top breadcrumb & related quick switcher */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-on-surface-variant">
          <Link
            href="/#proyek"
            className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary hover:text-secondary"
          >
            ← Kembali ke Daftar Proyek
          </Link>
          <span className="hidden sm:inline">
            Proyek / <strong className="text-on-surface">{project.title}</strong>
          </span>
        </div>

        {relatedProjects.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {relatedProjects.map((rel) => (
              <Link
                key={rel.id}
                href={`/proyek/${rel.slug}`}
                className="rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-medium text-on-surface-variant hover:border-secondary hover:text-secondary"
              >
                {rel.title}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      {/* Hero Header */}
      <section className="space-y-5 border-b border-outline-variant/60 pb-8">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={project.lifecycleStatus} />
          <span className="font-code text-xs text-on-surface-variant">
            {project.version}
            {project.repoLabel ? ` · ${project.repoLabel}` : ""}
          </span>
        </div>

        <h1 className="font-heading text-3xl font-bold text-primary sm:text-4xl">
          {project.title}
        </h1>

        <p className="max-w-3xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
          {project.summary}
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {project.demoUrl ? (
            <a
              href={project.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-[12px] bg-secondary px-4 py-2.5 text-sm font-semibold text-on-secondary transition-opacity hover:opacity-90"
            >
              Lihat Demo Langsung
            </a>
          ) : null}

          {project.githubUrl ? (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-[12px] border border-outline-variant bg-surface-card px-4 py-2.5 text-sm font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
            >
              Buka Repo GitHub
            </a>
          ) : null}

          <FavoriteButton
            targetType="project"
            targetId={project.id}
            initialCount={project.favoritesCount}
          />
          <ShareButton title={project.title} path={`/proyek/${project.slug}`} />
        </div>
      </section>

      {/* Main 2-column content */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card className="space-y-3">
            <h2 className="font-heading text-xl font-bold text-primary">
              Tentang Proyek &amp; Tujuan
            </h2>
            <ArticleBody
              html={renderSafeMarkdown(project.description).html}
            />
          </Card>

          <ProjectAttachmentsGallery
            items={attachments}
            projectTitle={project.title}
          />

          {features.length > 0 ? (
            <Card className="space-y-4">
              <h2 className="font-heading text-xl font-bold text-primary">
                Fitur Utama &amp; Sorotan Teknis
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {features.map((feat, idx) => (
                  <div
                    key={`${feat.title}-${idx}`}
                    className="rounded-[12px] border border-outline-variant/70 bg-surface-low p-4"
                  >
                    <p className="font-heading text-sm font-semibold text-primary">
                      ✓ {feat.title}
                    </p>
                    {feat.description ? (
                      <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                        {feat.description}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {project.localSetupMd ? (
            <Card className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-xl font-bold text-primary">
                  Cara Menjalankan Secara Lokal
                </h2>
                <CopyCodeButton
                  code={project.localSetupMd}
                  label="Salin Perintah"
                />
              </div>
              <pre className="overflow-x-auto rounded-[12px] bg-[#0A0D12] p-4 font-code text-xs leading-relaxed text-slate-100 sm:text-sm">
                <code>{project.localSetupMd}</code>
              </pre>
            </Card>
          ) : null}
        </div>

        {/* Right Sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          <Card className="space-y-3">
            <h2 className="font-heading text-lg font-bold text-primary">
              Teknologi &amp; Label
            </h2>
            {techStack.length === 0 ? (
              <p className="text-xs text-on-surface-variant">
                Belum ada label teknologi.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {techStack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-[10px] border border-outline-variant bg-surface-low px-3 py-1 font-code text-xs font-medium text-on-surface"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="font-heading text-lg font-bold text-primary">
              Catatan Pembaruan
            </h2>
            {project.changelogs.length === 0 ? (
              <p className="text-xs text-on-surface-variant">
                Belum ada catatan pembaruan.
              </p>
            ) : (
              <ul className="space-y-3">
                {project.changelogs.map((log) => (
                  <li
                    key={log.id}
                    className="border-l-2 border-secondary pl-3 text-xs"
                  >
                    <p className="font-code font-semibold text-secondary">
                      {log.version}{" "}
                      <span className="font-sans font-normal text-on-surface-variant">
                        ·{" "}
                        {new Date(log.releasedAt).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </p>
                    <p className="mt-0.5 font-semibold text-on-surface">
                      {log.title}
                    </p>
                    <p className="mt-0.5 text-on-surface-variant">{log.notes}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="rounded-[16px] bg-jawa-navy p-6 text-white">
            <h2 className="font-heading text-lg font-bold">
              Ingin Berkontribusi?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-blue-100/90">
              Temukan bug atau punya ide fitur baru? Kirim pull request atau
              diskusikan langsung bersama tim JawaDev.
            </p>
            <div className="mt-4">
              {project.githubUrl ? (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center rounded-[12px] bg-white px-4 py-2.5 text-xs font-semibold text-jawa-navy transition-opacity hover:opacity-90"
                >
                  Buka Diskusi di GitHub
                </a>
              ) : (
                <Link
                  href="/#kontak"
                  className="inline-flex w-full items-center justify-center rounded-[12px] bg-white px-4 py-2.5 text-xs font-semibold text-jawa-navy transition-opacity hover:opacity-90"
                >
                  Hubungi JawaDev
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
