import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";

export default function Profile({ user }) {
  const key = "warmconnect.photo." + user.userId;
  const [image, setImage] = useState(() => {
    try {
      return localStorage.getItem(key) || "";
    } catch {
      return "";
    }
  });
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
  function save() {
    try {
      if (!user.userId) throw Error();
      if (draft) localStorage.setItem(key, draft);
      else localStorage.removeItem(key);
      setImage(draft);
      modal.current.close();
    } catch {
      setError("Could not save. Check browser storage and sign in again.");
    }
  }
  return (
    <>
      <button
        className="profile-button"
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
          Saved only in this browser for your account.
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
        <button className="save-photo" onClick={save} disabled={busy}>
          Save changes
        </button>
      </dialog>
    </>
  );
}
