"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, Copy, RotateCcw } from "lucide-react";
import { editContent, facebookLoginUrl, linkedinLoginUrl, publishToFacebook, publishToLinkedIn } from "@/lib/api";
import type { FacebookConnection, GenerationResult, LinkedInConnection, Platform } from "@/lib/types";
import { BrandIcon } from "./BrandIcon";
import { PostPreview } from "./PostPreview";

const PLATFORMS: { id: Platform; name: string; limit: number }[] = [
  { id: "linkedin", name: "LinkedIn", limit: 3000 },
  { id: "facebook", name: "Facebook", limit: 63206 },
  { id: "instagram", name: "Instagram", limit: 2200 },
];

const QUICK_ACTIONS = [
  { label: "Shorter", instruction: "Make it concisely shorter; remove filler words" },
  { label: "Add hashtags", instruction: "Add 3–5 relevant hashtags at the end" },
  { label: "More formal", instruction: "Rewrite in a more professional, formal tone" },
  { label: "More casual", instruction: "Rewrite in a friendlier, more casual tone" },
];

type Props = {
  result: GenerationResult;
  editorContent: string;
  onEditorContentChange: (v: string) => void;
  onStartOver: () => void;
  fbEnabled: boolean;
  fbConnection: FacebookConnection;
  onFbSelectPage: (pageId: string) => void;
  onFbDisconnect: () => void;
  liEnabled: boolean;
  liConnection: LinkedInConnection;
  onLiOrgIdChange: (orgId: string) => void;
  onLiDisconnect: () => void;
};

export function ResultPanel({
  result, editorContent, onEditorContentChange, onStartOver,
  fbEnabled, fbConnection, onFbSelectPage, onFbDisconnect,
  liEnabled, liConnection, onLiOrgIdChange, onLiDisconnect,
}: Props) {
  const [platform, setPlatform] = useState<Platform>(result.platform);
  const [editInput, setEditInput] = useState("");
  const [copied, setCopied] = useState(false);

  const { name, limit } = PLATFORMS.find((p) => p.id === platform)!;
  const overLimit = editorContent.length > limit;
  const page = fbConnection.pages.find((p) => p.id === fbConnection.selectedPageId) ?? fbConnection.pages[0];
  const liOrgValid = /^\d+$/.test(liConnection.orgId.trim());

  const edit = useMutation({
    mutationFn: (instruction: string) => editContent(editorContent, instruction, result.originalQuery),
    onSuccess: (data) => onEditorContentChange(data.content),
  });

  const fbPublish = useMutation({
    mutationFn: async () => {
      if (!page) throw new Error("No Facebook page selected");
      const { post_id } = await publishToFacebook({ page_id: page.id, page_access_token: page.access_token, content: editorContent, image_base64: result.imageBase64 });
      // post_id is always "page_id_post_id"; split on first _ only
      const idx = post_id.indexOf("_");
      return idx !== -1
        ? `https://www.facebook.com/permalink.php?story_fbid=${post_id.slice(idx + 1)}&id=${post_id.slice(0, idx)}`
        : "https://www.facebook.com/";
    },
  });

  const liPublish = useMutation({
    mutationFn: async () => {
      if (!liConnection.token) throw new Error("Not connected to LinkedIn");
      const { post_urn } = await publishToLinkedIn({ org_urn: `urn:li:organization:${liConnection.orgId.trim()}`, access_token: liConnection.token, content: editorContent, image_base64: result.imageBase64 });
      return post_urn ? `https://www.linkedin.com/feed/update/${post_urn}/` : "https://www.linkedin.com/";
    },
  });

  // Instagram has no publishing API here, so it only offers Copy.
  const account =
    platform === "facebook" && fbEnabled
      ? { connected: fbConnection.connected, error: fbConnection.error, loginUrl: facebookLoginUrl(), ready: !!page, publish: fbPublish, disconnect: onFbDisconnect }
      : platform === "linkedin" && liEnabled
        ? { connected: liConnection.connected, error: liConnection.error, loginUrl: linkedinLoginUrl(), ready: liOrgValid, publish: liPublish, disconnect: onLiDisconnect }
        : null;

  function copy() {
    navigator.clipboard.writeText(editorContent).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editInput.trim() || edit.isPending) return;
    edit.mutate(editInput.trim());
    setEditInput("");
  }

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-3 sm:-mx-6 sm:px-6">
        <button type="button" onClick={onStartOver} className="btn">
          <RotateCcw size={16} aria-hidden="true" /> Start over
        </button>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copy} className={`btn ${account ? "" : "btn-primary"}`}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            <span aria-live="polite">{copied ? "Copied" : "Copy text"}</span>
          </button>
          {account && (account.connected ? (
            <button
              type="button"
              onClick={() => account.publish.mutate()}
              disabled={!account.ready || overLimit || !editorContent.trim() || account.publish.isPending || edit.isPending}
              className="btn btn-primary"
            >
              {account.publish.isPending ? "Publishing…" : `Publish to ${name}`}
            </button>
          ) : (
            // New tab, so the draft here survives the login
            <a href={account.loginUrl} target="_blank" rel="noopener" className="btn btn-primary">Connect {name}</a>
          ))}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="editor-heading" className="flex min-w-0 flex-col gap-3">
          <div className="flex min-h-10 items-center justify-between gap-3">
            <h2 id="editor-heading" className="font-semibold">Your post</h2>
            <span className={`text-sm tabular-nums ${overLimit ? "text-danger" : "text-muted"}`}>
              {editorContent.length.toLocaleString("en")} / {limit.toLocaleString("en")}
              {overLimit && ` — too long for ${name}`}
            </span>
          </div>
          <textarea
            value={editorContent}
            onChange={(e) => onEditorContentChange(e.target.value)}
            readOnly={edit.isPending}
            aria-labelledby="editor-heading"
            className="input min-h-72 resize-y leading-relaxed"
          />
          <div className="flex flex-wrap gap-2">
            {QUICK_ACTIONS.map(({ label, instruction }) => (
              <button key={label} type="button" disabled={edit.isPending} onClick={() => edit.mutate(instruction)} className="btn">
                {label}
              </button>
            ))}
          </div>
          <form onSubmit={submitEdit} className="flex gap-2">
            <input
              value={editInput}
              onChange={(e) => setEditInput(e.target.value)}
              aria-label="Ask for a change"
              placeholder="Ask for a change…"
              className="input min-w-0"
            />
            <button type="submit" disabled={!editInput.trim() || edit.isPending} className="btn">Apply</button>
          </form>
          <p aria-live="polite" className="text-sm text-muted">{edit.isPending && "Applying your change…"}</p>
          {edit.isError && <p role="alert" className="text-sm text-danger">{edit.error.message}</p>}

          {result.retrievalSources.length > 0 && (
            <details className="rounded-lg border border-line bg-surface px-4 py-3 text-sm">
              <summary className="cursor-pointer">Sources used ({result.retrievalSources.length})</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 break-words text-muted">
                {result.retrievalSources.map((src) => <li key={src}>{src}</li>)}
              </ul>
            </details>
          )}
        </section>

        <section aria-label="Preview" className="flex min-w-0 flex-col gap-3">
          <div role="group" aria-label="Preview platform" className="flex min-h-10 gap-1 border-b border-line">
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={platform === p.id}
                onClick={() => setPlatform(p.id)}
                className={`-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 px-2 text-sm font-medium sm:px-3 ${
                  platform === p.id ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                <BrandIcon platform={p.id} /> {p.name}
              </button>
            ))}
          </div>

          {account?.error && <p role="alert" className="text-sm text-danger">{account.error}</p>}
          {account?.publish.isError && <p role="alert" className="text-sm text-danger">{account.publish.error.message}</p>}
          {account?.publish.isSuccess && (
            <p role="status" className="text-sm text-success">
              Posted to {name}.{" "}
              <a href={account.publish.data} target="_blank" rel="noopener noreferrer" className="underline">View post</a>
            </p>
          )}

          {account?.connected && (
            <div className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4">
              {platform === "facebook" ? (
                page ? (
                  <label className="min-w-0 flex-1 text-sm">
                    Publish to page
                    <select value={page.id} onChange={(e) => onFbSelectPage(e.target.value)} className="input mt-1">
                      {fbConnection.pages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </label>
                ) : <p className="flex-1 text-sm">This account has no Facebook pages.</p>
              ) : (
                <label className="min-w-0 flex-1 text-sm">
                  LinkedIn organisation ID (numbers only)
                  <input
                    value={liConnection.orgId}
                    onChange={(e) => onLiOrgIdChange(e.target.value)}
                    inputMode="numeric"
                    placeholder="e.g. 12345678"
                    className="input mt-1"
                  />
                </label>
              )}
              <button type="button" onClick={account.disconnect} className="btn">Disconnect</button>
            </div>
          )}

          {result.imageError && (
            <p role="alert" className="text-sm text-danger">
              {result.imageBase64 ? "Your image could not be resized, so the original is used." : "The image could not be created."}
            </p>
          )}

          <PostPreview
            key={platform}
            platform={platform}
            author={(platform === "facebook" && fbConnection.connected && page?.name) || "Your organisation"}
            content={editorContent}
            imageBase64={result.imageBase64}
          />
          <p className="text-sm text-muted">
            Approximate preview.
            {!account && ` To publish on ${name}, copy the text and post it there.`}
          </p>
        </section>
      </div>
    </>
  );
}
