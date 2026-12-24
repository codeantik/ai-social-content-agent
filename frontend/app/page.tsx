"use client";

import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChatPanel, GREETING } from "@/components/ChatPanel";
import { ImagePicker } from "@/components/ImagePicker";
import { ResultPanel } from "@/components/ResultPanel";
import { clarify, type ChatMessage } from "@/lib/api";
import { useGenerateStream } from "@/lib/useGenerateStream";
import { getSessionId } from "@/lib/session";
import type { FacebookConnection, GenerationResult, LinkedInConnection, Mode, Platform } from "@/lib/types";

const FB_STORAGE_KEY = "content-agent:fb-oauth";
const LI_STORAGE_KEY = "content-agent:li-oauth";

function readFbConnectionFromStorage(): FacebookConnection {
  const empty: FacebookConnection = { connected: false, token: null, pages: [], selectedPageId: null, error: null };
  if (typeof window === "undefined") return empty;
  const raw = localStorage.getItem(FB_STORAGE_KEY);
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw);
    if (parsed.error) {
      localStorage.removeItem(FB_STORAGE_KEY);
      return { ...empty, error: parsed.error };
    }
    return { connected: true, token: parsed.token, pages: parsed.pages ?? [], selectedPageId: parsed.selectedPageId ?? parsed.pages?.[0]?.id ?? null, error: null };
  } catch { return empty; }
}

function readLiConnectionFromStorage(): LinkedInConnection {
  const empty: LinkedInConnection = { connected: false, token: null, orgId: "", error: null };
  if (typeof window === "undefined") return empty;
  const raw = localStorage.getItem(LI_STORAGE_KEY);
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw);
    if (parsed.error) {
      localStorage.removeItem(LI_STORAGE_KEY);
      return { ...empty, error: parsed.error };
    }
    return { connected: true, token: parsed.token, orgId: parsed.orgId ?? "", error: null };
  } catch { return empty; }
}

// The platform named last in the chat decides which preview opens first.
function detectPlatform(text: string): Platform {
  return (text.toLowerCase().match(/linkedin|facebook|instagram/g)?.at(-1) as Platform | undefined) ?? "linkedin";
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [sessionId] = useState(() => getSessionId());

  const [generateImage, setGenerateImage] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<File | null>(null);

  const [result, setResult] = useState<GenerationResult | null>(null);
  const [editorContent, setEditorContent] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);

  const [fbConnection, setFbConnection] = useState<FacebookConnection>(() => readFbConnectionFromStorage());
  const [liConnection, setLiConnection] = useState<LinkedInConnection>(() => readLiConnectionFromStorage());

  // Logins finish in another tab, which hands the result over through localStorage.
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (!e.newValue) return;
      if (e.key === FB_STORAGE_KEY) setFbConnection(readFbConnectionFromStorage());
      if (e.key === LI_STORAGE_KEY) setLiConnection(readLiConnectionFromStorage());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function handleFbSelectPage(pageId: string) {
    setFbConnection((c) => ({ ...c, selectedPageId: pageId }));
    const raw = localStorage.getItem(FB_STORAGE_KEY);
    if (raw) { try { localStorage.setItem(FB_STORAGE_KEY, JSON.stringify({ ...JSON.parse(raw), selectedPageId: pageId })); } catch {} }
  }

  function handleFbDisconnect() {
    localStorage.removeItem(FB_STORAGE_KEY);
    setFbConnection({ connected: false, token: null, pages: [], selectedPageId: null, error: null });
  }

  function handleLiOrgIdChange(orgId: string) {
    setLiConnection((c) => ({ ...c, orgId }));
    const raw = localStorage.getItem(LI_STORAGE_KEY);
    if (raw) { try { localStorage.setItem(LI_STORAGE_KEY, JSON.stringify({ ...JSON.parse(raw), orgId })); } catch {} }
  }

  function handleLiDisconnect() {
    localStorage.removeItem(LI_STORAGE_KEY);
    setLiConnection({ connected: false, token: null, orgId: "", error: null });
  }

  const clarifyMutation = useMutation({
    mutationFn: (history: ChatMessage[]) => clarify(history),
  });

  const { start: startGenerate, progressLabel, isStreaming } = useGenerateStream();

  function handleSendMessage(text: string) {
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setChatError(null);
    clarifyMutation.mutate(next, {
      onSuccess: (data) => {
        setMessages((m) => [...m, { role: "assistant", content: data.response }]);
      },
      onError: (err) => setChatError(err.message),
    });
  }

  async function handleGenerate() {
    const userMessages = messages.slice(1).filter((m) => m.role === "user");
    const originalQuery = userMessages[0]?.content ?? "";
    const clarificationContext = userMessages.map((m) => m.content).join("\n");

    setChatError(null);
    let final;
    try {
      final = await startGenerate({
        brief: originalQuery,
        sessionId,
        generateImage,
        summary: clarificationContext,
        image: uploadedImage,
      });
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Generation failed");
      return;
    }

    setResult({
      content: final.content,
      retrievalSources: final.retrieval_sources,
      imageBase64: final.image_base64,
      imageError: final.image_error,
      originalQuery,
      platform: detectPlatform(clarificationContext),
    });
    setEditorContent(final.content);
    setMode("result");
  }

  function handleStartOver() {
    setMode("chat");
    setMessages([GREETING]);
    setResult(null);
    setUploadedImage(null);
  }

  const fbEnabled = process.env.NEXT_PUBLIC_FACEBOOK_ENABLED === "true";
  const liEnabled = process.env.NEXT_PUBLIC_LINKEDIN_ENABLED === "true";

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-surface">
        <h1 className="mx-auto max-w-6xl px-4 py-4 font-semibold sm:px-6">Content Creator</h1>
      </header>

      <main className={`mx-auto w-full max-w-6xl flex-1 px-4 pb-8 sm:px-6 ${mode === "chat" ? "pt-6" : ""}`}>
        {mode === "chat" ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <ChatPanel
              messages={messages}
              onSendMessage={handleSendMessage}
              onGenerate={handleGenerate}
              isClarifying={clarifyMutation.isPending}
              isGenerating={isStreaming}
              progressLabel={progressLabel}
              error={chatError}
            />
            <ImagePicker
              generateImage={generateImage}
              onGenerateImageChange={setGenerateImage}
              uploadedImage={uploadedImage}
              onUploadedImageChange={setUploadedImage}
              disabled={isStreaming}
            />
          </div>
        ) : result ? (
          <ResultPanel
            result={result}
            editorContent={editorContent}
            onEditorContentChange={setEditorContent}
            onStartOver={handleStartOver}
            fbEnabled={fbEnabled}
            fbConnection={fbConnection}
            onFbSelectPage={handleFbSelectPage}
            onFbDisconnect={handleFbDisconnect}
            liEnabled={liEnabled}
            liConnection={liConnection}
            onLiOrgIdChange={handleLiOrgIdChange}
            onLiDisconnect={handleLiDisconnect}
          />
        ) : null}
      </main>
    </div>
  );
}
