import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, Upload, Volume2, Eye, RefreshCw, AlertTriangle, Sparkles, Moon, Sun } from 'lucide-react';

export default function App() {
  const [isWebcam, setIsWebcam] = useState(true);
  const [highContrast, setHighContrast] = useState(false);
  const [sensitivity, setSensitivity] = useState(45);
  const [translatedText, setTranslatedText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusLog, setStatusLog] = useState("System standby. Ready for scan feed.");
  const [backendActive, setBackendActive] = useState(true);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const lastSpokenRef = useRef("");

  // Speech output synthesizer
  const speakText = useCallback((textToSpeak) => {
    if (!textToSpeak || textToSpeak === "No recognizable Braille detected") return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel(); // Stop ongoing speech queue
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
      lastSpokenRef.current = textToSpeak;
    }
  }, []);

  // Frame Capture Engine Pipeline
  const sendFrameToBackend = useCallback(async (base64Image) => {
    setIsProcessing(true);
    try {
      const response = await fetch('http://localhost:8000/api/process-braille', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Image, sensitivity: Number(sensitivity) }),
      });
      const data = await response.json();
      
      if (data.success) {
        setTranslatedText(data.translated_text);
        setBackendActive(true);
        setStatusLog(`Dots Identified: ${data.dot_count || 0} | Status: Processing Active`);
        
        // Instant audio announcement on text state alterations
        if (data.translated_text && data.translated_text !== lastSpokenRef.current) {
          speakText(data.translated_text);
        }
      } else {
        setStatusLog("Error: Shadow processing pipeline rejected image.");
      }
    } catch (err) {
      setBackendActive(false);
      setStatusLog("Error connecting to local FastAPI server on port 8000.");
    } finally {
      setIsProcessing(false);
    }
  }, [sensitivity, speakText]);

  // Webcam stream loop lifecycle hook
  useEffect(() => {
    if (isWebcam) {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: 640, height: 480 } })
        .then((stream) => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            streamRef.current = stream;
          }
        })
        .catch(() => {
          setStatusLog("Webcam permissions denied or device missing.");
        });
    } else {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    }

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [isWebcam]);

  // Periodic image frame capture loop (500ms intervals)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isWebcam || !videoRef.current || !canvasRef.current) return;
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, 640, 480);
        const base64Data = canvasRef.current.toDataURL('image/jpeg', 0.7);
        sendFrameToBackend(base64Data);
      }
    }, 600);

    return () => clearInterval(interval);
  }, [isWebcam, sendFrameToBackend]);

  // File Upload Handler
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      sendFrameToBackend(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const clearOutput = () => {
    setTranslatedText("");
    lastSpokenRef.current = "";
    setStatusLog("Console buffer wiped clean.");
  };

  return (
    <div className={`min-h-screen font-sans transition-colors duration-150 p-4 md:p-8 ${highContrast ? 'bg-zinc-950 text-white' : 'bg-gradient-to-br from-[#fff8f1] via-[#fffdf9] to-[#f7efe8] text-zinc-900'}`}>
      
      {/* Top Banner Header */}
      <header className={`max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center mb-6 p-4 rounded-xl border ${highContrast ? 'bg-zinc-900 border-zinc-800' : 'bg-white/90 border-[#ead8ca] shadow-[0_10px_30px_rgba(180,120,70,0.08)] backdrop-blur'}`}>
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500 rounded-lg text-white">
            <Eye className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">BrailleVision Hub</h1>
            <p className="text-xs opacity-75">Physical Braille Translation Engine Prototype</p>
          </div>
        </div>
        
        <button
          onClick={() => setHighContrast(!highContrast)}
          className={`mt-4 sm:mt-0 flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border transition-all ${highContrast ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700' : 'bg-[#fff3e8] hover:bg-[#fce4d6] border-[#e8cfbf] text-zinc-800'}`}
          aria-label="Toggle visual high contrast mode"
        >
          {highContrast ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {highContrast ? "Standard Light View" : "High Contrast Theme"}
        </button>
      </header>

      {/* Main Framework View Matrix Grid */}
      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Input Interface Processing Module Area */}
        <section className={`flex flex-col rounded-xl border p-5 ${highContrast ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#ead8ca] shadow-[0_16px_40px_rgba(180,120,70,0.08)]'}`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Camera className="h-5 w-5 text-indigo-500" /> Image Processing Feed
            </h2>
            
            {/* View Source Toggles */}
            <div className={`p-1 rounded-lg border flex gap-1 ${highContrast ? 'bg-zinc-950 border-zinc-800' : 'bg-[#fff5eb] border-[#ead8ca]'}`}>
              <button
                onClick={() => setIsWebcam(true)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${isWebcam ? 'bg-amber-500 text-white shadow' : 'opacity-70 hover:opacity-100'}`}
              >
                Live Webcam
              </button>
              <button
                onClick={() => setIsWebcam(false)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${!isWebcam ? 'bg-amber-500 text-white shadow' : 'opacity-70 hover:opacity-100'}`}
              >
                Static File
              </button>
            </div>
          </div>

          {/* Imaging Screen Surface */}
          <div className={`relative w-full aspect-video rounded-lg overflow-hidden flex items-center justify-center border-2 border-dashed border-opacity-40 mb-4 ${highContrast ? 'bg-zinc-950 border-zinc-700' : 'bg-[#fff7f0] border-[#ead8ca]'}`}>
            {isWebcam ? (
              <>
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                {/* Visual tactile target alignment frame mask guide overlay helper */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-2/3 h-1/2 border-4 border-dashed border-emerald-500 rounded-md opacity-70 animate-pulse flex items-center justify-center">
                    <span className="text-[10px] text-emerald-400 font-mono tracking-widest bg-zinc-950/80 px-2 py-0.5 rounded">
                      CENTER BRAILLE DOTS
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center p-6 flex flex-col items-center">
                <Upload className="h-10 w-10 mb-2 opacity-50 text-amber-500" />
                <label className="cursor-pointer bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 text-xs font-bold rounded shadow transition-all block">
                  Select Target Image File
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
                <p className="text-[11px] opacity-60 mt-2">Supports PNG, JPG, JPEG source assets.</p>
              </div>
            )}
            
            <canvas ref={canvasRef} width="640" height="480" className="hidden" />
          </div>

          {/* Config Controls Console Interface */}
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <label htmlFor="sensitivity">Shadow Contrast Sensitivity</label>
                <span className="font-mono text-indigo-400">{sensitivity}%</span>
              </div>
              <input
                id="sensitivity"
                type="range"
                min="5"
                max="95"
                value={sensitivity}
                onChange={(e) => setSensitivity(e.target.value)}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => speakText(translatedText)}
                disabled={!translatedText}
                className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:hover:bg-amber-500 text-white font-bold py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 text-sm transition-all shadow"
              >
                <Volume2 className="h-4 w-4" /> Repeat Audio Synthesis
              </button>
              <button
                onClick={clearOutput}
                className={`px-4 py-2.5 font-semibold text-sm rounded-lg border transition-all ${highContrast ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700' : 'bg-[#fff3e8] hover:bg-[#fce4d6] border-[#e8cfbf] text-zinc-800'}`}
              >
                Reset Output
              </button>
            </div>
          </div>
        </section>

        {/* Translation Terminal Module Display Output Area */}
        <section className="flex flex-col gap-4">
          
          {/* Main Decoder Text Box Terminal */}
          <div className={`flex-1 rounded-xl border p-5 flex flex-col justify-between ${highContrast ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#ead8ca] shadow-[0_16px_40px_rgba(180,120,70,0.08)]'}`}>
            <div>
              <div className="flex items-center justify-between mb-3 border-b pb-2 border-opacity-10 border-white">
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" /> Translation Stream
                </h2>
                {isProcessing && <RefreshCw className="h-4 w-4 animate-spin text-indigo-500" />}
              </div>
              
              <div className={`rounded-lg p-4 min-h-[160px] font-mono leading-relaxed transition-all ${highContrast ? 'bg-zinc-950 text-emerald-400' : 'bg-[#fffaf4] text-zinc-900'}`}>
                {translatedText ? (
                  <p className="text-2xl font-bold tracking-wide whitespace-pre-wrap break-words">{translatedText}</p>
                ) : (
                  <p className="text-sm opacity-40 italic">Waiting for text data conversion feed...</p>
                )}
              </div>
            </div>

            {/* Live Infrastructure System Diagnostics Logs Status Panel */}
            <div className={`mt-4 rounded-lg p-3 text-xs border ${highContrast ? 'bg-zinc-950 border-zinc-800' : 'bg-[#fff7ef] border-[#ead8ca]'}`}>
              <div className="flex items-center gap-2 font-semibold">
                <span className={`h-2 w-2 rounded-full ${backendActive ? 'bg-amber-500 animate-pulse' : 'bg-rose-500'}`} />
                <span className="opacity-80 font-mono">{statusLog}</span>
              </div>
            </div>
          </div>

          {/* Engine Failure Warning Toast Alert Banner */}
          {!backendActive && (
            <div className="bg-rose-950/40 border border-rose-800/60 rounded-xl p-4 flex gap-3 text-rose-300">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider">FastAPI Core Engine Offline</h4>
                <p className="text-[11px] opacity-80 mt-0.5">
                  Ensure `main.py` is running locally via `uvicorn main:app --reload` on port 8000.
                </p>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}