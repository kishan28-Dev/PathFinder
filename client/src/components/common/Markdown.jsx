import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Renders AI replies written in Markdown (lists, **bold**, `code`, tables).
// react-markdown does NOT render raw HTML, so AI text cannot inject scripts.
const COMPONENTS = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 underline">
      {children}
    </a>
  ),
  h1: ({ children }) => <h3 className="mb-2 font-bold text-slate-900">{children}</h3>,
  h2: ({ children }) => <h3 className="mb-2 font-bold text-slate-900">{children}</h3>,
  h3: ({ children }) => <h4 className="mb-1.5 font-semibold text-slate-900">{children}</h4>,
  code: ({ className, children }) =>
    className ? (
      <code
        className={`block overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100 ${className}`}
      >
        {children}
      </code>
    ) : (
      <code className="rounded bg-slate-200 px-1 py-0.5 text-[0.85em]">{children}</code>
    ),
  pre: ({ children }) => <pre className="mb-2 last:mb-0">{children}</pre>,
  table: ({ children }) => (
    <div className="mb-2 overflow-x-auto">
      <table className="w-full border-collapse text-xs">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-slate-300 bg-slate-50 px-2 py-1 text-left">{children}</th>
  ),
  td: ({ children }) => <td className="border border-slate-300 px-2 py-1">{children}</td>,
};

export default function Markdown({ children }) {
  return (
    <div className="text-sm leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}
