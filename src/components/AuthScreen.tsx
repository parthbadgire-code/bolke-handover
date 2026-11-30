"use client";

import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Chrome, Eye, EyeOff, Github, Mic } from "lucide-react";
import { apiFetch, apiUrl, setStoredAuthToken } from "@/lib/api-client";
import { DEPARTMENTS } from "@/lib/presets-and-i18n";

export interface AuthUser {
  id: string;
  firstName?: string;
  lastName?: string;
  name: string;
  email: string;
  role?: string;
  department?: string;
}

interface BolkeAuthProps {
  initialMode?: "signup" | "login";
  onAuthenticated?: (user: AuthUser) => void;
}

const SHIFT_ROLES = [
  "Shift Supervisor",
  "ICU Charge Nurse",
  "Maintenance Engineer",
  "Warehouse Dock Lead",
  "Hotel Duty Manager",
];

const heroContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.2,
    },
  },
};

const heroChildVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5 },
  },
};

export default function BolkeAuthScreen({
  initialMode = "signup",
  onAuthenticated,
}: BolkeAuthProps) {
  const [mode, setMode] = useState<"signup" | "login">(initialMode);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [role, setRole] = useState(SHIFT_ROLES[0]);
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [oauthProviders, setOauthProviders] = useState<{
    google: boolean;
    github: boolean;
  }>({ google: false, github: false });

  useEffect(() => {
    let active = true;
    apiFetch("/api/auth/providers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) {
          setOauthProviders({
            google: Boolean(data.google),
            github: Boolean(data.github),
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === "signup" && (!firstName.trim() || !lastName.trim())) {
      setErrorMsg("First name and last name are required.");
      return;
    }
    if (!email.trim()) {
      setErrorMsg("Work email is required.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password requires at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "signup" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "signup"
          ? { firstName, lastName, role, department, email, password }
          : { email, password };

      const res = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed");
      }
      if (data.token) {
        setStoredAuthToken(data.token);
      }
      if (data.user && onAuthenticated) {
        onAuthenticated(data.user);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to authenticate"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialAuth = (provider: "google" | "github") => {
    setErrorMsg(null);
    const redirectOrigin =
      typeof window !== "undefined" ? window.location.origin : "";
    window.location.href = apiUrl(
      `/api/auth/oauth?provider=${provider}&redirect_origin=${encodeURIComponent(redirectOrigin)}`
    );
  };

  const stepOneActive =
    mode === "signup" && (!firstName.trim() || !email.trim());
  const stepTwoActive =
    mode === "signup" && Boolean(firstName.trim() && email.trim());
  const stepThreeActive = mode === "login";

  return (
    <main className="flex min-h-screen w-full bg-black text-white font-sans antialiased selection:bg-white/30 p-2 transition-all duration-500 lg:h-screen lg:overflow-hidden lg:p-4">
      {/* Left Column: Bolke Handover Hero & Background Video */}
      <section className="hidden lg:flex w-[52%] relative flex-col items-center justify-end pb-28 px-12 rounded-3xl overflow-hidden shadow-2xl h-full">
        <video
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
        >
          <source
            src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260506_081238_406ed0e3-5d83-436e-a512-0bbff7ec5b95.mp4"
            type="video/mp4"
          />
        </video>

        <motion.div
          variants={heroContainerVariants}
          initial="hidden"
          animate="visible"
          className="relative z-10 w-full max-w-xs space-y-8 text-center"
        >
          {/* Brand / Logo */}
          <motion.div
            variants={heroChildVariants}
            className="flex items-center justify-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black">
              <Mic className="h-4 w-4" />
            </span>
            <span className="text-xl font-semibold tracking-tight">
              Bolke Handover
            </span>
            <span className="rounded-full border border-white/25 bg-black/40 px-2 py-0.5 text-[11px] font-medium text-white/80">
              बोलके
            </span>
          </motion.div>

          {/* Heading Block */}
          <motion.div variants={heroChildVariants} className="space-y-2">
            <h1 className="text-4xl font-medium tracking-tight whitespace-nowrap">
              {mode === "signup" ? "Shift Continuity" : "Welcome On Shift"}
            </h1>
            <p className="text-white/75 text-sm leading-relaxed px-2">
              Activate your voice-first shift desk in 3 quick phases.
            </p>
          </motion.div>

          {/* Steps */}
          <motion.div variants={heroChildVariants} className="space-y-3 text-left">
            <StepItem
              number={1}
              text="Verify supervisor identity"
              active={stepOneActive}
            />
            <StepItem
              number={2}
              text="Assign facility & shift role"
              active={stepTwoActive}
            />
            <StepItem
              number={3}
              text="Speak & sign off shift logs"
              active={stepThreeActive}
            />
          </motion.div>
        </motion.div>
      </section>

      {/* Right Column: Bolke Handover Profile & Login Form */}
      <section className="flex-1 flex flex-col items-center justify-center py-10 lg:py-6 px-4 sm:px-12 lg:px-14 xl:px-20 overflow-y-auto lg:overflow-hidden">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="w-full max-w-xl space-y-6 sm:space-y-8 lg:space-y-5"
        >
          {/* Mobile Brand Header */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black">
              <Mic className="h-4 w-4" />
            </span>
            <span className="text-lg font-semibold tracking-tight">
              Bolke Handover
            </span>
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-white/60">
              Voice-First Shift Desk
            </span>
          </div>

          {/* Header */}
          <div className="space-y-1.5">
            <h2 className="text-3xl font-medium tracking-tight">
              {mode === "signup"
                ? "Register Shift Profile"
                : "Sign In to Shift Desk"}
            </h2>
            <p className="text-white/40 text-sm">
              {mode === "signup"
                ? "Set up your frontline identity for voice handovers & safety sign-offs."
                : "Log in to record outgoing voice updates or acknowledge incoming alerts."}
            </p>
          </div>

          {/* Social Buttons (Only shown when real OAuth client credentials are configured) */}
          {(oauthProviders.google || oauthProviders.github) && (
            <>
              <div className="grid grid-cols-2 gap-4">
                {oauthProviders.google && (
                  <SocialButton
                    icon={<Chrome className="h-4 w-4" />}
                    label="Google"
                    disabled={submitting}
                    onClick={() => handleSocialAuth("google")}
                  />
                )}
                {oauthProviders.github && (
                  <SocialButton
                    icon={<Github className="h-4 w-4" />}
                    label="Github"
                    disabled={submitting}
                    onClick={() => handleSocialAuth("github")}
                  />
                )}
              </div>

              {/* Divider */}
              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-white/10" />
                <span className="absolute bg-black px-4 text-xs font-medium text-white/40 uppercase tracking-widest">
                  Or
                </span>
              </div>
            </>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <InputGroup
                    label="First Name"
                    placeholder="Rajesh"
                    type="text"
                    value={firstName}
                    onChange={setFirstName}
                    required
                  />
                  <InputGroup
                    label="Last Name"
                    placeholder="Verma"
                    type="text"
                    value={lastName}
                    onChange={setLastName}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-white">
                      Shift Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full bg-brand-gray border-none rounded-xl h-11 px-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/20"
                    >
                      {SHIFT_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-white">
                      Primary Facility
                    </label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full bg-brand-gray border-none rounded-xl h-11 px-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/20"
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <InputGroup
              label="Work Email"
              placeholder="supervisor@plant-a.in"
              type="email"
              value={email}
              onChange={setEmail}
              required
            />

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-white">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full bg-brand-gray border-none rounded-xl h-11 px-4 pr-11 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-white/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="text-xs text-white/40">
                Requires at least 8 characters.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-300">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-14 bg-white text-black font-semibold rounded-xl hover:bg-white/90 active:scale-[0.98] mt-3 transition disabled:opacity-50"
            >
              {submitting
                ? mode === "signup"
                  ? "Activating Shift Profile..."
                  : "Entering Shift Desk..."
                : mode === "signup"
                  ? "Activate Shift Profile"
                  : "Enter Shift Desk"}
            </button>
          </form>

          {/* Footer Link */}
          <p className="text-center text-sm text-white/40">
            {mode === "signup" ? (
              <>
                Already on the roster?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode("login");
                  }}
                  className="text-white font-medium hover:underline"
                >
                  Log in
                </button>
              </>
            ) : (
              <>
                New shift lead or nurse?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode("signup");
                  }}
                  className="text-white font-medium hover:underline"
                >
                  Register profile
                </button>
              </>
            )}
          </p>
        </motion.div>
      </section>
    </main>
  );
}

function StepItem({
  number,
  text,
  active = false,
}: {
  number: number;
  text: string;
  active?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl px-4 py-3 transition ${
        active
          ? "bg-white text-black border border-white"
          : "bg-brand-gray text-white border-none"
      }`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
          active ? "bg-black text-white" : "bg-white/10 text-white/40"
        }`}
      >
        {number}
      </span>
      <span className="text-sm font-medium">{text}</span>
    </div>
  );
}

function SocialButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-12 w-full items-center justify-center gap-2.5 bg-black border border-white/10 rounded-xl text-sm font-medium text-white hover:bg-white/5 transition disabled:opacity-50"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function InputGroup({
  label,
  placeholder,
  type,
  value,
  onChange,
  required,
}: {
  label: string;
  placeholder: string;
  type: string;
  value?: string;
  onChange?: (val: string) => void;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-white">{label}</label>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        required={required}
        className="w-full bg-brand-gray border-none rounded-xl h-11 px-4 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-white/20"
      />
    </div>
  );
}
