"use client";

import * as React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider, signOut, useSession } from "next-auth/react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { registerUnauthorizedHandler } from "@/core/api/api-client";
import { createQueryClient } from "@/core/query/query-client";
import { ConfirmProvider } from "./ConfirmProvider";
import { TenantProvider } from "./TenantProvider";
import { ThemeProvider } from "./ThemeProvider";

function SessionGuard({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const signingOutRef = React.useRef(false);

  const handleForceSignOut = React.useCallback(() => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    void signOut({ callbackUrl: "/login?error=SessionExpired" });
  }, []);

  React.useEffect(() => {
    registerUnauthorizedHandler(handleForceSignOut);
    return () => registerUnauthorizedHandler(null);
  }, [handleForceSignOut]);

  React.useEffect(() => {
    if (session?.error === "RefreshAccessTokenError") {
      handleForceSignOut();
    }
  }, [session?.error, handleForceSignOut]);

  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(createQueryClient);

  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <TooltipProvider delayDuration={200}>
            <SessionGuard>
              <TenantProvider>
                <ConfirmProvider>
                  {children}
                  <Toaster position="bottom-right" richColors closeButton />
                </ConfirmProvider>
              </TenantProvider>
            </SessionGuard>
          </TooltipProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
