import React from 'react';
import { 
  Menu, 
  Camera, 
  Sparkles, 
  Monitor, 
  PictureInPicture2,
  ShieldCheck,
  Shield,
  X,
  Minus,
  FileText
} from 'lucide-react';
import { isNativeHostAvailable } from '../../services/screen.service';

export default function TopNavbar({ 
  onToggleSidebar, 
  onSnapScreen, 
  onConnectScreen,
  onTogglePiP,
  isStreaming, 
  selectedLanguage, 
  isStreamConnected,
  onOpenAdmin,
  activeDocument
}) {
  const isDesktopExe = isNativeHostAvailable();

  const handleCloseApp = () => {
    if (window.chrome?.webview) {
      window.chrome.webview.postMessage(JSON.stringify({ type: 'CLOSE_APP_REQUEST' }));
    }
  };

  const handleMinimizeApp = () => {
    if (window.chrome?.webview) {
      window.chrome.webview.postMessage(JSON.stringify({ type: 'MINIMIZE_APP_REQUEST' }));
    }
  };

  return (
    <header className="h-14 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl px-4 flex items-center justify-between gap-4 flex-shrink-0">
      
      {/* Left: Sidebar Toggle & Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          title="Toggle History Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <img 
            src="/logo.png" 
            alt="NJ" 
            className="h-8 w-auto object-contain drop-shadow-[0_2px_8px_rgba(6,182,212,0.4)]"
          />
          <span className="text-base font-extrabold bg-gradient-to-r from-cyan-400 to-emerald-400 bg-clip-text text-transparent tracking-tight">
            NJ
          </span>
          <span className="badge badge-blue text-[10px]">
            {selectedLanguage}
          </span>
        </div>
      </div>

      {/* Right: Screen Link & Actions */}
      <div className="flex items-center gap-2.5">

        {/* Active Document Context Chip */}
        {activeDocument && (
          <div 
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-950/60 to-slate-900 border border-emerald-500/30 text-emerald-300 text-xs font-medium shadow-sm"
            title={`Active Context: ${activeDocument.fileName} (${activeDocument.documentType || 'document'})`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-400" />
            <span className="truncate max-w-[140px] font-mono">{activeDocument.fileName}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
          </div>
        )}

        {/* Link Screen Button / Status */}
        {isDesktopExe ? (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-emerald-400 text-xs font-semibold" title="Stealth Native Capture (Zero browser banner)">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="hidden sm:inline">Stealth Linked</span>
          </div>
        ) : !isStreamConnected ? (
          <button
            onClick={onConnectScreen}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-indigo-500/40 text-indigo-300 hover:text-white hover:bg-indigo-950/40 text-xs font-semibold transition-all shadow-sm"
            title="Link your Entire Screen once to capture Teams, Zoom, IDE, or any active tab"
          >
            <Monitor className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Link Entire Screen</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-950/50 border border-indigo-500/30 text-indigo-400 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            <span className="hidden sm:inline">Screen Linked</span>
          </div>
        )}

        {/* Master Admin / Device Manager */}
        <button
          onClick={onOpenAdmin}
          className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-cyan-400 transition-all text-xs flex items-center gap-1.5 shadow-sm"
          title="Master Admin — Live Connected Laptops & Key Generator"
        >
          <Shield className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden sm:inline text-[11px] font-semibold">Devices</span>
        </button>

        {/* Always-on-Top Floating PiP Copilot */}
        {!isDesktopExe && (
          <button
            onClick={onTogglePiP}
            className="p-2 rounded-xl bg-indigo-950/80 hover:bg-indigo-900/80 border border-indigo-500/40 text-indigo-300 hover:text-white transition-all text-xs flex items-center gap-1.5 shadow-md shadow-indigo-950/50"
            title="Open Always-on-Top Floating PiP Window (Stays pinned over LeetCode/Teams/Zoom!)"
          >
            <PictureInPicture2 className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-[11px] font-semibold">Always-on-Top PiP</span>
          </button>
        )}

        {/* Primary Instant Snap Button */}
        <button
          onClick={onSnapScreen}
          disabled={isStreaming}
          className="btn-primary text-xs py-2 px-4 shadow-indigo-600/30 flex items-center gap-2"
          title="Snap Active Screen & Solve (Ctrl + Space)"
        >
          <Camera className="w-4 h-4" />
          <span className="font-semibold">
            {isStreaming ? 'Analyzing...' : 'Snap & Solve'}
          </span>
          <kbd className="hidden md:inline-block px-1 py-0.5 rounded bg-white/20 text-[9px] font-mono">
            Ctrl+Space
          </kbd>
        </button>

        {/* Desktop Close Button (1-Click Exit) */}
        {isDesktopExe && (
          <div className="flex items-center gap-1 ml-1 pl-2 border-l border-slate-800">
            <button
              onClick={handleMinimizeApp}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Minimize Window"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              onClick={handleCloseApp}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-rose-600 transition-colors"
              title="Exit Application"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

      </div>

    </header>
  );
}
