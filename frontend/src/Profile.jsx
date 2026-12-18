import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

const endpoint = "http://localhost:5001/api/profile/photo";
export default function Profile({ user }) {
  return <AccountPhoto key={user.userId} user={user} />;
}
function AccountPhoto({ user }) {
  const key = "warmconnect.photo." + user.userId;
  const [image, setImage] = useState(() => {
    try {
      return localStorage.getItem(key) || "";
    } catch {
      return "";
    }
  });
  const [sync, setSync] = useState("loading");
  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, {
          credentials: "include",
          cache: "no-store",
          signal: ctrl.signal,
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (data.userId !== user.userId || typeof data.exists !== "boolean")
          throw Error();
        if (ctrl.signal.aborted) return;
        if (data.exists) setImage(data.photo);
        setSync(data.exists ? "saved" : "new");
      } catch {
        if (!ctrl.signal.aborted) setSync("failed");
      }
    }
    load();
    return () => ctrl.abort();
  }, [user.userId]);
  const [draft, setDraft] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const modal = useRef(null),
    input = useRef(null);
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
  function avatar(value) {
    return (
      <span className="portrait">
        {value ? <img alt="My profile" src={value} /> : initials}
      </span>
    );
  }
  async function choose(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 5242880
    )
      return setError("Choose a JPG, PNG or WebP up to 5 MB.");
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const side = Math.min(bitmap.width, bitmap.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#102940";
      ctx.fillRect(0, 0, 320, 320);
      ctx.drawImage(
        bitmap,
        (bitmap.width - side) / 2,
        (bitmap.height - side) / 2,
        side,
        side,
        0,
        0,
        320,
        320,
      );
      bitmap.close();
      setDraft(canvas.toDataURL("image/jpeg", 0.9));
    } catch {
      setError("Could not open this photo. Please choose another.");
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const body = draft
        ? await (await fetch(draft)).blob()
        : JSON.stringify({ remove: true });
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": draft ? "image/jpeg" : "application/json",
          "X-Photo-Owner": user.userId,
        },
        body,
      });
      if (!response.ok || !(await response.json()).success) throw Error();
      setSync("saved");
      setImage(draft);
      try {
        localStorage.removeItem(key);
      } catch {
        /* Database is authoritative. */
      }
      modal.current?.close();
    } catch {
      setError(
        "Could not save. Check your login and local server, then retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="profile-button"
        disabled={sync === "loading"}
        aria-label="Edit profile photo"
        onClick={() => {
          setDraft(image);
          setError("");
          modal.current.showModal();
        }}
      >
        {avatar(image)}
        <span className="who">
          <b>{user.name}</b>
          {user.role}
        </span>
        <Camera size={16} />
      </button>
      <dialog
        className="photo-edit"
        ref={modal}
        aria-label="My profile"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <button
          className="close-photo"
          aria-label="Close"
          disabled={busy}
          onClick={() => modal.current.close()}
        >
          <X />
        </button>
        <h3>Profile photo</h3>
        {avatar(draft)}
        <b>{user.name}</b>
        <p>
          JPG, PNG or WebP · up to 5 MB
          <br />
          {sync === "failed"
            ? "Could not load account photo. Check the server and reload."
            : sync === "new" && image
              ? "Browser photo only. Save changes to add it to your account."
              : "Changes are saved to your account on this local server."}
        </p>
        <input
          hidden
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={choose}
        />
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} onClick={() => input.current.click()}>
          <Camera />
          {draft ? "Change photo" : "Choose photo"}
        </button>
        {draft && (
          <button
            disabled={busy}
            onClick={() => {
              setDraft("");
              setError("");
            }}
          >
            Remove photo
          </button>
        )}
        <button
          className="save-photo"
          onClick={save}
          disabled={busy || sync === "failed"}
        >
          Save changes
        </button>
      </dialog>
    </>
  );
}
