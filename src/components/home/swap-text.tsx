"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * One line of text that slides up into place each time it changes, while the
 * line before slides up and fades away (the search hints and the carousel's
 * kicker on Home). Only transform and opacity move, so it stays smooth; with
 * reduced motion the stylesheet turns the movement off and the words simply
 * change. The box keeps one line's height, so nothing around it shifts.
 */
export function SwapText({
  text,
  className,
  lineClassName,
}: {
  text: string;
  className?: string;
  lineClassName?: string;
}) {
  // The line on its way out, kept until its exit has played. It is derived
  // from the previous text during render (React's pattern for state that
  // follows a prop), so the old and new lines swap in the same frame.
  const [shown, setShown] = useState(text);
  const [leaving, setLeaving] = useState<{ text: string; id: number } | null>(null);
  const [count, setCount] = useState(0);
  if (text !== shown) {
    setLeaving({ text: shown, id: count });
    setShown(text);
    setCount(count + 1);
  }

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(null), 320);
    return () => clearTimeout(timer);
  }, [leaving]);

  return (
    <span className={cn("relative block overflow-hidden", className)}>
      {/* The current words sit in the flow and give the box its height. */}
      <span key={count} className={cn("block truncate", count > 0 && "swap-in", lineClassName)}>
        {shown}
      </span>
      {leaving ? (
        <span
          key={`out-${leaving.id}`}
          aria-hidden
          className={cn("swap-out absolute inset-x-0 top-0 block truncate", lineClassName)}
        >
          {leaving.text}
        </span>
      ) : null}
    </span>
  );
}
