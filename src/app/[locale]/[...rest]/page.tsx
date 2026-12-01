import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "NotFound" });
  return { title: t("title"), robots: { index: false } };
}

/** Qualquer caminho desconhecido dentro de /pt ou /en: 404 com o header e o rodapé do site. */
export default function CatchAll() {
  notFound();
}
