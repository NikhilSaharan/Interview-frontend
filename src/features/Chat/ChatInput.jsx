import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  Camera,
  Sparkles,
  Mic,
  Radio
} from 'lucide-react';
import { TranscribeAudio } from '../../services/chat.service.js';

// Helper to convert audio Blob into base64 string
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result;
      const base64 = typeof dataUrl === 'string' ? dataUrl.split(',')[1] : '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ---------------------------------------------------------------------------
// Technical term corrections --- fixes common STT misrecognitions for Indian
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
  'punjab state': '',   // noise artifact --- remove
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
// This hints the recognizer about expected vocabulary --- improves accuracy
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

  // Web Audio API & MediaRecorder refs for mic gain boost & Gemini STT
  const audioContextRef = useRef(null);
  const gainNodeRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const animFrameRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const lastSpeechTimeRef = useRef(Date.now());
  const hasSpeechSinceLastChunkRef = useRef(false);
  const recordingStartTimeRef = useRef(Date.now());

  // Check if Speech Recognition or MediaRecorder is supported
  useEffect(() => {
    const hasMedia = typeof navigator !== 'undefined' && navigator.mediaDevices && !!navigator.mediaDevices.getUserMedia;
    const hasSpeech = typeof window !== 'undefined' && (!!window.SpeechRecognition || !!window.webkitSpeechRecognition);
    setMicSupported(Boolean(hasMedia || hasSpeech));
  }, []);

  // Slice currently recorded audio and trigger Gemini transcription
  const _sliceAndTranscribe = useCallback(() => {
    hasSpeechSinceLastChunkRef.current = false;
    lastSpeechTimeRef.current = Date.now();
    recordingStartTimeRef.current = Date.now();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      try {
        recorder.stop();
      } catch (e) { }
    }
  }, []);

  // --- Volume visualizer tick & VAD (Voice Activity Detection) ---
  const _tickVolume = useCallback(() => {
    if (!analyserRef.current || !isListeningRef.current) return;
    const data = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(data);
    const avg = data.reduce((s, v) => s + v, 0) / data.length;
    setVolumeLevel(Math.min(1, avg / 80)); // normalize to 0-1

    // Voice activity detection
    if (avg > 14) {
      lastSpeechTimeRef.current = Date.now();
      hasSpeechSinceLastChunkRef.current = true;
    } else if (hasSpeechSinceLastChunkRef.current && (Date.now() - lastSpeechTimeRef.current > 1200)) {
      // Silence detected after user spoke -> trigger transcription
      _sliceAndTranscribe();
    } else if (hasSpeechSinceLastChunkRef.current && (Date.now() - recordingStartTimeRef.current > 7000)) {
      // Continuous speech for > 7s -> slice chunk to avoid large payloads
      _sliceAndTranscribe();
    }

    animFrameRef.current = requestAnimationFrame(_tickVolume);
  }, [_sliceAndTranscribe]);

  // --- Tear down Web Audio & MediaRecorder pipeline ---
  const _teardownAudio = useCallback(() => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try { mediaRecorderRef.current.stop(); } catch (e) { }
      mediaRecorderRef.current = null;
    }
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

  // --- Set up Web Audio API + MediaRecorder for Gemini STT ---
  const _setupAudio = useCallback(async () => {
    if (mediaStreamRef.current && mediaStreamRef.current.active) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
          sampleRate: 16000,
          channelCount: 1,
        }
      });
      mediaStreamRef.current = stream;

      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audioContextRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);

      const gain = ctx.createGain();
      gain.gain.value = 2.5;
      gainNodeRef.current = gain;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;

      source.connect(gain);
      gain.connect(analyser);

      _tickVolume();

      // Set up MediaRecorder for robust AI audio transcription
      if (typeof MediaRecorder !== 'undefined') {
        let recorderMime = 'audio/webm';
        if (!MediaRecorder.isTypeSupported('audio/webm')) {
          if (MediaRecorder.isTypeSupported('audio/mp4')) recorderMime = 'audio/mp4';
          else if (MediaRecorder.isTypeSupported('audio/ogg')) recorderMime = 'audio/ogg';
          else recorderMime = '';
        }

        const recorder = recorderMime
          ? new MediaRecorder(stream, { mimeType: recorderMime })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (evt) => {
          if (evt.data && evt.data.size > 0) {
            audioChunksRef.current.push(evt.data);
          }
        };

        recorder.onstop = async () => {
          const chunks = [...audioChunksRef.current];
          audioChunksRef.current = [];
          if (chunks.length === 0) return;

          const mime = recorder.mimeType || 'audio/webm';
          const blob = new Blob(chunks, { type: mime });

          // If listening is still active, restart recording for next phrase
          if (isListeningRef.current && mediaStreamRef.current && mediaStreamRef.current.active) {
            try {
              recorder.start();
            } catch (e) { }
          }

          if (blob.size < 1200) return; // ignore silence

          try {
            const base64 = await blobToBase64(blob);
            if (!base64) return;
            const transcript = await TranscribeAudio({ base64Audio: base64, mimeType: mime });
            if (transcript && transcript.trim()) {
              const cleaned = applyCorrections(transcript.trim());
              setText((prev) => (prev ? `${prev} ${cleaned}` : cleaned));
              if (textareaRef.current) {
                textareaRef.current.style.height = 'auto';
                textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
              }
            }
          } catch (err) {
            console.warn('Gemini transcription error:', err);
          }
        };

        try {
          recorder.start();
          recordingStartTimeRef.current = Date.now();
          lastSpeechTimeRef.current = Date.now();
        } catch (e) { }
        mediaRecorderRef.current = recorder;
      }
    } catch (err) {
      console.warn('Audio setup failed:', err);
    }
  }, [_tickVolume]);

  // Stop listening helper
  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    _sliceAndTranscribe();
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
  }, [_sliceAndTranscribe, _teardownAudio]);

  // Start fresh listening session helper
  const startListening = useCallback(() => {
    if (isStreaming) return;

    // Clean up any stale instance first
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch (e) { }
      recognitionRef.current = null;
    }

    isListeningRef.current = true;
    setIsListening(true);

    // Set up the audio pipeline (MediaRecorder + Volume analyser)
    _setupAudio();

    // Optionally start Web Speech API for instant client-side preview if available
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-IN';
        recognition.maxAlternatives = 3;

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

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event) => {
          let interim = '';
          let newlyFinal = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const result = event.results[i];
            let bestTranscript = result[0].transcript;
            let bestConfidence = result[0].confidence ?? 0;
            for (let j = 1; j < result.length; j++) {
              if ((result[j].confidence ?? 0) > bestConfidence) {
                bestConfidence = result[j].confidence;
                bestTranscript = result[j].transcript;
              }
            }

            if (result.isFinal) {
              newlyFinal += applyCorrections(bestTranscript) + ' ';
            } else {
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
          // If browser speech recognition fails (e.g. service-not-allowed in WebView2),
          // DO NOT stop listening! MediaRecorder + Gemini handles the transcription seamlessly.
          if (event.error === 'service-not-allowed' || event.error === 'not-allowed') {
            console.log('Browser SpeechRecognition unavailable in this container. Using Gemini AI audio transcription.');
            return;
          }
          if (event.error === 'no-speech') return;
          console.warn('Speech recognition notice:', event.error);
        };

        recognition.onend = () => {
          // If browser recognition ends but listening is still active,
          // it is safe to keep listening via MediaRecorder
          if (!isListeningRef.current) {
            setIsListening(false);
          }
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch (e) { }
      } catch (err) {
        console.warn('SpeechRecognition initialization notice:', err);
      }
    }
  }, [isStreaming, _setupAudio, _sliceAndTranscribe]);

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
              title={isListening ? "Listening active -------- Click to Stop (Ctrl + M)" : "Click to Start Voice Input (Ctrl + M)"}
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
                ? "------------Listening... Speak your question naturally (Capturing live speech)"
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
                {/* Live volume bar -------- shows whether mic is actually picking up sound */}
                <span className="flex items-end gap-[2px] h-3">
                  {[0.25, 0.5, 0.75, 1.0].map((threshold, i) => (
                    <span
                      key={i}
                      className="w-[3px] rounded-sm transition-all duration-75"
                      style={{
                        height: `${(i + 1) * 3}px`,
                        backgroundColor: volumeLevel >= threshold
                          ? '#f87171'   // rose-400 -------- active bar
                          : '#3f3f46',  // zinc-700 -------- inactive bar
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


