import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInDemo } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});
const signupSchema = loginSchema.extend({
  name: z.string().trim().min(2, "Enter your full name").max(100),
  organization: z.string().trim().min(2, "Enter your organization").max(120),
});

export function AuthForm({ mode, redirectTo }: { mode: "login" | "signup"; redirectTo?: string | undefined }) {
  const navigate = useNavigate();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const parsed = (mode === "login" ? loginSchema : signupSchema).safeParse(data);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setBusy(true);
    await new Promise((r) => setTimeout(r, 400));
    signInDemo({
      name: data["name"] || (data["email"] ?? "").split("@")[0] || "Operator",
      email: data["email"] ?? "",
      role: "Security operator (demo)",
    });
    if (redirectTo && redirectTo.startsWith("/app")) navigate({ to: redirectTo });
    else navigate({ to: "/app/dashboard" });
  };

  const field = (name: string, label: string, type = "text", auto?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        autoComplete={auto}
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${name}-err` : undefined}
      />
      {errors[name] && <p id={`${name}-err`} className="text-xs text-destructive">{errors[name]}</p>}
    </div>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10" style={{ backgroundImage: "var(--gradient-hero)" }}>
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 inline-block"><Logo /></Link>
        <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-foreground">{mode === "login" ? "Sign in to the console" : "Create an operator account"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "login" ? "Authorized personnel only." : "Request access to monitor your industrial network."}
          </p>
          <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
            {mode === "signup" && field("name", "Full name", "text", "name")}
            {mode === "signup" && field("organization", "Organization", "text", "organization")}
            {field("email", "Work email", "email", "email")}
            {field("password", "Password", "password", mode === "login" ? "current-password" : "new-password")}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>
          <p className="mt-4 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            Demo build: any valid email and 8+ character password opens a local demo session. Connect the backend for real authentication.
          </p>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>No account? <Link to="/signup" className="text-primary hover:underline">Get started</Link></>
            ) : (
              <>Already registered? <Link to="/login" className="text-primary hover:underline">Sign in</Link></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
