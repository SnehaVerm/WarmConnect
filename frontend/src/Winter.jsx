import ImpactStrip from "./ImpactStrip";
import { useState } from "react";
import {
  Snowflake,
  ArrowUpRight,
  Package,
  Truck,
  Check,
  Menu,
  X,
  House,
  ArrowRight,
  ArrowUp,
} from "lucide-react";
import island from "./island.webp";
import "./island.css";
import "./footer.css";

const tasks = [
  [
    "donor",
    Package,
    "Offer essentials",
    "List what you can spare and where a volunteer can collect it.",
    "Donate items",
  ],
  [
    "shelter",
    House,
    "Share a need",
    "Tell donors what your shelter needs, how many items and how urgently.",
    "Request supplies",
  ],
  [
    "volunteer",
    Truck,
    "Make a delivery",
    "Choose a match, collect the items and take them to the shelter.",
    "Volunteer",
  ],
];
function tilt(e) {
  if (
    e.pointerType !== "mouse" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const scene = e.currentTarget;
  const bounds = scene.getBoundingClientRect();
  const x = ((e.clientX - bounds.left) / bounds.width) * 2 - 1;
  const y = ((e.clientY - bounds.top) / bounds.height) * 2 - 1;
  scene.style.setProperty("--rx", -y * 6 + "deg");
  scene.style.setProperty("--ry", x * 8 + "deg");
  scene.style.setProperty("--dx", x * 14 + "px");
  scene.style.setProperty("--dy", y * 10 + "px");
}
function resetTilt(e) {
  for (const key of ["--rx", "--ry", "--dx", "--dy"])
    e.currentTarget.style.removeProperty(key);
}
export default function Winter({ login, join }) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="ice" id="home">
      <div className="ice-wrap">
        <div className="ice-bar">
          <a href="#home" className="ice-logo">
            <svg viewBox="0 0 48 40" width="43" aria-hidden="true">
              <path
                fill="#ff761e"
                d="M1 10 11 1 24 8 37 1 47 10 45 20 24 39 3 20Z"
              />
              <path fill="#ffbb5f" d="M1 10 11 1 19 14ZM24 8 37 1 29 14Z" />
              <path fill="#f34e0a" d="M3 20 19 14 24 39ZM29 14 47 10 24 39Z" />
              <path fill="#ff9433" d="M19 14 24 8 29 14 24 39Z" />
            </svg>
            WarmConnect
          </a>
          <nav className={menu ? "shown" : ""}>
            {[
              ["home", "Home"],
              ["how", "How it works"],
              ["impact", "Impact"],
              ["about", "About"],
            ].map(([id, title]) => (
              <a key={id} onClick={() => setMenu(false)} href={"#" + id}>
                {title}
              </a>
            ))}
          </nav>
          <button className="bare" onClick={login}>
            Sign in
          </button>
          <a href="#how" className="start">
            Get started <ArrowUpRight size={18} />
          </a>
          <button
            aria-label="Navigation"
            aria-expanded={menu}
            className="hamb"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
        <section className="ice-stage">
          <div
            className="ice-scene"
            onPointerMove={tilt}
            onPointerLeave={resetTilt}
            onPointerCancel={resetTilt}
          >
            <img
              fetchPriority="high"
              alt="Volunteers bringing blankets to a shelter on a floating island of ice"
              src={island}
            />
            <div className="ice-stamp">
              <Package />
              <span>
                12 blankets
                <br />
                delivered
              </span>
              <Check />
            </div>
          </div>
          <div className="flakes" aria-hidden="true">
            {Array.from({ length: 46 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 47) % 101) + "%",
                  animationDelay: -i * 2.3 + "s",
                  animationDuration: 9 + (i % 9) + "s",
                  width: 2 + (i % 3) + "px",
                }}
              />
            ))}
          </div>
          <div className="ice-copy">
            <div className="eyebrow">
              <Snowflake /> Winter relief network
            </div>
            <h1>
              Give warmth.
              <br />
              <span>Bring hope.</span>
            </h1>
            <p>
              Donate winter essentials and help local volunteers deliver them to
              shelters near you.
            </p>
            <div className="ice-buttons">
              <button onClick={() => join("donor")}>
                Donate Supplies <ArrowUpRight />
              </button>
              <button onClick={() => join("shelter")}>Request Supplies</button>
            </div>
          </div>
        </section>
        <ImpactStrip />
        <section id="how">
          <h2>How it works</h2>
          <div className="ice-list">
            {tasks.map(([role, Icon, title, desc, action]) => (
              <div key={role}>
                <Icon />
                <h3>{title}</h3>
                <p>{desc}</p>
                <button onClick={() => join(role)}>
                  {action} <ArrowRight size={18} />
                </button>
              </div>
            ))}
          </div>
        </section>
        <section id="about">
          <h2>About WarmConnect</h2>
          <p>
            We match winter donations with shelter requests using urgency, city,
            quantity and waiting time. Volunteers reserve supplies before
            pickup. Shelters confirm receipt before a delivery counts toward
            community impact.
          </p>
        </section>
      </div>
      <footer className="wc-foot">
        <div className="ice-wrap">
          <div className="wc-grid">
            <div>
              <a href="#home" className="ice-logo">
                <svg viewBox="0 0 48 40" width="43" aria-hidden="true">
                  <path
                    fill="#ff761e"
                    d="M1 10 11 1 24 8 37 1 47 10 45 20 24 39 3 20Z"
                  />
                  <path fill="#ffbb5f" d="M1 10 11 1 19 14ZM24 8 37 1 29 14Z" />
                  <path
                    fill="#f34e0a"
                    d="M3 20 19 14 24 39ZM29 14 47 10 24 39Z"
                  />
                  <path fill="#ff9433" d="M19 14 24 8 29 14 24 39Z" />
                </svg>
                WarmConnect
              </a>

              <p>
                Help a local shelter get the blankets and winter clothing it
                needs.
              </p>
            </div>
            <nav aria-label="Explore WarmConnect">
              <b>Explore</b>
              <a href="#how">How it works</a>
              <a href="#impact">Community impact</a>
              <a href="#about">About us</a>
            </nav>
            <nav aria-label="Get involved">
              <b>Get involved</b>
              <button onClick={() => join("donor")}>Donate items</button>
              <button onClick={() => join("volunteer")}>Volunteer</button>
              <button onClick={() => join("shelter")}>
                Register a shelter
              </button>
            </nav>
            <i className="object item3" aria-hidden="true" />
          </div>
          <div className="wc-base">
            <span>© {new Date().getFullYear()} WarmConnect</span>
            <a href="#home">
              Back to top <ArrowUp size={17} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
