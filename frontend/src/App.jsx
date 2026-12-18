import "./flow.css";
import AuthDialog from "./AuthDialog";
import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import Dashboard from "./Dashboard";
import { X } from "lucide-react";
import Winter from "./Winter";
import "./warm.css";

const categories = [
  "Blankets",
  "Sweaters",
  "Jackets",
  "Gloves",
  "Socks",
  "Shoes",
  "Winter Kits",
  "Other",
];
async function api(path, body, key) {
  const res = await fetch("http://localhost:5001/api/" + path, {
    credentials: "include",
    ...(path === "auth/logout" ? { signal: AbortSignal.timeout(10000) } : {}),
    ...(body
      ? {
          method: "POST",
          body: JSON.stringify(body),
          headers: {
            "Content-Type": "application/json",
            ...(key ? { "Idempotency-Key": key } : {}),
          },
        }
      : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw Object.assign(new Error(data.message || "API error " + res.status), {
      status: res.status,
    });
  return data;
}
function field(name, label, type = "text", list) {
  return (
    <label>
      {label}
      {list ? (
        <select name={name}>
          {list.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          type={type}
          required={name !== "description"}
          min={1}
          max={10000}
          minLength={type === "password" ? 8 : undefined}
        />
      )}
    </label>
  );
}
export default function App() {
  const [user, setUser] = useState(null),
    [modal, setModal] = useState(""),
    [role, setRole] = useState("donor"),
    [info, setInfo] = useState(null),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useLayoutEffect(() => {
    if (user) {
      if (window.location.hash)
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
      window.scrollTo({ left: 0, top: 0, behavior: "instant" });
    }
  }, [user]);
  const keys = useRef(new Map()),
    seq = useRef(0);
  const donor = user?.role === "donor";
  const signup = modal === "signup",
    auth = signup || modal === "login";
  function open(m) {
    setMsg("");
    setModal(m);
  }
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await fn();
    } catch (e) {
      if (e.status === 401 && user) {
        setUser(null);
        setInfo(null);
        setModal("login");
      }
      setMsg(
        e.message === "Failed to fetch"
          ? "Check the backend on port 5001 and open localhost:5173."
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  async function load(who) {
    const turn = ++seq.current;
    const [a, b, c] = await Promise.all([
      api("analytics"),
      api(
        { donor: "donations/my", shelter: "shelters/my", volunteer: "matches" }[
          who.role
        ],
      ),
      who.role === "donor" ? null : api("pickups/my"),
    ]);
    if (turn === seq.current)
      setInfo({
        impact: a.impact,
        rows: b.donations || b.requests || b.matches,
        pickups: c?.pickups || [],
      });
  }
  useEffect(() => {
    let live = true;
    api("auth/me")
      .then(async (d) => {
        if (live) {
          setUser(d.user);
          await load(d.user);
        }
      })
      .catch((e) => {
        if (live && e.status !== 401)
          setMsg("Check the local backend and refresh.");
      });
    return () => {
      live = false;
    };
  }, []);
  function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      if (auth) {
        const d = await api("auth/" + modal, body);
        setUser(d.user);
        open("");
        await load(d.user);
      } else {
        body.quantity = Number(body.quantity);
        await api(donor ? "donations" : "shelters/requests", body);
        open("");
        await load(user);
        setMsg("Saved successfully.");
      }
    });
  }
  function claim(m) {
    run(async () => {
      const body = {
        donationId: m.donationId,
        requestId: m.requestId,
        quantity: m.recommendedQuantity,
      };
      const id = JSON.stringify(body);
      if (!keys.current.has(id)) keys.current.set(id, crypto.randomUUID());
      const result = await api("claims", body, keys.current.get(id));
      keys.current.delete(id);
      await load(user);
      setMsg(
        result.replayed
          ? "Reservation already saved."
          : "Pickup assigned. See My pickups.",
      );
    });
  }
  const alert = msg && (
    <p className="notice" role="status">
      {msg}
    </p>
  );
  return (
    <React.Fragment>
      {!user ? (
        <>
          {!modal && alert}
          <Winter
            login={() => open("login")}
            join={(r) => {
              setRole(r);
              open("signup");
            }}
          />
        </>
      ) : (
        <Dashboard
          {...{ user, info, busy, claim }}
          notice={modal ? null : alert}
          refresh={() => run(() => load(user))}
          add={() => open("add")}
          advance={(id, action) =>
            run(async () => {
              await api("pickups/" + id + "/" + action, {});
              await load(user);
            })
          }
          logout={() =>
            run(async () => {
              setLeaving(true);
              try {
                const [result] = await Promise.all([
                  api("auth/logout", {}).catch((e) => {
                    if (e.status !== 401) throw e;
                    return { success: true };
                  }),
                  new Promise((resolve) =>
                    setTimeout(
                      resolve,
                      window.matchMedia("(prefers-reduced-motion: reduce)")
                        .matches
                        ? 0
                        : 300,
                    ),
                  ),
                ]);
                if (result.success === false)
                  throw Error("Sign out failed. Please retry.");
              } finally {
                setLeaving(false);
              }
              window.scrollTo({ top: 0, left: 0, behavior: "instant" });
              seq.current++;
              keys.current.clear();
              setInfo(null);
              setUser(null);
              open("");
            })
          }
        />
      )}
      {leaving && (
        <div role="status" className="wcExit">
          <i className="object item2" aria-hidden="true" />
          Signing out…
        </div>
      )}
      {auth && (
        <AuthDialog
          key={modal}
          {...{ signup, role, setRole, busy, msg, open, submit }}
        />
      )}
      {modal && !auth && (
        <div className="veil">
          <form key={modal} onSubmit={submit}>
            <div className="bar">
              <h3>{donor ? "Offer items" : "Request items"}</h3>
              <button
                type="button"
                aria-label="Close"
                className="plain"
                disabled={busy}
                onClick={() => open("")}
              >
                <X />
              </button>
            </div>
            {field(
              donor ? "title" : "shelterName",
              donor ? "Donation title" : "Shelter name",
            )}
            {field("category", "Items", "text", categories)}
            {field("quantity", "Quantity", "number")}
            {donor
              ? field("condition", "Condition", "text", [
                  "New",
                  "Like New",
                  "Good",
                ])
              : field("priority", "Priority", "text", [
                  "Medium",
                  "Low",
                  "High",
                  "Critical",
                ])}
            {field("city", "City")}
            {field(
              donor ? "pickupAddress" : "address",
              donor ? "Pickup address" : "Shelter address",
            )}
            {field("description", "Public description (optional)")}
            {alert}
            <button disabled={busy}>{busy ? "Please wait…" : "Save"}</button>
          </form>
        </div>
      )}
    </React.Fragment>
  );
}
