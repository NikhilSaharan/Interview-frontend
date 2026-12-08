import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  Check, 
  Copy, 
  Code2, 
  Sparkles, 
  User, 
  Eye, 
  ZoomIn,
  Monitor,
  FileText
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function ChatView({ 
  messages, 
  isStreaming, 
  streamingContent, 
  selectedLanguage, 
  onSnapScreen 
}) {
  const [copiedCodeIndex, setCopiedCodeIndex] = useState(null);
  const [zoomedImage, setZoomedImage] = useState(null);
  const messagesEndRef = React.useRef(null);

  const cleanMathNotation = (text) => {
    if (!text) return '';
    if (!text.includes('\\')) return text;
    return text
      .replace(/\$\\rightarrow\$/g, '→')
      .replace(/\\rightarrow/g, '→')
      .replace(/\$\\leftarrow\$/g, '←')
      .replace(/\\leftarrow/g, '←')
      .replace(/\$\\Rightarrow\$/g, '⇒')
      .replace(/\\Rightarrow/g, '⇒')
      .replace(/\$\\times\$/g, '×')
      .replace(/\\times/g, '×')
      .replace(/\$\\dots\$/g, '...')
      .replace(/\\dots/g, '...')
      .replace(/\$\\approx\$/g, '≈')
      .replace(/\\approx/g, '≈');
  };

  const handleCopyCode = (codeText, index) => {
    navigator.clipboard.writeText(codeText);
    setCopiedCodeIndex(index);
    try {
      confetti({
        particleCount: 25,
        spread: 40,
        origin: { y: 0.8 }
      });
    } catch (e) {
      // ignore
    }
    setTimeout(() => setCopiedCodeIndex(null), 2000);
  };

  // Custom Code block renderer
  const CodeBlock = ({ node, inline, className, children, ...props }) => {
    const match = /language-(\w+)/.exec(className || '');
    const codeString = String(children).replace(/\n$/, '');

    if (!inline && (match || codeString.includes('\n') || codeString.length > 40)) {
      const lang = match ? match[1] : (selectedLanguage?.toLowerCase() || 'code');
      const blockId = node?.position?.start?.line ?? 'code_block';

      return (
        <div className="relative my-4 rounded-xl overflow-hidden border border-slate-800 bg-[#0a0e17] shadow-xl group">
          {/* Code Header Bar */}
          <div className="flex items-center justify-between px-4 py-2 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
              <span className="font-mono text-[11px] text-slate-300 font-semibold uppercase tracking-wider ml-1">
                {lang}
              </span>
            </div>

            <button
              onClick={() => handleCopyCode(codeString, blockId)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all text-xs font-medium border border-slate-700/60"
              title="Copy Code"
            >
              {copiedCodeIndex === blockId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* Code Content */}
          <div className="p-4 overflow-x-auto text-[13px] font-mono leading-relaxed">
            <pre className="!bg-transparent !p-0 !m-0">
              <code className={className} {...props}>
                {children}
              </code>
            </pre>
          </div>
        </div>
      );
    }

    return (
      <code className="px-1.5 py-0.5 rounded bg-indigo-950/40 text-indigo-300 font-mono text-xs border border-indigo-800/30" {...props}>
        {children}
      </code>
    );
  };

  // If no messages yet, show ChatGPT-style Hero Welcome
  if (messages.length === 0 && !isStreaming) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-2xl mx-auto my-auto">
        <img 
          src="/logo.png" 
          alt="NJ" 
          className="h-24 sm:h-28 w-auto object-contain drop-shadow-[0_8px_28px_rgba(6,182,212,0.5)] mb-6 animate-in zoom-in-95 duration-300"
        />

        <h2 className="text-3xl sm:text-4xl font-extrabold mb-2 tracking-tight bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent drop-shadow-[0_2px_12px_rgba(6,182,212,0.35)]">
          Welcome to NJ.
        </h2>
        <p className="text-base sm:text-lg font-semibold tracking-wide max-w-md bg-gradient-to-r from-cyan-200 via-teal-200 to-emerald-300 bg-clip-text text-transparent">
          Research. Reason. Build.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-6 space-y-6">
      
      {/* Message List */}
      {messages.map((msg, idx) => (
        <div 
          key={idx}
          className={`flex gap-3.5 max-w-4xl mx-auto ${
            msg.role === 'user' ? 'justify-end' : 'justify-start'
          }`}
        >
          {/* Assistant Avatar */}
          {msg.role === 'model' && (
            <img 
              src="/logo.png" 
              alt="NJ" 
              className="h-8 w-auto object-contain drop-shadow-[0_2px_8px_rgba(6,182,212,0.35)] flex-shrink-0 mt-1" 
            />
          )}

          {/* Message Bubble Container */}
          <div className={`rounded-2xl p-5 shadow-lg max-w-3xl transition-all ${
            msg.role === 'user'
              ? 'bg-indigo-600 text-white rounded-br-sm'
              : msg.isError
                ? 'bg-rose-950/60 border border-rose-500/50 text-rose-200 rounded-bl-sm flex-1'
                : 'bg-slate-900/90 border border-slate-800 text-slate-200 rounded-bl-sm flex-1'
          }`}>
            
            {/* User Document Attachment Badge */}
            {msg.documentName && (
              <div className="mb-2.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-950/70 border border-indigo-400/40 text-xs font-semibold text-indigo-100 shadow-sm backdrop-blur-sm">
                <FileText className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span className="truncate max-w-[220px] font-mono">{msg.documentName}</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-indigo-900/80 text-emerald-300 border border-emerald-500/30">
                  {msg.documentType === 'resume' ? '📄 Resume' : msg.documentType === 'project' ? '📁 Project' : '📑 Document'}
                </span>
              </div>
            )}

            {/* User Screenshot Attachment */}
            {msg.imageBase64 && (
              <div className="mb-3 relative group inline-block rounded-xl overflow-hidden border border-white/20 shadow-md max-w-xs cursor-pointer" onClick={() => setZoomedImage(msg.imageBase64)}>
                <img 
                  src={msg.imageBase64} 
                  alt="Captured screen" 
                  className="max-h-40 w-auto object-cover rounded-xl"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white gap-1 text-xs font-semibold">
                  <ZoomIn className="w-4 h-4" /> Click to Zoom
                </div>
              </div>
            )}

            {/* Message Text */}
            {msg.role === 'user' ? (
              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                {msg.text}
              </p>
            ) : msg.isError ? (
              <p className="text-xs font-mono leading-relaxed text-rose-200 whitespace-pre-wrap break-words">
                &#9888; {msg.text}
              </p>
            ) : (
              <div className="markdown-body">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    code: CodeBlock,
                  }}
                >
                  {cleanMathNotation(msg.text)}
                </ReactMarkdown>
              </div>
            )}

          </div>

          {/* User Avatar */}
          {msg.role === 'user' && (
            <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 flex-shrink-0 mt-1">
              <User className="w-4 h-4" />
            </div>
          )}
        </div>
      ))}

      {/* Real-time Streaming Message Placeholder */}
      {isStreaming && (
        <div className="flex gap-3.5 max-w-4xl mx-auto justify-start animate-in fade-in">
          <img 
            src="/logo.png" 
            alt="NJ" 
            className="h-8 w-auto object-contain drop-shadow-[0_2px_8px_rgba(6,182,212,0.45)] flex-shrink-0 mt-1 animate-pulse" 
          />

          <div className="rounded-2xl p-5 bg-slate-900/90 border border-indigo-500/30 text-slate-200 rounded-bl-sm flex-1 shadow-lg">
            <div className="markdown-body">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code: CodeBlock,
                }}
              >
                {cleanMathNotation(streamingContent)}
              </ReactMarkdown>
              <span className="streaming-cursor" />
            </div>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />

      {/* Image Zoom Modal */}
      {zoomedImage && (
        <div 
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in"
        >
          <img 
            src={zoomedImage} 
            alt="Zoomed screen capture" 
            className="max-w-full max-h-[90vh] object-contain rounded-xl border border-slate-700 shadow-2xl"
          />
        </div>
      )}

    </div>
  );
}
