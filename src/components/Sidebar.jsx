import React from 'react';
import { 
  Code2, 
  Plus, 
  MessageSquare, 
  Trash2, 
  Layers, 
  Cpu, 
  Sparkles, 
  ChevronLeft,
  ChevronRight,
  Clock
} from 'lucide-react';

export const SUPPORTED_LANGUAGES = [
  { id: 'C++', label: 'C++' },
  { id: 'JavaScript', label: 'JavaScript' },
  { id: 'C#', label: 'C# (.NET)' },
  { id: 'Python', label: 'Python' },
  { id: 'Java', label: 'Java' },
];

export default function Sidebar({ 
  sessions, 
  currentSessionId, 
  onSelectSession, 
  onNewSession, 
  onDeleteSession, 
  selectedLanguage, 
  setSelectedLanguage, 
  healthStatus,
  isSidebarOpen,
  setIsSidebarOpen,
  isStreaming
}) {
  return (
    <>
      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div 
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside className={`fixed lg:static top-0 left-0 z-40 h-screen w-72 bg-[#0d131f] border-r border-slate-800/80 flex flex-col transition-all duration-300 ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0 lg:w-72'
      }`}>
        
        {/* Sidebar Header & Brand */}
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-pink-500 p-[1.5px] flex items-center justify-center shadow-md shadow-indigo-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Code2 className="w-4 h-4 text-indigo-400" />
              </div>
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight flex items-center gap-1">
                Nijex <span className="text-indigo-400">AI</span>
              </h2>
              <p className="text-[10px] text-slate-400 font-medium">Interview Copilot</p>
            </div>
          </div>

          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* New Problem Button */}
        <div className="p-3">
          <button
            onClick={onNewSession}
            disabled={isStreaming}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>New Problem Chat</span>
          </button>
        </div>

        {/* Target Language Switcher */}
        <div className="px-3 py-2">
          <div className="flex items-center justify-between mb-1.5 px-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Layers className="w-3 h-3 text-indigo-400" /> Target Language
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800/80">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const isSelected = selectedLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  onClick={() => setSelectedLanguage(lang.id)}
                  disabled={isStreaming}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-medium transition-all ${
                    isSelected 
                      ? 'bg-indigo-600 text-white font-semibold shadow' 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* History / Previous Problem Sessions */}
        <div className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-1">
          <div className="px-1 py-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center justify-between">
            <span>Recent Problems</span>
            <span className="text-[10px] font-mono bg-slate-800 px-1.5 py-0.5 rounded text-slate-400">
              {sessions.length}
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
              <MessageSquare className="w-5 h-5 text-slate-600" />
              <span>No past chats yet</span>
            </div>
          ) : (
            sessions.map((sess) => {
              const sId = sess.session_id || sess.sessionId || String(Math.random());
              const isSelected = currentSessionId === sId;
              const dateStr = new Date(sess.last_updated_at || sess.lastUpdatedAt || sess.created_at || sess.createdAt || Date.now()).toLocaleDateString([], {
                month: 'short',
                day: 'numeric'
              });
              const title = sess.problem_title || sess.problemTitle || `Session ${sId.slice(0, 6)}`;
              const lang = sess.target_language || sess.targetLanguage || 'C++';

              return (
                <div
                  key={sId}
                  onClick={() => onSelectSession(sId)}
                  className={`group relative flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-950/60 border border-indigo-500/40 text-white font-medium'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <MessageSquare className={`w-3.5 h-3.5 flex-shrink-0 ${
                      isSelected ? 'text-indigo-400' : 'text-slate-500'
                    }`} />
                    <div className="min-w-0 flex-1 truncate">
                      <p className="truncate text-xs">
                        {title}
                      </p>
                      <span className="text-[10px] text-slate-500 flex items-center gap-1 font-mono">
                        {lang} &bull; {dateStr}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(sId);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 rounded transition-opacity"
                    title="Delete Chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer: Model & API Key Health */}
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/50">
          <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <Cpu className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
              <span className="font-mono text-[11px] text-slate-300 truncate">
                {healthStatus?.model || '3.1 Flash Lite'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              {healthStatus?.isApiKeyConfigured ? (
                <span className="flex items-center gap-1 text-emerald-400 text-[10px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  Active
                </span>
              ) : (
                <span className="text-amber-400 text-[10px] font-semibold">
                  Key Needed
                </span>
              )}
            </div>
          </div>
        </div>

      </aside>
    </>
  );
}
