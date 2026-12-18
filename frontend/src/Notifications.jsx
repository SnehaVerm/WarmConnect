import { useState, useRef, useEffect } from "react";
import { Bell, X, CheckCheck, Truck, CircleCheck } from "lucide-react";
import "./notifications.css";
const url = "http://localhost:5001/api/notifications";
const date = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
export default function Notifications({ user, info, go }) {
  const dialog = useRef(null);
  const [items, setItems] = useState(null),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [refresh, setRefresh] = useState(0);
  const unread = items?.filter((i) => !i.read).map((i) => i.id) ?? [];
  useEffect(() => {
    const ctrl = new AbortController();
    let timer;
    async function load() {
      try {
        const r = await fetch(url, {
          credentials: "include",
          signal: ctrl.signal,
        });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (data.userId !== user.userId || !Array.isArray(data.items))
          throw Error();
        if (!ctrl.signal.aborted) {
          setItems(data.items);
          setError("");
        }
      } catch {
        if (!ctrl.signal.aborted)
          setError(
            "Could not refresh notifications. Check the backend and try again.",
          );
      } finally {
        if (!ctrl.signal.aborted) timer = setTimeout(load, 30000);
      }
    }
    if (!saving) load();
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [info, refresh, saving, user.userId]);
  async function mark(ids) {
    setSaving(true);
    try {
      const response = await fetch(url + "/read", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.userId, ids }),
      });
      if (!response.ok) throw Error();
      setItems((old) =>
        old.map((i) => (ids.includes(i.id) ? { ...i, read: true } : i)),
      );
    } catch {
      window.alert("Could not mark as read. Refresh and retry.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <button
        className="wcBell"
        aria-haspopup="dialog"
        aria-label={"Notifications, " + unread.length + " unread"}
        onClick={() => {
          setRefresh((n) => n + 1);
          dialog.current.showModal();
        }}
      >
        <Bell size={18} />
        {(unread.length > 0 || error) && (
          <sup>{error ? "!" : unread.length}</sup>
        )}
      </button>
      <dialog ref={dialog} className="wcInbox" aria-label="Notifications">
        <header>
          <h2>Notifications</h2>
          <button
            aria-label="Close notifications"
            onClick={() => dialog.current.close()}
          >
            <X size={18} />
          </button>
        </header>
        <section>
          <span>{unread.length} unread · Latest 50</span>
          <button
            disabled={saving || !unread.length}
            onClick={() => mark(unread)}
          >
            <CheckCheck size={16} />
            Mark all as read
          </button>
        </section>
        {error && (
          <p role="alert">
            {error}{" "}
            <button onClick={() => setRefresh((n) => n + 1)}>Retry</button>
          </p>
        )}
        <article>
          {!items && !error && <p>Checking for updates…</p>}
          {items?.length === 0 && (
            <p>
              No pickup updates yet. Your delivery activity will appear here.
            </p>
          )}
          {items?.map((i) => (
            <div key={i.id} data-new={!i.read}>
              {i.id.endsWith(".confirmAt") ? (
                <CircleCheck size={20} />
              ) : (
                <Truck size={20} />
              )}
              <div>
                <b>{i.title}</b>
                <p>{i.detail}</p>
                <time dateTime={i.time}>
                  {date.format(new Date(i.time))} IST
                </time>
              </div>
              {!i.read && (
                <button disabled={saving} onClick={() => mark([i.id])}>
                  Mark read
                </button>
              )}
            </div>
          ))}
        </article>
        <button
          onClick={() => {
            dialog.current.close();
            go();
          }}
        >
          {user.role === "donor" ? "View my donations" : "View my pickups"} →
        </button>
      </dialog>
    </>
  );
}
