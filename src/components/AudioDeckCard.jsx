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

  const formatTime = (sec) => {
    if (!sec || Number.isNaN(sec)) return '00:00';
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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
        .catch((err) => console.warn('[Audio] Playback blocked:', err));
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
          <span className="inline-block bg-[#00E4B5]/15 text-[#008f70] border border-[#00E4B5]/40 px-3 py-0.5 rounded-full text-xs font-bold">
            Faixa {String(index + 1).padStart(2, '0')}
          </span>
          <h3 className="font-display text-lg font-extrabold text-[#111115] mt-2 tracking-tight">
            {track.title}
          </h3>
        </div>

        <div className="text-xs font-bold text-right shrink-0">
          <div className={isPlaying ? 'text-[#008f70]' : 'text-[#52525B]'}>
            {isPlaying ? '● Tocando' : 'Pausado'}
          </div>
          <div className="text-[11px] text-[#52525B] mt-0.5">
            {formatTime(currentTime)} / {duration ? formatTime(duration) : '00:05'}
          </div>
        </div>
      </div>

      <p className="text-sm text-[#52525B] leading-relaxed">{track.description}</p>

      <div className="bg-[#FAFAFC] border border-[#E4E4EC] rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border transition-all ${
              isPlaying
                ? 'bg-[#111115] border-[#111115] text-white shadow-md'
                : 'bg-[#00E4B5] border-[#00E4B5] text-[#111115] hover:brightness-95 shadow-sm'
            }`}
            aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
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
            title="Clique para navegar na faixa"
          >
            {bars.map((height, idx) => {
              const isPassed = (idx / bars.length) * 100 <= progress;
              return (
                <div
                  key={idx}
                  style={{ height: `${height}%` }}
                  className={`flex-1 rounded-full transition-colors ${
                    isPassed
                      ? 'bg-[#00E4B5]'
                      : isPlaying
                      ? 'bg-[#111115]/35'
                      : 'bg-[#E4E4EC]'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleMute}
            className="w-11 h-11 shrink-0 flex items-center justify-center border border-[#E4E4EC] bg-white hover:border-[#00E4B5] text-[#111115] rounded-xl transition-colors"
            aria-label="Silenciar"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#008f70]" />
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
};
