import React, { useEffect, useState } from 'react';
import { 
  History, 
  X, 
  Trash2, 
  ExternalLink, 
  Clock, 
  Code2, 
  MessageSquare, 
  Sparkles,
  ChevronRight
} from 'lucide-react';
import { getSessions as fetchSessions, deleteSession, getSession as fetchSessionDetails } from '../../services/api';

export default function SessionHistoryModal({ 
  isOpen, 
  onClose, 
  onSelectSession 
}) {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadSessions();
    }
  }, [isOpen]);

  const loadSessions = async () => {
    setIsLoading(true);
    const list = await fetchSessions();
    setSessions(list || []);
    setIsLoading(false);
  };

  const handleDelete = async (sessionId, e) => {
    e.stopPropagation();
    const ok = await deleteSession(sessionId);
    if (ok) {
      setSessions(prev => prev.filter(s => s.sessionId !== sessionId));
    }
  };

  const handleSelect = async (sessionId) => {
    try {
      const details = await fetchSessionDetails(sessionId);
      if (details) {
        onSelectSession(details);
        onClose();
      }
    } catch (e) {
      console.error('Failed to load session details', e);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[85vh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Problem Solving History</h2>
              <p className="text-xs text-slate-400">Review past analyzed problems and mentor guidance</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-3">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs font-medium">Loading session archive...</span>
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-12 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-slate-800/80 text-slate-500 flex items-center justify-center">
                <History className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-300">No session history yet</p>
              <p className="text-xs text-slate-500 max-w-xs">
                Snip a problem screenshot to begin your first DSA coaching session.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {sessions.map((sess) => {
                const sId = sess.session_id || sess.sessionId || String(Math.random());
                const messageCount = sess.messages?.length || 0;
                const formattedDate = new Date(sess.last_updated_at || sess.lastUpdatedAt || sess.created_at || sess.createdAt || Date.now()).toLocaleDateString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });
                const lang = sess.target_language || sess.targetLanguage || 'C++';

                return (
                  <div
                    key={sId}
                    onClick={() => handleSelect(sId)}
                    className="group p-4 rounded-xl border border-slate-800 bg-slate-950/60 hover:bg-slate-800/50 hover:border-indigo-500/40 transition-all cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-indigo-950/60 border border-indigo-500/20 text-indigo-400 flex items-center justify-center flex-shrink-0">
                        <Code2 className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="badge badge-blue text-[10px]">
                            {lang}
                          </span>
                          <span className="text-xs text-slate-400 font-medium truncate">
                            Session {sId.slice(0, 8)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {formattedDate}
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" /> {messageCount} interactions
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => handleDelete(sId, e)}
                        className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                        title="Delete Session"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between text-xs text-slate-500">
          <span>{sessions.length} total recorded session{sessions.length === 1 ? '' : 's'}</span>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
