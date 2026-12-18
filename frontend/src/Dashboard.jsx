import Profile from "./Profile";
import village from "./village.png";
import { useState } from "react";
import {
  LayoutDashboard,
  Truck,
  PackageOpen,
  ChartNoAxesColumn,
  RefreshCw,
  HeartHandshake,
  LogOut,
  Bell,
  MapPin,
  ArrowRight,
  Snowflake,
  Route,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import "./dashboard.css";

const statuses = [
  "Assigned",
  "Picked Up",
  "In Transit",
  "Awaiting Confirmation",
  "Delivered",
];
const actions = [
  ["collect", "Mark picked up"],
  ["dispatch", "Start delivery"],
  ["arrive", "Mark arrival"],
  ["confirm", "Confirm receipt"],
];
const filters = ["Active", "Completed", "All"];
function Runs({ data, shelter, busy, advance }) {
  const [filter, set] = useState("All");
  const shown = data
    .filter(
      (p) =>
        filter === "All" ||
        (filter === "Completed") === (p.status === "Delivered"),
    )
    .sort(
      (a, b) =>
        Number(a.status === "Delivered") - Number(b.status === "Delivered"),
    );
  return (
    <section className="dc runs">
      <div className="dh">
        <h3>My pickups</h3>
        <select
          aria-label="Pickup history"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          {filters.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      {!shown.length && (
        <div className="empty">
          <Truck />
          No {filter === "All" ? "" : filter.toLowerCase()} pickups for this
          account.
        </div>
      )}
      {shown.map((p) => {
        const i = statuses.indexOf(p.status);
        const next = (shelter ? i === 3 : i >= 0 && i < 3) ? actions[i] : null;
        return (
          <div className="entry pickup-entry" key={p.pickupId}>
            <i
              className={
                "object " + (p.category === "Blankets" ? "item4" : "item1")
              }
              aria-hidden="true"
            />
            <div className="dh">
              <b>
                {p.quantity} {p.category}
              </b>
              <span className="tag">{p.status}</span>
            </div>
            <p>
              <MapPin size={15} /> {p.shelterName}
            </p>
            {(p.pickupAddress || p.destination) && (
              <p>
                <MapPin size={15} /> {p.pickupAddress || p.destination}
              </p>
            )}
            <ol className="progress" aria-label="Pickup timeline">
              {[
                "Assigned",
                "Collected",
                "In transit",
                "At shelter",
                "Delivered",
              ].map((step, k) => (
                <li
                  key={step}
                  className={k <= i ? "done" : ""}
                  aria-current={i === k ? "step" : undefined}
                >
                  {step}
                </li>
              ))}
            </ol>
            {next ? (
              <button
                disabled={busy}
                onClick={() => advance(p.pickupId, next[0])}
              >
                {next[1]} <ArrowRight size={16} />
              </button>
            ) : i === 3 ? (
              <p>Waiting for the shelter to confirm receipt.</p>
            ) : i === 4 ? (
              <p>
                Confirmed{" "}
                {new Date(p.updatedAt || p.createdAt).toLocaleDateString(
                  "en-IN",
                )}
              </p>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
function Inventory({ a }) {
  const [filter, set] = useState("");
  const row = a.byCategory.find((x) => x.category === filter) || a.inventory;
  const { delivered: d, available: v, reserved: r } = row,
    total = d + v + r;
  const percent = (x) => (total ? (100 * x) / total : 0);
  return (
    <section className="dc">
      <div className="dh">
        <h3>Inventory</h3>
        <select
          aria-label="Inventory category"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All items</option>
          {a.byCategory.map((c) => (
            <option key={c.category}>{c.category}</option>
          ))}
        </select>
      </div>
      <div className="stock">
        <div
          className="ring"
          style={{
            background: total
              ? "conic-gradient(#13b598 " +
                percent(d) +
                "%,#4593fc 0 " +
                percent(d + v) +
                "%,#ff9846 0)"
              : "#d7e3ef",
          }}
        >
          <div>
            <b>{total ? Math.round(percent(d)) + "%" : "—"}</b>delivered
          </div>
        </div>
        <div>
          {[
            ["Delivered", d],
            ["Available", v],
            ["Reserved", r],
          ].map(([name, n]) => (
            <div key={name} className="legend">
              {name}
              <b>{n}</b>
            </div>
          ))}
        </div>
      </div>
      {!a.totalsAgree && (
        <p>Inventory totals differ. Refresh to check again.</p>
      )}
    </section>
  );
}
export default function Dashboard({
  user,
  info,
  notice,
  busy,
  claim,
  refresh,
  logout,
  add,
  advance,
}) {
  const [tab, set] = useState("Overview");
  const v = user.role === "volunteer",
    s = user.role === "shelter";
  const [notify, toggle] = useState(false);
  const work = v ? "Matches" : s ? "My requests" : "My donations";
  const nav = [
    ["Overview", LayoutDashboard],
    [work, v ? Route : PackageOpen],
    ...(s || v ? [["My pickups", Truck]] : []),
    ["Community impact", ChartNoAxesColumn],
  ];
  const a = info?.impact,
    home = tab === "Overview",
    list = tab === work;
  const jump = (t) => {
    set(t);
    window.scrollTo(0, 0);
  };
  const active = info?.pickups.filter((x) => x.status !== "Delivered").length;
  const welcome = v
    ? active
      ? active +
        " active pickup" +
        (active === 1 ? "" : "s") +
        " assigned to you."
      : "Ready for your next delivery?"
    : s
      ? "Request winter supplies and confirm arrivals."
      : "Offer spare winter essentials to local shelters.";
  return (
    <div className="desk">
      <aside>
        <strong>
          <HeartHandshake />
          WarmConnect
        </strong>
        <nav>
          {nav.map(([t, Icon]) => (
            <button
              key={t}
              aria-current={tab === t ? "page" : undefined}
              onClick={() => jump(t)}
            >
              <Icon />
              {t}
            </button>
          ))}
        </nav>
        <Profile key={user.userId} user={user} />
        <button onClick={logout} disabled={busy}>
          <LogOut />
          Sign out
        </button>
      </aside>
      <main>
        <div className="dh top">
          <div>
            <b>{home ? user.role + " dashboard" : tab}</b>
            <span>
              <MapPin size={15} />
              {user.city}
            </span>
          </div>
          <button onClick={refresh} disabled={busy}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <button
            aria-expanded={notify}
            aria-label="Activity"
            onClick={() => toggle(!notify)}
          >
            <Bell size={18} />
          </button>
        </div>
        {notify && info && (
          <div className="activity" role="status">
            {v
              ? info.rows.length + " recommended matches"
              : info.rows.length + " entries"}{" "}
            · {active} active pickups · {info.impact.requests.criticalOpen ?? 0}{" "}
            open critical requests
          </div>
        )}
        {notice}
        {home && (
          <div
            className="welcome"
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse") return;
              const box = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty(
                "--shift",
                ((e.clientX - box.left) / box.width - 0.5) * 10 + "deg",
              );
            }}
            onPointerLeave={(e) =>
              e.currentTarget.style.removeProperty("--shift")
            }
          >
            <img src={village} alt="" className="village" />
            <span>
              <Snowflake size={16} />
              Winter relief
            </span>
            <h2>Hi, {user.name.split(" ")[0]}!</h2>
            <p>{welcome}</p>
            <button
              disabled={busy}
              onClick={v ? () => jump(active ? "My pickups" : work) : add}
            >
              {v
                ? active
                  ? "View pickups"
                  : "Browse matches"
                : s
                  ? "Request items"
                  : "Offer items"}{" "}
              <ArrowUpRight size={17} />
            </button>
          </div>
        )}
        {!a && !notice && <p>Loading dashboard…</p>}
        {a && (
          <>
            {(home || tab === "Community impact") && (
              <>
                <div className="kpis">
                  {[
                    [0, a.inventory.available, "Items available"],
                    [1, a.inventory.delivered, "Items delivered"],
                    [
                      2,
                      a.pickups.completed,
                      a.pickups.completed === 1 ? "Delivery" : "Deliveries",
                    ],
                    [
                      3,
                      a.requests.fulfilled,
                      a.requests.fulfilled === 1
                        ? "Request fulfilled"
                        : "Requests fulfilled",
                    ],
                  ].map(([icon, n, t]) => (
                    <div key={t}>
                      <i aria-hidden="true" className={"object item" + icon} />
                      <div>
                        <b>{n}</b>
                        {t}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className={home ? "cols" : "cols single"}>
              <div>
                {(v || s) && (tab === "My pickups" || home) && (
                  <Runs
                    data={info.pickups}
                    {...{ busy, advance }}
                    shelter={s}
                  />
                )}
                {(home || list) && (
                  <section className="dc">
                    <div className="dh">
                      <h3>{v ? "Recommended matches" : work}</h3>
                      {!v && (
                        <button onClick={add} disabled={busy}>
                          + {s ? "Request" : "Offer"}
                        </button>
                      )}
                    </div>
                    {!info.rows.length && (
                      <div className="empty">
                        <PackageOpen />
                        {v
                          ? "No matching requests right now. Refresh after new supplies or requests arrive."
                          : "No entries yet. Add your first one above."}
                      </div>
                    )}
                    {info.rows.map((m) => (
                      <div
                        className="entry"
                        key={[m.donationId, m.requestId].join("-")}
                      >
                        <div className="dh">
                          <span className="tag">{m.priority || m.status}</span>
                          {v && <b>{m.matchScore}/100 match</b>}
                        </div>
                        <h4>{m.title || m.shelterName}</h4>
                        {v ? (
                          <>
                            <p>
                              {m.donationTitle} · {m.donationCity} →{" "}
                              {m.shelterCity}
                            </p>
                            <details>
                              <summary>Why this match?</summary>
                              {m.reasons.map((reason) => (
                                <p key={reason}>{reason}</p>
                              ))}
                            </details>
                            <button disabled={busy} onClick={() => claim(m)}>
                              Reserve {m.recommendedQuantity} {m.category}
                              <ArrowRight size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            <p>
                              {m.quantity} {m.category} · {m.status}
                            </p>
                            {m.status !== "Cancelled" && (
                              <p>
                                {m.remainingQuantity ?? m.quantity} unreserved ·{" "}
                                {m.reservedQuantity || 0} reserved ·{" "}
                                {m.deliveredQuantity ??
                                  m.fulfilledQuantity ??
                                  0}{" "}
                                delivered
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    ))}
                  </section>
                )}
              </div>
              {(home || tab === "Community impact") && (
                <div>
                  <Inventory a={a} />
                  <section className="dc">
                    <div className="dh">
                      <h3>Recent deliveries</h3>
                      <Clock size={18} />
                    </div>
                    {!a.dailyIST.length && (
                      <p>Confirmed deliveries will appear here.</p>
                    )}
                    {a.dailyIST
                      .slice(-7)
                      .reverse()
                      .map((day) => (
                        <div className="day" key={day.date}>
                          <div className="dh">
                            <span>
                              {new Date(
                                day.date + "T00:00:00",
                              ).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                              })}{" "}
                              · {day.deliveries}{" "}
                              {day.deliveries === 1 ? "delivery" : "deliveries"}
                            </span>
                            <b>{day.items} items</b>
                          </div>
                          <progress
                            value={day.items}
                            max={Math.max(
                              1,
                              ...a.dailyIST.slice(-7).map((x) => x.items),
                            )}
                          />
                        </div>
                      ))}
                  </section>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
