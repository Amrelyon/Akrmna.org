import React, { useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { ASSET_THUMB_ASSEMBLY } from '../data/foundingSeed';

interface VideoEmbedPlayerProps {
  url: string;
  title: string;
  thumbnailUrl?: string;
  compact?: boolean;
}

function getEmbedUrl(rawUrl: string): { type: 'iframe' | 'video' | 'link'; src: string } {
  const url = rawUrl.trim();
  if (!url) return { type: 'link', src: '' };

  // YouTube watch or short link
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/
  );
  if (ytMatch && ytMatch[1]) {
    return { type: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0` };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return { type: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }

  // Direct MP4 / WebM
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { type: 'video', src: url };
  }

  return { type: 'link', src: url };
}

export const VideoEmbedPlayer: React.FC<VideoEmbedPlayerProps> = ({
  url,
  title,
  thumbnailUrl,
  compact = false,
}) => {
  const [activated, setActivated] = useState(false);
  const [imgError, setImgError] = useState(false);
  const parsed = getEmbedUrl(url);
  const poster = !imgError && thumbnailUrl ? thumbnailUrl : ASSET_THUMB_ASSEMBLY;

  if (!activated) {
    return (
      <div
        className={`relative w-full overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] ${
          compact ? 'aspect-video' : 'aspect-video'
        }`}
      >
        <img
          src={poster}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-center justify-center">
          <button
            type="button"
            onClick={() => setActivated(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] font-semibold text-sm hover:bg-[var(--gold-hover)] transition-colors shadow-lg cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Play Video
          </button>
        </div>
      </div>
    );
  }

  if (parsed.type === 'iframe') {
    return (
      <div className="relative w-full aspect-video overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-black">
        <iframe
          src={parsed.src}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>
    );
  }

  if (parsed.type === 'video') {
    return (
      <div className="relative w-full aspect-video overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-black">
        <video src={parsed.src} controls autoPlay className="w-full h-full object-contain" />
      </div>
    );
  }

  return (
    <div className="p-6 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex flex-col items-center justify-center gap-3 text-center">
      <p className="text-sm text-[var(--text-secondary)]">External video link attached:</p>
      <a
        href={parsed.src}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--gold-primary)] text-[var(--gold-ink)] text-sm font-semibold hover:bg-[var(--gold-hover)] transition-colors"
      >
        <ExternalLink className="w-4 h-4" />
        Open Video Source
      </a>
    </div>
  );
};
