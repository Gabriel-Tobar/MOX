"use client";

import { ThemeProvider } from "next-themes";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import { DataProvider } from "@/lib/store";
import { NotificationsProvider } from "@/lib/notifications";
import { ToastProvider } from "@/components/toast";
import { SpotlightScript } from "@/components/spotlight";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
      <I18nProvider>
        <AuthProvider>
          <DataProvider>
            <NotificationsProvider>
              <ToastProvider>
                <div className="grain" aria-hidden="true" />
                <SpotlightScript />
                {children}
              </ToastProvider>
            </NotificationsProvider>
          </DataProvider>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
