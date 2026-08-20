import React from 'react';
import { 
  Menu, 
  Camera, 
  Sparkles, 
  Monitor, 
  PictureInPicture2,
  ShieldCheck
} from 'lucide-react';

export default function TopNavbar({ 
  onToggleSidebar, 
  onSnapScreen, 
  onConnectScreen,
  onTogglePiP,
  isStreaming, 
  selectedLanguage, 
  isStreamConnected 
}) {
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

        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-white tracking-tight">
            DSA Mentor
          </span>
          <span className="badge badge-blue text-[10px]">
            {selectedLanguage}
          </span>
        </div>
      </div>

      {/* Right: Screen Link & Actions */}
      <div className="flex items-center gap-2.5">
        
        {/* 🛡️ Stealth Active Status Indicator (Always ON, 100% Invisible to Zoom/Teams/Meet) */}
        <div 
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-semibold shadow-sm"
          title="Stealth Mode is Always ON. Invisible to Zoom, Teams, Google Meet, OBS, and screen sharing."
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden lg:inline">Stealth Active (Invisible to Calls)</span>
          <span className="lg:hidden">Stealth ON</span>
        </div>

        {/* Link Screen Button / Status */}
        {!isStreamConnected ? (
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

        {/* Always-on-Top Floating PiP Copilot */}
        <button
          onClick={onTogglePiP}
          className="p-2 rounded-xl bg-indigo-950/80 hover:bg-indigo-900/80 border border-indigo-500/40 text-indigo-300 hover:text-white transition-all text-xs flex items-center gap-1.5 shadow-md shadow-indigo-950/50"
          title="Open Always-on-Top Floating PiP Window (Stays pinned over LeetCode/Teams/Zoom!)"
        >
          <PictureInPicture2 className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-[11px] font-semibold">Always-on-Top PiP</span>
        </button>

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

      </div>

    </header>
  );
}
