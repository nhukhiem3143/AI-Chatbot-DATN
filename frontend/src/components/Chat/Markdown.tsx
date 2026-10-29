import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/** Hiển thị câu trả lời của LLM (markdown: in đậm, danh sách, bảng, code...). */
export default function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer">{children}</a>
          ),
          table: ({ children }) => (
            <div className="md-table"><table>{children}</table></div>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
