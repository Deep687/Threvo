"use client"
import Link from "next/link";
import { Suspense, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import { setUser } from "@/lib/features/userSlice";
import { useAppDispatch } from "@/lib/hooks";
import { safeNext } from "@/lib/safeNext";
import { broadcastLogin } from "@/lib/authChannel";
import AuthCard from "@/components/AuthCard";
import TextField from "@/components/ui/TextField";
import Alert from "@/components/ui/Alert";
import { Button, linkClass } from "@/components/ui/Button";

type LoginFields = {
  email: string;
  password: string;
};

type LoginSuccessResponse = {
  data: {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
    avatar: string;
    bio: string;
    role: string;
    can_create_workspaces: boolean;
    created_at: string;
  };
  message: string;
};

/**
 * `?next=` exists for the invite flow: an invitee arrives logged out and must come back to that
 * exact link. It goes through `safeNext`, since an unchecked redirect target is an open redirect.
 */
function LoginForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  // Set by signup, which hands over here instead of pausing on its own success message.
  const justSignedUp = searchParams.get("created") === "1";

  const fromInvite = next.startsWith("/workspace/invitations/");
  const [errors, setErrors] = useState<Partial<Record<keyof LoginFields, string[]>>>({});
  const [loginError, setLoginError] = useState("");
  const [mfa, setMfa] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  // Keeps the button busy while the next page loads, so a second click can't resubmit.
  const [redirecting, setRedirecting] = useState(false);

  const [form, setForm] = useState<LoginFields>({
    email: "",
    password: "",
  });

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading || redirecting) return;
    if (mfa && !/^[0-9]{6}$/.test(code)) {
      setLoginError("Enter the six digits from your authenticator app.");
      return;
    }
    setLoading(true);
    setErrors({});
    setLoginError("");

    try {
      const response = await axios.post<LoginSuccessResponse>("/api/auth/login", mfa ? { ...form, otp: code } : form);
      if (response.status === 202) {
        setMfa(true);
        return;
      }
      dispatch(setUser(response.data.data));
      broadcastLogin(response.data.data.id);
      setRedirecting(true);
      if (response.data.data.role === "super_admin") {
        window.location.replace("/admin");
      } else {
        router.replace(next);
      }
    } catch (error) {
      const response = axios.isAxiosError(error) ? error.response : undefined;
      if (response?.status === 422 && response.data?.errors) {
        setErrors(response.data.errors);
      } else if (response?.status === 401) {
        setCode("");
        setLoginError(mfa ? "We couldn’t verify this login. Try a fresh authenticator code." : "Check your email address and password and try again.");
      } else {
        setLoginError(response?.status === 429
          ? "Too many attempts. Wait a minute, then try again."
          : "We couldn’t log you in. Check your connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard title={mfa ? "Verify your login" : "Log in to Threvo"}>
      {!mfa && justSignedUp && <Alert tone="success">Account created. Log in to continue — we&apos;ve emailed you a verification link.</Alert>}
      {loginError && <Alert tone="error">{loginError}</Alert>}

      <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
        {mfa ? (
          <TextField name="otp" label="Authenticator code" autoComplete="one-time-code" value={code}
            hint="Open your authenticator app and enter the current six-digit code."
            onChange={e => { setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6)); setLoginError(""); }}
            autoFocus required maxLength={6} />
        ) : <>
        <TextField
          name="email"
          type="email"
          label="Email address"
          value={form.email}
          onChange={handleChange}
          error={errors.email?.[0]}
          autoComplete="username"
          required
          autoFocus
        />

        <TextField
          name="password"
          type="password"
          label="Password"
          value={form.password}
          onChange={handleChange}
          error={errors.password?.[0]}
          autoComplete="current-password"
          required
        />

        </>}
        <Button type="submit" fullWidth loading={loading || redirecting}>
          {loading ? "Checking…" : mfa ? "Verify and log in" : "Log in"}
        </Button>
      </form>

      <hr className="border-hairline" />

      {mfa ? <Button variant="ghost" disabled={loading || redirecting} onClick={() => {
        setMfa(false); setCode(""); setLoginError(""); setForm({ ...form, password: "" });
      }}>Use a different account</Button> : <p className="text-center text-sm text-muted">
        {fromInvite ? "New here?" : "Setting up a company?"}{" "}
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className={linkClass}>
          {fromInvite ? "Create an account" : "Create a workspace"}
        </Link>
      </p>}
    </AuthCard>
  );
}

export default function Login() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
