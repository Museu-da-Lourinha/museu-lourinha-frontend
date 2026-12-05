"use client";

import { Analytics } from "@vercel/analytics/next";

/** Vercel Web Analytics (sem cookies). O backoffice não conta como visita. */
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) =>
        new URL(event.url).pathname.includes("/backoffice") ? null : event
      }
    />
  );
}
