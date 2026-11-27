import React, { useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';

export const AudioDeckCard = ({ track, index }) => {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const bars = Array.from({ length: 44 }, (_, i) => ((i * 17 + (index + 1) * 31) % 75) + 20);

  const formatTimecode = (sec) => {
    if (!sec || Number.isNaN(sec)) return "00:00:00:00";
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const frames = Math.floor((sec % 1) * 24);
    return `00:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
  };

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play()
        .then(() => setIsPlaying(true))
        .catch((err) => console.warn("[NLE Audio Deck] Playback blocked:", err));
    }
  };

  const toggleMute = () => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleTimeUpdate = () => {
    const el = audioRef.current;
    if (!el) return;
    setCurrentTime(el.currentTime);
    if (el.duration) {
      setProgress((el.currentTime / el.duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    const el = audioRef.current;
    if (el && el.duration) {
      setDuration(el.duration);
    }
  };

  const handleSeek = (e) => {
    const el = audioRef.current;
    if (!el || !el.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    el.currentTime = ratio * el.duration;
    setProgress(ratio * 100);
  };

  return (
    <div className="bg-[#111216] border border-[#1e2026] shadow-[0_10px_30px_rgba(0,0,0,0.5)] rounded-none p-5 flex flex-col justify-between gap-4 hover:border-[#00e5ff]/50 transition-colors">
      <audio
        ref={audioRef}
        src={track.audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={() => {
          setIsPlaying(false);
          setProgress(0);
        }}
      />
      <div className="flex items-start justify-between gap-4 border-b border-[#1e2026] pb-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] text-[#00e5ff]">
            <span className="bg-[#00e5ff]/10 border border-[#00e5ff]/30 px-1.5 py-0.5">
              A{index + 1} // MASTER BUS
            </span>
            <span className="text-gray-500">{track.sampleRate || "48kHz / 24-Bit PCM"}</span>
          </div>
          <h3 className="text-base font-semibold text-white mt-1.5 tracking-tight">{track.title}</h3>
        </div>
        <div className="font-mono text-xs text-right shrink-0">
          <div className={isPlaying ? "text-[#ff2a2a] font-bold" : "text-gray-400"}>
            {isPlaying ? "● PLAYING" : "■ STANDBY"}
          </div>
          <div className="text-[11px] text-[#00e5ff] mt-0.5">TC {formatTimecode(currentTime)}</div>
        </div>
      </div>

      <p className="text-xs text-gray-400 leading-relaxed">{track.description}</p>

      <div className="bg-[#0b0c0e] border border-[#1e2026] p-3.5 space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className={`w-10 h-10 shrink-0 flex items-center justify-center border transition-all rounded-none ${
              isPlaying
                ? "bg-[#ff2a2a] border-[#ff2a2a] text-white shadow-[0_0_15px_rgba(255,42,42,0.4)]"
                : "bg-[#00e5ff] border-[#00e5ff] text-[#0b0c0e] hover:bg-[#00cce6]"
            }`}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <div
            onClick={handleSeek}
            className="flex-1 h-10 flex items-center gap-[2px] cursor-pointer px-2 bg-[#111216] border border-[#1e2026] overflow-hidden"
            title="Clique para navegar na trilha"
          >
            {bars.map((height, idx) => {
              const isPassed = (idx / bars.length) * 100 <= progress;
              return (
                <div
                  key={idx}
                  style={{ height: `${height}%` }}
                  className={`flex-1 transition-colors ${
                    isPassed ? "bg-[#00e5ff]" : isPlaying ? "bg-gray-600" : "bg-[#1e2026]"
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleMute}
            className="w-10 h-10 shrink-0 flex items-center justify-center border border-[#1e2026] bg-[#111216] hover:border-[#00e5ff] text-gray-300 rounded-none transition-colors"
            aria-label="Toggle Mute"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-[#ff2a2a]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#00e5ff]" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] text-gray-500 pt-1">
          <div className="flex items-center gap-2">
            <span>L/R VU:</span>
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 12 }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-1.5 h-2 ${
                    isPlaying
                      ? idx < 8
                        ? "bg-emerald-400"
                        : idx < 10
                        ? "bg-amber-400"
                        : "bg-[#ff2a2a]"
                      : "bg-[#1e2026]"
                  }`}
                />
              ))}
            </div>
          </div>
          <span>DUR: {duration ? formatTimecode(duration) : track.timecode || "TC 00:00:05:00"}</span>
        </div>
      </div>
    </div>
  );
};
