import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { 
  Check, 
  Copy, 
  Code2, 
  FileCode, 
  Lightbulb, 
  Timer, 
  Database, 
  Sparkles,
  Maximize2,
  Minimize2,
  HelpCircle,
  Cpu
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function ProblemAnalysisView({ 
  content, 
  isStreaming, 
  targetLanguage, 
  capturedImage 
}) {
  const [copiedCodeIndex, setCopiedCodeIndex] = useState(null);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'code' | 'breakdown'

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

  // Custom Code renderer for ReactMarkdown with copy button & language header
  const CodeBlock = ({ node, inline, className, children, ...props }) => {
    const match = /language-(\w+)/.exec(className || '');
    const codeString = String(children).replace(/\n$/, '');

    if (!inline && (match || codeString.includes('\n') || codeString.length > 40)) {
      const lang = match ? match[1] : (targetLanguage?.toLowerCase() || 'code');
      const blockId = node?.position?.start?.line || Math.random();

      return (
        <div className="relative my-4 rounded-xl overflow-hidden border border-slate-800 bg-[#0d1117] shadow-xl group">
          {/* Code Header Bar */}
          <div className="flex items-center justify-between px-4 py-2 bg-slate-900/90 border-b border-slate-800/80 text-xs text-slate-400">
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

  return (
    <div className="flex flex-col gap-6">
      
      {/* Top Banner / Problem Snapshot & Metadata */}
      {capturedImage && (
        <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
          <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-700 bg-slate-950 flex-shrink-0">
            <img 
              src={capturedImage} 
              alt="Analyzed problem preview" 
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="badge badge-blue text-[10px]">
                {targetLanguage}
              </span>
              <span className="badge badge-purple text-[10px]">
                Active Session
              </span>
            </div>
            <h3 className="text-sm font-semibold text-white">
              DSA Problem Solution & Mentorship Breakdown
            </h3>
            <p className="text-xs text-slate-400">
              Optimal solution, line-by-line justification, and Big-O complexity analysis.
            </p>
          </div>
        </div>
      )}

      {/* Main Solution Markdown Card */}
      <div className="glass-panel p-6 lg:p-8 rounded-2xl relative shadow-2xl">
        
        {/* Solution Container Header */}
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Mentor Breakdown & Walkthrough
              </h2>
              <span className="text-xs text-slate-400">
                Tailored for {targetLanguage} Interviews
              </span>
            </div>
          </div>

          {isStreaming && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs font-semibold animate-pulse">
              <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping"></span>
              Generating Real-Time Insights...
            </div>
          )}
        </div>

        {/* Markdown Rendered Content */}
        <div className="markdown-body">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeHighlight]}
            components={{
              code: CodeBlock,
            }}
          >
            {content}
          </ReactMarkdown>

          {/* Streaming Cursor */}
          {isStreaming && <span className="streaming-cursor" />}
        </div>

      </div>

    </div>
  );
}
