"use client";
import { Authenticator, useAuthenticator } from "@aws-amplify/ui-react";
import { fetchUserAttributes } from "aws-amplify/auth";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};
import { configureAmplify, isCloudConfigured } from "@/lib/amplify";
import { createCloudBackend, createDemoBackend } from "@/lib/store/backend";
import { FinanceProvider } from "@/lib/store/finance-context";
import { AppShell } from "./app-shell";
import { Logo } from "./logo";

configureAmplify();

const formFields = {
  signUp: {
    given_name: { label: "First name", placeholder: "What should FinBud call you?", order: 1, isRequired: false },
    email: { order: 2 },
    password: { order: 3 },
    confirm_password: { order: 4 },
  },
};

const components = {
  Header() {
    return (
      <div className="flex flex-col items-center gap-2 pb-6 pt-10">
        <Logo size={44} withText={false} />
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Welcome to FinBud</h1>
        <p className="text-sm text-ink-2">Your AI money buddy</p>
      </div>
    );
  },
  Footer() {
    return <p className="py-6 text-center text-[12px] text-ink-3">Protected by AWS Cognito · Two-factor authentication available in Settings</p>;
  },
};

function SignedIn({ children }: { children: React.ReactNode }) {
  const { signOut, user } = useAuthenticator((c) => [c.user]);
  const backend = useMemo(() => createCloudBackend(), []);
  const [label, setLabel] = useState(user?.signInDetails?.loginId ?? "");
  useEffect(() => {
    fetchUserAttributes()
      .then((a) => setLabel(a.given_name ? `${a.given_name} · ${a.email}` : (a.email ?? "")))
      .catch(() => {});
  }, [user?.userId]);
  return (
    <FinanceProvider key={user?.userId} backend={backend}>
      <AppShell
        userLabel={label}
        onSignOut={() => {
          sessionStorage.removeItem("finbud:session-logged");
          signOut();
        }}
      >
        {children}
      </AppShell>
    </FinanceProvider>
  );
}

function Demo({ children }: { children: React.ReactNode }) {
  const backend = useMemo(() => createDemoBackend(), []);
  return (
    <FinanceProvider backend={backend}>
      <AppShell userLabel="Demo user">{children}</AppShell>
    </FinanceProvider>
  );
}

export function AppRoot({ children }: { children: React.ReactNode }) {
  // false while prerendering at build time, true in the browser
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  if (!mounted) return <div className="min-h-screen bg-page" />;
  if (!isCloudConfigured) return <Demo>{children}</Demo>;
  return (
    <div className="app-glow min-h-screen px-4">
      <Authenticator signUpAttributes={["given_name"]} formFields={formFields} components={components} loginMechanisms={["email"]}>
        <SignedIn>{children}</SignedIn>
      </Authenticator>
    </div>
  );
}
