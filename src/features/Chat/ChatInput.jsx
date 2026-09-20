import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  Camera,
  Sparkles,
  Mic,
  Radio
} from 'lucide-react';

const GROQ_API_KEY = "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";

// ---------------------------------------------------------------------------
// Technical term corrections
// ---------------------------------------------------------------------------
const TECH_CORRECTIONS = {
  'reactly': 'React', 'react.js': 'React.js', 'react js': 'React JS',
  'reacts': 'React', 'redux': 'Redux', 'reduct': 'Redux',
  'read ux': 'Redux', 'redox': 'Redux', 're ducks': 'Redux',
  'next.js': 'Next.js', 'next js': 'Next.js',
  'view.js': 'Vue.js', 'view js': 'Vue.js', 'angular js': 'Angular',
  'type script': 'TypeScript', 'typescript': 'TypeScript',
  'javascript': 'JavaScript', 'java script': 'JavaScript',
  'graphql': 'GraphQL', 'graph ql': 'GraphQL',
  'c sharp': 'C#', 'c. sharp': 'C#', 'see sharp': 'C#', 'shehar': 'C#',
  'punjab state': '', 'dot net': '.NET', '.net': '.NET',
  'asp.net': 'ASP.NET', 'asp dot net': 'ASP.NET',
  'entity framework': 'Entity Framework', 'linq': 'LINQ',
  'spring boot': 'Spring Boot', 'spring mvc': 'Spring MVC',
  'java': 'Java', 'python': 'Python',
  'node.js': 'Node.js', 'node js': 'Node.js', 'express js': 'Express.js',
  'my sql': 'MySQL', 'mysql': 'MySQL',
  'postgres': 'PostgreSQL', 'post gres': 'PostgreSQL',
  'mongo db': 'MongoDB', 'mongodb': 'MongoDB',
  'redis': 'Redis', 'docker': 'Docker', 'kubernetes': 'Kubernetes',
  'k8s': 'K8s', 'api': 'API', 'rest api': 'REST API',
  'git hub': 'GitHub', 'github': 'GitHub', 'git': 'Git',
  'big o': 'Big-O', 'o of n': 'O(n)', 'o of log n': 'O(log n)',
  'linked list': 'linked list', 'binary tree': 'binary tree',
  'hashmaps': 'hash map', 'hash map': 'hash map',
  'leetcode': 'LeetCode', 'leet code': 'LeetCode', 'hackerrank': 'HackerRank',
  'conbtroller': 'controller', 'conroller': 'controller', 'contrler': 'controller',
};

const applyCorrections = (raw) => {
  if (!raw) return '';
  let text = raw
    .replace(new RegExp('\\d{2}:\\d{2}:\\d{2}[\\.,]\\d{3}\\s*-->\\s*\\d{2}:\\d{2}:\\d{2}[\\.,]\\d{3}', 'gi'), '')
    .replace(new RegExp('\\d{2}:\\d{2}:\\d{2}[\\.,]\\d{3}', 'gi'), '')
    .replace(new RegExp('\\b\\d{2}:\\d{2}\\b', 'gi'), '')
    .replace(/-->/g, '')
    .replace(/WEBVTT/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();

  if (/^(thank you for watching|thanks for watching|thank you|subtitles by|please subscribe|subscribe|bye bye|bye|\.+|\s+)$/i.test(text)) {
    return '';
  }

  const keys = Object.keys(TECH_CORRECTIONS).sort((a, b) => b.length - a.length);
  for (const wrong of keys) {
    const correct = TECH_CORRECTIONS[wrong];
    const re = new RegExp(`(?<![\\w])${wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'gi');
    text = text.replace(re, correct);
  }
  return text.replace(/  +/g, ' ').trim();
};

function downsampleBuffer(buffer, inputSampleRate, outputSampleRate = 16000) {
  if (inputSampleRate === outputSampleRate) return buffer;
  const sampleRateRatio = inputSampleRate / outputSampleRate;
  const newLength = Math.round(buffer.length / sampleRateRatio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
    let accum = 0, count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function encodeWAV(samples, sampleRate = 16000) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  function writeString(offset, string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    let s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }
  return new Blob([view], { type: 'audio/wav' });
}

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
  const [volumeLevel, setVolumeLevel] = useState(0);

  const textareaRef = useRef(null);
  const isListeningRef = useRef(false);
  const audioContextRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const scriptProcessorRef = useRef(null);
  const mediaStreamSourceRef = useRef(null);
  const pcmBufferRef = useRef([]);
  const isUserSpeakingRef = useRef(false);
  const silenceFramesRef = useRef(0);
  const isProcessingQueueRef = useRef(false);
  const audioQueueRef = useRef([]);

  useEffect(() => {
    const hasMedia = typeof navigator !== 'undefined' && navigator.mediaDevices && !!navigator.mediaDevices.getUserMedia;
    setMicSupported(Boolean(hasMedia));
  }, []);

  const sendAudioChunkToGroq = useCallback(async (blob) => {
    try {
      if (!blob || blob.size < 1500) return;

      const formData = new FormData();
      formData.append("file", blob, "audio.wav");
      formData.append("model", "whisper-large-v3-turbo");
      formData.append("language", "en");
      formData.append("temperature", "0");
      formData.append("prompt", "Technical software engineering interview question in English, React, Redux, Node.js, C#, .NET, Python, SQL, DSA, controller, architecture, state management.");

      const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`
        },
        body: formData
      });

      if (!response.ok) return;

      const data = await response.json();
      const rawText = data.text ? data.text.trim() : "";

      if (rawText && rawText.length > 0) {
        const cleanText = applyCorrections(rawText);
        if (cleanText && cleanText.length > 0) {
          setText((prev) => {
            const currentVal = (prev || '').trim();
            if (currentVal) {
              if (!currentVal.toLowerCase().endsWith(cleanText.toLowerCase())) {
                return `${currentVal} ${cleanText}`;
              }
              return currentVal;
            }
            return cleanText;
          });
          if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
          }
        }
      }
    } catch (err) {
      console.warn("Groq STT request error:", err);
    }
  }, []);

  const processAudioQueue = useCallback(async () => {
    if (isProcessingQueueRef.current) return;
    isProcessingQueueRef.current = true;
    while (audioQueueRef.current.length > 0) {
      const chunk = audioQueueRef.current.shift();
      await sendAudioChunkToGroq(chunk);
    }
    isProcessingQueueRef.current = false;
  }, [sendAudioChunkToGroq]);

  const flushPcmBuffer = useCallback((preserveTail = false) => {
    const buf = pcmBufferRef.current;
    if (!buf || buf.length < 16000 * 0.2) {
      if (!preserveTail) {
        pcmBufferRef.current = [];
        isUserSpeakingRef.current = false;
        silenceFramesRef.current = 0;
      }
      return;
    }

    const samples = new Float32Array(buf);
    if (preserveTail) {
      const tailLength = Math.min(buf.length, Math.round(16000 * 0.15));
      pcmBufferRef.current = buf.slice(buf.length - tailLength);
    } else {
      pcmBufferRef.current = [];
    }
    isUserSpeakingRef.current = false;
    silenceFramesRef.current = 0;

    const wavBlob = encodeWAV(samples, 16000);
    audioQueueRef.current.push(wavBlob);
    processAudioQueue();
  }, [processAudioQueue]);

  const stopListening = useCallback(() => {
    if (!isListeningRef.current && !audioContextRef.current && !mediaStreamRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);
    setVolumeLevel(0);

    flushPcmBuffer(false);

    if (scriptProcessorRef.current) {
      try {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current.onaudioprocess = null;
      } catch (e) { }
      scriptProcessorRef.current = null;
    }
    if (mediaStreamSourceRef.current) {
      try { mediaStreamSourceRef.current.disconnect(); } catch (e) { }
      mediaStreamSourceRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      try { audioContextRef.current.close(); } catch (e) { }
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      try { mediaStreamRef.current.getTracks().forEach(t => t.stop()); } catch (e) { }
      mediaStreamRef.current = null;
    }
  }, [flushPcmBuffer]);

  const startListening = useCallback(async () => {
    if (isStreaming || isListeningRef.current) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      mediaStreamSourceRef.current = source;

      const processor = ctx.createScriptProcessor(4096, 1, 1);
      scriptProcessorRef.current = processor;

      pcmBufferRef.current = [];
      isUserSpeakingRef.current = false;
      silenceFramesRef.current = 0;

      processor.onaudioprocess = (e) => {
        if (!isListeningRef.current) return;
        const inputData = e.inputBuffer.getChannelData(0);

        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sum / inputData.length);
        setVolumeLevel(Math.min(1, rms * 15));

        const downsampled = downsampleBuffer(inputData, ctx.sampleRate, 16000);

        if (rms > 0.007) {
          isUserSpeakingRef.current = true;
          silenceFramesRef.current = 0;
          for (let i = 0; i < downsampled.length; i++) {
            pcmBufferRef.current.push(downsampled[i]);
          }

          if (pcmBufferRef.current.length >= 16000 * 3.5) {
            flushPcmBuffer(true);
          }
        } else {
          if (isUserSpeakingRef.current) {
            silenceFramesRef.current++;
            for (let i = 0; i < downsampled.length; i++) {
              pcmBufferRef.current.push(downsampled[i]);
            }

            if (silenceFramesRef.current >= 5) {
              flushPcmBuffer(false);
            }
          }
        }
      };

      source.connect(processor);
      processor.connect(ctx.destination);

      isListeningRef.current = true;
      setIsListening(true);
    } catch (err) {
      console.warn('Microphone access failed:', err);
      stopListening();
    }
  }, [isStreaming, flushPcmBuffer, stopListening]);

  const toggleListening = useCallback(() => {
    if (isListeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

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

    if (isListeningRef.current) {
      stopListening();
    }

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
    if (isListeningRef.current) stopListening();
    onSendMessage(promptText);
  };

  const handleInput = (e) => {
    setText(e.target.value);
    const target = e.target;
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 140)}px`;
  };

  return (
    <div className="p-4 border-t border-slate-800/80 bg-slate-950/80 backdrop-blur-xl flex-shrink-0">
      <div className="max-w-4xl mx-auto flex flex-col gap-2.5">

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

        <form
          onSubmit={handleSubmit}
          className={`relative flex items-end gap-2 p-2 rounded-2xl bg-slate-900 border transition-all shadow-xl shadow-black/40 ${isListening
              ? 'border-rose-500/80 ring-2 ring-rose-500/30 bg-rose-950/20'
              : 'border-slate-700/70 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500'
            }`}
        >
          <button
            type="button"
            onClick={onSnapScreen}
            disabled={isStreaming}
            className="p-2 rounded-xl bg-slate-800 hover:bg-indigo-600/30 text-indigo-300 border border-slate-700/80 hover:border-indigo-500/40 transition-all flex-shrink-0 disabled:opacity-40"
            title="Snap Active LeetCode Screen (Ctrl + Space)"
          >
            <Camera className="w-4 h-4" />
          </button>

          {micSupported && (
            <button
              type="button"
              onClick={toggleListening}
              disabled={isStreaming}
              className={`p-2 rounded-xl transition-all flex-shrink-0 border flex items-center justify-center ${isListening
                  ? 'bg-rose-600 text-white border-rose-400 animate-pulse shadow-lg shadow-rose-600/50 ring-2 ring-rose-400/50'
                  : 'bg-slate-800 hover:bg-slate-700/80 text-slate-300 border-slate-700/80 hover:text-white'
                }`}
              title={isListening ? "Listening active (Ctrl + M to Stop)" : "Click to Start Voice Input (Ctrl + M)"}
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

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder={
              isListening
                ? "Listening... Speak naturally (Groq instant active)"
                : `Ask mentor about ${selectedLanguage} solution, dry-run, or optimization...`
            }
            disabled={isStreaming}
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none resize-none py-1.5 px-1 max-h-36 leading-relaxed"
          />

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
                <span>Listening (Groq)</span>
                <span className="flex items-end gap-[2px] h-3">
                  {[0.2, 0.4, 0.6, 0.8].map((threshold, i) => (
                    <span
                      key={i}
                      className="w-[3px] rounded-sm transition-all duration-75"
                      style={{
                        height: `${(i + 1) * 3}px`,
                        backgroundColor: volumeLevel >= threshold ? '#f87171' : '#3f3f46',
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
