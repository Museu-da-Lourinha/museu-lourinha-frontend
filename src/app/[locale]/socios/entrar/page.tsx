import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { NOINDEX } from "@/lib/seo";
import { PageHero } from "@/components/site/PageHero";
import { LoginForm } from "@/components/socios/LoginForm";
import { enterWithToken } from "@/lib/socios/actions";
import { tokenIsValid } from "@/lib/socios/session";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ t?: string; next?: string; invalido?: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SociosPage" });
  return { ...NOINDEX, title: t("enter.title") };
}

/**
 * Link do email de acesso. O token só é gasto ao carregar em "Entrar" (os filtros
 * de email que abrem os links para os analisar não o gastam).
 */
export default async function EntrarPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { t: token = "", next = "", invalido } = await searchParams;
  const t = await getTranslations("SociosPage");
  const valid = !invalido && (await tokenIsValid(token));

  return (
    <>
      <PageHero crumb={t("crumb")} eyebrow={t("eyebrow")} title={t("enter.title")} />
      <section className="sec">
        <div className="container socio-narrow">
          <div className="bk">
            <div className="bk-body">
              {valid ? (
                <form action={enterWithToken.bind(null, locale)}>
                  <input name="t" type="hidden" value={token} />
                  <input name="next" type="hidden" value={next} />
                  <p className="socio-lead">{t("enter.text")}</p>
                  <button className="btn btn-az" type="submit">
                    {t("enter.submit")}
                  </button>
                </form>
              ) : (
                <>
                  <p className="socio-msg bad">{t("enter.invalid")}</p>
                  <LoginForm />
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
