"use strict";
const $ = (s, p = document) => p.querySelector(s),
  all = (s, p = document) => [...p.querySelectorAll(s)];
const m = matchMedia("(max-width:820px)"),
  rm = matchMedia("(prefers-reduced-motion:reduce)");
const cap = (n) => Math.min(1, Math.max(n, 0)),
  smooth = (n) => cap(n) ** 2 * (3 - 2 * cap(n));
const part = (n, a, b) => smooth((n - a) / (b - a));
const progress = (e) => {
  const r = e.getBoundingClientRect();
  return cap(-r.top / Math.max(1, r.height - e.firstElementChild.offsetHeight));
};
const alpha = (n, v) => (n.style.opacity = v);
const root = document.body;
let paused = false,
  frame = 0,
  playRequest = 0,
  active = -1;
const reel = $(".reel"),
  beats = all(".beat"),
  signal = $(".signal"),
  belt = $(".belt"),
  track = $(".track"),
  dusk = $(".dusk"),
  viewer = $("[data-model]"),
  letter = $(".letter"),
  paper = $(".law");
const playing = all(".loop");
function wake() {
  playRequest = 0;
  for (const v of playing) {
    const r = v.getBoundingClientRect(),
      beat = v.closest(".beat");
    const play =
      !document.hidden &&
      !paused &&
      !rm.matches &&
      !$("dialog[open]") &&
      (!beat || beat.classList.contains("show")) &&
      r.top < innerHeight &&
      r.bottom > 0 &&
      r.left < innerWidth &&
      r.right > 0;
    if (play) {
      if (!v.getAttribute("src")) v.src = v.dataset.src;
      if (v.paused) v.play().catch(() => {});
    } else if (!v.paused) v.pause();
  }
}
function requestWake() {
  if (!playRequest) playRequest = requestAnimationFrame(wake);
}
document.addEventListener("visibilitychange", requestWake);
all("[data-open]").forEach((btn) =>
  btn.addEventListener("click", () => {
    const x = document.getElementById(btn.dataset.open);
    x.showModal();
    wake();
    if (x.id === "film")
      $("video", x)
        .play()
        .catch(() => {});
  }),
);
all("dialog").forEach((x) => {
  x.addEventListener("close", () => {
    const video = $("video", x);
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
    wake();
  });
  x.addEventListener("click", (e) => {
    if (e.target.closest("a,.close") || e.target === x) x.close();
  });
});
if (reel) {
  $(".down").onclick = () =>
    scrollTo({
      top:
        reel.offsetTop +
        Math.min(
          reel.offsetHeight,
          ((active + 1) * (reel.offsetHeight - $(".reel-stage").offsetHeight)) /
            4.2,
        ),
      behavior: "smooth",
    });
  $(".pause").onclick = (e) => {
    paused = !paused;
    root.classList.toggle("paused", paused);
    const msg = paused ? "Play motion" : "Pause motion";
    e.currentTarget.setAttribute("aria-label", msg);
    e.currentTarget.title = msg;
    $(".sky").style.animationPlayState = paused ? "paused" : "running";
    wake();
    if (!paused) paintSeeds();
  };
}
let wardrobe = 0,
  manualUntil = 0;
const switches = all(".switch button");
function wear(idx) {
  wardrobe = idx;
  all(".wardrobe img").forEach((img, i) => {
    img.classList.toggle("chosen", i === idx);
    img.setAttribute("aria-hidden", i !== idx);
  });
  switches.forEach((s, i) => s.setAttribute("aria-pressed", idx === i));
}
if (belt) {
  switches.forEach(
    (s, i) =>
      (s.onclick = () => {
        manualUntil = Date.now() + 9500;
        wear(i);
      }),
  );
  wear(0);
  setInterval(() => {
    const r = $(".wardrobe").getBoundingClientRect();
    if (
      !rm.matches &&
      !document.hidden &&
      r.top < innerHeight &&
      r.bottom > 0 &&
      Date.now() > manualUntil
    )
      wear((wardrobe + 1) % 3);
  }, 3600);
}
function jump() {
  if (!belt || !location.hash) return;
  const el = document.getElementById(location.hash.slice(1));
  if (!el) return;
  if (el.classList.contains("chapter") && !m.matches && !rm.matches) {
    const index = all(".chapter").indexOf(el);
    scrollTo(
      0,
      belt.offsetTop +
        (belt.offsetHeight - belt.firstElementChild.offsetHeight) *
          (0.078 + index * 0.28),
    );
  } else el.scrollIntoView();
}
if (belt) {
  addEventListener("hashchange", jump);
  addEventListener("load", () => {
    if (location.hash) requestAnimationFrame(jump);
  });
}
function showStory() {
  const t = progress(reel) * 4.2;
  const a = Math.min(4, Math.floor(t + 0.5));
  for (const [i, b] of beats.entries()) {
    const op = i === 0 ? 1 : part(t, i - 0.69, i - 0.31);
    alpha(b, i < a - 1 ? 0 : op);
    const copy = b.querySelector("h2,.tools,.twilight>div:last-child");
    if (copy)
      alpha(
        copy,
        part(t, i - 0.46, i - 0.21) * (1 - part(t, i + 0.25, i + 0.45)),
      );
    b.classList.toggle("show", i === a);
    if (active !== a) b.inert = i !== a;
  }
  active = a;
  alpha($(".opening h1"), part(t, 0.012, 0.18) * (1 - part(t, 0.31, 0.46)));
  $(".opening .sky").style.visibility = t > 0.05 ? "hidden" : "";
  $(".opening .sun").style.setProperty(
    "--zoom",
    (m.matches ? 1 : 1.37) + 0.55 * cap(t),
  );
  $(".lightnav").classList.toggle(
    "ink",
    reel.getBoundingClientRect().bottom < 90,
  );
  $(".down").style.visibility = t > 3.94 ? "hidden" : "";
}
function productScroll() {
  const mobile = m.matches;
  if (!rm.matches) {
    const u = progress(signal);
    $(".signal .sun").style.setProperty(
      "--zoom",
      (mobile ? 1 : 1.32) + part(u, 0.05, 0.92) * (mobile ? 0.42 : 1.28),
    );
    alpha($(".signal h2"), part(u, 0.09, 0.34) * (1 - part(u, 0.74, 0.97)));
    const k = progress(belt);
    if (!mobile) {
      const p = cap((k - 0.078) / 0.84) * 3;
      const i = Math.floor(p);
      const x = i + part(p - i, 0.14, 0.89);
      track.style.transform =
        "translate3d(" +
        -x *
          ($(".chapter").offsetWidth +
            parseFloat(getComputedStyle(track).columnGap)) +
        "px,0,0)";
    } else track.style.transform = "";
  }
  const z = rm.matches ? 1 : part(progress(dusk), 0.08, 0.79),
    night = $(".dusk .amber");
  const narrow = mobile && innerHeight > 520;
  night.style.maskImage =
    "linear-gradient(to " +
    (narrow ? "bottom" : "right") +
    ",#000 " +
    (100 - z * (narrow ? 47 : 42)) +
    "%,transparent " +
    (120 - z * (narrow ? 45 : 38)) +
    "%)";
  night.style.transform = narrow
    ? "translateY(" + -27 * z + "%)"
    : "translateX(" + -24 * z + "%)";
  night.style.setProperty("--zoom", narrow ? 1.36 - 0.36 * z : 2.07 - 0.44 * z);
  const n = $(".nightcopy");
  alpha(n, part(z, 0.4, 0.97));
  n.inert = z < 0.62;
  n.style.transform = narrow
    ? "translateY(" + (10 - 10 * z) + "%)"
    : "translate(" + (18 - 18 * z) + "%,-50%)";
  const r = viewer.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0)
    viewer.dataset.turn = cap(
      (innerHeight - r.top) / (innerHeight + r.height),
    ).toFixed(3);
}
if (letter) {
  for (let h of all("h1,.by", letter)) {
    let s = h.textContent;
    h.setAttribute("aria-label", s);
    h.replaceChildren();
    [...s].forEach((c, i) => {
      const span = document.createElement("span");
      span.textContent = c;
      span.setAttribute("aria-hidden", "true");
      span.style.setProperty("--delay", i * 0.04 + "s");
      h.append(span);
    });
  }
}
const toc = all(".law aside a"),
  headings = toc.map((a) => document.getElementById(a.hash.slice(1)));
function scrollUpdate() {
  frame = 0;
  if (reel && !rm.matches) showStory();
  if (belt) productScroll();
  if (letter) {
    const r = letter.getBoundingClientRect();
    const a = rm.matches
      ? 0
      : part(-r.top / innerHeight, 0.13, 1.15) *
        part(r.bottom / innerHeight, 0.92, 1.85);
    alpha($(".glass"), a);
    for (const el of all(".letter article>p")) {
      let y = el.getBoundingClientRect().top / innerHeight;
      alpha(
        el,
        rm.matches
          ? 1
          : 0.08 + 0.92 * (1 - part(y, 0.6, 0.98)) * part(y, -0.1, 0.12),
      );
    }
  }
  if (paper) {
    let a = 0;
    headings.forEach((h, i) => {
      if (h && h.getBoundingClientRect().top < innerHeight * 0.36) a = i;
    });
    toc.forEach((e, i) => e.classList.toggle("active", i === a));
    if (active !== a && !m.matches) {
      const nav = toc[a].parentElement;
      nav.scrollTop = Math.max(0, toc[a].offsetTop - nav.clientHeight * 0.4);
    }
    active = a;
  }
  requestWake();
}
const refresh = () => {
  if (!frame) frame = requestAnimationFrame(scrollUpdate);
};
addEventListener("scroll", refresh, { passive: true });
addEventListener("resize", refresh);
addEventListener("pageshow", refresh);
rm.onchange = () => location.reload();
scrollUpdate();
// A cloud of small aluminum flecks follows the center of the physical disc.
const seeds = $("#seeds");
let raf = 0,
  visible = false,
  clock = 0,
  prev = 0,
  rnd = 17;
const random = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
const grains = Array.from({ length: 1150 }, () => [
  random() + random() + random() - 1.5,
  random(),
  random() * 6.28,
  random(),
  random(),
]);
function paintSeeds(now = performance.now()) {
  cancelAnimationFrame(raf);
  if (!seeds || !visible || rm.matches || paused || document.hidden) return;
  const c = seeds.getContext("2d"),
    r = seeds.getBoundingClientRect(),
    disk = $(".face", seeds.parentNode).getBoundingClientRect();
  const w = r.width,
    h = r.height,
    k = disk.width,
    dpr = Math.min(devicePixelRatio, 1.5);
  if (
    seeds.width !== Math.round(w * dpr) ||
    seeds.height !== Math.round(h * dpr)
  ) {
    seeds.width = Math.round(w * dpr);
    seeds.height = Math.round(h * dpr);
  }
  clock += Math.min(0.065, (now - prev) / 1000);
  prev = now;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const x0 = disk.left - r.left + k * 0.5,
    y0 = disk.top - r.top + k * 0.5;
  const opacity = reel?.querySelector("h1")
    ? 1 - part(progress(reel) * 4.2, 0.02, 0.4)
    : 1 - part(progress(signal), 0.56, 0.92);
  if (opacity > 0.01)
    for (let [a, b, angle, s, d] of grains) {
      const v = (b + clock * (0.066 + d * 0.033)) % 1,
        dist = 0.41 + v * 0.97;
      const x =
          (a * (0.21 + v * 0.54) + 0.084 * Math.sin(angle + clock + v * 5)) * k,
        y = (dist + 0.09 * Math.cos(angle + clock)) * k;
      if (x * x + y * y < k * k * 0.255) continue;
      const size = (0.009 + 0.029 * s) * k;
      c.save();
      c.translate(x0 + x, y0 - y);
      c.rotate(angle + clock * d);
      c.fillStyle =
        "rgba(40,35,31," +
        0.44 * (1 - v) * (0.45 + d) * opacity * Math.sin(v * Math.PI) +
        ")";
      c.fillRect(-size / 2, -size / 2, size, size * (0.45 + d * 0.45));
      c.restore();
    }
  raf = requestAnimationFrame(paintSeeds);
}
if (seeds) {
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    paintSeeds();
  }).observe(seeds);
  document.addEventListener("visibilitychange", () => paintSeeds());
}
// The legal footer is drawn from the Model wordmark, with a pointer-sensitive field of dots.
const field = $(".dotlogo canvas");
if (field) {
  const logo = new Image(),
    cursor = { x: -1, y: -1 };
  let spots = [],
    size = 5,
    go = false;
  function raster() {
    const w = (field.width = field.clientWidth),
      h = (field.height = field.clientHeight);
    const ctx = field.getContext("2d", { willReadFrequently: true }),
      u = w * 0.967,
      v = (u * 196) / 791;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(logo, (w - u) / 2, (h - v) / 2, u, v);
    const data = ctx.getImageData(0, 0, w, h).data;
    spots = [];
    size = Math.max(3, Math.round(w / 290));
    for (let x = 0; x < w; x += size)
      for (let y = 0; y < h; y += size)
        if (data[(y * w + x) * 4 + 3] > 125) spots.push([x, y]);
    drawDots();
  }
  function drawDots() {
    const r = field.getBoundingClientRect(),
      w = field.width,
      h = field.height,
      ctx = field.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    const left =
      cursor.x < 0
        ? w * (1.6 - 2.2 * cap((innerHeight - r.top) / (h + innerHeight)))
        : cursor.x;
    const top = cursor.y < 0 ? 0.49 * h : cursor.y;
    for (let [x, y] of spots) {
      const q = cap(1 - Math.hypot(x - left, y - top) / (0.31 * w)) ** 2;
      ctx.fillStyle = "rgba(255,255,255," + (0.17 + 0.83 * q) + ")";
      ctx.fillRect(x, y, size * (0.5 + 0.38 * q), size * (0.5 + 0.38 * q));
    }
    go = false;
  }
  const schedule = () => {
    if (!go && field.getBoundingClientRect().top < innerHeight) {
      go = true;
      requestAnimationFrame(drawDots);
    }
  };
  logo.onload = () => {
    raster();
    new ResizeObserver(raster).observe(field);
  };
  logo.src = "media/sample.svg";
  if (!rm.matches) {
    field.onpointermove = (e) => {
      cursor.x = e.offsetX;
      cursor.y = e.offsetY;
      schedule();
    };
    field.onpointerleave = () => {
      cursor.x = cursor.y = -1;
      schedule();
    };
    addEventListener("scroll", schedule, { passive: true });
  }
}
const moments = all(".moments button");
if (moments.length) {
  let current = 0,
    timer;
  const choose = (i) => {
    current = i;
    all(".phones img").forEach((img, j) => {
      img.classList.toggle("current", i === j);
      img.setAttribute("aria-hidden", i !== j);
    });
    moments.forEach((el, j) => {
      if (i === j) el.removeAttribute("aria-pressed");
      el.setAttribute("aria-pressed", i === j);
    });
    clearTimeout(timer);
    if (!rm.matches)
      timer = setTimeout(() => choose((current + 1) % moments.length), 5000);
  };
  moments.forEach((b, i) => (b.onclick = () => choose(i)));
  new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) choose(current);
      else clearTimeout(timer);
    },
    { threshold: 0.12 },
  ).observe($(".phone"));
}
