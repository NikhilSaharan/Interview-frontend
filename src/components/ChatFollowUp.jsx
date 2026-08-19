import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { 
  Send, 
  Sparkles, 
  MessageSquare, 
  CornerDownLeft, 
  HelpCircle, 
  PlayCircle, 
  Zap, 
  Repeat, 
  Layers 
} from 'lucide-react';

const SUGGESTED_QUESTIONS = [
  { text: 'Dry-run with sample input', icon: PlayCircle },
  { text: 'Can we optimize space further?', icon: Zap },
  { text: 'Explain the line-by-line logic again', icon: Repeat },
  { text: 'Brute force vs Optimal comparison', icon: Layers },
];

export default function ChatFollowUp({ 
  sessionId, 
  targetLanguage, 
  followUpHistory, 
  onSendFollowUp, 
  isStreaming 
}) {
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [followUpHistory]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!inputMessage.trim() || isStreaming) return;
    onSendFollowUp(inputMessage.trim());
    setInputMessage('');
  };

  const handleChipClick = (suggestionText) => {
    if (isStreaming) return;
    onSendFollowUp(suggestionText);
  };

  return (
    <div className="flex flex-col gap-5 mt-8">
      
      {/* Section Header */}
      <div className="flex items-center gap-2 px-1">
        <MessageSquare className="w-5 h-5 text-indigo-400" />
        <h3 className="text-base font-bold text-white">
          Interactive Interview Q&A & Dry-Run
        </h3>
      </div>

      {/* Suggested Quick Prompt Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-400 font-medium mr-1 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> Quick Prompts:
        </span>
        {SUGGESTED_QUESTIONS.map((q, idx) => {
          const Icon = q.icon;
          return (
            <button
              key={idx}
              onClick={() => handleChipClick(q.text)}
              disabled={isStreaming}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-indigo-500/50 hover:bg-slate-800/80 text-xs font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Icon className="w-3.5 h-3.5 text-indigo-400" />
              <span>{q.text}</span>
            </button>
          );
        })}
      </div>

      {/* Follow-up Message History */}
      {followUpHistory.length > 0 && (
        <div className="flex flex-col gap-4 max-h-[500px] overflow-y-auto pr-2">
          {followUpHistory.map((msg, index) => (
            <div
              key={index}
              className={`p-5 rounded-xl border transition-all ${
                msg.role === 'user'
                  ? 'bg-indigo-950/30 border-indigo-500/30 text-indigo-100 ml-6'
                  : 'bg-slate-900/80 border-slate-800 text-slate-200 mr-6 shadow-md'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                  msg.role === 'user' ? 'bg-indigo-600/30 text-indigo-300' : 'bg-slate-800 text-slate-400'
                }`}>
                  {msg.role === 'user' ? 'Candidate' : 'DSA Mentor'}
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {new Date(msg.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div className="markdown-body text-sm">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeHighlight]}
                >
                  {msg.text}
                </ReactMarkdown>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
        <input
          type="text"
          placeholder={`Ask mentor about ${targetLanguage} code, dry run, or optimizations...`}
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          disabled={isStreaming}
          className="w-full px-4 py-3 rounded-xl bg-slate-950/90 border border-slate-800 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all pr-12 shadow-inner disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={!inputMessage.trim() || isStreaming}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-md"
          title="Send Question"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

    </div>
  );
}
