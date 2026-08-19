import React from 'react';
import { 
  Code2, 
  Sparkles, 
  History, 
  Camera, 
  CheckCircle2, 
  AlertCircle, 
  Cpu, 
  Layers
} from 'lucide-react';

export const SUPPORTED_LANGUAGES = [
  { id: 'C++', label: 'C++', ext: 'cpp', color: '#00599C' },
  { id: 'JavaScript', label: 'JavaScript', ext: 'js', color: '#F7DF1E' },
  { id: 'C#', label: 'C# (.NET)', ext: 'cs', color: '#239120' },
  { id: 'Python', label: 'Python', ext: 'py', color: '#3776AB' },
  { id: 'Java', label: 'Java', ext: 'java', color: '#007396' },
];

export default function Header({ 
  selectedLanguage, 
  setSelectedLanguage, 
  healthStatus, 
  onOpenHistory, 
  onOpenSnipModal,
  isStreaming,
  sessionCount = 0
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl px-4 lg:px-8 py-3 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        
        {/* Brand & Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-violet-600 to-pink-500 p-[2px] shadow-lg shadow-indigo-500/20 flex items-center justify-center">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Code2 className="w-5 h-5 text-indigo-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-white tracking-tight flex items-center gap-1.5">
                DSA Mentor <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-pink-400">AI</span>
              </h1>
              <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Live Coach
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              Screen Snip &bull; Line-by-Line Breakdown &bull; Complexity Analysis
            </p>
          </div>
        </div>

        {/* Center Controls: Language Selector */}
        <div className="flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 p-1 rounded-xl shadow-inner">
          <Layers className="w-4 h-4 text-slate-400 ml-2 mr-1 hidden md:block" />
          <span className="text-xs text-slate-400 font-medium hidden md:block mr-1">Target:</span>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = selectedLanguage === lang.id;
            return (
              <button
                key={lang.id}
                onClick={() => setSelectedLanguage(lang.id)}
                disabled={isStreaming}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  isSelected 
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                } ${isStreaming ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span>{lang.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Actions: Backend Status, History & Snip Trigger */}
        <div className="flex items-center gap-3">
          
          {/* Status & Model Pill */}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300">
            <Cpu className="w-3.5 h-3.5 text-violet-400" />
            <span className="font-mono text-[11px] text-slate-300">
              {healthStatus?.model || '3.1 Flash Lite'}
            </span>
            <div className="w-[1px] h-3 bg-slate-700 mx-0.5" />
            <div className="flex items-center gap-1">
              {healthStatus?.status === 'Online' ? (
                healthStatus.isApiKeyConfigured ? (
                  <span className="flex items-center gap-1 text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    API Active
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-amber-400" title="Please set GEMINI_API_KEY in appsettings.json">
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                    Key Needed
                  </span>
                )
              ) : (
                <span className="flex items-center gap-1 text-rose-400">
                  <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                  Backend Off
                </span>
              )}
            </div>
          </div>

          {/* History Drawer Trigger */}
          <button
            onClick={onOpenHistory}
            className="p-2 rounded-lg bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition-all flex items-center gap-1.5 text-xs font-medium"
            title="View Past Solutions"
          >
            <History className="w-4 h-4 text-slate-400" />
            <span className="hidden md:inline">History</span>
            {sessionCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] flex items-center justify-center font-bold">
                {sessionCount}
              </span>
            )}
          </button>

          {/* Snip / Capture Screen Button */}
          <button
            onClick={onOpenSnipModal}
            disabled={isStreaming}
            className="btn-primary text-xs py-2 px-3.5 shadow-indigo-600/30"
          >
            <Camera className="w-4 h-4" />
            <span className="font-semibold">Snip Problem</span>
          </button>
        </div>

      </div>
    </header>
  );
}
