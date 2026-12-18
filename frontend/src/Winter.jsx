import React from "react";
export default function Winter() {
  return (
    <React.Fragment>
      <svg
        className="winter"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 800 660"
        role="img"
        aria-label="A village of warmly lit homes in the snow beneath a crescent moon"
      >
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor="#102842" />
            <stop offset=".53" stopColor="#457ca0" />
            <stop offset=".75" stopColor="#ffc39a" />
          </linearGradient>
          <linearGradient id="edge">
            <stop stopColor="#102842" />
            <stop offset="1" stopColor="#102842" stopOpacity="0" />
          </linearGradient>
          <g id="pine">
            <path
              fill="#14334a"
              d="M0 0l-20 47 9-3-20 40 13-4-26 46h88L18 80l13 4-20-40 9 3Z"
            />
            <path
              fill="#bcdbea"
              d="M0 0l-20 47 12-10 7 4 9-12zm-12 50-19 34 19-14 13 8 19-7-20-8zm-10 40-22 36 30-19 14 8 9-5z"
            />
          </g>
          <g id="home">
            <path fill="#b65743" d="M0 0h160v85H0z" />
            <path fill="#833e37" d="M0 0l40-50 40 50v85H0Z" />
            <path fill="#192f47" d="M40-50h85l45 54H80Z" />
            <path fill="#f6fafb" d="M-13 4l49-62h92l46 56H84L40-44-6 8Z" />
            <path fill="#253951" d="M108-41v-30h15v47M30 85V34h22v51" />
            <path
              fill="#ffd284"
              d="M10 24h13v24H10zm48 0h13v24H58zm34 0h19v27H92zm35 0h19v27h-19zM35-12h10V3H35z"
            />
            <path
              stroke="#9e5139"
              strokeWidth="3"
              d="M101 24v28m35-28v28M90 36h59"
            />
          </g>
        </defs>
        <path fill="url(#sky)" d="M0 0H800V660H0z" />
        <path fill="#ffedae" d="M546 83a49 49 0 1 0 59 64 47 47 0 0 1-59-64" />
        <path
          fill="#678da9"
          d="M0 451L251 245 371 342 493 203 654 350 800 222V565H0Z"
        />
        <path
          fill="#cfdfeb"
          d="M371 342L493 203 600 301 540 267 545 287 490 237 451 294 459 271ZM195 293l56-48 72 58-72-30z"
        />
        <path fill="#33597a" d="M0 440Q244 267 436 392T800 322V660H0" />
        {Array.from({ length: 27 }, (_, i) => (
          <use
            key={i}
            href="#pine"
            transform={
              "translate(" +
              i * 32 +
              " " +
              (350 + 40 * Math.sin(i / 6) + (i % 3) * 10) +
              ") scale(.65)"
            }
          />
        ))}
        <path fill="#b0d0e5" d="M0 412Q250 378 466 455T800 402V660H0" />
        <use href="#home" transform="translate(195 405) scale(.75)" />
        <use href="#home" transform="translate(562 415) scale(.85)" />
        <use href="#pine" transform="translate(329 289) scale(1.45)" />
        <use href="#home" transform="translate(375 428) scale(1.35)" />
        <path fill="#e8f3f8" d="M0 472Q215 428 392 507T800 456V660H0" />
        <path
          fill="#aac9de"
          d="M422 527Q260 550 425 584T390 660H650Q723 577 482 563T455 531Z"
        />
        <use href="#pine" transform="translate(195 331) scale(2.1)" />
        <use href="#pine" transform="translate(709 292) scale(2.7)" />
        <use href="#pine" transform="translate(610 444) scale(1.6)" />
        {Array.from({ length: 132 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 173) % 800}
            cy={(i * i * 7 + 13 * i) % 615}
            r={1 + (i % 4) * 0.6}
            fill="white"
            opacity=".79"
          />
        ))}
        <path fill="url(#edge)" d="M0 0H256V660H0z" />
      </svg>
    </React.Fragment>
  );
}
