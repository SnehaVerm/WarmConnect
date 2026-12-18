import React, { useState, useEffect, useRef } from "react";
import {
  HeartHandshake,
  PackageOpen,
  House,
  Truck,
  ArrowRight,
  LogOut,
  RefreshCw,
  X,
} from "lucide-react";
import Winter from "./Winter";
import "./warm.css";

const roles = {
  donor: ["Donor", "Offer winter essentials", PackageOpen],
  shelter: ["Shelter", "Request supplies", House],
  volunteer: ["Volunteer", "Pick up and deliver", Truck],
};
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
const steps = {
  Assigned: ["collect", "Mark picked up"],
  "Picked Up": ["dispatch", "Start delivery"],
  "In Transit": ["arrive", "Mark arrival"],
};
async function api(path, body, key) {
  const res = await fetch("http://localhost:5001/api/" + path, {
    credentials: "include",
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
  const keys = useRef(new Map()),
    seq = useRef(0);
  const donor = user?.role === "donor",
    shelter = user?.role === "shelter",
    volunteer = user?.role === "volunteer";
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
  const a = info?.impact;
  return (
    <React.Fragment>
      <header>
        <div className="wrap bar">
          <strong>
            <HeartHandshake size={32} />
            WarmConnect
          </strong>
          {user ? (
            <>
              <button
                className="plain"
                disabled={busy}
                onClick={() => run(() => load(user))}
              >
                <RefreshCw size={16} /> Refresh
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api("auth/logout", {});
                    seq.current++;
                    keys.current.clear();
                    setInfo(null);
                    setUser(null);
                  })
                }
              >
                <LogOut size={16} /> Sign out
              </button>
            </>
          ) : (
            <>
              <a href="#join">How it works</a>
              <button onClick={() => open("login")}>
                Sign in <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>
      </header>
      {!modal && alert}
      {!user ? (
        <>
          <section className="hero">
            <div className="wrap intro">
              <Winter />
              <div className="copy">
                <small>COMMUNITY WINTER RELIEF</small>
                <h1>
                  Share warmth.
                  <br />
                  <em>Close to home.</em>
                </h1>
                <p>
                  Give spare blankets a new home. Find a shelter that needs them
                  and help a volunteer make the delivery.
                </p>
                <button
                  onClick={() => {
                    setRole("donor");
                    open("signup");
                  }}
                >
                  Get involved <ArrowRight size={19} />
                </button>
              </div>
            </div>
          </section>
          <main className="wrap" id="join">
            <h2>How will you help?</h2>
            <div className="grid">
              {Object.entries(roles).map(([k, [name, desc, Icon]]) => (
                <button
                  className="tile"
                  key={k}
                  onClick={() => {
                    setRole(k);
                    open("signup");
                  }}
                >
                  <Icon />
                  <span>
                    {name}
                    <sub>{desc}</sub>
                  </span>
                  <ArrowRight />
                </button>
              ))}
            </div>
          </main>
        </>
      ) : (
        <main className="wrap">
          <small>
            {roles[user.role][0]} · {user.city}
          </small>
          <div className="bar">
            <h2>Welcome, {user.name}</h2>
            {!volunteer && (
              <button disabled={busy} onClick={() => open("add")}>
                {donor ? "Offer items" : "Request items"} +
              </button>
            )}
          </div>
          {a && (
            <>
              <h3>Community impact</h3>
              <div className="grid metrics">
                {[
                  [a.inventory.available, "Items available"],
                  [a.inventory.delivered, "Items delivered"],
                  [a.pickups.completed, "Deliveries"],
                  [a.requests.fulfilled, "Requests fulfilled"],
                ].map(([n, t]) => (
                  <article key={t}>
                    <b>{n}</b>
                    {t}
                  </article>
                ))}
              </div>
              <p>
                {a.inventory.offered} offered · {a.inventory.reserved} reserved
                · {a.inventory.deliveredPercent ?? "—"}
                {a.inventory.deliveredPercent !== null ? "%" : ""} delivered
              </p>
              {!a.totalsAgree && (
                <p>Inventory totals differ. Refresh to check again.</p>
              )}
              <h3>
                {donor
                  ? "My donations"
                  : shelter
                    ? "My requests"
                    : "Recommended pickups"}
              </h3>
              {!info.rows.length && (
                <p>
                  {volunteer
                    ? "No matching requests right now."
                    : "No entries yet. Add your first one above."}
                </p>
              )}
              <div className="grid">
                {info.rows.map((m) => (
                  <article key={[m.donationId, m.requestId].join("-")}>
                    <small>{m.priority || m.status}</small>
                    <h4>{m.title || m.shelterName}</h4>
                    {volunteer ? (
                      <>
                        <p>
                          {m.donationTitle} · {m.matchScore}/100
                        </p>
                        {m.reasons.map((x) => (
                          <sub key={x}>{x}</sub>
                        ))}
                        <button disabled={busy} onClick={() => claim(m)}>
                          Reserve {m.recommendedQuantity} {m.category}
                        </button>
                      </>
                    ) : (
                      <>
                        <p>
                          {m.quantity} {m.category} · {m.status}
                        </p>
                        <sub>
                          {m.status === "Cancelled"
                            ? "Closed"
                            : (m.remainingQuantity ?? m.quantity) +
                              " unreserved · " +
                              (m.reservedQuantity || 0) +
                              " reserved · " +
                              (m.deliveredQuantity ??
                                m.fulfilledQuantity ??
                                0) +
                              " delivered"}
                        </sub>
                      </>
                    )}
                  </article>
                ))}
              </div>
              {!donor && (
                <>
                  <h3>My pickups</h3>
                  {!info.pickups.length && <p>No pickups yet.</p>}
                  <div className="grid">
                    {info.pickups.map((p) => {
                      const action = shelter
                        ? p.status === "Awaiting Confirmation"
                          ? ["confirm", "Confirm receipt"]
                          : null
                        : steps[p.status];
                      return (
                        <article key={p.pickupId}>
                          <small>{p.status}</small>
                          <h4>
                            {p.quantity} {p.category}
                          </h4>
                          <p>{p.shelterName}</p>
                          <sub>{p.pickupAddress || p.destination}</sub>
                          {action && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                run(async () => {
                                  await api(
                                    "pickups/" + p.pickupId + "/" + action[0],
                                    {},
                                  );
                                  await load(user);
                                })
                              }
                            >
                              {action[1]}
                            </button>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </main>
      )}
      {modal && (
        <div className="veil">
          <form key={modal} onSubmit={submit}>
            <div className="bar">
              <h3>
                {signup
                  ? "Create account"
                  : auth
                    ? "Sign in"
                    : donor
                      ? "Offer items"
                      : "Request items"}
              </h3>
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
            {signup && (
              <>
                {field("name", "Full name")}
                <label>
                  Role
                  <select
                    name="role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    {Object.keys(roles).map((k) => (
                      <option value={k} key={k}>
                        {roles[k][0]}
                      </option>
                    ))}
                  </select>
                </label>
                {field("city", "City")}
              </>
            )}
            {auth ? (
              <>
                {field("email", "Email", "email")}
                {field("password", "Password · 8+ characters", "password")}
              </>
            ) : (
              <>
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
              </>
            )}
            {alert}
            <button disabled={busy}>
              {busy
                ? "Please wait…"
                : auth
                  ? signup
                    ? "Create account"
                    : "Sign in"
                  : "Save"}
            </button>
            {auth && (
              <button
                className="plain"
                disabled={busy}
                type="button"
                onClick={() => open(signup ? "login" : "signup")}
              >
                {signup ? "Sign in instead" : "Create an account"}
              </button>
            )}
          </form>
        </div>
      )}
    </React.Fragment>
  );
}
