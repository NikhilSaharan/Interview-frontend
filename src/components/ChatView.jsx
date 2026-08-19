import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { 
  Check, 
  Copy, 
  Code2, 
  Sparkles, 
  User, 
  Eye, 
  ZoomIn,
  Monitor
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
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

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
      const blockId = node?.position?.start?.line || Math.random();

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
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-pink-500 p-[2px] mb-5 shadow-xl shadow-indigo-500/20">
          <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
            <Sparkles className="w-7 h-7 text-indigo-400" />
          </div>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-2 tracking-tight">
          How can I mentor you today?
        </h2>
        <p className="text-sm text-slate-400 max-w-md mb-8">
          Keep Teams, Zoom, LeetCode, or your IDE open. Hit <strong>"Snap & Solve"</strong> to analyze any coding problem on your screen in <strong className="text-indigo-400">{selectedLanguage}</strong>.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg text-left">
          <button
            onClick={onSnapScreen}
            className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 hover:bg-slate-800/70 hover:border-indigo-500/40 transition-all text-xs text-slate-300 flex flex-col gap-1.5 group"
          >
            <div className="flex items-center justify-between text-white font-semibold">
              <span className="flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-indigo-400" />
                <span>Snap Active Screen</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-indigo-300">
                Ctrl+Space
              </kbd>
            </div>
            <span className="text-slate-500 text-[11px]">
              Extracts problem statement from Teams chat, Meet, IDE or any tab.
            </span>
          </button>

          <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 text-xs text-slate-300 flex flex-col gap-1.5">
            <div className="text-white font-semibold flex items-center gap-1.5">
              <span>⚡ Line-by-Line Mentorship</span>
            </div>
            <span className="text-slate-500 text-[11px]">
              Provides optimal logic, intuition, and Big-O complexity.
            </span>
          </div>
        </div>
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
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white flex-shrink-0 shadow-md shadow-indigo-600/30 mt-1">
              <Sparkles className="w-4 h-4" />
            </div>
          )}

          {/* Message Bubble Container */}
          <div className={`rounded-2xl p-5 shadow-lg max-w-3xl transition-all ${
            msg.role === 'user'
              ? 'bg-indigo-600 text-white rounded-br-sm'
              : 'bg-slate-900/90 border border-slate-800 text-slate-200 rounded-bl-sm flex-1'
          }`}>
            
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
            ) : (
              <div className="markdown-body">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeHighlight]}
                  components={{
                    code: CodeBlock,
                  }}
                >
                  {msg.text}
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
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white flex-shrink-0 shadow-md shadow-indigo-600/30 mt-1">
            <Sparkles className="w-4 h-4" />
          </div>

          <div className="rounded-2xl p-5 bg-slate-900/90 border border-indigo-500/30 text-slate-200 rounded-bl-sm flex-1 shadow-lg">
            <div className="markdown-body">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={{
                  code: CodeBlock,
                }}
              >
                {streamingContent}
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
