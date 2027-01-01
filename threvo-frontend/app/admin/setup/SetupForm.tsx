"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import AuthCard from "@/components/AuthCard";
import Alert from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";

type Stage = "checking" | "details" | "pair" | "done" | "closed" | "offline";
type Session = { email: string | null; expires_at: string };
const empty = { name: "", email: "", password: "", password_confirmation: "" };
type Errors = Partial<Record<keyof typeof empty | "otp", string[]>>;

async function send(action: string, payload: object = {}) {
    return fetch("/api/admin/setup", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
    });
}

export default function SetupForm() {
    const [stage, setStage] = useState<Stage>("checking");
    const [session, setSession] = useState<Session | null>(null);
    const [fields, setFields] = useState(empty);
    const [errors, setErrors] = useState<Errors>({});
    const [error, setError] = useState("");
    const [secret, setSecret] = useState("");
    const [otp, setOtp] = useState("");
    const [busy, setBusy] = useState(false);
    const started = useRef(false);
    const invitation = useRef("");

    function finish(result: "closed" | "done") {
        setSession(null);
        setFields(empty);
        setSecret("");
        setOtp("");
        setErrors({});
        setError("");
        setStage(result);
    }

    async function initialize() {
        try {
            const response = invitation.current
                ? await send("activate", { invitation: invitation.current })
                : await send("resume");
            if (response.status === 410) {
                invitation.current = "";
                return finish("closed");
            }
            if (!response.ok) throw new Error();
            invitation.current = "";
            const data: Session = await response.json();
            setSession(data);
            setFields({ ...empty, email: data.email ?? "" });
            setStage("details");
        } catch {
            setStage("offline");
        }
    }

    const start = useEffectEvent(initialize);
    useEffect(() => {
        // Consume the fragment once, including under React Strict Mode.
        if (started.current) return;
        started.current = true;
        invitation.current = location.hash.slice(1);
        history.replaceState(history.state, "", location.pathname);
        void start();
    }, []);

    useEffect(() => {
        if (!session) return;
        const expires = Date.parse(session.expires_at);
        const timeout = window.setTimeout(() => finish("closed"), Math.max(0, expires - Date.now()));
        const restore = (event: PageTransitionEvent) => {
            if (event.persisted) window.location.reload();
        };
        window.addEventListener("pageshow", restore);
        return () => {
            window.clearTimeout(timeout);
            window.removeEventListener("pageshow", restore);
        };
    }, [session]);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy || !session) return;
        const pairing = stage === "pair";
        setError("");
        setErrors({});
        if (!pairing && fields.password !== fields.password_confirmation) {
            setErrors({ password_confirmation: ["The passwords don’t match."] });
            return;
        }
        if (pairing && otp.length !== 6) {
            setErrors({ otp: ["Enter all six digits."] });
            return;
        }
        setBusy(true);
        try {
            const response = await send(pairing ? "complete" : "pair", pairing ? { ...fields, otp } : fields);
            if (response.status === 410 || response.status === 403) return finish("closed");
            if (response.status === 429) return setError("Too many attempts. Wait a minute and try again.");
            if (response.status === 422) {
                const { errors } = await response.json();
                setErrors(errors);
                setOtp("");
                if (!errors.otp) {
                    setStage("details");
                    setSecret("");
                }
                return;
            }
            if (!response.ok) throw new Error();
            if (pairing) return finish("done");
            const data = await response.json();
            if (Date.now() >= Date.parse(session.expires_at)) return finish("closed");
            setSecret(data.secret);
            setStage("pair");
        } catch {
            setError("We couldn’t confirm that step. Check your connection and try again.");
        } finally {
            setBusy(false);
        }
    }

    if (stage === "checking")
        return (
            <p role="status" className="m-auto text-sm text-muted">
                Checking your setup link…
            </p>
        );
    if (stage === "offline")
        return (
            <AuthCard
                title="Setup unavailable"
                description="Check your connection and try again in a minute."
            >
                <Button
                    onClick={() => {
                        setStage("checking");
                        void initialize();
                    }}
                >
                    Try again
                </Button>
            </AuthCard>
        );
    if (stage === "closed")
        return (
            <AuthCard
                title="Setup locked"
                description="First-time setup requires an unused private link. If you already created your account, log in to continue."
            >
                <ButtonLink href="/login">Go to login</ButtonLink>
            </AuthCard>
        );
    if (stage === "done")
        return (
            <AuthCard
                eyebrow="Setup complete"
                title="Your admin account is ready"
                description="Wait for your authenticator to show a new code, then log in with your email and password."
            >
                <ButtonLink href="/login">Log in to Threvo</ButtonLink>
            </AuthCard>
        );

    const pairing = stage === "pair";
    const label = encodeURIComponent(fields.email.trim().toLowerCase());
    const uri = `otpauth://totp/Threvo:${label}?secret=${secret}&issuer=Threvo&algorithm=SHA1&digits=6&period=30`;
    const field = (name: keyof typeof empty) => ({
        name,
        value: fields[name],
        required: true,
        readOnly: busy || (name === "email" && !!session?.email),
        error: errors[name]?.[0],
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            setFields({ ...fields, [name]: event.target.value });
            setErrors({ ...errors, [name]: undefined });
        },
    });

    return (
        <AuthCard
            eyebrow={pairing ? "Step 2 of 2 · Security" : "Step 1 of 2 · Account"}
            title={pairing ? "Connect your authenticator" : "Set up your super admin"}
            description={
                pairing
                    ? "Scan this QR code with your authenticator app. Keep the setup key private."
                    : "This account controls access across all workspaces. Use a dedicated email address you control."
            }
        >
            <form method="post" onSubmit={submit} className="flex flex-col gap-4">
                {error && <Alert tone="error">{error}</Alert>}
                {pairing ? (
                    <>
                        <div className="flex justify-center">
                            <QRCodeSVG
                                value={uri}
                                size={196}
                                level="M"
                                marginSize={4}
                                title="Threvo authenticator QR code"
                                className="rounded-lg bg-white"
                            />
                        </div>
                        <details className="text-center text-sm">
                            <summary className="cursor-pointer font-medium text-brand-ink">
                                Can’t scan? Enter the key manually
                            </summary>
                            <p className="mt-2 text-xs text-muted">
                                Choose a time-based key with six digits and a 30-second interval.
                            </p>
                            <code className="mt-2 block select-all rounded-control bg-surface-muted p-3 break-all">
                                {secret}
                            </code>
                        </details>
                        <TextField
                            name="otp"
                            label="Authenticator code"
                            autoComplete="one-time-code"
                            required
                            autoFocus
                            maxLength={6}
                            value={otp}
                            readOnly={busy}
                            error={errors.otp?.[0]}
                            onChange={(event) => {
                                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6));
                                setErrors({});
                            }}
                        />
                    </>
                ) : (
                    <>
                        <TextField
                            {...field("name")}
                            label="Full name"
                            autoComplete="name"
                            maxLength={120}
                            autoFocus
                        />
                        <TextField
                            {...field("email")}
                            label="Email address"
                            type="email"
                            autoComplete="username"
                            maxLength={254}
                        />
                        <TextField
                            {...field("password")}
                            label="Password"
                            type="password"
                            autoComplete="new-password"
                            hint="Use at least 16 characters and no more than 72 bytes."
                        />
                        <TextField
                            {...field("password_confirmation")}
                            label="Confirm password"
                            type="password"
                            autoComplete="new-password"
                        />
                    </>
                )}
                <Button fullWidth size="lg" type="submit" loading={busy}>
                    {pairing ? "Create super admin" : "Continue to authenticator"}
                </Button>
                {pairing && (
                    <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() => {
                            setOtp("");
                            setSecret("");
                            setErrors({});
                            setError("");
                            setStage("details");
                        }}
                    >
                        Edit account details
                    </Button>
                )}
            </form>
            {session && (
                <p className="text-center text-xs text-muted">
                    Private setup ends at{" "}
                    {new Date(session.expires_at).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                    })}
                </p>
            )}
        </AuthCard>
    );
}
