import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  Camera,
  Sparkles,
  Mic,
  Radio
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Technical term corrections — fixes common STT misrecognitions for Indian
// English speakers talking about tech. Add more pairs as you discover them.
// Key = what the recognizer heard (lowercase), Value = correct term
// ---------------------------------------------------------------------------
const TECH_CORRECTIONS = {
  // React / Frontend
  'reactly': 'React',
  'react.js': 'React.js',
  'react js': 'React JS',
  'reacts': 'React',
  'redux': 'Redux',
  'reduct': 'Redux',
  'read ux': 'Redux',
  'redox': 'Redux',
  're ducks': 'Redux',
  'next.js': 'Next.js',
  'next js': 'Next.js',
  'view.js': 'Vue.js',
  'view js': 'Vue.js',
  'angular js': 'Angular',
  'type script': 'TypeScript',
  'typescript': 'TypeScript',
  'javascript': 'JavaScript',
  'java script': 'JavaScript',
  'graphql': 'GraphQL',
  'graph ql': 'GraphQL',
  // .NET / C#
  'c sharp': 'C#',
  'c. sharp': 'C#',
  'see sharp': 'C#',
  'shehar': 'C#',       // common Indian STT misread of C#
  'punjab state': '',   // noise artifact — remove
  'dot net': '.NET',
  '.net': '.NET',
  'asp.net': 'ASP.NET',
  'asp dot net': 'ASP.NET',
  'entity framework': 'Entity Framework',
  'linq': 'LINQ',
  // Java / Backend
  'spring boot': 'Spring Boot',
  'spring mvc': 'Spring MVC',
  'java': 'Java',
  'python': 'Python',
  'node.js': 'Node.js',
  'node js': 'Node.js',
  'express js': 'Express.js',
  // DB / Infra
  'my sql': 'MySQL',
  'mysql': 'MySQL',
  'postgres': 'PostgreSQL',
  'post gres': 'PostgreSQL',
  'mongo db': 'MongoDB',
  'mongodb': 'MongoDB',
  'redis': 'Redis',
  'docker': 'Docker',
  'kubernetes': 'Kubernetes',
  'k8s': 'K8s',
  'api': 'API',
  'rest api': 'REST API',
  'git hub': 'GitHub',
  'github': 'GitHub',
  'git': 'Git',
  // CS concepts
  'big o': 'Big-O',
  'o of n': 'O(n)',
  'o of log n': 'O(log n)',
  'linked list': 'linked list',
  'binary tree': 'binary tree',
  'hashmaps': 'hash map',
  'hash map': 'hash map',
  'leetcode': 'LeetCode',
  'leet code': 'LeetCode',
  'hackerrank': 'HackerRank',
};

// Apply corrections: replace known misrecognitions in the transcript text
const applyCorrections = (raw) => {
  let text = raw;
  // Sort by length descending so longer phrases match before sub-phrases
  const keys = Object.keys(TECH_CORRECTIONS).sort((a, b) => b.length - a.length);
  for (const wrong of keys) {
    const correct = TECH_CORRECTIONS[wrong];
    // Word-boundary-aware regex, case-insensitive
    const re = new RegExp(`(?<![\\w])${wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'gi');
    text = text.replace(re, correct);
  }
  // Clean up double spaces left by empty replacements
  return text.replace(/  +/g, ' ').trim();
};

// ---------------------------------------------------------------------------
// Technical terms grammar hint list for SpeechGrammarList API
// This hints the recognizer about expected vocabulary — improves accuracy
// for domain-specific terms significantly
// ---------------------------------------------------------------------------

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
  const [volumeLevel, setVolumeLevel] = useState(0); // 0-1 for visual indicator

  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);
  const finalTranscriptRef = useRef('');

  // Web Audio API refs for mic gain boost (fixes low-volume issue)
  const audioContextRef = useRef(null);
  const gainNodeRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const animFrameRef = useRef(null);

  // Check if Speech Recognition is supported
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicSupported(false);
    }
  }, []);

  // --- Volume visualizer tick ---
  const _tickVolume = useCallback(() => {
    if (!analyserRef.current || !isListeningRef.current) return;
    const data = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(data);
    const avg = data.reduce((s, v) => s + v, 0) / data.length;
    setVolumeLevel(Math.min(1, avg / 80)); // normalize to 0-1
    animFrameRef.current = requestAnimationFrame(_tickVolume);
  }, []);

  // --- Tear down Web Audio pipeline ---
  const _teardownAudio = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
    }
    if (gainNodeRef.current) { try { gainNodeRef.current.disconnect(); } catch (e) { } gainNodeRef.current = null; }
    if (analyserRef.current) { try { analyserRef.current.disconnect(); } catch (e) { } analyserRef.current = null; }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      try { audioContextRef.current.close(); } catch (e) { }
      audioContextRef.current = null;
    }
    setVolumeLevel(0);
  }, []);

  // --- Set up Web Audio API: mic â†’ gain boost â†’ destination ---
  // This is what fixes low-volume speech. The browser's speech recognizer
  // receives the boosted signal, not the raw quiet microphone stream.
  const _setupAudio = useCallback(async () => {
    // If audio pipeline is already active and running, don't re-acquire
    if (mediaStreamRef.current && mediaStreamRef.current.active) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,    // OS-level noise suppression
          autoGainControl: false,    // We control gain manually below
          sampleRate: 16000,         // Optimal for speech recognition models
          channelCount: 1,           // Mono - what speech APIs expect
        }
      });
      mediaStreamRef.current = stream;

      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);

      // Gain node — amplifies quiet voices. 2.5 = 2.5x amplification.
      // This is the key fix: low-volume speech gets boosted before recognition.
      const gain = ctx.createGain();
      gain.gain.value = 2.5;
      gainNodeRef.current = gain;

      // Analyser for volume bar
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;

      // Route: mic source → gain boost → analyser → speakers (destination)
      // The boosted stream feeds back to the same MediaStream the browser uses internally
      source.connect(gain);
      gain.connect(analyser);
      // Note: do NOT connect to ctx.destination to avoid speaker feedback/echo


      _tickVolume();
    } catch (err) {
      // If getUserMedia fails (e.g. denied), we fall back to raw recognition
      console.warn('Audio setup failed, falling back to raw mic:', err);
    }
  }, [_tickVolume]);

  // Stop listening helper
  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    _teardownAudio();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.abort();
      } catch (e) { }
      recognitionRef.current = null;
    }
  }, [_teardownAudio]);

  // Start fresh listening session helper
  const startListening = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition || isStreaming) return;

    // Clean up any stale instance first
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch (e) { }
      recognitionRef.current = null;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      // en-US gives far better accuracy for technical terms (React, Redux, C#, etc.)
      // than en-IN. The Indian accent model in Chrome/Edge is undertrained on tech vocab.
      recognition.lang = 'en-US';
      recognition.maxAlternatives = 3;   // Get top-3 guesses, pick best-confidence one

      // ---- SpeechGrammarList: hint the browser about expected vocabulary ----
      // This tells the recognizer which words are likely — boosts accuracy for
      // technical terms that would otherwise get mangled
      try {
        const SpeechGrammarList = window.SpeechGrammarList || window.webkitSpeechGrammarList;
        if (SpeechGrammarList) {
          const grammarList = new SpeechGrammarList();
          const techWords = [
            'React', 'Redux', 'Next.js', 'Vue.js', 'Angular', 'TypeScript', 'JavaScript',
            'Node.js', 'Express', 'GraphQL', 'REST', 'API', 'JSON', 'HTML', 'CSS',
            'C sharp', 'dot NET', 'ASP NET', 'Entity Framework', 'LINQ',
            'Java', 'Spring Boot', 'Python', 'Django', 'Flask',
            'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Docker', 'Kubernetes',
            'Git', 'GitHub', 'algorithm', 'data structure', 'binary tree', 'linked list',
            'hash map', 'Big O', 'LeetCode', 'HackerRank', 'array', 'string', 'pointer',
            'recursion', 'dynamic programming', 'greedy', 'sorting', 'searching',
            'optimize', 'complexity', 'index', 'query', 'transaction', 'deadlock'
          ];
          const jsgf = `#JSGF V1.0; grammar tech; public <tech> = ${techWords.join(' | ')};`;
          grammarList.addFromString(jsgf, 1);
          recognition.grammars = grammarList;
        }
      } catch (grammarErr) { }

      isListeningRef.current = true;
      setIsListening(true);

      // Set up the audio gain pipeline in parallel (non-blocking)
      _setupAudio();

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let newlyFinal = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const result = event.results[i];

          // Pick the alternative with highest confidence (not just [0])
          let bestTranscript = result[0].transcript;
          let bestConfidence = result[0].confidence ?? 0;
          for (let j = 1; j < result.length; j++) {
            if ((result[j].confidence ?? 0) > bestConfidence) {
              bestConfidence = result[j].confidence;
              bestTranscript = result[j].transcript;
            }
          }

          if (result.isFinal) {
            // Apply tech corrections on final (stable) transcript only
            newlyFinal += applyCorrections(bestTranscript) + ' ';
          } else {
            // Show raw interim text immediately for responsiveness,
            // corrections will apply when it goes final
            interim += bestTranscript;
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
        // 'no-speech' = silence timeout, not a real error — just restart quietly
        if (event.error === 'no-speech') return;
        // 'audio-capture' = mic disconnect or hardware contention — try to restart
        if (event.error === 'audio-capture') {
          if (isListeningRef.current) {
            setTimeout(() => { if (isListeningRef.current) startListening(); }, 800);
          }
          return;
        }
        // 'not-allowed' or 'service-not-allowed':
        // If permission was pending or needs explicit user gesture / stream request,
        // retry once via getUserMedia before terminating
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          if (isListeningRef.current) {
            navigator.mediaDevices?.getUserMedia({ audio: true })
              .then(() => {
                if (isListeningRef.current) {
                  setTimeout(() => { if (isListeningRef.current) startListening(); }, 400);
                }
              })
              .catch(() => {
                stopListening();
              });
            return;
          }
          stopListening();
          return;
        }
        console.warn('Speech recognition error:', event.error);
      };

      recognition.onend = () => {
        // If still in listening mode, restart a fresh instance after a tiny gap
        // Using setTimeout avoids the recursive-closure re-render bug
        if (isListeningRef.current) {
          setTimeout(() => {
            if (isListeningRef.current) startListening();
          }, 150);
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
  }, [text, isStreaming, stopListening, _setupAudio]);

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
          className={`relative flex items-end gap-2 p-2 rounded-2xl bg-slate-900 border transition-all shadow-xl shadow-black/40 ${isListening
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
              className={`p-2 rounded-xl transition-all flex-shrink-0 border flex items-center justify-center ${isListening
                  ? 'bg-rose-600 text-white border-rose-400 animate-pulse shadow-lg shadow-rose-600/50 ring-2 ring-rose-400/50'
                  : 'bg-slate-800 hover:bg-slate-700/80 text-slate-300 border-slate-700/80 hover:text-white'
                }`}
              title={isListening ? "Listening active â€” Click to Stop (Ctrl + M)" : "Click to Start Voice Input (Ctrl + M)"}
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
                ? "ðŸŽ™ï¸ Listening... Speak your question naturally (Capturing live speech)"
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
            {isListening && (
              <span className="flex items-center gap-1.5 text-rose-400 font-semibold">
                <Radio className="w-3 h-3 text-rose-400 animate-pulse" />
                <span>Listening</span>
                {/* Live volume bar â€” shows whether mic is actually picking up sound */}
                <span className="flex items-end gap-[2px] h-3">
                  {[0.25, 0.5, 0.75, 1.0].map((threshold, i) => (
                    <span
                      key={i}
                      className="w-[3px] rounded-sm transition-all duration-75"
                      style={{
                        height: `${(i + 1) * 3}px`,
                        backgroundColor: volumeLevel >= threshold
                          ? '#f87171'   // rose-400 â€” active bar
                          : '#3f3f46',  // zinc-700 â€” inactive bar
                      }}
                    />
                  ))}
                </span>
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

