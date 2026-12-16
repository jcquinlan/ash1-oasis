import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// Renders a post's Markdown. Use it without a client: directive, so it runs
// on the server only and ships no JavaScript. react-markdown escapes raw HTML
// in the Markdown, so a <script> in a post shows up as text.
export default function PostBody({ content }: { content: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
}
