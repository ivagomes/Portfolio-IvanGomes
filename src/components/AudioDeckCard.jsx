import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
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
        .catch((err) => console.warn("[Studio Audio Deck] Playback blocked:", err));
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
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.55, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="bg-white border border-[#E4E4EC] shadow-studio rounded-3xl p-6 flex flex-col justify-between gap-5 hover:border-[#00E4B5] transition-all"
    >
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

      <div className="flex items-start justify-between gap-4 border-b border-[#E4E4EC] pb-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className="bg-[#00E4B5]/15 text-[#008f70] border border-[#00E4B5]/40 px-2.5 py-0.5 rounded-full font-semibold">
              AU // STEM A{index + 1}
            </span>
            <span className="text-[#52525B]">{track.sampleRate || "48kHz / 24-Bit PCM"}</span>
          </div>
          <h3 className="text-lg font-bold text-[#111115] mt-2 tracking-tight">{track.title}</h3>
        </div>

        <div className="font-mono text-xs text-right shrink-0">
          <div className={isPlaying ? "text-[#008f70] font-bold" : "text-[#52525B]"}>
            {isPlaying ? "● PLAYING" : "■ STANDBY"}
          </div>
          <div className="text-[11px] text-[#0055FF] mt-0.5">TC {formatTimecode(currentTime)}</div>
        </div>
      </div>

      <p className="text-sm text-[#52525B] leading-relaxed">{track.description}</p>

      <div className="bg-[#FAFAFC] border border-[#E4E4EC] rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border transition-all ${
              isPlaying
                ? "bg-[#111115] border-[#111115] text-white shadow-md"
                : "bg-[#00E4B5] border-[#00E4B5] text-[#111115] hover:brightness-95 shadow-sm"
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
            className="flex-1 h-11 flex items-center gap-[2px] cursor-pointer px-3 bg-white border border-[#E4E4EC] rounded-xl overflow-hidden"
            title="Clique para navegar na trilha"
          >
            {bars.map((height, idx) => {
              const isPassed = (idx / bars.length) * 100 <= progress;
              return (
                <div
                  key={idx}
                  style={{ height: `${height}%` }}
                  className={`flex-1 rounded-full transition-colors ${
                    isPassed ? "bg-[#00E4B5]" : isPlaying ? "bg-[#111115]/35" : "bg-[#E4E4EC]"
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleMute}
            className="w-11 h-11 shrink-0 flex items-center justify-center border border-[#E4E4EC] bg-white hover:border-[#00E4B5] text-[#111115] rounded-xl transition-colors"
            aria-label="Toggle Mute"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#008f70]" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] text-[#52525B] pt-1">
          <div className="flex items-center gap-2">
            <span>L/R VU:</span>
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 12 }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-1.5 h-2 rounded-sm ${
                    isPlaying
                      ? idx < 8
                        ? "bg-[#00E4B5]"
                        : idx < 10
                        ? "bg-amber-400"
                        : "bg-rose-500"
                      : "bg-[#E4E4EC]"
                  }`}
                />
              ))}
            </div>
          </div>
          <span>DUR: {duration ? formatTimecode(duration) : track.timecode || "TC 00:00:05:00"}</span>
        </div>
      </div>
    </motion.div>
  );
};
