import { googleConfigured, googleEvents } from "@/lib/google-calendar";
import { outlookConfigured, outlookEvents } from "@/lib/outlook";

/** Evento de um calendário externo (Google Calendar ou Outlook), em hora de Lisboa. */
export type ExternalEvent = { id: string; subject: string; date: string; start: string | null; end: string | null; allDay: boolean; location: string | null };

/**
 * Calendário externo mostrado no backoffice: o Google Calendar, se estiver ligado,
 * senão o Outlook (Microsoft 365), senão nenhum.
 */
export function externalCalendar(): { name: string; events: (from: string, to: string) => Promise<ExternalEvent[]> } | null {
  if (googleConfigured()) return { name: "Google Calendar", events: googleEvents };
  if (outlookConfigured()) return { name: "Outlook", events: outlookEvents };
  return null;
}
