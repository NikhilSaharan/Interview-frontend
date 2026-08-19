import React, { useState, useEffect, useRef } from 'react';
import Header from './components/Header';
import SnipScreenModal from './components/SnipScreenModal';
import ProblemAnalysisView from './components/ProblemAnalysisView';
import ChatFollowUp from './components/ChatFollowUp';
import SessionHistoryModal from './components/SessionHistoryModal';
import { 
  fetchHealthStatus, 
  streamAnalyzeProblem, 
  streamChatFollowUp,
  fetchSessions
} from './services/api';
import { 
  Camera, 
  Sparkles, 
  Code2, 
  Cpu, 
  Layers, 
  CheckCircle2, 
  Zap, 
  ShieldCheck, 
  Terminal,
  ArrowRight,
  ClipboardPaste,
  HelpCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function App() {
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    return localStorage.getItem('dsa_mentor_lang') || 'C++';
  });

  const [healthStatus, setHealthStatus] = useState(null);
  const [sessionCount, setSessionCount] = useState(0);

  // Active Session State
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [capturedImage, setCapturedImage] = useState(null);
  const [analysisContent, setAnalysisContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [followUpHistory, setFollowUpHistory] = useState([]);
  const [errorMessage, setErrorMessage] = useState(null);

  // Modals
  const [isSnipModalOpen, setIsSnipModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  const abortControllerRef = useRef(null);

  // Save language preference
  useEffect(() => {
    localStorage.setItem('dsa_mentor_lang', selectedLanguage);
  }, [selectedLanguage]);

  // Initial Health Check & Sessions Load
  useEffect(() => {
    checkHealth();
    refreshSessionCount();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  const checkHealth = async () => {
    const data = await fetchHealthStatus();
    setHealthStatus(data);
  };

  const refreshSessionCount = async () => {
    const list = await fetchSessions();
    setSessionCount(list?.length || 0);
  };

  /**
   * Handle Submission of Screen Snip / Image
   */
  const handleCaptureComplete = async ({ imageBase64, additionalInstructions }) => {
    setCapturedImage(imageBase64);
    setAnalysisContent('');
    setFollowUpHistory([]);
    setErrorMessage(null);
    setIsStreaming(true);

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    await streamAnalyzeProblem({
      targetLanguage: selectedLanguage,
      imageBase64,
      additionalInstructions,
      sessionId: null, // New session
      onInit: (meta) => {
        if (meta.sessionId) setCurrentSessionId(meta.sessionId);
      },
      onChunk: (chunk) => {
        setAnalysisContent((prev) => prev + chunk);
      },
      onError: (err) => {
        setErrorMessage(err);
        setIsStreaming(false);
      },
      onDone: () => {
        setIsStreaming(false);
        refreshSessionCount();
        try {
          confetti({
            particleCount: 40,
            spread: 60,
            origin: { y: 0.6 }
          });
        } catch (e) {
          // ignore
        }
      },
      signal: abortControllerRef.current.signal
    });
  };

  /**
   * Handle Follow-up Question Submission
   */
  const handleSendFollowUp = async (userQuestion) => {
    if (!currentSessionId || isStreaming) return;

    const userMessage = {
      role: 'user',
      text: userQuestion,
      timestamp: new Date().toISOString()
    };

    const mentorPlaceholder = {
      role: 'model',
      text: '',
      timestamp: new Date().toISOString()
    };

    setFollowUpHistory((prev) => [...prev, userMessage, mentorPlaceholder]);
    setIsStreaming(true);

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    await streamChatFollowUp({
      sessionId: currentSessionId,
      message: userQuestion,
      targetLanguage: selectedLanguage,
      onChunk: (chunk) => {
        setFollowUpHistory((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (lastIdx >= 0 && updated[lastIdx].role === 'model') {
            updated[lastIdx] = {
              ...updated[lastIdx],
              text: updated[lastIdx].text + chunk
            };
          }
          return updated;
        });
      },
      onError: (err) => {
        setErrorMessage(err);
        setIsStreaming(false);
      },
      onDone: () => {
        setIsStreaming(false);
      },
      signal: abortControllerRef.current.signal
    });
  };

  /**
   * Restore an existing session from history
   */
  const handleRestoreSession = (session) => {
    setCurrentSessionId(session.sessionId);
    setSelectedLanguage(session.targetLanguage || selectedLanguage);

    const firstModelMsg = session.messages?.find((m) => m.role === 'model');
    const firstUserMsg = session.messages?.find((m) => m.role === 'user');

    setAnalysisContent(firstModelMsg?.text || '');
    setCapturedImage(firstUserMsg?.imageBase64 || null);

    // Any remaining messages are follow-ups
    const followUps = (session.messages || []).slice(2);
    setFollowUpHistory(followUps);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#080c14] text-slate-100 selection:bg-indigo-500 selection:text-white">
      
      {/* Top Navigation */}
      <Header
        selectedLanguage={selectedLanguage}
        setSelectedLanguage={setSelectedLanguage}
        healthStatus={healthStatus}
        onOpenHistory={() => setIsHistoryModalOpen(true)}
        onOpenSnipModal={() => setIsSnipModalOpen(true)}
        isStreaming={isStreaming}
        sessionCount={sessionCount}
      />

      {/* Main Workspace Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 lg:px-8 py-8">
        
        {/* Error Banner */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-sm flex items-start justify-between gap-3 shadow-lg animate-in fade-in">
            <div>
              <strong className="font-semibold block mb-1">Notice:</strong>
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-xs text-rose-300 hover:text-white px-2 py-1 rounded bg-rose-900/60"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* View 1: Active Analysis Screen */}
        {analysisContent || isStreaming ? (
          <div className="flex flex-col gap-6 animate-in fade-in duration-300">
            <ProblemAnalysisView
              content={analysisContent}
              isStreaming={isStreaming}
              targetLanguage={selectedLanguage}
              capturedImage={capturedImage}
            />

            {/* Interactive Q&A and Dry-run Bar */}
            {!isStreaming && (
              <ChatFollowUp
                sessionId={currentSessionId}
                targetLanguage={selectedLanguage}
                followUpHistory={followUpHistory}
                onSendFollowUp={handleSendFollowUp}
                isStreaming={isStreaming}
              />
            )}
          </div>
        ) : (
          /* View 2: Hero Workspace with Quick Triggers */
          <div className="flex flex-col items-center justify-center py-12 lg:py-16 text-center max-w-3xl mx-auto">
            
            {/* Hero Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-950/80 border border-indigo-500/30 text-indigo-300 text-xs font-semibold mb-6 shadow-md shadow-indigo-500/10">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Multimodal Vision &bull; Powered by Gemini 3.1 Flash Lite</span>
            </div>

            {/* Hero Heading */}
            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight mb-4">
              Ace Your Technical Interviews with <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-violet-400 to-pink-400">
                Instant Screen Mentorship
              </span>
            </h2>

            {/* Subtitle */}
            <p className="text-sm sm:text-base text-slate-400 max-w-xl mb-8 leading-relaxed">
              Snip any coding problem directly from LeetCode or Codeforces. Get intuitive explanations, line-by-line breakdowns, and optimal solutions in <strong className="text-slate-200">{selectedLanguage}</strong>.
            </p>

            {/* Main Action Trigger */}
            <div className="flex flex-col sm:flex-row items-center gap-4 mb-14">
              <button
                onClick={() => setIsSnipModalOpen(true)}
                className="btn-primary text-sm py-3 px-8 text-white font-semibold rounded-xl shadow-lg shadow-indigo-600/40 hover:scale-105 transition-all flex items-center gap-2"
              >
                <Camera className="w-5 h-5" />
                <span>Snip & Solve Problem</span>
              </button>

              <button
                onClick={() => setIsHistoryModalOpen(true)}
                className="btn-secondary text-sm py-3 px-6 rounded-xl hover:bg-slate-800 transition-all text-slate-300 flex items-center gap-2"
              >
                <span>View Session Archive</span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* 4-Step Feature Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full text-left">
              
              <div className="glass-panel p-5 rounded-xl border-slate-800/80">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center mb-3">
                  <Camera className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-bold text-slate-200 mb-1">1. Screen Snip</h3>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Capture problem statement, constraints & examples with live bounding-box.
                </p>
              </div>

              <div className="glass-panel p-5 rounded-xl border-slate-800/80">
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center mb-3">
                  <Code2 className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-bold text-slate-200 mb-1">2. Optimal Code</h3>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Production-grade idiomatic code in {selectedLanguage} with inline comments.
                </p>
              </div>

              <div className="glass-panel p-5 rounded-xl border-slate-800/80">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3">
                  <Zap className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-bold text-slate-200 mb-1">3. Line-by-Line</h3>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Deep-dive explanation of syntax, loops, and data structure choices.
                </p>
              </div>

              <div className="glass-panel p-5 rounded-xl border-slate-800/80">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center mb-3">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="text-xs font-bold text-slate-200 mb-1">4. Big-O Complexity</h3>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Precise Time & Space complexity analysis with solid justifications.
                </p>
              </div>

            </div>

          </div>
        )}

      </main>

      {/* Screen Snip / Upload Modal */}
      <SnipScreenModal
        isOpen={isSnipModalOpen}
        onClose={() => setIsSnipModalOpen(false)}
        onCaptureComplete={handleCaptureComplete}
        selectedLanguage={selectedLanguage}
      />

      {/* History Drawer Modal */}
      <SessionHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        onSelectSession={handleRestoreSession}
      />

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-4 px-6 text-center text-xs text-slate-500 bg-slate-950/60">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>DSA Mentor & Technical Interview Coach &bull; ASP.NET Core (.NET 10) + React</span>
          <span className="font-mono text-[11px] text-slate-400">Target: {selectedLanguage}</span>
        </div>
      </footer>

    </div>
  );
}
