import { useEffect, useState } from "react";
const metrics = [
  [1, "offered", "Items offered"],
  [2, "delivered", "Items delivered"],
  [0, "available", "Items available"],
  [3, "fulfilled", "Requests fulfilled"],
];
export default function ImpactStrip() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let stopped = false,
      timer,
      controller;
    async function update() {
      controller = new AbortController();
      const deadline = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(
          "http://localhost:5001/api/public/impact",
          { cache: "no-store", credentials: "omit", signal: controller.signal },
        );
        if (!response.ok) throw Error();
        const result = await response.json();
        if (
          !metrics.every(
            ([, key]) => Number.isSafeInteger(result[key]) && result[key] >= 0,
          )
        )
          throw Error();
        if (!stopped) {
          setData(result);
          setFailed(false);
        }
      } catch {
        if (!stopped) {
          setData(null);
          setFailed(true);
        }
      } finally {
        clearTimeout(deadline);
        if (!stopped) timer = setTimeout(update, 30000);
      }
    }
    update();
    return () => {
      stopped = true;
      controller?.abort();
      clearTimeout(timer);
    };
  }, [retry]);
  return (
    <>
      <section id="impact" aria-label="Community impact" className="ice-strip">
        {metrics.map(([icon, key, label]) => (
          <div key={key}>
            <i aria-hidden="true" className={"object item" + icon} />
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
              <b>{data ? data[key].toLocaleString("en-IN") : "—"}</b>
              {data?.[key] === 1
                ? label.replace("Items", "Item").replace("Requests", "Request")
                : label}
            </span>
          </div>
        ))}
      </section>
      <div className="ice-demo" role="status">
        {failed ? (
          <>
            Impact figures unavailable.{" "}
            <button
              className="bare"
              style={{ display: "inline", textDecoration: "underline" }}
              onClick={() => {
                setFailed(false);
                setRetry((n) => n + 1);
              }}
            >
              Retry
            </button>
          </>
        ) : data ? (
          "All cities · Refreshes every 30 seconds"
        ) : (
          "Loading community impact…"
        )}
      </div>
    </>
  );
}
