"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const LI_STORAGE_KEY = "content-agent:li-oauth";

export default function LinkedInCallbackPage() {
  const [message, setMessage] = useState("Connecting to LinkedIn…");

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const token = params.get("token");
    const error = params.get("error");
    // Drop the token from the address bar and history
    window.history.replaceState(null, "", window.location.pathname);

    if (error) {
      localStorage.setItem(LI_STORAGE_KEY, JSON.stringify({ error }));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL fragment is only readable in the browser
      setMessage(`Could not connect to LinkedIn: ${error}`);
    } else if (token) {
      localStorage.setItem(LI_STORAGE_KEY, JSON.stringify({ token }));
      setMessage("LinkedIn is connected. Close this tab to return to your post.");
    }
  }, []);

  return (
    <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-16">
      <p role="status">{message}</p>
      <Link href="/" className="btn">Start a new post</Link>
    </main>
  );
}
