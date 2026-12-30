"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  extractBackupCodesFromText,
  parseUploadedBackupFile,
} from "@/lib/auth/backup-codes-file";

interface TerminalLoginFormProps {
  databaseConfigured: boolean;
  googleSsoAvailable?: boolean;
  googleOneTapClientId?: string;
  githubSsoAvailable?: boolean;
  initialSsoError?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            use_fedcm_for_prompt?: boolean;
            itp_support?: boolean;
          }) => void;
          prompt: () => void;
          cancel: () => void;
        };
      };
    };
    grecaptcha?: {
      ready: (cb: () => void) => void;
      render: (
        container: HTMLElement,
        params: {
          sitekey: string;
          theme?: "dark" | "light";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => number;
      reset: (widgetId?: number) => void;
      enterprise?: {
        ready: (cb: () => void) => void;
        execute: (
          siteKey: string,
          options: { action: string }
        ) => Promise<string>;
      };
    };
  }
}

type TerminalStep =
  | "username"
  | "password"
  | "captcha"
  | "2fa"
  | "verifying"
  | "success";

interface LogLine {
  id: number;
  tag: string;
  tagClass: string;
  text: string;
}

const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

const TUX_ASCII_LINES = [
  "    .---.",
  "   |o_o |",
  "   |:_/ |",
  "  //   \\ \\",
  " (|     | )",
  "/'\\_   _/'\\",
  "\\___)=(___/",
  " JawaDev admin",
];

function TypewriterText({
  text,
  speedMs = 14,
}: {
  text: string;
  speedMs?: number;
}) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(0);
    const interval = setInterval(() => {
      setCount((prev) => {
        if (prev >= text.length) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);

    return () => clearInterval(interval);
  }, [text, speedMs]);

  return <>{text.slice(0, count)}</>;
}

function sliceSegment(
  fullText: string,
  startOffset: number,
  cursor: number
): { visible: string; started: boolean; done: boolean } {
  const local = Math.max(0, Math.min(fullText.length, cursor - startOffset));
  return {
    visible: fullText.slice(0, local),
    started: cursor > startOffset,
    done: cursor >= startOffset + fullText.length,
  };
}

function renderKeyValueTyped(
  keyText: string,
  valText: string,
  startOffset: number,
  cursor: number
) {
  const combined = `${keyText} ${valText}`;
  const seg = sliceSegment(combined, startOffset, cursor);
  const keyLen = keyText.length;
  const visibleKey = seg.visible.slice(0, keyLen);
  const visibleRest = seg.visible.slice(keyLen);
  return {
    visibleKey,
    visibleRest,
    started: seg.started,
    done: seg.done,
    isTyping: seg.started && !seg.done,
  };
}

function formatLiveDate(date: Date): string {
  const days = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
  ];
  const dayName = days[date.getDay()];
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${dayName}, ${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
}

function buildProgressBar(percent: number): string {
  const total = 14;
  const filled = Math.round(
    (Math.min(100, Math.max(0, percent)) / 100) * total
  );
  return `[${"█".repeat(filled)}${"░".repeat(total - filled)}] ${percent}%`;
}

export function TerminalLoginForm({
  databaseConfigured,
  googleSsoAvailable = false,
  googleOneTapClientId,
  githubSsoAvailable = false,
  initialSsoError,
}: TerminalLoginFormProps) {
  const router = useRouter();
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const captchaRef = useRef<HTMLInputElement>(null);
  const totpRef = useRef<HTMLInputElement>(null);
  const recaptchaBoxRef = useRef<HTMLDivElement>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);

  const [step, setStep] = useState<TerminalStep>("username");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Manual Captcha, Google Cloud Fraud Defense (Enterprise), reCAPTCHA v2 & 2FA TOTP State
  const [captchaMode, setCaptchaMode] = useState<
    "manual" | "google" | "enterprise"
  >("manual");
  const [recaptchaSiteKey, setRecaptchaSiteKey] = useState("");
  const [recaptchaToken, setRecaptchaToken] = useState("");
  const [captchaQuestion, setCaptchaQuestion] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [failed2faCount, setFailed2faCount] = useState(0);
  const [showForgotOtpModal, setShowForgotOtpModal] = useState(false);
  const [pastedBackupText, setPastedBackupText] = useState("");
  const [forgotOtpError, setForgotOtpError] = useState<string | null>(null);
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);

  const [hostLabel, setHostLabel] = useState("localhost:3000");
  const [dateLabel, setDateLabel] = useState("");
  const [bootDateSnapshot, setBootDateSnapshot] = useState("Memuat waktu...");
  const [bootChars, setBootChars] = useState(0);
  const [loggedInUser, setLoggedInUser] = useState<string | null>(null);
  const [spinnerIdx, setSpinnerIdx] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const oneTapInitializedRef = useRef(false);

  // Google One Tap (GIS): otomatis tampil saat Google OAuth aktif di Pengaturan Situs
  useEffect(() => {
    if (
      !databaseConfigured ||
      !googleSsoAvailable ||
      !googleOneTapClientId ||
      oneTapInitializedRef.current
    ) {
      return;
    }

    let cancelled = false;

    async function handleOneTapCredential(response: { credential?: string }) {
      const credential = response.credential?.trim();
      if (!credential) return;

      setStep("verifying");
      setProgressPct(25);
      setLogs([
        {
          id: Date.now(),
          tag: "SSO",
          tagClass: "text-[#93C5FD]",
          text: "Memverifikasi token Google One Tap dengan server...",
        },
      ]);

      try {
        const res = await fetch("/api/admin/auth/oauth/google/one-tap", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credential }),
        });
        let data: {
          ok?: boolean;
          error?: string;
          user?: { username: string };
        } = {};
        try {
          data = (await res.json()) as typeof data;
        } catch {
          data = { error: `Respons tidak valid (HTTP ${res.status}).` };
        }

        if (!res.ok || !data.ok) {
          setStep("username");
          setLogs([
            {
              id: Date.now(),
              tag: "ERR",
              tagClass: "text-[#FCA5A5]",
              text:
                data.error ??
                "Login Google One Tap ditolak. Pastikan email Google sudah ditautkan di Profil Admin.",
            },
          ]);
          return;
        }

        const uname = data.user?.username ?? "admin";
        setLoggedInUser(uname);
        setProgressPct(100);
        setStep("success");
        setLogs([
          {
            id: Date.now(),
            tag: "OK",
            tagClass: "text-[#6EE7B7]",
            text: `Login Google One Tap berhasil (@${uname}). Mengalihkan ke CMS...`,
          },
        ]);
        router.push("/admin");
        router.refresh();
      } catch {
        setStep("username");
        setLogs([
          {
            id: Date.now(),
            tag: "ERR",
            tagClass: "text-[#FCA5A5]",
            text: "Gagal terhubung ke server saat memverifikasi Google One Tap.",
          },
        ]);
      }
    }

    function initOneTap() {
      if (cancelled || oneTapInitializedRef.current) return;
      const gsi = window.google?.accounts?.id;
      if (!gsi || !googleOneTapClientId) return;
      oneTapInitializedRef.current = true;
      try {
        gsi.initialize({
          client_id: googleOneTapClientId,
          callback: (resp) => {
            void handleOneTapCredential(resp);
          },
          auto_select: false,
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
          itp_support: true,
        });
        gsi.prompt();
      } catch {
        // Abaikan jika browser memblokir prompt One Tap
      }
    }

    if (window.google?.accounts?.id) {
      initOneTap();
    } else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://accounts.google.com/gsi/client"]'
      );
      if (existing) {
        existing.addEventListener("load", initOneTap, { once: true });
      } else {
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.onload = initOneTap;
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      try {
        window.google?.accounts?.id?.cancel();
      } catch {
        // ignore
      }
    };
  }, [databaseConfigured, googleSsoAvailable, googleOneTapClientId, router]);
  const [logs, setLogs] = useState<LogLine[]>(() =>
    initialSsoError
      ? [
          {
            id: 1,
            tag: "SEC",
            tagClass: "text-[#FFB4AB]",
            text: initialSsoError,
          },
          {
            id: 2,
            tag: "SYS",
            tagClass: "text-[#B3C5FF]",
            text: "Masukkan username lalu tekan ENTER, atau pilih opsi SSO di bawah.",
          },
        ]
      : [
          {
            id: 1,
            tag: "SYS",
            tagClass: "text-[#B3C5FF]",
            text: "Masukkan username lalu tekan ENTER.",
          },
        ]
  );

  const bootPlan = useMemo(() => {
    const items: Array<{ key: string; len: number }> = [
      { key: "welcome", len: "Selamat datang admin, silahkan login.".length },
      { key: "divider", len: "----------------------".length },
      { key: "app", len: "Application: JawaDev Landing Page".length },
      { key: "version", len: "Version: v1.0.0".length },
      { key: "address", len: `Address: ${hostLabel}`.length },
      { key: "role", len: "Role: Administrator".length },
      { key: "date", len: `Date: ${bootDateSnapshot}`.length },
    ];
    if (!databaseConfigured) {
      items.push({
        key: "warn",
        len: "[WARN] DATABASE_URL belum diatur di .env".length,
      });
    }
    items.push({
      key: "intro",
      len: "Jika kamu adalah administrator admin@jawadev, lakukan login! (tekan enter untuk memvalidasi)"
        .length,
    });
    items.push({ key: "userLabel", len: "username:".length });

    let offset = 0;
    const offsets: Record<string, number> = {};
    for (const item of items) {
      offsets[item.key] = offset;
      offset += item.len;
    }
    return { offsets, total: offset };
  }, [hostLabel, bootDateSnapshot, databaseConfigured]);

  const bootDone = bootChars >= bootPlan.total;

  useEffect(() => {
    const nowFormatted = formatLiveDate(new Date());
    setHostLabel(window.location.host);
    setDateLabel(nowFormatted);
    setBootDateSnapshot(nowFormatted);
    const timer = setInterval(() => {
      setDateLabel(formatLiveDate(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setBootChars((prev) => {
        if (prev >= bootPlan.total) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 11);
    return () => clearInterval(interval);
  }, [bootPlan.total]);

  useEffect(() => {
    if (!bootDone) return;
    if (step === "username") {
      setTimeout(() => usernameRef.current?.focus(), 10);
    } else if (step === "password") {
      setTimeout(() => passwordRef.current?.focus(), 10);
    } else if (step === "captcha") {
      setTimeout(() => captchaRef.current?.focus(), 10);
    } else if (step === "2fa") {
      setTimeout(() => totpRef.current?.focus(), 10);
    }
  }, [step, bootDone]);

  useEffect(() => {
    if (step !== "verifying") return;
    setSpinnerIdx(0);
    setProgressPct(18);

    const spinTimer = setInterval(() => {
      setSpinnerIdx((prev) => (prev + 1) % SPINNER_FRAMES.length);
    }, 85);

    const progTimer = setInterval(() => {
      setProgressPct((prev) => (prev < 92 ? prev + 12 : prev));
    }, 140);

    return () => {
      clearInterval(spinTimer);
      clearInterval(progTimer);
    };
  }, [step]);

  // Render widget Google reCAPTCHA v2 saat mode === "google" dan step === "captcha"
  useEffect(() => {
    if (step !== "captcha" || captchaMode !== "google" || !recaptchaSiteKey) {
      return;
    }

    let cancelled = false;
    function mountWidget() {
      if (cancelled || !recaptchaBoxRef.current || !window.grecaptcha) return;
      window.grecaptcha.ready(() => {
        if (cancelled || !recaptchaBoxRef.current || !window.grecaptcha) return;
        recaptchaBoxRef.current.innerHTML = "";
        recaptchaWidgetIdRef.current = window.grecaptcha.render(
          recaptchaBoxRef.current,
          {
            sitekey: recaptchaSiteKey,
            theme: "dark",
            callback: (token: string) => {
              setRecaptchaToken(token);
              setLogs([
                {
                  id: Date.now(),
                  tag: "OK",
                  tagClass: "text-[#CCFBF1]",
                  text: "Google reCAPTCHA terverifikasi. Tekan ENTER atau klik [lanjut ↵] untuk masuk.",
                },
              ]);
            },
            "expired-callback": () => {
              setRecaptchaToken("");
            },
            "error-callback": () => {
              setRecaptchaToken("");
            },
          }
        );
      });
    }

    if (window.grecaptcha) {
      mountWidget();
    } else {
      const existing = document.getElementById("google-recaptcha-script");
      if (existing) {
        existing.addEventListener("load", mountWidget, { once: true });
      } else {
        const script = document.createElement("script");
        script.id = "google-recaptcha-script";
        script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.addEventListener("load", mountWidget, { once: true });
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [step, captchaMode, recaptchaSiteKey]);

  function resetPrompt(customLogs?: LogLine[]) {
    setIdentifier("");
    setPassword("");
    setShowPassword(false);
    setCaptchaMode("manual");
    setRecaptchaSiteKey("");
    setRecaptchaToken("");
    recaptchaWidgetIdRef.current = null;
    setCaptchaQuestion("");
    setCaptchaToken("");
    setCaptchaAnswer("");
    setTotpCode("");
    setFailed2faCount(0);
    setShowForgotOtpModal(false);
    setPastedBackupText("");
    setForgotOtpError(null);
    setLoggedInUser(null);
    setProgressPct(0);
    setStep("username");
    setLogs(
      customLogs ?? [
        {
          id: Date.now(),
          tag: "SYS",
          tagClass: "text-[#B3C5FF]",
          text: "Terminal dibersihkan (^C). Masukkan username lalu tekan ENTER.",
        },
      ]
    );
  }

  function handleContainerKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!bootDone && (e.key === "Escape" || e.key === "Enter")) {
      e.preventDefault();
      setBootChars(bootPlan.total);
      return;
    }
    if (e.ctrlKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      if (step !== "verifying" && step !== "success") {
        resetPrompt();
      }
    }
  }

  function confirmUsername() {
    const trimmed = identifier.trim();
    if (!trimmed) {
      setLogs([
        {
          id: Date.now(),
          tag: "ERR",
          tagClass: "text-[#FEF3C7]",
          text: "Username wajib diisi sebelum lanjut ke Password.",
        },
      ]);
      usernameRef.current?.focus();
      return;
    }

    const lowerCmd = trimmed.toLowerCase();
    if (lowerCmd === "sso google" || lowerCmd === "google") {
      if (googleSsoAvailable) {
        window.location.href = "/api/admin/auth/oauth/google";
        return;
      }
      setLogs([
        {
          id: Date.now(),
          tag: "ERR",
          tagClass: "text-[#FFB4AB]",
          text: "Google OAuth belum diaktifkan di Pengaturan Situs / .env.",
        },
      ]);
      return;
    }
    if (lowerCmd === "sso github" || lowerCmd === "github") {
      if (githubSsoAvailable) {
        window.location.href = "/api/admin/auth/oauth/github";
        return;
      }
      setLogs([
        {
          id: Date.now(),
          tag: "ERR",
          tagClass: "text-[#FFB4AB]",
          text: "GitHub OAuth belum diaktifkan di Pengaturan Situs / .env.",
        },
      ]);
      return;
    }

    setStep("password");
    setLogs([
      {
        id: Date.now(),
        tag: "SYS",
        tagClass: "text-[#B3C5FF]",
        text: `User "${trimmed}" diterima. Masukkan password lalu tekan ENTER.`,
      },
    ]);
  }

  async function fetchManualCaptcha() {
    setLoadingCaptcha(true);
    try {
      const res = await fetch("/api/admin/auth/captcha", {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        mode?: "manual" | "google" | "enterprise";
        siteKey?: string;
        action?: string;
        question?: string;
        challengeToken?: string;
      };

      if (res.ok && data.ok && data.mode === "enterprise" && data.siteKey) {
        setCaptchaMode("enterprise");
        setRecaptchaSiteKey(data.siteKey);
        setRecaptchaToken("");
        setLogs([
          {
            id: Date.now(),
            tag: "SEC",
            tagClass: "text-[#FEF3C7]",
            text: "Google Cloud Fraud Defense aktif — memverifikasi sesi otomatis...",
          },
        ]);

        try {
          const token = await executeEnterpriseRecaptcha(
            data.siteKey,
            data.action || "LOGIN"
          );
          setRecaptchaToken(token);
          await submitLogin(false, {
            modeOverride: "enterprise",
            recaptchaTokenOverride: token,
          });
        } catch {
          setLogs([
            {
              id: Date.now(),
              tag: "ERR",
              tagClass: "text-[#FFB4AB]",
              text: "Gagal memperoleh token Google Cloud Fraud Defense. Pastikan domain terdaftar di Google Cloud Console.",
            },
          ]);
        }
        return;
      }

      if (res.ok && data.ok && data.mode === "google" && data.siteKey) {
        setCaptchaMode("google");
        setRecaptchaSiteKey(data.siteKey);
        setRecaptchaToken("");
        setStep("captcha");
        setLogs([
          {
            id: Date.now(),
            tag: "SEC",
            tagClass: "text-[#FEF3C7]",
            text: "Google reCAPTCHA aktif — centang verifikasi di bawah lalu tekan ENTER.",
          },
        ]);
        return;
      }

      if (res.ok && data.ok && data.mode === "manual" && data.question && data.challengeToken) {
        setCaptchaMode("manual");
        setCaptchaQuestion(data.question);
        setCaptchaToken(data.challengeToken);
        setCaptchaAnswer("");
        setStep("captcha");
        setLogs([
          {
            id: Date.now(),
            tag: "SEC",
            tagClass: "text-[#FEF3C7]",
            text: "Google reCAPTCHA tidak aktif — verifikasi captcha manual diperlukan. Jawab lalu tekan ENTER.",
          },
        ]);
        return;
      }

      // Fallback error jika endpoint captcha gagal
      setLogs([
        {
          id: Date.now(),
          tag: "ERR",
          tagClass: "text-[#FFB4AB]",
          text: "Gagal memuat tantangan captcha dari server.",
        },
      ]);
    } finally {
      setLoadingCaptcha(false);
    }
  }

  async function confirmPassword() {
    if (!password) {
      setLogs([
        {
          id: Date.now(),
          tag: "ERR",
          tagClass: "text-[#FEF3C7]",
          text: "Password wajib diisi. Ketik password lalu tekan ENTER.",
        },
      ]);
      passwordRef.current?.focus();
      return;
    }
    await fetchManualCaptcha();
  }

  async function executeEnterpriseRecaptcha(
    siteKey: string,
    action: string
  ): Promise<string> {
    if (!window.grecaptcha?.enterprise) {
      await new Promise<void>((resolve, reject) => {
        const scriptId = "google-recaptcha-enterprise-script";
        const existing = document.getElementById(scriptId);
        if (existing) {
          if (window.grecaptcha?.enterprise) {
            resolve();
            return;
          }
          existing.addEventListener("load", () => resolve(), { once: true });
          existing.addEventListener(
            "error",
            () => reject(new Error("script_load_failed")),
            { once: true }
          );
          return;
        }
        const script = document.createElement("script");
        script.id = scriptId;
        script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(
          siteKey
        )}`;
        script.async = true;
        script.defer = true;
        script.addEventListener("load", () => resolve(), { once: true });
        script.addEventListener(
          "error",
          () => reject(new Error("script_load_failed")),
          { once: true }
        );
        document.head.appendChild(script);
      });
    }

    return new Promise<string>((resolve, reject) => {
      if (!window.grecaptcha?.enterprise) {
        reject(new Error("enterprise_unavailable"));
        return;
      }
      window.grecaptcha.enterprise.ready(() => {
        window.grecaptcha?.enterprise
          ?.execute(siteKey, { action })
          .then((token) => {
            if (token) resolve(token);
            else reject(new Error("empty_token"));
          })
          .catch(reject);
      });
    });
  }

  async function handlePasteBackupSubmit() {
    setForgotOtpError(null);
    const codes = extractBackupCodesFromText(pastedBackupText);
    if (codes.length === 0) {
      setForgotOtpError(
        "Format kode backup tidak ditemukan. Tempel kode berformat XXXX-XXXX."
      );
      return;
    }
    setShowForgotOtpModal(false);
    setPastedBackupText("");
    setLogs([
      {
        id: Date.now(),
        tag: "2FA",
        tagClass: "text-[#CCFBF1]",
        text: `Memverifikasi kode cadangan (${codes.length} kode) ke server...`,
      },
    ]);
    await submitLogin(true, { backupFileCodesOverride: codes });
  }

  async function handleBackupFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setForgotOtpError(null);
    try {
      if (file.size > 256 * 1024) {
        setForgotOtpError(
          "Ukuran file backup codes terlalu besar (maks. 256 KB)."
        );
        return;
      }
      const text = await file.text();
      const parsed = parseUploadedBackupFile(text);
      if (parsed.kind === "invalid") {
        setForgotOtpError(
          `Berkas "${file.name}" bukan file kode cadangan terenkripsi (.json) maupun daftar kode valid.`
        );
        return;
      }
      setShowForgotOtpModal(false);
      if (parsed.kind === "encrypted") {
        setLogs([
          {
            id: Date.now(),
            tag: "2FA",
            tagClass: "text-[#CCFBF1]",
            text: `Berkas terenkripsi AES-256-GCM "${file.name}" terbaca. Mendekripsi & memverifikasi di server...`,
          },
        ]);
        await submitLogin(true, {
          encryptedBackupPayloadOverride: parsed.encryptedPayload,
        });
        return;
      }
      setLogs([
        {
          id: Date.now(),
          tag: "2FA",
          tagClass: "text-[#CCFBF1]",
          text: `Berkas "${file.name}" terbaca (${parsed.codes.length} kode cadangan). Memverifikasi ke server...`,
        },
      ]);
      await submitLogin(true, { backupFileCodesOverride: parsed.codes });
    } catch {
      setForgotOtpError("Gagal membaca berkas kode cadangan.");
    } finally {
      e.target.value = "";
    }
  }

  async function submitLogin(
    withTotp = false,
    overrides?: {
      modeOverride?: "manual" | "google" | "enterprise";
      recaptchaTokenOverride?: string;
      backupFileCodesOverride?: string[];
      encryptedBackupPayloadOverride?: string;
    }
  ) {
    const activeMode = overrides?.modeOverride ?? captchaMode;
    const activeRecaptchaToken =
      overrides?.recaptchaTokenOverride ?? recaptchaToken;
    const activeBackupFileCodes = overrides?.backupFileCodesOverride;
    const activeEncryptedBackupPayload =
      overrides?.encryptedBackupPayloadOverride;

    if (
      step !== "captcha" &&
      step !== "2fa" &&
      activeMode !== "enterprise"
    ) {
      return;
    }
    const user = identifier.trim();
    if (activeMode === "google" || activeMode === "enterprise") {
      if (!activeRecaptchaToken) {
        setLogs([
          {
            id: Date.now(),
            tag: "ERR",
            tagClass: "text-[#FEF3C7]",
            text:
              activeMode === "enterprise"
                ? "Token Google Cloud Fraud Defense belum tersedia."
                : "Selesaikan verifikasi Google reCAPTCHA terlebih dahulu.",
          },
        ]);
        return;
      }
    } else if (!captchaAnswer.trim()) {
      setLogs([
        {
          id: Date.now(),
          tag: "ERR",
          tagClass: "text-[#FEF3C7]",
          text: "Jawaban captcha wajib diisi lalu tekan ENTER.",
        },
      ]);
      captchaRef.current?.focus();
      return;
    }

    const isRecoverySubmission =
      (activeBackupFileCodes && activeBackupFileCodes.length > 0) ||
      Boolean(activeEncryptedBackupPayload);

    if (withTotp && !isRecoverySubmission) {
      if (!/^\d{6}$/.test(totpCode.trim())) {
        setLogs([
          {
            id: Date.now(),
            tag: "ERR",
            tagClass: "text-[#FEF3C7]",
            text: "Masukkan tepat 6 digit angka OTP dari aplikasi Authenticator lalu tekan ENTER.",
          },
        ]);
        totpRef.current?.focus();
        return;
      }
    }

    setStep("verifying");
    setLogs([
      {
        id: Date.now(),
        tag: "SYS",
        tagClass: "text-[#B3C5FF]",
        text: "Menghubungkan ke auth-daemon@jawadev-cms...",
      },
      {
        id: Date.now() + 1,
        tag: "AUTH",
        tagClass: "text-[#B4C6F4]",
        text: withTotp
          ? `Memverifikasi kode 2FA untuk "${user}"...`
          : `Memverifikasi captcha & kredensial "${user}"...`,
      },
    ]);

    let finalRecaptchaToken = activeRecaptchaToken;
    // Saat langkah 2FA pada mode Enterprise, generate token baru karena token Enterprise berlaku 2 menit & sekali pakai
    if (withTotp && activeMode === "enterprise" && recaptchaSiteKey) {
      try {
        finalRecaptchaToken = await executeEnterpriseRecaptcha(
          recaptchaSiteKey,
          "LOGIN"
        );
        setRecaptchaToken(finalRecaptchaToken);
      } catch {
        // Fallback ke token sebelumnya jika gagal refresh
      }
    }

    const startedAt = Date.now();

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: user,
          password,
          ...(activeMode === "google" || activeMode === "enterprise"
            ? { recaptchaToken: finalRecaptchaToken }
            : { captchaToken, captchaAnswer: captchaAnswer.trim() }),
          ...(withTotp && totpCode.trim()
            ? { totpCode: totpCode.trim() }
            : {}),
          ...(activeBackupFileCodes && activeBackupFileCodes.length > 0
            ? { backupFileCodes: activeBackupFileCodes }
            : {}),
          ...(activeEncryptedBackupPayload
            ? { encryptedBackupPayload: activeEncryptedBackupPayload }
            : {}),
        }),
      });

      let data: {
        ok?: boolean;
        requires2fa?: boolean;
        message?: string;
        error?: string;
        user?: { username: string };
      } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        data = {
          error: `Server autentikasi mengembalikan respons tidak valid (HTTP ${res.status}). Periksa Environment Variables & Runtime Logs Vercel.`,
        };
      }

      const elapsed = Date.now() - startedAt;
      if (elapsed < 750) {
        await new Promise((r) => setTimeout(r, 750 - elapsed));
      }

      if (data.requires2fa) {
        setStep("2fa");
        setLogs([
          {
            id: Date.now(),
            tag: "2FA",
            tagClass: "text-[#FEF3C7]",
            text:
              data.message ??
              "Akun mengaktifkan 2FA. Masukkan kode 6 digit Authenticator atau backup code lalu tekan ENTER.",
          },
        ]);
        return;
      }

      if (!res.ok || !data.ok) {
        // Jika gagal verifikasi 2FA (HTTP 401), tetap di step 2fa; tombol [lupa OTP?] muncul setelah 3x gagal
        if (withTotp && res.status === 401) {
          const nextFailed = failed2faCount + 1;
          setFailed2faCount(nextFailed);
          setTotpCode("");
          setStep("2fa");
          setLogs([
            {
              id: Date.now(),
              tag: "ERR",
              tagClass: "text-[#FFB4AB]",
              text:
                data.error ??
                "Kode OTP 2FA tidak valid.",
            },
            {
              id: Date.now() + 1,
              tag: "2FA",
              tagClass: "text-[#FEF3C7]",
              text:
                nextFailed >= 3
                  ? `Percobaan OTP gagal ${nextFailed}x. Klik [lupa OTP?] di bawah untuk pemulihan menggunakan kode backup.`
                  : `Percobaan OTP gagal (${nextFailed}/3). Periksa kembali 6 digit OTP di aplikasi Authenticator Anda.`,
            },
          ]);
          return;
        }

        const errorText =
          res.status === 400 || res.status === 429 || withTotp
            ? (data.error ?? "Verifikasi gagal.")
            : "Username dan password salah. Silakan masukkan username kembali.";

        // Reset total: sembunyikan password & captcha, kembali ke username
        resetPrompt([
          {
            id: Date.now(),
            tag: "ERR",
            tagClass: "text-[#FFB4AB]",
            text: errorText,
          },
          {
            id: Date.now() + 1,
            tag: "SYS",
            tagClass: "text-[#B3C5FF]",
            text: "Menunggu input username baru...",
          },
        ]);
        return;
      }

      const verifiedUsername = data.user?.username ?? user;
      setProgressPct(100);
      setLoggedInUser(verifiedUsername);
      setStep("success");
      setLogs([
        {
          id: Date.now(),
          tag: "OK",
          tagClass: "text-[#CCFBF1]",
          text: `Captcha & kredensial valid! Selamat datang, @${verifiedUsername}.`,
        },
        {
          id: Date.now() + 1,
          tag: "OK",
          tagClass: "text-[#CCFBF1]",
          text: "Token sesi HttpOnly aktif diterbitkan.",
        },
        {
          id: Date.now() + 2,
          tag: "SYS",
          tagClass: "text-[#B3C5FF]",
          text: "Mounting /admin dashboard...",
        },
      ]);

      setTimeout(() => {
        router.push("/admin");
        router.refresh();
      }, 1100);
    } catch {
      resetPrompt([
        {
          id: Date.now(),
          tag: "ERR",
          tagClass: "text-[#FFB4AB]",
          text: "Gagal terhubung ke server autentikasi. Silakan coba lagi.",
        },
      ]);
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === "username") {
      confirmUsername();
    } else if (step === "password") {
      void confirmPassword();
    } else if (step === "captcha") {
      void submitLogin(false);
    } else if (step === "2fa") {
      void submitLogin(true);
    }
  }

  const welcomeSeg = sliceSegment(
    "Selamat datang admin, silahkan login.",
    bootPlan.offsets.welcome,
    bootChars
  );
  const dividerSeg = sliceSegment(
    "----------------------",
    bootPlan.offsets.divider,
    bootChars
  );
  const appSeg = renderKeyValueTyped(
    "Application:",
    "JawaDev Landing Page",
    bootPlan.offsets.app,
    bootChars
  );
  const versionSeg = renderKeyValueTyped(
    "Version:",
    "v1.0.0",
    bootPlan.offsets.version,
    bootChars
  );
  const addressSeg = renderKeyValueTyped(
    "Address:",
    hostLabel,
    bootPlan.offsets.address,
    bootChars
  );
  const roleSeg = renderKeyValueTyped(
    "Role:",
    "Administrator",
    bootPlan.offsets.role,
    bootChars
  );
  const dateSeg = renderKeyValueTyped(
    "Date:",
    bootDateSnapshot,
    bootPlan.offsets.date,
    bootChars
  );
  const warnSeg = !databaseConfigured
    ? renderKeyValueTyped(
        "[WARN]",
        "DATABASE_URL belum diatur di .env",
        bootPlan.offsets.warn ?? 0,
        bootChars
      )
    : null;
  const introSeg = sliceSegment(
    "Jika kamu adalah administrator admin@jawadev, lakukan login! (tekan enter untuk memvalidasi)",
    bootPlan.offsets.intro,
    bootChars
  );
  const userLabelSeg = sliceSegment(
    "username:",
    bootPlan.offsets.userLabel,
    bootChars
  );

  // Reveal Tux ASCII lines top-to-bottom in sync with system info lines
  const sysInfoEndOffset = bootPlan.offsets.intro || 1;
  const tuxVisibleLines = Math.min(
    TUX_ASCII_LINES.length,
    Math.ceil((bootChars / sysInfoEndOffset) * TUX_ASCII_LINES.length)
  );
  const showPalette = dateSeg.done && (!warnSeg || warnSeg.done);

  return (
    <section
      aria-label="Terminal Login Admin"
      onKeyDown={handleContainerKeyDown}
      onClick={() => {
        if (!bootDone) {
          setBootChars(bootPlan.total);
          return;
        }
        if (step === "username") usernameRef.current?.focus();
        else if (step === "password") passwordRef.current?.focus();
        else if (step === "captcha") captchaRef.current?.focus();
        else if (step === "2fa") totpRef.current?.focus();
      }}
      className="flex min-h-[100dvh] w-full cursor-text flex-col bg-[#0B0D11] text-[#E4E2E5]"
    >
      {/* Terminal Window Tab Bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#232732] bg-[#1B1E24] px-2.5 pt-2 text-xs select-none sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex min-w-0 items-center gap-2 rounded-t-[10px] bg-[#0B0D11] px-3 py-2 font-code text-[11.5px] text-[#E4E2E5] sm:px-3.5 sm:text-[12px]">
            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#232732] text-[10px] text-[#B4C6F4]">
              &gt;_
            </span>
            <span className="truncate">admin@jawadev-cms (admin)</span>
          </div>
          <span className="hidden px-1 font-code text-sm text-[#8F9099] sm:inline">
            +
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 pb-2 font-code text-[10.5px] tracking-wider sm:gap-3.5 sm:text-[11px]">
          <span className="flex items-center gap-1.5 font-semibold text-[#CCFBF1]">
            <span
              className={`h-2 w-2 rounded-full ${
                step === "verifying"
                  ? "animate-ping bg-[#FEF3C7]"
                  : step === "success"
                    ? "bg-emerald-400"
                    : "bg-[#0F766E]"
              }`}
            />
            {step === "verifying"
              ? "AUTH..."
              : step === "success"
                ? "GRANTED"
                : step === "captcha"
                  ? "VERIFY"
                  : "LOGIN"}
          </span>
          <Link
            href="/"
            onClick={(e) => e.stopPropagation()}
            title="Keluar dan kembali ke Portofolio"
            className="rounded border border-[#2A2D35] bg-[#0B0D11] px-2 py-0.5 font-code text-[11px] text-[#C5C6CF] transition-colors hover:border-[#B3C5FF] hover:text-white"
          >
            <span className="sm:hidden">← keluar</span>
            <span className="hidden sm:inline">← exit</span>
          </Link>
          <span
            aria-hidden="true"
            className="hidden items-center gap-2.5 text-[#8F9099] md:inline-flex"
          >
            <span>─</span>
            <span>□</span>
            <span>×</span>
          </span>
        </div>
      </div>

      {/* Full-Size Terminal Body */}
      <div className="flex flex-1 flex-col p-4 font-code text-[12.5px] leading-relaxed sm:p-6 sm:text-[13.5px] md:p-8">
        <div className="w-full max-w-4xl space-y-5 sm:space-y-6">
          {/* Neofetch-style System Info (top-to-bottom typewriter) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-start sm:gap-6">
            <pre
              aria-hidden="true"
              className="hidden select-none text-[12px] leading-[1.3] text-[#B4C6F4] sm:col-span-4 sm:block lg:col-span-3"
            >
              {TUX_ASCII_LINES.slice(0, tuxVisibleLines).join("\n")}
            </pre>

            <div className="space-y-1 text-[12.5px] sm:col-span-8 sm:text-[13.5px] lg:col-span-9">
              {welcomeSeg.started ? (
                <p className="font-semibold text-white">
                  {welcomeSeg.visible}
                  {!welcomeSeg.done ? (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                  ) : null}
                </p>
              ) : null}

              {dividerSeg.started ? (
                <p className="text-[#8F9099]">
                  {dividerSeg.visible}
                  {!dividerSeg.done ? (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                  ) : null}
                </p>
              ) : null}

              {appSeg.started ? (
                <p>
                  <span className="text-[#B4C6F4]">{appSeg.visibleKey}</span>
                  <span className="text-[#E4E2E5]">{appSeg.visibleRest}</span>
                  {appSeg.isTyping ? (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                  ) : null}
                </p>
              ) : null}

              {versionSeg.started ? (
                <p>
                  <span className="text-[#B4C6F4]">
                    {versionSeg.visibleKey}
                  </span>
                  <span className="text-[#E4E2E5]">
                    {versionSeg.visibleRest}
                  </span>
                  {versionSeg.isTyping ? (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                  ) : null}
                </p>
              ) : null}

              {addressSeg.started ? (
                <p className="break-all">
                  <span className="text-[#B4C6F4]">
                    {addressSeg.visibleKey}
                  </span>
                  <span className="text-[#E4E2E5]">
                    {addressSeg.visibleRest}
                  </span>
                  {addressSeg.isTyping ? (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                  ) : null}
                </p>
              ) : null}

              {roleSeg.started ? (
                <p>
                  <span className="text-[#B4C6F4]">{roleSeg.visibleKey}</span>
                  <span className="text-[#E4E2E5]">{roleSeg.visibleRest}</span>
                  {roleSeg.isTyping ? (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                  ) : null}
                </p>
              ) : null}

              {dateSeg.started ? (
                <p>
                  <span className="text-[#B4C6F4]">{dateSeg.visibleKey}</span>
                  <span className="text-[#E4E2E5]">
                    {dateSeg.done
                      ? ` ${dateLabel || bootDateSnapshot}`
                      : dateSeg.visibleRest}
                  </span>
                  {dateSeg.isTyping ? (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                  ) : null}
                </p>
              ) : null}

              {warnSeg && warnSeg.started ? (
                <p className="text-[#FEF3C7]">
                  <span className="text-[#B45309]">{warnSeg.visibleKey}</span>
                  {warnSeg.visibleRest}
                  {warnSeg.isTyping ? (
                    <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                  ) : null}
                </p>
              ) : null}

              {showPalette ? (
                <div
                  className="flex items-center gap-2 pt-2"
                  aria-hidden="true"
                >
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B4C6F4] sm:h-3 sm:w-3" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1D63ED] sm:h-3 sm:w-3" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0F766E] sm:h-3 sm:w-3" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8] sm:h-3 sm:w-3" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B45309] sm:h-3 sm:w-3" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E4E2E5] sm:h-3 sm:w-3" />
                </div>
              ) : null}
            </div>
          </div>

          {/* Inline Step-by-Step TTY / Git Bash Prompt */}
          {introSeg.started ? (
            <div className="space-y-3 border-t border-[#2A2D35]/80 pt-4 sm:pt-5">
              <p className="text-[12px] text-[#C5C6CF] sm:text-[13px]">
                {introSeg.visible}
                {!introSeg.done ? (
                  <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                ) : null}
              </p>

              {userLabelSeg.started ? (
                <form
                  onSubmit={handleFormSubmit}
                  className="space-y-2.5"
                  noValidate
                >
                  {/* Baris 1: Username */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <label
                      htmlFor="tty-username"
                      className="shrink-0 font-semibold text-[#CCFBF1]"
                    >
                      {userLabelSeg.visible}
                      {!userLabelSeg.done ? (
                        <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#CCFBF1] align-middle" />
                      ) : null}
                    </label>
                    {bootDone ? (
                      step === "username" ? (
                        <>
                          <input
                            ref={usernameRef}
                            id="tty-username"
                            name="identifier"
                            type="text"
                            autoComplete="username"
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder="arya"
                            className="min-w-[120px] flex-1 border-0 bg-transparent p-0 font-code text-[16px] text-[#E4E2E5] caret-[#CCFBF1] placeholder:text-[#8F9099]/50 focus:outline-none sm:text-[13.5px]"
                          />
                          <button
                            type="submit"
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 rounded border border-[#2A2D35] bg-[#161920] px-2 py-1 font-code text-[11.5px] text-[#B3C5FF] hover:text-white sm:hidden"
                          >
                            enter ↵
                          </button>
                        </>
                      ) : (
                        <span className="break-all text-[#E4E2E5]">
                          {identifier.trim()}
                        </span>
                      )
                    ) : null}
                  </div>

                  {/* Baris 2: Password (muncul setelah username diisi & di-Enter) */}
                  {bootDone && step !== "username" ? (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <label
                        htmlFor="tty-password"
                        className="shrink-0 font-semibold text-[#CCFBF1]"
                      >
                        <TypewriterText text="Password:" speedMs={16} />
                      </label>
                      {step === "password" ? (
                        <>
                          <input
                            ref={passwordRef}
                            id="tty-password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            disabled={loadingCaptcha}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••••••"
                            className="min-w-[120px] flex-1 border-0 bg-transparent p-0 font-code text-[16px] text-[#E4E2E5] caret-[#CCFBF1] placeholder:text-[#8F9099]/50 focus:outline-none sm:text-[13.5px]"
                          />
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowPassword((prev) => !prev);
                              }}
                              className="border-0 bg-transparent px-1 py-1 font-code text-[11.5px] text-[#8F9099] transition-colors hover:text-[#E4E2E5] sm:p-0 sm:text-[12px]"
                            >
                              {showPassword ? "[sembunyi]" : "[lihat]"}
                            </button>
                            <button
                              type="submit"
                              disabled={loadingCaptcha}
                              onClick={(e) => e.stopPropagation()}
                              className="rounded border border-[#2A2D35] bg-[#161920] px-2 py-1 font-code text-[11.5px] text-[#B3C5FF] hover:text-white sm:hidden"
                            >
                              enter ↵
                            </button>
                          </div>
                        </>
                      ) : (
                        <span className="tracking-widest text-[#8F9099]">
                          {"•".repeat(
                            Math.min(12, Math.max(6, password.length))
                          )}
                        </span>
                      )}
                    </div>
                  ) : null}

                  {/* Baris 3: Captcha (Google Cloud Fraud Defense / reCAPTCHA v2 / Manual Captcha) */}
                  {bootDone &&
                  (step === "captcha" ||
                    step === "2fa" ||
                    step === "verifying" ||
                    step === "success") ? (
                    captchaMode === "enterprise" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="shrink-0 font-semibold text-[#FEF3C7]">
                          fraud-defense (enterprise):
                        </span>
                        <span className="text-emerald-400">
                          ✓ token penilaian risiko aktif
                        </span>
                      </div>
                    ) : captchaMode === "google" ? (
                      <div className="space-y-2 py-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="shrink-0 font-semibold text-[#FEF3C7]">
                            <TypewriterText
                              text="recaptcha (google):"
                              speedMs={14}
                            />
                          </span>
                          {step !== "captcha" ? (
                            <span className="text-emerald-400">
                              ✓ terverifikasi
                            </span>
                          ) : recaptchaToken ? (
                            <button
                              type="submit"
                              onClick={(e) => e.stopPropagation()}
                              className="rounded border border-emerald-500/50 bg-emerald-950/50 px-2.5 py-1 font-code text-[11.5px] font-semibold text-emerald-300 hover:bg-emerald-900/60"
                            >
                              [lanjut login ↵]
                            </button>
                          ) : null}
                        </div>
                        {step === "captcha" ? (
                          <div
                            ref={recaptchaBoxRef}
                            onClick={(e) => e.stopPropagation()}
                            className="min-h-[78px]"
                          />
                        ) : null}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <label
                          htmlFor="tty-captcha"
                          className="shrink-0 font-semibold text-[#FEF3C7]"
                        >
                          <TypewriterText
                            text={`hasil dari (${captchaQuestion}):`}
                            speedMs={14}
                          />
                        </label>
                        {step === "captcha" ? (
                          <>
                            <input
                              ref={captchaRef}
                              id="tty-captcha"
                              name="captchaAnswer"
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              value={captchaAnswer}
                              onChange={(e) => setCaptchaAnswer(e.target.value)}
                              placeholder="angka..."
                              className="min-w-[80px] flex-1 border-0 bg-transparent p-0 font-code text-[16px] text-[#E4E2E5] caret-[#CCFBF1] placeholder:text-[#8F9099]/50 focus:outline-none sm:text-[13.5px]"
                            />
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                disabled={loadingCaptcha}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void fetchManualCaptcha();
                                }}
                                className="border-0 bg-transparent px-1 py-1 font-code text-[11.5px] text-[#8F9099] transition-colors hover:text-[#E4E2E5] sm:p-0 sm:text-[12px]"
                              >
                                [ganti soal]
                              </button>
                              <button
                                type="submit"
                                onClick={(e) => e.stopPropagation()}
                                className="rounded border border-[#2A2D35] bg-[#161920] px-2 py-1 font-code text-[11.5px] text-[#B3C5FF] hover:text-white sm:hidden"
                              >
                                enter ↵
                              </button>
                            </div>
                          </>
                        ) : (
                          <span className="text-[#E4E2E5]">
                            {captchaAnswer.trim()}
                          </span>
                        )}
                      </div>
                    )
                  ) : null}

                  {/* Baris 4: OTP 6 Digit dari Aplikasi Authenticator (hanya 6 digit angka) */}
                  {bootDone &&
                  (step === "2fa" ||
                    ((totpCode.trim() || failed2faCount > 0) &&
                      (step === "verifying" || step === "success"))) ? (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <label
                        htmlFor="tty-2fa"
                        className="shrink-0 font-semibold text-[#B3C5FF]"
                      >
                        <TypewriterText
                          text="Masukkan OTP dari Authenticator (2FA):"
                          speedMs={14}
                        />
                      </label>
                      {step === "2fa" ? (
                        <>
                          <input
                            ref={totpRef}
                            id="tty-2fa"
                            name="totpCode"
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]{6}"
                            maxLength={6}
                            autoComplete="one-time-code"
                            value={totpCode}
                            onChange={(e) =>
                              setTotpCode(
                                e.target.value.replace(/\D/g, "").slice(0, 6)
                              )
                            }
                            placeholder="6 digit OTP"
                            className="min-w-[110px] flex-1 border-0 bg-transparent p-0 font-code text-[16px] tracking-[0.2em] text-[#E4E2E5] caret-[#CCFBF1] placeholder:tracking-normal placeholder:text-[#8F9099]/50 focus:outline-none sm:text-[13.5px]"
                          />
                          <button
                            type="submit"
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 rounded border border-[#2A2D35] bg-[#161920] px-2 py-1 font-code text-[11.5px] text-[#B3C5FF] hover:text-white sm:hidden"
                          >
                            enter ↵
                          </button>
                        </>
                      ) : (
                        <span className="tracking-widest text-[#8F9099]">
                          ••••••
                        </span>
                      )}
                    </div>
                  ) : null}
                </form>
              ) : null}

              {/* Terminal Output Log + Animasi Loading / Sukses */}
              {bootDone ? (
                <div
                  aria-live="polite"
                  className="space-y-1 pt-2 text-[12px] sm:text-[12.5px]"
                >
                  {logs.map((line) => (
                    <p key={line.id} className="break-words text-[#C5C6CF]">
                      <span className={line.tagClass}>[{line.tag}]</span>{" "}
                      <TypewriterText text={line.text} speedMs={11} />
                    </p>
                  ))}

                  {step === "2fa" && failed2faCount >= 3 ? (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setForgotOtpError(null);
                          setShowForgotOtpModal(true);
                        }}
                        className="rounded border border-[#FEF3C7]/50 bg-[#1B1810] px-2.5 py-1 font-code text-[11.5px] font-semibold text-[#FEF3C7] transition-colors hover:border-[#FEF3C7] hover:text-white"
                      >
                        [lupa OTP?]
                      </button>
                    </div>
                  ) : null}

                  {step === "verifying" ? (
                    <p className="pt-1 font-semibold text-[#FEF3C7]">
                      <span className="text-[#B3C5FF]">
                        {SPINNER_FRAMES[spinnerIdx]}
                      </span>{" "}
                      Memvalidasi sesi {buildProgressBar(progressPct)}
                    </p>
                  ) : null}

                  {step === "success" ? (
                    <p className="pt-1 font-semibold text-emerald-400">
                      ✓ Validasi selesai {buildProgressBar(100)}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {/* Bottom Interactive Shell Line */}
              {bootDone ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12.5px] sm:text-[13.5px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#B3C5FF] select-none">
                      {loggedInUser || identifier.trim() || "admin"}@jawadev:~$
                    </span>
                    {step === "success" ? (
                      <span className="font-semibold text-emerald-400">
                        <TypewriterText
                          text="Login success. Redirecting..."
                          speedMs={16}
                        />
                      </span>
                    ) : step === "verifying" ? (
                      <span className="text-[#8F9099]">
                        <TypewriterText
                          text="sudo authenticate --admin"
                          speedMs={14}
                        />
                      </span>
                    ) : null}
                    <span
                      aria-hidden="true"
                      className={`inline-block h-4 w-2 animate-pulse align-middle ${
                        step === "success" ? "bg-emerald-400" : "bg-[#CCFBF1]"
                      }`}
                    />
                  </div>

                  {step !== "verifying" && step !== "success" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {googleSsoAvailable ? (
                        <a
                          href="/api/admin/auth/oauth/google"
                          onClick={(e) => e.stopPropagation()}
                          className="rounded border border-[#2A2D35] bg-[#141821] px-2 py-1 font-code text-[11px] font-semibold text-[#B3C5FF] transition-colors hover:border-[#B3C5FF] hover:text-white"
                        >
                          [sso:google]
                        </a>
                      ) : null}
                      {githubSsoAvailable ? (
                        <a
                          href="/api/admin/auth/oauth/github"
                          onClick={(e) => e.stopPropagation()}
                          className="rounded border border-[#2A2D35] bg-[#141821] px-2 py-1 font-code text-[11px] font-semibold text-[#CCFBF1] transition-colors hover:border-[#CCFBF1] hover:text-white"
                        >
                          [sso:github]
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          resetPrompt();
                        }}
                        className="border-0 bg-transparent px-1 py-1 font-code text-[11px] text-[#8F9099] hover:text-[#E4E2E5] sm:p-0"
                      >
                        [clear / Ctrl+C]
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Terminal Bottom Status Bar */}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#1B1E24] bg-[#0F1218] px-3 py-2 font-code text-[10.5px] text-[#8F9099] select-none sm:px-5 sm:text-[11px]">
        <span className="truncate">JawaDev admin • UTF-8 • bash</span>
        <span className="shrink-0">
          <span className="sm:hidden">Enter ↵ untuk lanjut</span>
          <span className="hidden sm:inline">
            Enter: kirim • Ctrl+C / Esc: reset
          </span>
        </span>
      </div>

      {/* Popup Modal [lupa OTP?]: Paste Kode Backup & Upload File Backup (.json) */}
      {showForgotOtpModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-otp-title"
          onClick={(e) => {
            e.stopPropagation();
            setShowForgotOtpModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-[14px] border border-[#2A2D35] bg-[#0F1218] p-5 font-code text-[#E4E2E5] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#1B1E24] pb-3">
              <div>
                <h2
                  id="forgot-otp-title"
                  className="text-sm font-bold text-[#FEF3C7]"
                >
                  Pemulihan 2FA — Lupa OTP?
                </h2>
                <p className="mt-0.5 text-[11px] text-[#8F9099]">
                  Gunakan salah satu kode cadangan (backup code) atau unggah
                  file backup terenkripsi Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotOtpModal(false)}
                aria-label="Tutup popup"
                className="rounded border border-[#2A2D35] px-2 py-0.5 text-xs text-[#8F9099] hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Area Paste Kode Backup */}
            <div className="space-y-2">
              <label
                htmlFor="paste-backup-code"
                className="block text-[11.5px] font-semibold text-[#B3C5FF]"
              >
                1. Tempel (Paste) Kode Cadangan
              </label>
              <textarea
                id="paste-backup-code"
                rows={3}
                value={pastedBackupText}
                onChange={(e) => setPastedBackupText(e.target.value)}
                placeholder={"Contoh: A1B2-C3D4"}
                className="w-full rounded-[10px] border border-[#2A2D35] bg-[#0B0D11] px-3 py-2 text-xs text-[#E4E2E5] placeholder:text-[#8F9099]/50 focus:border-[#B3C5FF] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handlePasteBackupSubmit()}
                className="w-full rounded-[9px] bg-[#1D63ED] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                Verifikasi Kode Backup
              </button>
            </div>

            <div className="flex items-center gap-2 text-[10.5px] text-[#8F9099]">
              <span className="h-px flex-1 bg-[#1B1E24]" />
              <span>ATAU</span>
              <span className="h-px flex-1 bg-[#1B1E24]" />
            </div>

            {/* Tombol Upload File Backup Terenkripsi */}
            <div className="space-y-2">
              <p className="text-[11.5px] font-semibold text-[#CCFBF1]">
                2. Unggah File Backup Terenkripsi (.json)
              </p>
              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#CCFBF1]/50 bg-[#0F2429]/60 px-3 py-3 text-xs font-semibold text-[#CCFBF1] transition-colors hover:border-[#CCFBF1] hover:text-white">
                <span>↑ Pilih File [username]-backup-code-[instansi].json</span>
                <input
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  onChange={(e) => void handleBackupFileUpload(e)}
                  className="hidden"
                />
              </label>
            </div>

            {forgotOtpError ? (
              <p className="rounded-[8px] border border-[#FFB4AB]/40 bg-[#2A1215] px-3 py-2 text-[11px] text-[#FFB4AB]">
                [ERR] {forgotOtpError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
