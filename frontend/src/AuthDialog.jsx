import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  HeartHandshake,
  House,
  LockKeyhole,
  Mail,
  MapPin,
  Package,
  Truck,
  User,
  X,
} from "lucide-react";

import "./auth.css";
const options = [
  ["donor", "Donor", Package],
  ["shelter", "Shelter", House],
  ["volunteer", "Volunteer", Truck],
];
export default function AuthDialog({
  signup,
  role,
  setRole,
  busy,
  msg,
  open,
  submit,
}) {
  const dialog = useRef(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    el.querySelector("input:not([type=radio])").focus({ preventScroll: true });
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="gate-title"
      className="gate"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) open("");
      }}
    >
      <form onSubmit={submit}>
        <div className="auth-brand">
          <HeartHandshake /> WarmConnect
        </div>
        <button
          type="button"
          className="close-gate"
          aria-label="Close"
          disabled={busy}
          onClick={() => open("")}
        >
          <X size={20} />
        </button>
        <h2 id="gate-title">{signup ? "Join WarmConnect" : "Welcome back"}</h2>
        <p>
          {signup
            ? "Choose how you’d like to help."
            : "Sign in to your winter relief dashboard."}
        </p>
        {signup && (
          <>
            <fieldset>
              <legend>My role</legend>
              <div className="gate-roles">
                {options.map(([value, title, Icon]) => (
                  <label key={value}>
                    <input
                      name="role"
                      type="radio"
                      checked={role === value}
                      value={value}
                      onChange={() => setRole(value)}
                    />
                    <Icon size={21} />
                    {title}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="gate-pair">
              <label>
                Full name
                <span>
                  <User />
                  <input
                    autoComplete="name"
                    name="name"
                    placeholder="Your name"
                    required
                  />
                </span>
              </label>
              <label>
                City
                <span>
                  <MapPin />
                  <input
                    autoComplete="address-level2"
                    name="city"
                    placeholder="Your city"
                    required
                  />
                </span>
              </label>
            </div>
          </>
        )}
        <label>
          Email address
          <span>
            <Mail />
            <input
              autoComplete="email"
              type="email"
              name="email"
              placeholder="name@example.com"
              required
            />
          </span>
        </label>
        <label htmlFor="gate-pass">Password</label>
        <span>
          <LockKeyhole />
          <input
            id="gate-pass"
            type={visible ? "text" : "password"}
            name="password"
            minLength={8}
            placeholder={
              signup ? "At least 8 characters" : "Enter your password"
            }
            autoComplete={signup ? "new-password" : "current-password"}
            required
          />
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => show(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </span>
        {msg && <div role="alert">{msg}</div>}
        <button className="gate-go" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
          <ArrowRight size={18} />
        </button>
        <footer>
          {signup ? "Already registered?" : "New to WarmConnect?"}{" "}
          <button
            type="button"
            disabled={busy}
            onClick={() => open(signup ? "login" : "signup")}
          >
            {signup ? "Sign in" : "Create account"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
