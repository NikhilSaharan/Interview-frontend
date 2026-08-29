import React, { useState, useEffect, useRef } from 'react';
import { 
  Tv, 
  Play, 
  Square, 
  Sparkles, 
  Zap, 
  RefreshCw, 
  Clock, 
  Eye, 
  EyeOff, 
  Layers, 
  CheckCircle2, 
  AlertCircle,
  Maximize2,
  Minimize2,
  Video
} from 'lucide-react';
import { isNativeHostAvailable, captureNativeScreen } from '../../services/screen.service';

export default function LiveScreenWatcher({ 
  selectedLanguage, 
  onTriggerAnalysis, 
  isStreaming,
  onStreamStateChange
}) {
  const [isStreamActive, setIsStreamActive] = useState(false);
  const [streamInfo, setStreamInfo] = useState(null);
  const [autoPulseInterval, setAutoPulseInterval] = useState(0); // 0 = off, 15 = 15s, 30 = 30s
  const [secondsUntilNextPulse, setSecondsUntilNextPulse] = useState(0);
  const [lastCaptureTime, setLastCaptureTime] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const pulseTimerRef = useRef(null);

  // Notify parent of stream state
  useEffect(() => {
    onStreamStateChange?.(isStreamActive);
  }, [isStreamActive, onStreamStateChange]);

  // Global Hotkey Listener: `Ctrl + Space` or `Alt + S` for Instant Auto-Solve
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Hotkey: Ctrl + Space or Alt + S
      if ((e.ctrlKey && e.code === 'Space') || (e.altKey && (e.key === 's' || e.key === 'S'))) {
        e.preventDefault();
        if (isStreamActive && !isStreaming) {
          captureAndSolve();
        } else if (!isStreamActive) {
          startScreenStream(true); // Start and immediately capture
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStreamActive, isStreaming]);

  // Auto Pulse Interval Handler
  useEffect(() => {
    if (!isStreamActive || autoPulseInterval <= 0) {
      clearInterval(pulseTimerRef.current);
      setSecondsUntilNextPulse(0);
      return;
    }

    setSecondsUntilNextPulse(autoPulseInterval);

    const countdown = setInterval(() => {
      setSecondsUntilNextPulse((prev) => {
        if (prev <= 1) {
          if (!isStreaming) {
            captureAndSolve();
          }
          return autoPulseInterval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdown);
  }, [isStreamActive, autoPulseInterval, isStreaming]);

  /**
   * Start Live Screen Share Session (Only needs to be granted ONCE)
   */
  const startScreenStream = async (triggerImmediate = false) => {
    // 1. Silent native capture mode for Desktop EXE (Zero browser permissions, Zero sharing banner!)
    if (isNativeHostAvailable()) {
      setIsStreamActive(true);
      setStreamInfo({
        label: 'Native Desktop Screen (Stealth Mode)',
        displaySurface: 'screen',
        width: window.screen?.width || 1920,
        height: window.screen?.height || 1080
      });
      if (triggerImmediate) {
        setTimeout(() => {
          captureAndSolve();
        }, 300);
      }
      return;
    }

    // 2. Browser getDisplayMedia fallback
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'window',
          cursor: 'always',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Handle stream stop by user from browser UI
      stream.getVideoTracks()[0].onended = () => {
        stopScreenStream();
      };

      const track = stream.getVideoTracks()[0];
      const settings = track.getSettings();
      setStreamInfo({
        label: track.label || 'Live Screen/Window',
        displaySurface: settings.displaySurface || 'screen',
        width: settings.width || 1920,
        height: settings.height || 1080
      });

      setIsStreamActive(true);

      if (triggerImmediate) {
        setTimeout(() => {
          captureAndSolve();
        }, 600);
      }

    } catch (err) {
      console.warn('Screen share permission denied or cancelled:', err);
    }
  };

  /**
   * Stop Live Screen Stream
   */
  const stopScreenStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreamActive(false);
    setStreamInfo(null);
    setAutoPulseInterval(0);
  };

  /**
   * Capture Frame from Active Stream & Send to Gemini without ANY modal/copy-paste
   */
  const captureAndSolve = async () => {
    if (isStreaming) return;

    // 1. Silent native capture for Desktop EXE (Zero screen share banner!)
    if (isNativeHostAvailable()) {
      const nativeBase64 = await captureNativeScreen();
      if (nativeBase64) {
        setLastCaptureTime(new Date().toLocaleTimeString());
        onTriggerAnalysis({
          imageBase64: nativeBase64,
          additionalInstructions: 'Automatically extract problem, test cases, and analyze the user’s live code editor on screen.'
        });
        return;
      }
    }

    // 2. Browser stream capture fallback
    if (!videoRef.current || !streamRef.current) return;

    const video = videoRef.current;
    if (video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const base64Image = canvas.toDataURL('image/png');
    setLastCaptureTime(new Date().toLocaleTimeString());

    onTriggerAnalysis({
      imageBase64: base64Image,
      additionalInstructions: 'Automatically extract problem, test cases, and analyze the user’s live code editor on screen.'
    });
  };

  return (
    <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-xl p-5 shadow-2xl transition-all">
      
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        
        {/* Left Side: Live Stream Status & Mini Preview */}
        <div className="flex items-center gap-4">
          
          {/* Mini Video Feed or Stream Placeholder */}
          <div className="relative w-28 h-18 sm:w-36 sm:h-22 rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center flex-shrink-0 shadow-inner group">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`w-full h-full object-cover ${isStreamActive ? 'block' : 'hidden'}`}
            />

            {!isStreamActive && (
              <div className="flex flex-col items-center justify-center text-slate-500 gap-1 p-2 text-center">
                <Tv className="w-6 h-6 text-slate-600" />
                <span className="text-[10px] font-medium">No Stream</span>
              </div>
            )}

            {isStreamActive && (
              <div className="absolute top-1.5 left-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-950/90 border border-rose-500/40 text-rose-400 text-[9px] font-bold uppercase tracking-wider shadow">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                Live
              </div>
            )}
          </div>

          {/* Stream Information & Shortcuts */}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-indigo-400" />
                Live Screen Auto-Observer
              </h3>
              {isStreamActive ? (
                <span className="badge badge-green text-[10px]">Connected</span>
              ) : (
                <span className="badge badge-amber text-[10px]">Standby</span>
              )}
            </div>

            <p className="text-xs text-slate-400 max-w-md">
              {isStreamActive
                ? `Tracking: ${streamInfo?.label || 'Screen'} (${streamInfo?.width}×${streamInfo?.height})`
                : 'Connect your screen once. Then press shortcut or click solve anytime — zero copy-pasting!'}
            </p>

            <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-400 font-mono">
              <span>Shortcut:</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-indigo-300 font-semibold">
                Ctrl + Space
              </kbd>
              <span>or</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-indigo-300 font-semibold">
                Alt + S
              </kbd>
            </div>
          </div>

        </div>

        {/* Right Side: Action Controls & Auto-Pulse */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-end">
          
          {/* Auto Pulse Interval Selector */}
          {isStreamActive && (
            <div className="flex items-center gap-1.5 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 text-xs">
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              <span className="text-slate-400 text-[11px]">Auto-Pulse:</span>
              <select
                value={autoPulseInterval}
                onChange={(e) => setAutoPulseInterval(Number(e.target.value))}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer text-xs"
              >
                <option value={0} className="bg-slate-900">Manual (Shortcut Only)</option>
                <option value={15} className="bg-slate-900">Every 15 sec</option>
                <option value={30} className="bg-slate-900">Every 30 sec</option>
                <option value={60} className="bg-slate-900">Every 60 sec</option>
              </select>

              {autoPulseInterval > 0 && (
                <span className="text-[10px] text-indigo-400 font-mono font-bold ml-1">
                  ({secondsUntilNextPulse}s)
                </span>
              )}
            </div>
          )}

          {/* Primary Action Button: Connect Screen OR Instant Auto-Solve */}
          {!isStreamActive ? (
            <button
              onClick={() => startScreenStream(false)}
              className="btn-primary text-xs py-2.5 px-5 shadow-indigo-600/40"
            >
              <Video className="w-4 h-4" />
              <span>Start Live Screen Watcher</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              
              {/* Trigger Auto-Solve Now */}
              <button
                onClick={captureAndSolve}
                disabled={isStreaming}
                className="btn-primary text-xs py-2.5 px-5 shadow-indigo-600/40 animate-pulse-glow flex items-center gap-2"
                title="Instant Screen Snapshot & Solve"
              >
                <Sparkles className="w-4 h-4 text-white" />
                <span>
                  {isStreaming ? 'Analyzing Screen...' : `Analyze Screen (${selectedLanguage})`}
                </span>
              </button>

              {/* Stop Stream Button */}
              <button
                onClick={stopScreenStream}
                className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-rose-950/60 hover:border-rose-700/50 border border-slate-700 text-slate-400 hover:text-rose-300 transition-all text-xs"
                title="Stop Live Stream"
              >
                <Square className="w-4 h-4" />
              </button>

            </div>
          )}

        </div>

      </div>

      {/* Real-time capture timestamp notice */}
      {lastCaptureTime && isStreamActive && (
        <div className="mt-3 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Last Screen Snapshot Sent: {lastCaptureTime}
          </span>
          <span className="text-slate-400">
            Vision Model: <strong className="text-slate-300">Gemini 3.5 Flash Lite</strong>
          </span>
        </div>
      )}

    </div>
  );
}
