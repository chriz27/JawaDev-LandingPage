"use client";

import { useEffect, useRef } from "react";

interface ArticleBodyProps {
  html: string;
}

/**
 * Merender HTML artikel yang sudah disanitasi di server dan menambahkan
 * tombol "Salin Kode" pada setiap blok <pre><code>.
 */
export function ArticleBody({ html }: ArticleBodyProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const pres = container.querySelectorAll("pre");
    pres.forEach((pre) => {
      if (pre.dataset.copyEnhanced === "true") return;
      pre.dataset.copyEnhanced = "true";
      pre.classList.add(
        "relative",
        "overflow-x-auto",
        "rounded-[14px]",
        "bg-[#0A0D12]",
        "p-4",
        "pt-10",
        "text-xs",
        "sm:text-sm",
        "text-slate-100",
        "font-code"
      );

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Salin Kode";
      btn.className =
        "absolute right-3 top-2.5 rounded-[8px] border border-slate-700 bg-slate-800/90 px-2.5 py-1 font-sans text-[11px] font-semibold text-slate-200 transition-colors hover:border-blue-400 hover:text-white";

      btn.addEventListener("click", async () => {
        const text = pre.querySelector("code")?.textContent ?? pre.textContent ?? "";
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = "✓ Disalin!";
          setTimeout(() => {
            btn.textContent = "Salin Kode";
          }, 2000);
        } catch {
          btn.textContent = "Gagal salin";
        }
      });

      pre.appendChild(btn);
    });
  }, [html]);

  return (
    <div
      ref={containerRef}
      className="article-prose space-y-4 text-base leading-relaxed text-on-surface [&_a]:text-secondary [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-secondary [&_blockquote]:bg-surface-low [&_blockquote]:px-4 [&_blockquote]:py-3 [&_blockquote]:rounded-r-[12px] [&_code]:font-code [&_h2]:mt-8 [&_h2]:scroll-mt-24 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-primary [&_h3]:mt-6 [&_h3]:scroll-mt-24 [&_h3]:font-heading [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-primary [&_img]:mx-auto [&_img]:my-5 [&_img]:block [&_img]:max-h-[520px] [&_img]:w-auto [&_img]:max-w-full [&_img]:rounded-[14px] [&_img]:border [&_img]:border-outline-variant/70 [&_img]:object-contain [&_img]:shadow-sm [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6 [&_p]:text-on-surface-variant [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
