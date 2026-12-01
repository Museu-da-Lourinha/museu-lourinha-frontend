import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Backoffice · Museu da Lourinhã", template: "%s · Backoffice" },
  robots: { index: false, follow: false },
};

export default function BackofficeRoot({ children }: { children: React.ReactNode }) {
  return <div className="bo">{children}</div>;
}
