import React from 'react';
import Script from 'next/script';
import { getBootstrap } from '@/lib/api';
import { buildThemeStyleCss } from '@/lib/theme';
import { CurrencyProvider } from '@/lib/currency-context';
import { GlassHeader } from '@/components/ui/GlassHeader';
import { DarkFooter } from '@/components/ui/DarkFooter';
import { ScrollTopRing } from '@/components/ui/ScrollTopRing';
import { MotionProvider } from '@/components/motion/MotionProvider';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { settings, themeTokens, menuShowcase } = await getBootstrap();
  const themeCss = buildThemeStyleCss(themeTokens);

  return (
    <CurrencyProvider
      enableResidentTier={settings.enableResidentTier}
      usdToLkrRate={settings.usdToLkrRate}
    >
      <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      {settings.gscVerificationToken && (
        <meta
          name="google-site-verification"
          content={settings.gscVerificationToken}
        />
      )}
      {settings.ga4MeasurementId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(settings.ga4MeasurementId)}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${settings.ga4MeasurementId.replace(/'/g, '')}');`}
          </Script>
        </>
      )}
      <MotionProvider />
      <GlassHeader settings={settings} menuShowcase={menuShowcase} />
      <main className="min-h-screen">{children}</main>
      <DarkFooter settings={settings} />
      <ScrollTopRing />
    </CurrencyProvider>
  );
}
