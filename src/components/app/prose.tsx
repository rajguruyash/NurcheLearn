import type { ElementType } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Builds a markdown element renderer that applies our classes and drops react-markdown's internal `node` prop. */
function el(Tag: ElementType, className: string) {
  return function MarkdownElement({ node, ...props }: { node?: unknown } & object) {
    void node;
    return <Tag className={className} {...props} />;
  };
}

const heading2 = el("h2", "mb-3 mt-8 text-xl font-semibold tracking-tight text-foreground first:mt-0");

/** Renders training content. Plain text works; light Markdown (headings, lists, bold, links) is supported. Raw HTML is never rendered. */
export function Prose({ children }: { children: string }) {
  return (
    <div className="max-w-[68ch] text-[15.5px] leading-7 text-foreground/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          h1: heading2,
          h2: heading2,
          h3: el("h3", "mb-2 mt-6 text-lg font-semibold text-foreground"),
          p: el("p", "my-4"),
          ul: el("ul", "my-4 list-disc space-y-1.5 pl-6"),
          ol: el("ol", "my-4 list-decimal space-y-1.5 pl-6"),
          li: el("li", "pl-1"),
          strong: el("strong", "font-semibold text-foreground"),
          blockquote: el("blockquote", "my-5 border-l-4 border-primary/40 bg-secondary/60 px-4 py-2 italic"),
          hr: el("hr", "my-8"),
          a: ({ href, children: c }) => (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
              {c}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
