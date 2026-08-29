import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Crop, 
  Upload, 
  X, 
  Sparkles, 
  Check, 
  RefreshCw, 
  Image as ImageIcon, 
  ClipboardPaste,
  HelpCircle,
  FileText
} from 'lucide-react';
import { isNativeHostAvailable, captureNativeScreen } from '../../services/screen.service';

export default function SnipScreenModal({ 
  isOpen, 
  onClose, 
  onCaptureComplete, 
  selectedLanguage 
}) {
  const [activeTab, setActiveTab] = useState('capture'); // 'capture' | 'upload'
  const [capturedImage, setCapturedImage] = useState(null);
  const [isCapturingScreen, setIsCapturingScreen] = useState(false);
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [cropBox, setCropBox] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const canvasRef = useRef(null);
  const rawImageRef = useRef(null);
  const dropZoneRef = useRef(null);

  // Global Clipboard paste listener when modal is open
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
              loadRawImage(event.target.result);
            };
            reader.readAsDataURL(file);
          }
          break;
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen]);

  if (!isOpen) return null;

  const loadRawImage = (dataUrl) => {
    const img = new Image();
    img.onload = () => {
      rawImageRef.current = img;
      setCapturedImage(dataUrl);
      setCropBox(null); // Reset crop box
    };
    img.src = dataUrl;
  };

  /**
   * Capture screen / browser tab using WebRTC Screen Capture API
   */
  const handleStartScreenCapture = async () => {
    try {
      setIsCapturingScreen(true);

      // 1. Silent native capture for Desktop EXE (Zero screen share banner!)
      if (isNativeHostAvailable()) {
        const nativeDataUrl = await captureNativeScreen();
        if (nativeDataUrl) {
          loadRawImage(nativeDataUrl);
          setIsCapturingScreen(false);
          return;
        }
      }

      // 2. Browser WebRTC getDisplayMedia fallback
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'window',
          cursor: 'always',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });

      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();

      // Wait a moment for stream frame to stabilize
      setTimeout(() => {
        const offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.width = video.videoWidth;
        offscreenCanvas.height = video.videoHeight;
        const ctx = offscreenCanvas.getContext('2d');
        ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);

        // Stop all stream tracks
        stream.getTracks().forEach(track => track.stop());

        const fullDataUrl = offscreenCanvas.toDataURL('image/png');
        loadRawImage(fullDataUrl);
        setIsCapturingScreen(false);
      }, 500);

    } catch (err) {
      console.warn('Screen capture cancelled or failed:', err);
      setIsCapturingScreen(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        loadRawImage(event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        loadRawImage(event.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Canvas mouse events for Bounding Box Crop
  const handleMouseDown = (e) => {
    if (!canvasRef.current || !rawImageRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setDragStart({ x, y });
    setCropBox({ x, y, width: 0, height: 0 });
    setIsDragging(true);
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    const width = currentX - dragStart.x;
    const height = currentY - dragStart.y;

    setCropBox({
      x: width < 0 ? currentX : dragStart.x,
      y: height < 0 ? currentY : dragStart.y,
      width: Math.abs(width),
      height: Math.abs(height)
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Apply Crop and finalize image
  const getFinalImage = () => {
    if (!rawImageRef.current) return capturedImage;
    if (!cropBox || cropBox.width < 10 || cropBox.height < 10) {
      return capturedImage; // No crop applied, return full
    }

    const canvas = canvasRef.current;
    if (!canvas) return capturedImage;

    const scaleX = rawImageRef.current.width / canvas.width;
    const scaleY = rawImageRef.current.height / canvas.height;

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = cropBox.width * scaleX;
    cropCanvas.height = cropBox.height * scaleY;
    const ctx = cropCanvas.getContext('2d');

    ctx.drawImage(
      rawImageRef.current,
      cropBox.x * scaleX,
      cropBox.y * scaleY,
      cropBox.width * scaleX,
      cropBox.height * scaleY,
      0,
      0,
      cropCanvas.width,
      cropCanvas.height
    );

    return cropCanvas.toDataURL('image/png');
  };

  const handleSubmit = () => {
    const finalData = getFinalImage();
    if (!finalData) return;

    onCaptureComplete({
      imageBase64: finalData,
      additionalInstructions: additionalNotes.trim() || null
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Capture DSA Problem</h2>
              <p className="text-xs text-slate-400">
                Snip problem statement &bull; Target: <span className="text-indigo-400 font-semibold">{selectedLanguage}</span>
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

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-5">
          
          {/* Action Choice Bar (If no image captured yet) */}
          {!capturedImage ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-auto">
              
              {/* Option 1: Live Screen Capture */}
              <div 
                onClick={handleStartScreenCapture}
                className="group relative flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed border-indigo-500/40 bg-indigo-950/20 hover:bg-indigo-900/30 hover:border-indigo-400 transition-all cursor-pointer text-center"
              >
                <div className="w-14 h-14 rounded-2xl bg-indigo-600/30 text-indigo-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg shadow-indigo-500/20">
                  <Camera className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-bold text-white mb-1">
                  {isCapturingScreen ? 'Capturing Window...' : 'Snip from Screen / Tab'}
                </h3>
                <p className="text-xs text-slate-400 max-w-xs mb-3">
                  Click to select LeetCode, Codeforces, or IDE window and crop problem directly.
                </p>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  <Sparkles className="w-3.5 h-3.5" /> Recommended
                </span>
              </div>

              {/* Option 2: Upload or Paste Screenshot */}
              <div 
                ref={dropZoneRef}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                className="relative flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed border-slate-700 bg-slate-900/50 hover:bg-slate-800/40 hover:border-slate-500 transition-all text-center"
              >
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleFileUpload} 
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  title="Upload problem screenshot"
                />
                <div className="w-14 h-14 rounded-2xl bg-slate-800 text-slate-300 flex items-center justify-center mb-4 shadow">
                  <Upload className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-bold text-white mb-1">Upload or Drag & Drop</h3>
                <p className="text-xs text-slate-400 max-w-xs mb-2">
                  Drop screenshot file or press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-mono text-[10px]">Ctrl + V</kbd> to paste from clipboard.
                </p>
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <ClipboardPaste className="w-3 h-3" /> Clipboard paste supported
                </span>
              </div>

            </div>
          ) : (
            /* Image Preview & Interactive Snip Cropping Tool */
            <div className="flex flex-col gap-4">
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Crop className="w-4 h-4 text-indigo-400" />
                    Drag on image to crop problem area (Optional)
                  </span>
                  {cropBox && cropBox.width > 20 && (
                    <span className="badge badge-purple text-[10px]">
                      Cropped {Math.round(cropBox.width)} × {Math.round(cropBox.height)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {cropBox && (
                    <button
                      onClick={() => setCropBox(null)}
                      className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800"
                    >
                      Reset Crop
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setCapturedImage(null);
                      setCropBox(null);
                    }}
                    className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 px-2 py-1 rounded bg-rose-950/40 border border-rose-800/40"
                  >
                    <RefreshCw className="w-3 h-3" /> Retake
                  </button>
                </div>
              </div>

              {/* Canvas with Crop Box Overlay */}
              <div className="relative max-h-[48vh] overflow-hidden rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-center select-none">
                <img
                  ref={rawImageRef}
                  src={capturedImage}
                  alt="Captured problem"
                  className="max-h-[46vh] w-auto object-contain mx-auto pointer-events-none"
                  onLoad={(e) => {
                    if (canvasRef.current) {
                      canvasRef.current.width = e.target.clientWidth;
                      canvasRef.current.height = e.target.clientHeight;
                    }
                  }}
                />

                <canvas
                  ref={canvasRef}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  className="absolute inset-0 m-auto cursor-crosshair"
                  style={{
                    width: rawImageRef.current ? `${rawImageRef.current.clientWidth}px` : '100%',
                    height: rawImageRef.current ? `${rawImageRef.current.clientHeight}px` : '100%',
                  }}
                />

                {/* Visual Crop Box Overlay */}
                {cropBox && cropBox.width > 5 && cropBox.height > 5 && (
                  <div
                    className="absolute border-2 border-indigo-400 bg-indigo-500/10 pointer-events-none shadow-lg shadow-indigo-500/20"
                    style={{
                      left: `${cropBox.x}px`,
                      top: `${cropBox.y}px`,
                      width: `${cropBox.width}px`,
                      height: `${cropBox.height}px`,
                    }}
                  >
                    <span className="absolute -top-6 left-0 bg-indigo-600 text-white text-[10px] font-mono px-1.5 py-0.5 rounded shadow">
                      Target Area
                    </span>
                  </div>
                )}
              </div>

              {/* Additional Mentor Instructions / Constraints */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-indigo-400" />
                  Additional Mentor Notes / Constraints (Optional):
                </label>
                <input
                  type="text"
                  placeholder="e.g. Must solve in O(1) extra space, or focus on edge case with negative numbers"
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/80">
          <p className="text-xs text-slate-500 hidden sm:block">
            Target Language: <strong className="text-slate-300">{selectedLanguage}</strong>
          </p>

          <div className="flex items-center gap-3 ml-auto">
            <button
              onClick={onClose}
              className="btn-secondary text-xs py-2 px-4"
            >
              Cancel
            </button>

            {capturedImage && (
              <button
                onClick={handleSubmit}
                className="btn-primary text-xs py-2 px-5"
              >
                <Sparkles className="w-4 h-4" />
                <span>Analyze & Solve ({selectedLanguage})</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
