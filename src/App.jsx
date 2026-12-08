import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './features/Sessions/Sidebar';
import TopNavbar from './features/Layout/TopNavbar';
import ChatView from './features/Chat/ChatView';
import ChatInput from './features/Chat/ChatInput';
import AdminDashboardModal from './features/Admin/AdminDashboardModal';
import { 
  GetSystemHealth as fetchHealthStatus, 
  GetAllSessions as fetchSessions, 
  GetSessionDetails as fetchSessionDetails, 
  DeleteSession as deleteSession, 
  StreamProblemAnalysis as streamAnalyzeProblem, 
  StreamChatFollowUp as streamChatFollowUp,
  StreamDocumentContext as streamDocumentContext
} from './services/api';
import { 
  CaptureScreenFrame as captureCurrentScreenFrame,
  ConnectScreenStream as connectScreenStream,
  IsStreamConnected as isStreamConnected,
  isNativeHostAvailable
} from './services/screen.service';
import handleError from './utilities/handle-error';
import confetti from 'canvas-confetti';

/**
 * Adaptive Smooth Streamer that eliminates bursty network chunk pauses.
 * Smoothly interpolates incoming text batches at 60 FPS, bridging the 2-4 second gaps.
 */
function createSmoothStreamer(onUpdate, onComplete) {
  let buffer = '';
  let displayed = '';
  let isDone = false;
  let animId = null;

  function tick() {
    const remaining = buffer.length - displayed.length;

    if (remaining <= 0) {
      if (isDone) {
        onUpdate(displayed);
        onComplete(displayed);
        animId = null;
        return;
      }
      animId = null;
      return;
    }

    let step = 1;
    if (remaining > 300) {
      step = Math.ceil(remaining / 8);
    } else if (remaining > 100) {
      step = Math.ceil(remaining / 14);
    } else if (remaining > 30) {
      step = 3;
    } else if (remaining > 10) {
      step = 2;
    } else {
      step = 1;
    }

    const nextLen = Math.min(buffer.length, displayed.length + step);
    displayed = buffer.slice(0, nextLen);
    onUpdate(displayed);

    animId = requestAnimationFrame(tick);
  }

  return {
    append(chunk) {
      buffer += chunk;
      if (!animId) {
        animId = requestAnimationFrame(tick);
      }
    },
    complete() {
      isDone = true;
      if (!animId) {
        animId = requestAnimationFrame(tick);
      }
    },
    abort() {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    }
  };
}

export default function App() {
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    return localStorage.getItem('nijex_lang') || localStorage.getItem('dsa_mentor_lang') || 'C++';
  });

  const [healthStatus, setHealthStatus] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [activeDocument, setActiveDocument] = useState(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [streamConnected, setStreamConnected] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isAdminOpen, setIsAdminOpen] = useState(() => {
    return window.location.search.includes('admin') || window.location.hash.includes('admin');
  });

  const abortControllerRef = useRef(null);
  const activeStreamerRef = useRef(null);

  // Check URL changes for #admin or ?admin
  useEffect(() => {
    const handleUrlCheck = () => {
      if (window.location.search.includes('admin') || window.location.hash.includes('admin')) {
        setIsAdminOpen(true);
      }
    };
    window.addEventListener('popstate', handleUrlCheck);
    window.addEventListener('hashchange', handleUrlCheck);
    return () => {
      window.removeEventListener('popstate', handleUrlCheck);
      window.removeEventListener('hashchange', handleUrlCheck);
    };
  }, []);


  // Save selected language to storage
  useEffect(() => {
    localStorage.setItem('nijex_lang', selectedLanguage);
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
    if (isNativeHostAvailable()) {
      setStreamConnected(true);
      return;
    }
    try {
      await connectScreenStream(true);
      setStreamConnected(true);
    } catch (err) {
      console.warn('Screen selection cancelled:', err);
    }
  };

  /**
   * Open Always-on-Top Floating Window using Document Picture-in-Picture API
   * This creates an OS-level always-on-top window that NEVER goes behind other tabs!
   */
  const handleTogglePiP = async () => {
    if ('documentPictureInPicture' in window) {
      try {
        const pipWindow = await window.documentPictureInPicture.requestWindow({
          width: 480,
          height: 780,
        });

        pipWindow.document.documentElement.style.cssText = 'margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;';
        pipWindow.document.body.style.cssText = 'margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;display:flex;flex-direction:column;';

        const iframe = pipWindow.document.createElement('iframe');
        iframe.src = '/popup.html';
        iframe.allow = 'microphone; display-capture; fullscreen';
        iframe.setAttribute('allowtransparency', 'true');
        iframe.style.cssText = 'width:100%;height:100%;flex:1;border:none;display:block;margin:0;padding:0;background:transparent;';
        pipWindow.document.body.appendChild(iframe);

        const handlePipMessage = (event) => {
          if (event?.data?.type === 'NIJEX_CLOSE_PIP') {
            try { pipWindow.close(); } catch (_) { }
          }
        };
        pipWindow.addEventListener('message', handlePipMessage);
        window.addEventListener('message', handlePipMessage);
        pipWindow.addEventListener('pagehide', () => {
          pipWindow.removeEventListener('message', handlePipMessage);
          window.removeEventListener('message', handlePipMessage);
        });

        return;
      } catch (err) {
        console.warn('Document PiP failed, using regular popup:', err);
      }
    }

    const width = 480;
    const height = 780;
    const left = window.screen.width - width - 20;
    const top = 60;
    window.open(
      '/popup.html',
      'DSA_Mentor_Floating_Copilot',
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes,status=no`
    );
  };

  const handleLaunchStealth = () => {
    handleTogglePiP();
  };

  /**
   * Start New Problem Chat
   */
  const handleNewSession = () => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    if (activeStreamerRef.current) activeStreamerRef.current.abort();
    setCurrentSessionId(null);
    setMessages([]);
    setActiveDocument(null);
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
      if (activeStreamerRef.current) activeStreamerRef.current.abort();
      const details = await fetchSessionDetails(sessionId);
      if (details) {
        setCurrentSessionId(details.sessionId || details.session_id);
        setSelectedLanguage(details.targetLanguage || details.target_language || selectedLanguage);
        setMessages(details.messages || []);
        if (details.documentName || details.document_name) {
          setActiveDocument({
            fileName: details.documentName || details.document_name,
            documentType: details.documentType || details.document_type || 'document',
            mimeType: details.documentMimeType || details.document_mime_type
          });
        } else {
          setActiveDocument(null);
        }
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

  const onStreamError = (err) => {
    const resolved = handleError({ err, onAlert: setErrorMessage });
    activeStreamerRef.current?.abort();
    setStreamingContent('');
    setIsStreaming(false);
    setMessages((prev) => [
      ...prev,
      {
        role: 'model',
        isError: true,
        text: resolved,
        timestamp: new Date().toISOString()
      }
    ]);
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

      if (activeStreamerRef.current) activeStreamerRef.current.abort();
      activeStreamerRef.current = createSmoothStreamer(
        (displayed) => setStreamingContent(displayed),
        (finalText) => {
          setIsStreaming(false);
          setStreamingContent('');
          if (!finalText?.trim()) {
            onStreamError('Gemini API returned an empty response.');
            return;
          }
          setMessages((prev) => [
            ...prev,
            {
              role: 'model',
              text: finalText,
              timestamp: new Date().toISOString()
            }
          ]);
          loadHealthAndSessions();
          try {
            confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });
          } catch (e) {}
        }
      );

      await streamAnalyzeProblem({
        targetLanguage: selectedLanguage,
        imageBase64: base64Image,
        sessionId: currentSessionId,
        onInit: (meta) => {
          if (meta.sessionId && !currentSessionId) {
            setCurrentSessionId(meta.sessionId);
          }
        },
        onChunk: (chunk) => activeStreamerRef.current?.append(chunk),
        onError: onStreamError,
        onDone: () => {
          activeStreamerRef.current?.complete();
        },
        signal: abortControllerRef.current.signal
      });

    } catch (err) {
      onStreamError(`Screen Capture: ${err.message || 'Permission denied or frame capture failed'}`);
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

    if (activeStreamerRef.current) activeStreamerRef.current.abort();
    activeStreamerRef.current = createSmoothStreamer(
      (displayed) => setStreamingContent(displayed),
      (finalText) => {
        setIsStreaming(false);
        setStreamingContent('');
        if (!finalText?.trim()) {
          onStreamError('Gemini API returned an empty response.');
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            role: 'model',
            text: finalText,
            timestamp: new Date().toISOString()
          }
        ]);
        loadHealthAndSessions();
      }
    );

    if (!currentSessionId && messages.length === 0) {
      // First message without screenshot
      await streamAnalyzeProblem({
        targetLanguage: selectedLanguage,
        imageBase64: null,
        message: userText,
        sessionId: null,
        onInit: (meta) => {
          if (meta.sessionId) setCurrentSessionId(meta.sessionId);
        },
        onChunk: (chunk) => activeStreamerRef.current?.append(chunk),
        onError: onStreamError,
        onDone: () => {
          activeStreamerRef.current?.complete();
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
      onInit: (meta) => {
        if (meta.sessionId && !currentSessionId) {
          setCurrentSessionId(meta.sessionId);
        }
      },
      onChunk: (chunk) => activeStreamerRef.current?.append(chunk),
      onError: onStreamError,
      onDone: () => {
        activeStreamerRef.current?.complete();
      },
      signal: abortControllerRef.current.signal
    });
  };

  /**
   * Upload Document (Resume, Project documentation, Tech spec, PDF, Markdown, Text, Image)
   */
  const handleUploadDocument = async ({ fileName, mimeType, textContent, fileBase64 }) => {
    try {
      setErrorMessage(null);
      const lower = fileName.toLowerCase();
      const inferredType = (lower.includes('resume') || lower.includes('cv') || lower.includes('curriculum'))
        ? 'resume'
        : (lower.includes('project') || lower.includes('architecture') || lower.includes('spec') || lower.includes('design') || lower.includes('readme'))
          ? 'project'
          : 'document';

      const userMsg = {
        role: 'user',
        text: `Uploaded Document: ${fileName}`,
        documentName: fileName,
        documentType: inferredType,
        timestamp: new Date().toISOString()
      };

      setMessages((prev) => [...prev, userMsg]);
      setStreamingContent('');
      setIsStreaming(true);

      setActiveDocument({
        fileName,
        documentType: inferredType,
        mimeType
      });

      if (abortControllerRef.current) abortControllerRef.current.abort();
      abortControllerRef.current = new AbortController();

      if (activeStreamerRef.current) activeStreamerRef.current.abort();
      activeStreamerRef.current = createSmoothStreamer(
        (displayed) => setStreamingContent(displayed),
        (finalText) => {
          setIsStreaming(false);
          setStreamingContent('');
          if (!finalText?.trim()) {
            onStreamError('Gemini API returned an empty response.');
            return;
          }
          setMessages((prev) => [
            ...prev,
            {
              role: 'model',
              text: finalText,
              timestamp: new Date().toISOString()
            }
          ]);
          loadHealthAndSessions();
          try {
            confetti({ particleCount: 30, spread: 50, origin: { y: 0.7 } });
          } catch (e) {}
        }
      );

      await streamDocumentContext({
        sessionId: currentSessionId,
        fileName,
        mimeType,
        textContent,
        fileBase64,
        documentType: inferredType,
        targetLanguage: selectedLanguage,
        onInit: (meta) => {
          if (meta.sessionId && !currentSessionId) {
            setCurrentSessionId(meta.sessionId);
          }
          if (meta.documentType) {
            setActiveDocument((prev) => ({
              ...(prev || { fileName, mimeType }),
              documentType: meta.documentType
            }));
          }
        },
        onChunk: (chunk) => activeStreamerRef.current?.append(chunk),
        onError: onStreamError,
        onDone: () => {
          activeStreamerRef.current?.complete();
        },
        signal: abortControllerRef.current.signal
      });
    } catch (err) {
      onStreamError(`Document Upload: ${err.message || 'Processing failed'}`);
    }
  };

  /**
   * Remove active document context from session
   */
  const handleRemoveDocument = () => {
    setActiveDocument(null);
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
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-screen min-w-0 bg-[#080c14] relative">
          
          {/* Top Navbar */}
          <TopNavbar
            onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
            onSnapScreen={handleSnapScreen}
            onConnectScreen={handleConnectScreen}
            onTogglePiP={handleTogglePiP}
            isStreaming={isStreaming}
            selectedLanguage={selectedLanguage}
            isStreamConnected={streamConnected}
            onOpenAdmin={() => setIsAdminOpen(true)}
            activeDocument={activeDocument}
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
            onUploadDocument={handleUploadDocument}
            activeDocument={activeDocument}
            onRemoveDocument={handleRemoveDocument}
            isStreaming={isStreaming}
            selectedLanguage={selectedLanguage}
            hasMessages={messages.length > 0}
          />

      </div>

      {/* Master Admin / Device Manager Modal */}
      <AdminDashboardModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
      />

    </div>
  );
}
