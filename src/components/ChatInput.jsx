import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Camera, 
  Sparkles, 
  PlayCircle, 
  Zap, 
  Repeat, 
  Layers 
} from 'lucide-react';

const SUGGESTIONS = [
  { label: 'Dry-run with example input', text: 'Please dry-run this solution step-by-step with a sample input trace table.' },
  { label: 'Optimize space further', text: 'Can we optimize the auxiliary space complexity to O(1)? Explain trade-offs.' },
  { label: 'Explain line-by-line', text: 'Please break down lines 1 to 15 in detail and explain the edge cases.' },
  { label: 'Brute vs Optimal', text: 'Compare the brute force approach vs this optimal approach with Big-O comparisons.' }
];

export default function ChatInput({ 
  onSendMessage, 
  onSnapScreen, 
  isStreaming, 
  selectedLanguage, 
  hasMessages 
}) {
  const [text, setText] = useState('');
  const textareaRef = useRef(null);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!text.trim() || isStreaming) return;
    onSendMessage(text.trim());
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSuggestion = (promptText) => {
    if (isStreaming) return;
    onSendMessage(promptText);
  };

  // Auto-resize textarea height
  const handleInput = (e) => {
    setText(e.target.value);
    const target = e.target;
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 140)}px`;
  };

  return (
    <div className="p-4 border-t border-slate-800/80 bg-slate-950/80 backdrop-blur-xl flex-shrink-0">
      <div className="max-w-4xl mx-auto flex flex-col gap-2.5">
        
        {/* Quick Suggestion Chips (Shown when conversation is active) */}
        {hasMessages && !isStreaming && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
            {SUGGESTIONS.map((item, idx) => (
              <button
                key={idx}
                onClick={() => handleSuggestion(item.text)}
                className="px-3 py-1 rounded-full bg-slate-900/90 border border-slate-800 hover:border-indigo-500/40 hover:bg-slate-800 text-slate-300 text-[11px] font-medium whitespace-nowrap transition-all flex items-center gap-1 shadow-sm"
              >
                <Sparkles className="w-3 h-3 text-indigo-400" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Input Bar */}
        <form 
          onSubmit={handleSubmit}
          className="relative flex items-end gap-2 p-2 rounded-2xl bg-slate-900 border border-slate-700/70 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all shadow-xl shadow-black/40"
        >
          {/* Instant Snap Screen Button */}
          <button
            type="button"
            onClick={onSnapScreen}
            disabled={isStreaming}
            className="p-2 rounded-xl bg-slate-800 hover:bg-indigo-600/30 text-indigo-300 border border-slate-700/80 hover:border-indigo-500/40 transition-all flex-shrink-0 disabled:opacity-40"
            title="Snap Active LeetCode Screen (Ctrl + Space)"
          >
            <Camera className="w-4 h-4" />
          </button>

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder={`Ask mentor about ${selectedLanguage} solution, dry-run, or optimization...`}
            disabled={isStreaming}
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none resize-none py-1.5 px-1 max-h-36 leading-relaxed"
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={!text.trim() || isStreaming}
            className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all flex-shrink-0 shadow"
            title="Send Message (Enter)"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 font-mono">
          <span>Vision Model: <strong>Gemini 3.1 Flash Lite</strong></span>
          <span>Press <kbd className="text-slate-400 bg-slate-900 px-1 py-0.5 rounded border border-slate-800">Ctrl + Space</kbd> to snap screen</span>
        </div>

      </div>
    </div>
  );
}
