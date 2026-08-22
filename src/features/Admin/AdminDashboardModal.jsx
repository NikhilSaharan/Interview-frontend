import React, { useState, useEffect, useRef } from 'react';
import { 
  Shield, 
  ShieldAlert, 
  ShieldCheck, 
  Laptop, 
  Key, 
  RefreshCw, 
  Trash2, 
  Lock, 
  Unlock, 
  Copy, 
  Check, 
  X, 
  Activity, 
  User, 
  Clock, 
  Sparkles, 
  Radio, 
  Ban,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { 
  fetchAdminDevices, 
  generateLicenseKey, 
  toggleDeviceAccess, 
  deleteAdminDevice 
} from '../../services/admin.service';

export default function AdminDashboardModal({ isOpen, onClose }) {
  const [pin, setPin] = useState(() => sessionStorage.getItem('nj_admin_pin') || '');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  
  // Devices Data
  const [devices, setDevices] = useState([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(null);
  
  // Key Generator State
  const [targetDeviceId, setTargetDeviceId] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [generatingKey, setGeneratingKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [keyGenError, setKeyGenError] = useState('');

  // Active Action states
  const [actionInProgress, setActionInProgress] = useState(null);

  const pollingRef = useRef(null);

  // Auto-login if PIN in session
  useEffect(() => {
    if (isOpen && pin && !isAuthenticated) {
      handleLogin(pin);
    }
  }, [isOpen]);

  // Real-time polling when open and authenticated (every 6 seconds)
  useEffect(() => {
    if (isOpen && isAuthenticated && pin) {
      loadDevices();
      pollingRef.current = setInterval(loadDevices, 6000);
      return () => {
        if (pollingRef.current) clearInterval(pollingRef.current);
      };
    }
  }, [isOpen, isAuthenticated, pin]);

  if (!isOpen) return null;

  const handleLogin = async (pinToTry = pin) => {
    if (!pinToTry.trim()) {
      setAuthError('Please enter your Master Admin PIN');
      return;
    }

    setLoading(true);
    setAuthError('');

    try {
      const data = await fetchAdminDevices(pinToTry);
      setIsAuthenticated(true);
      sessionStorage.setItem('nj_admin_pin', pinToTry.trim());
      setDevices(data || []);
      setLastRefreshed(new Date());
    } catch (err) {
      setAuthError(err.message || 'Invalid Master PIN');
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  const loadDevices = async () => {
    if (!pin) return;
    try {
      const data = await fetchAdminDevices(pin);
      setDevices(data || []);
      setLastRefreshed(new Date());
    } catch (err) {
      console.warn('Failed to refresh devices:', err);
    }
  };

  const handleGenerateKey = async (e) => {
    e?.preventDefault();
    if (!targetDeviceId.trim()) {
      setKeyGenError('Please enter candidate Device ID (DEV-XXXX-XXXX-XXXX)');
      return;
    }

    setGeneratingKey(true);
    setKeyGenError('');
    setGeneratedKey('');

    try {
      const res = await generateLicenseKey(targetDeviceId, pin);
      if (res?.license_key) {
        setGeneratedKey(res.license_key);
        try {
          confetti({
            particleCount: 30,
            spread: 50,
            origin: { y: 0.6 }
          });
        } catch { }
      }
    } catch (err) {
      setKeyGenError(err.message || 'Failed to generate key.');
    } finally {
      setGeneratingKey(false);
    }
  };

  const handleCopyKey = () => {
    if (!generatedKey) return;
    navigator.clipboard.writeText(generatedKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleToggleAccess = async (device) => {
    const newRevokedState = !device.is_revoked;
    const confirmText = newRevokedState
      ? `Are you sure you want to BLOCK laptop "${device.machine_name}"? Their application will instantly close.`
      : `Restore access for laptop "${device.machine_name}"?`;

    if (!window.confirm(confirmText)) return;

    setActionInProgress(device.device_id);
    try {
      await toggleDeviceAccess(device.device_id, newRevokedState, pin);
      await loadDevices();
    } catch (err) {
      alert('Error updating status: ' + err.message);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDelete = async (device) => {
    if (!window.confirm(`Permanently remove "${device.machine_name}" from registry?`)) return;

    setActionInProgress(device.device_id);
    try {
      await deleteAdminDevice(device.device_id, pin);
      await loadDevices();
    } catch (err) {
      alert('Error deleting device: ' + err.message);
    } finally {
      setActionInProgress(null);
    }
  };

  // Helper for relative time
  const getRelativeTime = (dateStr) => {
    if (!dateStr) return 'Never';
    const diffSeconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (diffSeconds < 25) return 'Live just now';
    if (diffSeconds < 60) return `${diffSeconds}s ago`;
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return new Date(dateStr).toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const onlineCount = devices.filter(d => d.is_online && !d.is_revoked).length;
  const blockedCount = devices.filter(d => d.is_revoked).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
      
      <div className="relative w-full max-w-4xl bg-[#0b101b] border border-slate-800/90 rounded-2xl shadow-2xl shadow-cyan-950/30 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Modal Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800/80 bg-slate-950/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent flex items-center gap-2">
                NJ Master Admin & Device Manager
              </h2>
              <p className="text-[11px] text-slate-400">
                Live Cloud Monitoring & Remote Laptop Access Control
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        {!isAuthenticated ? (
          /* Master PIN Login Screen */
          <div className="p-8 sm:p-12 flex flex-col items-center justify-center text-center max-w-md mx-auto my-auto">
            <div className="w-16 h-16 rounded-2xl bg-cyan-950/50 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mb-4 shadow-lg shadow-cyan-500/10">
              <Lock className="w-8 h-8" />
            </div>

            <h3 className="text-xl font-bold text-white mb-1">
              Master Admin Access
            </h3>
            <p className="text-xs text-slate-400 mb-6">
              Enter your Master PIN to view connected laptops, generate keys, or block candidate access.
            </p>

            <form 
              onSubmit={(e) => { e.preventDefault(); handleLogin(); }}
              className="w-full space-y-4"
            >
              <input
                type="password"
                placeholder="Enter Master PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                autoFocus
                className="w-full px-4 py-3 text-center text-lg font-mono tracking-widest rounded-xl bg-slate-900/90 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 shadow-inner"
              />

              {authError && (
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying PIN...</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4" />
                    <span>Unlock Dashboard</span>
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Authenticated Dashboard */
          <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
            
            {/* Top Stat Cards */}
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="p-3.5 sm:p-4 rounded-xl bg-slate-900/70 border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Laptops</span>
                  <Laptop className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-xl sm:text-2xl font-black text-white mt-1">
                  {devices.length}
                </div>
              </div>

              <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Live Online</span>
                  <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                </div>
                <div className="text-xl sm:text-2xl font-black text-emerald-400 mt-1">
                  {onlineCount}
                </div>
              </div>

              <div className="p-3.5 sm:p-4 rounded-xl bg-rose-950/30 border border-rose-500/30">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider">Blocked</span>
                  <Ban className="w-4 h-4 text-rose-400" />
                </div>
                <div className="text-xl sm:text-2xl font-black text-rose-400 mt-1">
                  {blockedCount}
                </div>
              </div>
            </div>

            {/* License Key Generator Box */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-900/90 to-slate-950 border border-slate-800 shadow-lg">
              <div className="flex items-center gap-2 mb-3">
                <Key className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">
                  Generate Hardware License Key
                </h3>
              </div>

              <form onSubmit={handleGenerateKey} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Paste Candidate Device ID (e.g. DEV-XXXX-XXXX-XXXX)"
                  value={targetDeviceId}
                  onChange={(e) => setTargetDeviceId(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono text-cyan-300 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={generatingKey || !targetDeviceId.trim()}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all shadow flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {generatingKey ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Generate Key</span>
                </button>
              </form>

              {keyGenError && (
                <p className="text-xs text-rose-400 mt-2">{keyGenError}</p>
              )}

              {generatedKey && (
                <div className="mt-3 p-3 rounded-xl bg-slate-950 border border-emerald-500/40 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Generated Key:</span>
                    <span className="font-mono text-sm font-bold text-emerald-400 truncate block">
                      {generatedKey}
                    </span>
                  </div>

                  <button
                    onClick={handleCopyKey}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs transition-all flex-shrink-0"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey ? 'Copied!' : 'Copy Key'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Devices Table / List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-slate-400" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Candidate Machines ({devices.length})
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  {lastRefreshed && (
                    <span className="text-[10px] text-slate-500 font-mono">
                      Refreshed {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  )}
                  <button
                    onClick={loadDevices}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                    title="Refresh Live Status"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {devices.length === 0 ? (
                <div className="p-8 text-center bg-slate-900/40 rounded-2xl border border-slate-800/60 text-slate-500 text-xs">
                  No candidate laptops registered yet. Once a candidate activates their EXE, they will appear here live.
                </div>
              ) : (
                <div className="space-y-2">
                  {devices.map((device) => {
                    const isOnline = device.is_online && !device.is_revoked;
                    const isBlocked = device.is_revoked;

                    return (
                      <div
                        key={device.device_id}
                        className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isBlocked
                            ? 'bg-rose-950/20 border-rose-500/30'
                            : isOnline
                              ? 'bg-slate-900/90 border-emerald-500/40 shadow-sm'
                              : 'bg-slate-900/50 border-slate-800'
                        }`}
                      >
                        {/* Device Info */}
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {/* Status Icon */}
                          <div className="mt-1 flex-shrink-0">
                            {isBlocked ? (
                              <div className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400" title="Blocked / Revoked">
                                <Ban className="w-4 h-4" />
                              </div>
                            ) : isOnline ? (
                              <div className="relative w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400" title="Live Online Now">
                                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                                <Radio className="w-4 h-4" />
                              </div>
                            ) : (
                              <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-500" title="Offline">
                                <Laptop className="w-4 h-4" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-white">
                                {device.machine_name || 'Unknown PC'}
                              </span>

                              {isBlocked ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                  BLOCKED
                                </span>
                              ) : isOnline ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                  ONLINE NOW
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-400">
                                  OFFLINE
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-1 flex-wrap font-mono">
                              <span className="flex items-center gap-1 text-cyan-300">
                                <Key className="w-3 h-3 text-cyan-400" /> {device.device_id}
                              </span>
                              <span className="flex items-center gap-1">
                                <User className="w-3 h-3 text-slate-500" /> {device.user_name}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-500" /> {getRelativeTime(device.last_seen_at)}
                              </span>
                            </div>

                            {device.revocation_reason && (
                              <p className="text-[10px] text-rose-400 mt-1 italic">
                                Reason: {device.revocation_reason}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
                          {isBlocked ? (
                            <button
                              onClick={() => handleToggleAccess(device)}
                              disabled={actionInProgress === device.device_id}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs transition-all flex items-center gap-1.5 shadow"
                              title="Unblock candidate machine"
                            >
                              <Unlock className="w-3.5 h-3.5" />
                              <span>Unblock</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => handleToggleAccess(device)}
                              disabled={actionInProgress === device.device_id}
                              className="px-3 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white font-semibold text-xs transition-all flex items-center gap-1.5 shadow"
                              title="Block / Revoke access (Instantly kills running app on candidate PC)"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Block Laptop</span>
                            </button>
                          )}

                          <button
                            onClick={() => handleDelete(device)}
                            disabled={actionInProgress === device.device_id}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                            title="Remove from list"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                      </div>
                    );
                  })}
                </div>
              )}

            </div>

          </div>
        )}

      </div>

    </div>
  );
}
