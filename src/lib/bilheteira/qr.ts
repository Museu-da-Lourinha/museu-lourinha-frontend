import QRCode from "qrcode";

/**
 * QR dos bilhetes. O conteúdo é só o código do bilhete (aleatório, não
 * sequencial): o check-in procura-o na base de dados.
 */
const OPTS = { errorCorrectionLevel: "M" as const, margin: 1, color: { dark: "#25408F", light: "#FFFFFF" } };

export function qrPng(code: string): Promise<Buffer> {
  return QRCode.toBuffer(code, { ...OPTS, type: "png", width: 360 });
}

export function qrSvg(code: string): Promise<string> {
  return QRCode.toString(code, { ...OPTS, type: "svg" });
}
