"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { checkIn, undoCheckIn, type CheckInResult } from "@/lib/backoffice/actions";

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => Detector;
  }
}

const noop = () => () => {};

const TITLES: Record<CheckInResult["status"], [string, "ok" | "warn" | "bad"]> = {
  ok: ["Entrada válida", "ok"],
  already: ["Bilhete já usado", "bad"],
  "other-day": ["Bilhete para outro dia", "warn"],
  void: ["Bilhete anulado", "bad"],
  "not-paid": ["Encomenda não paga", "bad"],
  unknown: ["Código desconhecido", "bad"],
};

const fmt = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(new Date(iso)) : "";
const day = (d?: string) =>
  d ? new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`)) : "";

/**
 * Check-in na receção. Funciona com:
 * - teclado (escrever o código);
 * - leitor de QR USB/Bluetooth (escreve o código e carrega Enter);
 * - câmara, nos browsers com BarcodeDetector (Chrome/Android, Edge). No Safari/iPhone usar o leitor ou o teclado.
 */
export function CheckInPanel() {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [pending, start] = useTransition();
  const [camera, setCamera] = useState(false);
  const hasDetector = useSyncExternalStore(
    noop,
    () => !!window.BarcodeDetector,
    () => false,
  );
  const input = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const last = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const submit = (c: string, force = false) => {
    if (!c.trim()) return;
    start(async () => {
      setResult(await checkIn(c, { force }));
      setCode("");
      input.current?.focus();
    });
  };

  useEffect(() => {
    if (!camera || !window.BarcodeDetector) return;
    let stream: MediaStream | undefined;
    let stop = false;
    const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
    (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (!video.current) return;
      video.current.srcObject = stream;
      await video.current.play();
      while (!stop) {
        try {
          const found = await detector.detect(video.current);
          const v = found[0]?.rawValue;
          // O mesmo código não é lido duas vezes em 4 s.
          if (v && (v !== last.current.code || Date.now() - last.current.at > 4000)) {
            last.current = { code: v, at: Date.now() };
            submit(v);
          }
        } catch {
          /* frame sem imagem */
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    })().catch(() => setCamera(false));
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
     
  }, [camera]);

  const [title, tone] = result ? TITLES[result.status] : ["", "ok"];

  return (
    <div className="bo-checkin">
      <form
        className="bo-scan"
        onSubmit={(e) => {
          e.preventDefault();
          submit(code);
        }}
      >
        <input
          ref={input}
          aria-label="Código do bilhete"
          autoCapitalize="characters"
          autoComplete="off"
          autoFocus
          onChange={(e) => setCode(e.target.value)}
          placeholder="Código do bilhete"
          value={code}
        />
        <button className="btn btn-az" disabled={pending} type="submit">
          Validar
        </button>
      </form>
      {hasDetector && (
        <p style={{ marginTop: 10 }}>
          <button className="bo-btn-sm" onClick={() => setCamera((c) => !c)} type="button">
            {camera ? "Desligar câmara" : "Ler QR com a câmara"}
          </button>
        </p>
      )}
      {camera && <video ref={video} className="bo-video" muted playsInline />}

      {result && (
        <div aria-live="assertive" className={`bo-result ${tone}`} role="status">
          <div className="bo-result-title">{title}</div>
          {result.status === "unknown" ? (
            <p>
              Nenhum bilhete com o código <code>{result.code}</code>. Confirme o código ou procure a encomenda pelo nome ou email.
            </p>
          ) : (
            <dl className="bo-dl">
              <dt>Bilhete</dt>
              <dd>
                {result.ticketName} · <code>{result.code}</code>
              </dd>
              <dt>Visita</dt>
              <dd>
                {result.productName} · {day(result.visitDate)} · {result.session}
              </dd>
              <dt>Comprador</dt>
              <dd>
                {result.buyerName} ·{" "}
                <Link href={`/backoffice/bilheteira/encomendas/${result.orderId}`}>encomenda #{result.orderNumber}</Link>
              </dd>
              {result.orderTickets && (
                <>
                  <dt>Entradas da encomenda</dt>
                  <dd>
                    {result.orderTickets.used} de {result.orderTickets.total}
                  </dd>
                </>
              )}
              {result.buyerNif && (
                <>
                  <dt>NIF (fatura)</dt>
                  <dd>{result.buyerNif}</dd>
                </>
              )}
              {result.status === "already" && (
                <>
                  <dt>Entrou</dt>
                  <dd>
                    {fmt(result.usedAt)} · {result.usedBy}
                  </dd>
                </>
              )}
            </dl>
          )}
          {result.status === "other-day" && (
            <p style={{ marginTop: 14 }}>
              <button className="btn btn-az" onClick={() => submit(result.code, true)} type="button">
                Deixar entrar mesmo assim
              </button>
            </p>
          )}
          {result.status === "ok" && (
            <p style={{ marginTop: 14 }}>
              <button
                className="bo-btn-sm"
                onClick={() =>
                  start(async () => {
                    await undoCheckIn(result.code);
                    setResult(null);
                    input.current?.focus();
                  })
                }
                type="button"
              >
                Anular esta entrada
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
