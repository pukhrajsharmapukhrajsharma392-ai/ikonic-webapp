'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        options: {
          videoId: string;
          host?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface SecureVideoPlayerProps {
  videoId: string;
  title: string;
  initialPositionSec?: number;
  isCompleted?: boolean;
  onProgressSync?: (positionSec: number, completed?: boolean) => void;
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function SecureVideoPlayer({
  videoId,
  title,
  initialPositionSec = 0,
  isCompleted = false,
  onProgressSync,
}: SecureVideoPlayerProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialPositionSec);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  const syncTimeFromPlayer = useCallback(() => {
    if (!playerRef.current) return;
    const t = playerRef.current.getCurrentTime?.() ?? 0;
    const d = playerRef.current.getDuration?.() ?? 0;
    setCurrentTime(t);
    if (d > 0) setDuration(d);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let pollInterval: ReturnType<typeof setInterval> | null = null;
    setReady(false);
    setPlaying(false);

    const initPlayer = () => {
      if (cancelled || !mountRef.current || !window.YT?.Player) return;

      // Clear any previous iframe instance safely
      mountRef.current.innerHTML = '';
      const targetEl = document.createElement('div');
      targetEl.className = 'w-full h-full';
      mountRef.current.appendChild(targetEl);

      playerRef.current = new window.YT.Player(targetEl, {
        videoId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          autoplay: 0,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          playsinline: 1,
          fs: 0,
          origin: typeof window !== 'undefined' ? window.location.origin : '',
        },
        events: {
          onReady: (event) => {
            if (cancelled) return;
            setReady(true);
            const total = event.target.getDuration?.() ?? 0;
            if (total > 0) setDuration(total);
            if (initialPositionSec > 5) {
              event.target.seekTo(initialPositionSec, true);
            }
          },
          onStateChange: (event) => {
            if (cancelled) return;
            const state = event.data;
            if (state === 1) {
              setPlaying(true);
            } else if (state === 2) {
              setPlaying(false);
              const pos = Math.floor(event.target.getCurrentTime?.() ?? 0);
              onProgressSync?.(pos);
            } else if (state === 0) {
              setPlaying(false);
              const total = Math.floor(event.target.getDuration?.() ?? 0);
              onProgressSync?.(total, true);
            }
          },
        },
      });

      pollInterval = setInterval(syncTimeFromPlayer, 500);
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const existingScript = document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
      );
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        initPlayer();
      };
      if (!existingScript) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.body.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (pollInterval) clearInterval(pollInterval);
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
    };
  }, [videoId, initialPositionSec, syncTimeFromPlayer, onProgressSync]);

  const togglePlay = () => {
    if (!playerRef.current || !ready) return;
    if (playing) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
    }
  };

  const skipBy = (delta: number) => {
    if (!playerRef.current || !ready) return;
    const next = Math.max(0, Math.min(duration || 99999, currentTime + delta));
    playerRef.current.seekTo(next, true);
    setCurrentTime(next);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!playerRef.current || !ready) return;
    const target = Number(e.target.value);
    playerRef.current.seekTo(target, true);
    setCurrentTime(target);
  };

  const toggleMute = () => {
    if (!playerRef.current || !ready) return;
    if (muted) {
      playerRef.current.unMute();
      setMuted(false);
    } else {
      playerRef.current.mute();
      setMuted(true);
    }
  };

  const cyclePlaybackRate = () => {
    const rates = [1, 1.25, 1.5, 2, 0.75];
    const nextRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    setPlaybackRate(nextRate);
    playerRef.current?.setPlaybackRate(nextRate);
  };

  const handleFullscreen = () => {
    if (!wrapperRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    } else {
      wrapperRef.current.requestFullscreen().catch(() => undefined);
    }
  };

  return (
    <div
      ref={wrapperRef}
      onContextMenu={(e) => e.preventDefault()}
      className="bg-[#11151d] rounded-[24px] overflow-hidden border border-[#2b2b2d] shadow-2xl select-none"
    >
      {/* Top Protected Classroom Bar */}
      <div className="px-4 sm:px-5 py-3 bg-[#171c26] border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-4 h-4 text-[#9bc0ff] shrink-0" />
          <span className="text-xs font-semibold text-white truncate">{title}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isCompleted && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1f9d61]/20 text-[#bfe9d2] text-[11px] font-semibold">
              <CheckCircle2 className="w-3 h-3" />
              <span>Completed</span>
            </span>
          )}
          <span className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#163a70] text-white">
            Unlisted Stream
          </span>
        </div>
      </div>

      {/* 16:9 YouTube IFrame Container with Interactive Click Shield */}
      <div className="relative w-full aspect-video bg-black">
        <div ref={mountRef} className="w-full h-full pointer-events-none" />

        {/* Controlled Click Shield prevents direct YouTube embed link copying & logo redirect */}
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause class video' : 'Play class video'}
          className="absolute inset-0 w-full h-full flex items-center justify-center bg-transparent hover:bg-black/15 transition-colors cursor-pointer group"
        >
          {!playing && (
            <div className="w-16 h-16 rounded-full bg-[#163a70]/95 text-white flex items-center justify-center shadow-2xl border border-white/25 group-hover:scale-110 transition-transform">
              <Play className="w-7 h-7 fill-white ml-1" />
            </div>
          )}
        </button>
      </div>

      {/* Controlled Custom Playback Toolbar */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#171c26] border-t border-white/10 text-white space-y-2.5">
        {/* Progress Scrubber */}
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-mono text-white/75 w-11">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            value={Math.min(currentTime, duration || currentTime)}
            onChange={handleSeek}
            disabled={!ready}
            aria-label="Seek video timeline"
            className="flex-1 h-1.5 accent-[#9bc0ff] bg-white/20 rounded-full cursor-pointer"
          />
          <span className="text-[11px] font-mono text-white/75 w-11 text-right">
            {formatDuration(duration)}
          </span>
        </div>

        {/* Control Buttons */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              disabled={!ready}
              className="px-3.5 py-1.5 rounded-full bg-[#163a70] hover:bg-[#0f2a54] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              {playing ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => skipBy(-10)}
              disabled={!ready}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white disabled:opacity-50"
              title="Rewind 10 seconds"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => skipBy(10)}
              disabled={!ready}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white disabled:opacity-50"
              title="Forward 10 seconds"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleMute}
              disabled={!ready}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white disabled:opacity-50"
              title={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cyclePlaybackRate}
              disabled={!ready}
              className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-mono text-white disabled:opacity-50"
              title="Change playback speed"
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
              title="Toggle fullscreen"
            >
              <Maximize className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
