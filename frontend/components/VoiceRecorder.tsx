"use client";

import { useEffect, useRef, useState } from "react";
import { transcribe } from "@/lib/api";
import { Mic, Square, Loader2 } from "lucide-react";

type Props = {
  onTranscript: (text: string) => void;
  disabled?: boolean;
};

function getBestMimeType(): string {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg", "audio/mp4"];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

export function VoiceRecorder({ onTranscript, disabled }: Props) {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  // Messages may be sent while recording; the callback captured at start would drop them.
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => { onTranscriptRef.current = onTranscript; }, [onTranscript]);

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getBestMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const actualMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: actualMime });
        setBusy(true);
        try {
          const { text } = await transcribe(blob, actualMime);
          if (text) onTranscriptRef.current(text);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Transcription failed");
        } finally {
          setBusy(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone access denied");
    }
  }

  function stop() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  return (
    <>
      <button type="button" onClick={recording ? stop : start} disabled={(disabled && !recording) || busy} className="btn">
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          : recording ? <Square size={14} className="fill-danger text-danger" aria-hidden="true" />
          : <Mic size={16} aria-hidden="true" />}
        {busy ? "Transcribing…" : recording ? "Stop" : "Speak"}
      </button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </>
  );
}
