"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Shows the time in the viewer's own timezone once the page is in the browser. */
export function EventTime({ iso }: { iso: string }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return (
    <time dateTime={iso}>
      {mounted
        ? new Date(iso).toLocaleString(undefined, {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
          })
        : " "}
    </time>
  );
}
