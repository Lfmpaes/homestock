"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Shows the result of a server action that redirected with a code in the URL (`?notice=itemAdded`) as a toast.
 * Pages map known codes to translated text, so a crafted link cannot show its own message.
 */
export function NoticeToast({ message, param = "notice" }: { message?: string | null; param?: "notice" | "saved" }) {
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!message) return;
    // Waits for the toast outlet, which mounts after the page. Strict Mode clears the first timer, and the code is
    // gone from the URL once shown, so a refresh or the Back button does not repeat it.
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      if (!url.searchParams.has(param)) return;
      toast.success(message, { id: message });
      url.searchParams.delete(param);
      // `null` lets the Next.js router pick up the new address. Its own state object would be passed through unseen.
      window.history.replaceState(null, "", url);
    }, 0);
    return () => clearTimeout(timer);
  }, [message, param, searchParams]);

  return null;
}
