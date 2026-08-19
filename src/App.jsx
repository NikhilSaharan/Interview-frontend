import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import TopNavbar from './components/TopNavbar';
import ChatView from './components/ChatView';
import ChatInput from './components/ChatInput';
import { 
  fetchHealthStatus, 
  fetchSessions, 
  fetchSessionDetails, 
  deleteSession, 
  streamAnalyzeProblem, 
  streamChatFollowUp 
} from './services/api';
import { 
  captureCurrentScreenFrame, 
  connectScreenStream,
  isStreamConnected 
} from './services/screenCapture';
import confetti from 'canvas-confetti';

export default function App() {
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    return localStorage.getItem('dsa_mentor_lang') || 'C++';
  });

  const [healthStatus, setHealthStatus] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [streamConnected, setStreamConnected] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const abortControllerRef = useRef(null);
  const chatContainerRef = useRef(null);

  // Save selected language to storage
  useEffect(() => {
    localStorage.setItem('dsa_mentor_lang', selectedLanguage);
  }, [selectedLanguage]);

  // Initial Load
  useEffect(() => {
    loadHealthAndSessions();
    const interval = setInterval(loadHealthAndSessions, 30000);
    return () => clearInterval(interval);
  }, []);

  // Global Hotkey: `Ctrl + Space` or `Alt + S` to Snap Screen and Solve!
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey && e.code === 'Space') || (e.altKey && (e.key === 's' || e.key === 'S'))) {
        e.preventDefault();
        if (!isStreaming) {
          handleSnapScreen();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStreaming, selectedLanguage, currentSessionId]);

  const loadHealthAndSessions = async () => {
    const [health, sessList] = await Promise.all([
      fetchHealthStatus(),
      fetchSessions()
    ]);
    setHealthStatus(health);
    setSessions(sessList || []);
    setStreamConnected(isStreamConnected());
  };

  const handleConnectScreen = async () => {
    try {
      await connectScreenStream(true);
      setStreamConnected(true);
    } catch (err) {
      console.warn('Screen selection cancelled:', err);
    }
  };

  /**
   * Always-on-Top OS Picture-in-Picture Floating Window
   * Stays pinned on top of LeetCode, Teams, Zoom, or VS Code!
   */
  const handleTogglePiP = async () => {
    if ('documentPictureInPicture' in window) {
      try {
        const pipWindow = await window.documentPictureInPicture.requestWindow({
          width: 440,
          height: 740,
        });

        // Clone all styling and Tailwind to PiP window
        document.querySelectorAll('style, link[rel="stylesheet"]').forEach((stylesheet) => {
          pipWindow.document.head.appendChild(stylesheet.cloneNode(true));
        });

        pipWindow.document.body.className = 'bg-[#080c14] text-slate-100 font-sans overflow-hidden';

        const chatEl = chatContainerRef.current;
        if (chatEl) {
          pipWindow.document.body.appendChild(chatEl);

          pipWindow.addEventListener('pagehide', () => {
            const root = document.getElementById('dsa-chat-slot');
            if (root && chatEl) {
              root.appendChild(chatEl);
            }
          });
        }
      } catch (err) {
        console.warn('Document PiP failed, falling back to popup:', err);
        openPopupFallback();
      }
    } else {
      openPopupFallback();
    }
  };

  const openPopupFallback = () => {
    const width = 460;
    const height = 760;
    const left = window.screen.width - width - 20;
    const top = 60;
    window.open(
      window.location.href,
      'DSA_Mentor_Floating_Copilot',
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes,status=no`
    );
  };

  /**
   * Start New Problem Chat
   */
  const handleNewSession = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    setCurrentSessionId(null);
    setMessages([]);
    setStreamingContent('');
    setIsStreaming(false);
    setErrorMessage(null);
  };

  /**
   * Select and load past session from sidebar
   */
  const handleSelectSession = async (sessionId) => {
    try {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      const details = await fetchSessionDetails(sessionId);
      if (details) {
        setCurrentSessionId(details.sessionId);
        setSelectedLanguage(details.targetLanguage || selectedLanguage);
        setMessages(details.messages || []);
        setStreamingContent('');
        setIsStreaming(false);
        setErrorMessage(null);
      }
    } catch (err) {
      console.error('Failed to load session:', err);
    }
  };

  /**
   * Delete past session
   */
  const handleDeleteSession = async (sessionId) => {
    const ok = await deleteSession(sessionId);
    if (ok) {
      setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
      if (currentSessionId === sessionId) {
        handleNewSession();
      }
    }
  };

  /**
   * Snap Active Screen & Solve directly into Chat thread
   */
  const handleSnapScreen = async () => {
    try {
      setErrorMessage(null);
      const base64Image = await captureCurrentScreenFrame();
      setStreamConnected(true);

      if (!base64Image) return;

      const userMsg = {
        role: 'user',
        text: `[Live Screen Captured for ${selectedLanguage}]`,
        imageBase64: base64Image,
        timestamp: new Date().toISOString()
      };

      setMessages((prev) => [...prev, userMsg]);
      setStreamingContent('');
      setIsStreaming(true);

      if (abortControllerRef.current) abortControllerRef.current.abort();
      abortControllerRef.current = new AbortController();

      let accumulatedText = '';

      await streamAnalyzeProblem({
        targetLanguage: selectedLanguage,
        imageBase64: base64Image,
        sessionId: currentSessionId,
        onInit: (meta) => {
          if (meta.sessionId && !currentSessionId) {
            setCurrentSessionId(meta.sessionId);
          }
        },
        onChunk: (chunk) => {
          accumulatedText += chunk;
          setStreamingContent(accumulatedText);
        },
        onError: (err) => {
          setErrorMessage(err);
          setIsStreaming(false);
        },
        onDone: () => {
          setIsStreaming(false);
          setMessages((prev) => [
            ...prev,
            {
              role: 'model',
              text: accumulatedText,
              timestamp: new Date().toISOString()
            }
          ]);
          setStreamingContent('');
          loadHealthAndSessions();
          try {
            confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });
          } catch (e) {}
        },
        signal: abortControllerRef.current.signal
      });

    } catch (err) {
      console.error('Screen capture failed:', err);
      setErrorMessage(`Screen Capture: ${err.message || 'Permission denied or frame capture failed'}`);
      setIsStreaming(false);
    }
  };

  /**
   * Send Follow-up User Message (or direct text problem)
   */
  const handleSendMessage = async (userText) => {
    if (!userText.trim() || isStreaming) return;

    const userMsg = {
      role: 'user',
      text: userText,
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMsg]);
    setStreamingContent('');
    setIsStreaming(true);
    setErrorMessage(null);

    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();

    let accumulatedText = '';

    if (!currentSessionId && messages.length === 0) {
      // First message without screenshot
      await streamAnalyzeProblem({
        targetLanguage: selectedLanguage,
        imageBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAA=',
        additionalInstructions: `User provided problem text or question directly: "${userText}". Solve this problem in ${selectedLanguage}.`,
        sessionId: null,
        onInit: (meta) => {
          if (meta.sessionId) setCurrentSessionId(meta.sessionId);
        },
        onChunk: (chunk) => {
          accumulatedText += chunk;
          setStreamingContent(accumulatedText);
        },
        onError: (err) => {
          setErrorMessage(err);
          setIsStreaming(false);
        },
        onDone: () => {
          setIsStreaming(false);
          setMessages((prev) => [
            ...prev,
            {
              role: 'model',
              text: accumulatedText,
              timestamp: new Date().toISOString()
            }
          ]);
          setStreamingContent('');
          loadHealthAndSessions();
        },
        signal: abortControllerRef.current.signal
      });
      return;
    }

    // Follow-up message on active session
    await streamChatFollowUp({
      sessionId: currentSessionId,
      message: userText,
      targetLanguage: selectedLanguage,
      onChunk: (chunk) => {
        accumulatedText += chunk;
        setStreamingContent(accumulatedText);
      },
      onError: (err) => {
        setErrorMessage(err);
        setIsStreaming(false);
      },
      onDone: () => {
        setIsStreaming(false);
        setMessages((prev) => [
          ...prev,
          {
            role: 'model',
            text: accumulatedText,
            timestamp: new Date().toISOString()
          }
        ]);
        setStreamingContent('');
        loadHealthAndSessions();
      },
      signal: abortControllerRef.current.signal
    });
  };

  return (
    <div className="h-screen w-screen flex bg-[#080c14] text-slate-100 overflow-hidden font-sans">
      
      {/* Left ChatGPT-style Sidebar */}
      <Sidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={handleSelectSession}
        onNewSession={handleNewSession}
        onDeleteSession={handleDeleteSession}
        selectedLanguage={selectedLanguage}
        setSelectedLanguage={setSelectedLanguage}
        healthStatus={healthStatus}
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        isStreaming={isStreaming}
      />

      {/* Main Chat Slot */}
      <div id="dsa-chat-slot" className="flex-1 flex flex-col h-screen min-w-0 bg-[#080c14] relative">
        
        {/* Main Chat Container (Can pop out into Always-on-Top PiP) */}
        <div ref={chatContainerRef} id="dsa-main-chat-workspace" className="flex-1 flex flex-col h-full min-w-0 bg-[#080c14] relative">
          
          {/* Top Navbar */}
          <TopNavbar
            onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
            onSnapScreen={handleSnapScreen}
            onConnectScreen={handleConnectScreen}
            onTogglePiP={handleTogglePiP}
            isStreaming={isStreaming}
            selectedLanguage={selectedLanguage}
            isStreamConnected={streamConnected}
          />

          {/* Error Alert Bar */}
          {errorMessage && (
            <div className="px-4 py-2 bg-rose-950/80 border-b border-rose-800 text-rose-200 text-xs flex items-center justify-between">
              <span>{errorMessage}</span>
              <button onClick={() => setErrorMessage(null)} className="underline ml-2">
                Dismiss
              </button>
            </div>
          )}

          {/* Main Conversation Stream */}
          <ChatView
            messages={messages}
            isStreaming={isStreaming}
            streamingContent={streamingContent}
            selectedLanguage={selectedLanguage}
            onSnapScreen={handleSnapScreen}
          />

          {/* Bottom Floating Input Bar */}
          <ChatInput
            onSendMessage={handleSendMessage}
            onSnapScreen={handleSnapScreen}
            isStreaming={isStreaming}
            selectedLanguage={selectedLanguage}
            hasMessages={messages.length > 0}
          />

        </div>

      </div>

    </div>
  );
}
