import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface SafeMarkdownResult {
  html: string;
  toc: TocItem[];
}

export function slugifyHeading(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/<[^>]*>/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return cleaned || "bagian";
}

export function sanitizeRichHtml(dirtyHtml: string): string {
  return sanitizeHtml(dirtyHtml, {
    allowedTags: [
      "h1",
      "h2",
      "h3",
      "h4",
      "p",
      "br",
      "hr",
      "ul",
      "ol",
      "li",
      "blockquote",
      "pre",
      "code",
      "strong",
      "em",
      "b",
      "i",
      "u",
      "s",
      "a",
      "img",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
      "span",
      "div",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      h2: ["id"],
      h3: ["id"],
      h4: ["id"],
      code: ["class"],
      pre: ["class"],
      span: ["class"],
      div: ["class"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
      img: ["http", "https"],
    },
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? "";
        const isExternal = href.startsWith("http://") || href.startsWith("https://");
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(isExternal
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {}),
          },
        };
      },
    },
  });
}

/**
 * Mengubah Markdown menjadi HTML ter-sanitasi + daftar isi (TOC) dari heading h2 & h3.
 */
export function renderSafeMarkdown(markdown: string): SafeMarkdownResult {
  const rawHtml = marked.parse(markdown || "", { async: false }) as string;
  const sanitized = sanitizeRichHtml(rawHtml);

  const toc: TocItem[] = [];
  const usedIds = new Map<string, number>();

  const htmlWithIds = sanitized.replace(
    /<(h[23])>([\s\S]*?)<\/\1>/gi,
    (_match, tag: string, innerHtml: string) => {
      const level = tag.toLowerCase() === "h2" ? 2 : 3;
      const plainText = innerHtml.replace(/<[^>]*>/g, "").trim();
      const baseId = slugifyHeading(plainText);
      const count = usedIds.get(baseId) ?? 0;
      usedIds.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count + 1}`;

      if (plainText) {
        toc.push({ id, text: plainText, level });
      }
      return `<${tag} id="${id}">${innerHtml}</${tag}>`;
    }
  );

  return { html: htmlWithIds, toc };
}
