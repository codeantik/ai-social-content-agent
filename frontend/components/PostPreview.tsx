"use client";

import { useState } from "react";
import type { Platform } from "@/lib/types";

// Roughly where each app folds a post behind "see more".
const FOLD: Record<Platform, string> = { linkedin: "line-clamp-3", facebook: "line-clamp-5", instagram: "line-clamp-2" };
const ACTIONS: Record<Platform, string[]> = {
  linkedin: ["Like", "Comment", "Repost", "Send"],
  facebook: ["Like", "Comment", "Share"],
  instagram: ["Like", "Comment", "Share", "Save"],
};

function withHashtags(text: string) {
  return text.split(/(#[\p{L}\p{N}_]+)/u).map((part, i) =>
    i % 2 ? <span key={i} className="text-accent">{part}</span> : part,
  );
}

type Props = {
  platform: Platform;
  author: string;
  content: string;
  imageBase64: string | null;
};

export function PostPreview({ platform, author, content, imageBase64 }: Props) {
  const [expanded, setExpanded] = useState(false);
  const isInstagram = platform === "instagram";

  const text = (
    <div className="px-4 py-3 text-sm leading-relaxed">
      <p className={`whitespace-pre-wrap break-words ${expanded ? "" : FOLD[platform]}`}>
        {isInstagram && <span className="font-semibold">{author} </span>}
        {withHashtags(content)}
      </p>
      <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 cursor-pointer py-1 text-muted hover:underline">
        {expanded ? "Show less" : "Show full post"}
      </button>
    </div>
  );

  const image = imageBase64 ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`data:image/png;base64,${imageBase64}`}
      alt="Image attached to the post"
      className={`w-full ${isInstagram ? "aspect-square object-cover" : ""}`}
    />
  ) : isInstagram ? (
    <div className="flex aspect-[2/1] items-center justify-center bg-accent-soft px-6 text-center text-sm text-muted">
      Instagram posts need an image. Start over and add one.
    </div>
  ) : null;

  return (
    <article aria-label={`${platform} preview`} className="overflow-hidden rounded-lg border border-line bg-surface">
      <header className="flex items-center gap-3 px-4 pt-4 pb-1">
        <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent">
          {author[0]}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{author}</p>
          <p className="text-xs text-muted">Just now</p>
        </div>
      </header>
      {isInstagram ? <div className="pt-3">{image}{text}</div> : <>{text}{image}</>}
      <footer aria-hidden="true" className="flex justify-around border-t border-line px-2 py-3 text-xs font-medium text-muted">
        {ACTIONS[platform].map((a) => <span key={a}>{a}</span>)}
      </footer>
    </article>
  );
}
