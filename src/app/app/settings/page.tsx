"use client";
import { Download, KeyRound, Laptop, MonitorSmartphone, RotateCcw, ShieldCheck, Smartphone, Trash2, User } from "lucide-react";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { deleteUser, fetchMFAPreference, fetchUserAttributes, setUpTOTP, updateMFAPreference, updatePassword, verifyTOTPSetup } from "aws-amplify/auth";
import { Badge, Button, Card, CardHeader, Field, inputCls, Modal, PageHeader, Segmented } from "@/components/ui";
import { useTheme } from "@/components/app-shell";
import { useFinance } from "@/lib/store/finance-context";

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "CAD", "AUD", "SGD", "AED", "JPY", "CHF", "NZD", "ZAR"];

export default function SettingsPage() {
  const f = useFinance();
  const cloud = f.backend.mode === "cloud";
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Settings" subtitle="Profile, security and your data" />
      <div className="grid gap-4 lg:grid-cols-2">
        <ProfileCard />
        <SecurityCard cloud={cloud} />
        <InstallCard />
        <DataCard cloud={cloud} />
      </div>
      {cloud && <SessionsCard />}
    </div>
  );
}

function ProfileCard() {
  const { profile, saveProfile } = useFinance();
  const { theme, set } = useTheme();
  const [name, setName] = useState(profile?.displayName ?? "");
  const [currency, setCurrency] = useState(profile?.currency ?? "USD");
  const [saved, setSaved] = useState(false);
  return (
    <Card>
      <CardHeader title="Profile" icon={<User className="h-4 w-4" />} />
      <form
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          await saveProfile({ displayName: name || null, currency });
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }}
      >
        <Field label="What should FinBud call you?">{(id) => <input id={id} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Currency">
          {(id) => (
            <select id={id} className={inputCls} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </Field>
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium text-ink-2">Appearance</span>
          <Segmented
            label="Theme"
            value={theme}
            onChange={(v) => set(v)}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit">{saved ? "Saved ✓" : "Save profile"}</Button>
        </div>
      </form>
    </Card>
  );
}

function SecurityCard({ cloud }: { cloud: boolean }) {
  const [mfa, setMfa] = useState<"loading" | "on" | "off">("loading");
  const [email, setEmail] = useState("");
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [pw, setPw] = useState({ open: false, old: "", next: "" });

  useEffect(() => {
    if (!cloud) return;
    fetchMFAPreference()
      .then((p) => setMfa(p.enabled?.includes("TOTP") ? "on" : "off"))
      .catch(() => setMfa("off"));
    fetchUserAttributes()
      .then((a) => setEmail(a.email ?? ""))
      .catch(() => {});
  }, [cloud]);

  async function start() {
    setMsg(null);
    try {
      const details = await setUpTOTP();
      const uri = details.getSetupUri("FinBud", email || undefined);
      const qr = await QRCode.toDataURL(uri.toString(), { margin: 1, width: 220 });
      setSetup({ qr, secret: details.sharedSecret });
    } catch (e) {
      setMsg({ tone: "bad", text: e instanceof Error ? e.message : "Couldn't start setup" });
    }
  }
  async function verify() {
    try {
      await verifyTOTPSetup({ code: code.trim() });
      await updateMFAPreference({ totp: "PREFERRED" });
      setMfa("on");
      setSetup(null);
      setCode("");
      setMsg({ tone: "good", text: "Two-factor authentication is on. You'll enter a code from your app each time you sign in." });
    } catch (e) {
      setMsg({ tone: "bad", text: e instanceof Error ? e.message : "That code didn't work. Try the newest one." });
    }
  }
  async function disable() {
    await updateMFAPreference({ totp: "DISABLED" });
    setMfa("off");
    setMsg({ tone: "good", text: "Two-factor authentication is off." });
  }

  return (
    <Card>
      <CardHeader title="Security" icon={<ShieldCheck className="h-4 w-4" />} />
      {!cloud ? (
        <p className="text-sm text-ink-2">
          Sign-up, email verification, forgot-password and two-factor authentication (Microsoft Authenticator, Google Authenticator, Authy, 1Password) switch on automatically once FinBud is deployed to AWS Amplify.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
            <div>
              <p className="text-[14px] font-medium">Two-factor authentication</p>
              <p className="text-[12px] text-ink-3">Codes from Microsoft Authenticator or any authenticator app</p>
            </div>
            {mfa === "loading" ? <Badge>…</Badge> : mfa === "on" ? <Badge tone="good">On</Badge> : <Badge tone="warn">Off</Badge>}
          </div>
          {setup ? (
            <div className="flex flex-col items-center gap-3 rounded-xl bg-surface-2 p-4 text-center">
              <p className="text-[13px]">1. Open Microsoft Authenticator → <b>+</b> → <b>Other account</b>, and scan:</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} className="rounded-lg bg-white p-2" />
              <p className="break-all text-[11px] text-ink-3">
                Can&apos;t scan? Enter this key: <code className="font-mono">{setup.secret}</code>
              </p>
              <p className="text-[13px]">2. Enter the 6-digit code it shows:</p>
              <div className="flex w-full max-w-xs gap-2">
                <input className={inputCls + " tabular text-center tracking-[0.3em]"} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-label="Authenticator code" />
                <Button onClick={verify} disabled={code.length !== 6}>
                  Verify
                </Button>
              </div>
            </div>
          ) : mfa === "off" ? (
            <Button onClick={start}>
              <Smartphone className="h-4 w-4" /> Set up authenticator app
            </Button>
          ) : (
            mfa === "on" && (
              <Button variant="secondary" onClick={disable}>
                Turn off two-factor
              </Button>
            )
          )}
          {msg && <p className={msg.tone === "good" ? "rounded-xl bg-good-soft px-3 py-2 text-[13px] text-good-text" : "rounded-xl bg-bad-soft px-3 py-2 text-[13px] text-bad"}>{msg.text}</p>}
          <Button variant="ghost" className="justify-start" onClick={() => setPw({ open: true, old: "", next: "" })}>
            <KeyRound className="h-4 w-4" /> Change password
          </Button>
          <p className="text-[12px] text-ink-3">Forgot your password? Use “Forgot your password?” on the sign-in screen to reset it with an emailed code.</p>
        </div>
      )}
      <Modal open={pw.open} onClose={() => setPw({ ...pw, open: false })} title="Change password">
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await updatePassword({ oldPassword: pw.old, newPassword: pw.next });
              setPw({ open: false, old: "", next: "" });
              setMsg({ tone: "good", text: "Password updated." });
            } catch (err) {
              setMsg({ tone: "bad", text: err instanceof Error ? err.message : "Couldn't change password." });
              setPw({ ...pw, open: false });
            }
          }}
        >
          <Field label="Current password">{(id) => <input id={id} type="password" autoComplete="current-password" className={inputCls} value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} required />}</Field>
          <Field label="New password" hint="At least 8 characters with upper and lower case, a number and a symbol">
            {(id) => <input id={id} type="password" autoComplete="new-password" className={inputCls} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required minLength={8} />}
          </Field>
          <div className="flex justify-end">
            <Button type="submit">Update password</Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

function InstallCard() {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [installed] = useState(() => window.matchMedia("(display-mode: standalone)").matches);
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  return (
    <Card>
      <CardHeader title="Get the app" subtitle="FinBud installs like a native app on every device" icon={<MonitorSmartphone className="h-4 w-4" />} />
      {installed ? (
        <Badge tone="good">Installed on this device</Badge>
      ) : (
        <div className="flex flex-col gap-3 text-[13px] text-ink-2">
          {evt && (
            <Button onClick={() => evt.prompt()} className="self-start">
              <Download className="h-4 w-4" /> Install FinBud
            </Button>
          )}
          <p>
            <Smartphone className="mr-1 inline h-4 w-4" /> <b>iPhone / iPad:</b> open in Safari → Share → <i>Add to Home Screen</i>.
          </p>
          <p>
            <Smartphone className="mr-1 inline h-4 w-4" /> <b>Android:</b> Chrome menu → <i>Install app</i>.
          </p>
          <p>
            <Laptop className="mr-1 inline h-4 w-4" /> <b>Mac / Windows:</b> Chrome or Edge → install icon in the address bar. On Mac Safari: File → <i>Add to Dock</i>.
          </p>
        </div>
      )}
    </Card>
  );
}

function DataCard({ cloud }: { cloud: boolean }) {
  const f = useFinance();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");
  function exportJson() {
    const { accounts, incomes, expenses, benefits, transactions, goals, reminders, snapshots, profile } = f;
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), profile, accounts, incomes, expenses, benefits, transactions, goals, reminders, snapshots }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `finbud-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <Card>
      <CardHeader title="Your data" subtitle={cloud ? "Stored in your private, encrypted AWS database" : "Stored in this browser (demo)"} />
      <div className="flex flex-col gap-2">
        <Button variant="secondary" className="justify-start" onClick={exportJson}>
          <Download className="h-4 w-4" /> Export everything (JSON)
        </Button>
        {!cloud && f.backend.reset && (
          <Button variant="secondary" className="justify-start" onClick={() => f.backend.reset?.()}>
            <RotateCcw className="h-4 w-4" /> Reset demo data
          </Button>
        )}
        {cloud && (
          <Button variant="ghost" className="justify-start text-bad hover:text-bad" onClick={() => setConfirm(true)}>
            <Trash2 className="h-4 w-4" /> Delete my account
          </Button>
        )}
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Delete your FinBud account?">
        <p className="text-sm text-ink-2">This permanently deletes your login and every record you&apos;ve added. Export your data first if you want a copy. Type <b>DELETE</b> to confirm.</p>
        <input className={inputCls + " mt-3"} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Type DELETE to confirm" />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={typed !== "DELETE"}
            onClick={async () => {
              const all = [
                ...f.accounts.map((x) => ["accounts", x.id]),
                ...f.incomes.map((x) => ["incomes", x.id]),
                ...f.expenses.map((x) => ["expenses", x.id]),
                ...f.benefits.map((x) => ["benefits", x.id]),
                ...f.transactions.map((x) => ["transactions", x.id]),
                ...f.goals.map((x) => ["goals", x.id]),
                ...f.reminders.map((x) => ["reminders", x.id]),
                ...f.snapshots.map((x) => ["snapshots", x.id]),
                ...f.sessions.map((x) => ["sessions", x.id]),
                ...(f.profile ? [["profiles", f.profile.id]] : []),
              ] as [Parameters<typeof f.remove>[0], string][];
              for (let i = 0; i < all.length; i += 20) await Promise.all(all.slice(i, i + 20).map(([c, id]) => f.remove(c, id).catch(() => {})));
              await deleteUser();
              router.push("/");
            }}
          >
            Delete forever
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

function SessionsCard() {
  const { sessions } = useFinance();
  return (
    <Card>
      <CardHeader title="Recent sign-ins" subtitle="If you don't recognize one, change your password and turn on two-factor" />
      <ul className="flex flex-col divide-y divide-line">
        {sessions.slice(0, 10).map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
            <span className="flex items-center gap-2">
              <MonitorSmartphone className="h-4 w-4 text-ink-3" /> {s.device ?? "Unknown device"}
            </span>
            <span className="text-ink-3">
              {new Date(s.signedInAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              {s.timezone ? ` · ${s.timezone}` : ""}
            </span>
          </li>
        ))}
        {sessions.length === 0 && <li className="py-2 text-sm text-ink-2">No sign-ins recorded yet.</li>}
      </ul>
    </Card>
  );
}
