import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Send, 
  Camera, 
  Sparkles, 
  Mic, 
  Radio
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
  const [isListening, setIsListening] = useState(false);
  const [micSupported, setMicSupported] = useState(true);
  
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);
  const finalTranscriptRef = useRef('');

  // Check if Speech Recognition is supported
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicSupported(false);
    }
  }, []);

  // Stop listening helper
  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.abort();
      } catch (e) {}
      recognitionRef.current = null;
    }
  }, []);

  // Start fresh listening session helper
  const startListening = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition || isStreaming) return;

    // Clean up any stale instance first
    stopListening();

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-IN'; // Indian English accent
      recognition.maxAlternatives = 1;

      finalTranscriptRef.current = text ? text + ' ' : '';
      isListeningRef.current = true;
      setIsListening(true);

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let newlyFinal = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            newlyFinal += transcript + ' ';
          } else {
            interim += transcript;
          }
        }

        if (newlyFinal) {
          finalTranscriptRef.current += newlyFinal;
        }

        const fullSpokenText = (finalTranscriptRef.current + interim).trim();
        if (fullSpokenText) {
          setText(fullSpokenText);
          if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
          }
        }
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition status:', event.error);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          stopListening();
        }
      };

      recognition.onend = () => {
        // If user is still in listening mode, smoothly restart with fresh instance
        if (isListeningRef.current) {
          try {
            startListening();
          } catch (e) {
            stopListening();
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn('Failed to start speech recognition:', err);
      stopListening();
    }
  }, [text, isStreaming, stopListening]);

  // Toggle Listening
  const toggleListening = useCallback(() => {
    if (isListeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  // Global Hotkey: `Ctrl + M` or `Alt + M` to toggle Mic
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey && (e.key === 'm' || e.key === 'M')) || (e.altKey && (e.key === 'm' || e.key === 'M'))) {
        e.preventDefault();
        toggleListening();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleListening]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!text.trim() || isStreaming) return;

    // Stop mic when sending
    if (isListeningRef.current) {
      stopListening();
    }

    onSendMessage(text.trim());
    setText('');
    finalTranscriptRef.current = '';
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
    if (isListeningRef.current) stopListening();
    onSendMessage(promptText);
  };

  const handleInput = (e) => {
    setText(e.target.value);
    finalTranscriptRef.current = e.target.value;
    const target = e.target;
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 140)}px`;
  };

  return (
    <div className="p-4 border-t border-slate-800/80 bg-slate-950/80 backdrop-blur-xl flex-shrink-0">
      <div className="max-w-4xl mx-auto flex flex-col gap-2.5">
        
        {/* Quick Suggestion Chips */}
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
          className={`relative flex items-end gap-2 p-2 rounded-2xl bg-slate-900 border transition-all shadow-xl shadow-black/40 ${
            isListening 
              ? 'border-rose-500/80 ring-2 ring-rose-500/30 bg-rose-950/20' 
              : 'border-slate-700/70 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500'
          }`}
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

          {/* Real-time High-Accuracy Microphone Button */}
          {micSupported && (
            <button
              type="button"
              onClick={toggleListening}
              disabled={isStreaming}
              className={`p-2 rounded-xl transition-all flex-shrink-0 border flex items-center justify-center ${
                isListening
                  ? 'bg-rose-600 text-white border-rose-400 animate-pulse shadow-lg shadow-rose-600/50 ring-2 ring-rose-400/50'
                  : 'bg-slate-800 hover:bg-slate-700/80 text-slate-300 border-slate-700/80 hover:text-white'
              }`}
              title={isListening ? "Listening active — Click to Stop (Ctrl + M)" : "Click to Start Voice Input (Ctrl + M)"}
            >
              {isListening ? (
                <div className="flex items-center gap-1.5 px-1">
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                  <Mic className="w-4 h-4 text-white" />
                </div>
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder={
              isListening 
                ? "🎙️ Listening... Speak your question naturally (Capturing live speech)" 
                : `Ask mentor about ${selectedLanguage} solution, dry-run, or optimization...`
            }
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
          <div className="flex items-center gap-2">
            <span>Vision Model: <strong>Gemini 3.1 Flash Lite</strong></span>
            {isListening && (
              <span className="flex items-center gap-1 text-rose-400 font-semibold animate-pulse">
                <Radio className="w-3 h-3 text-rose-400" />
                Listening Active
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span><kbd className="text-slate-400 bg-slate-900 px-1 py-0.5 rounded border border-slate-800">Ctrl + M</kbd> Mic</span>
            <span><kbd className="text-slate-400 bg-slate-900 px-1 py-0.5 rounded border border-slate-800">Ctrl + Space</kbd> Snap</span>
          </div>
        </div>

      </div>
    </div>
  );
}
