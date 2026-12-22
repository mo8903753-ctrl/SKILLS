"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s));
const passage = $(".passage"),
  frame = $(".frame"),
  scenes = all(".scene"),
  photos = all(".backdrops>div");
const motion = matchMedia("(prefers-reduced-motion:reduce)");
const clamp = (n) => Math.min(1, Math.max(0, n)),
  smooth = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const form = window.initFormation(document.querySelector(".formation"));
const pause = $(".pause"),
  sequence = all(".sequence span");
let current = -1,
  paused = false;
function playback() {
  const visible =
    current < photos.length && current >= 0
      ? photos[current].querySelector("video")
      : null;
  pause.hidden = !visible || motion.matches;
  for (const video of all(".backdrops video")) {
    if (
      video === visible &&
      !motion.matches &&
      !document.hidden &&
      !paused &&
      !$("dialog[open]")
    ) {
      if (!video.getAttribute("src")) video.src = video.dataset.src;
      if (video.paused) video.play().catch(() => {});
    } else if (!video.paused) video.pause();
  }
}
pause.onclick = () => {
  paused = !paused;
  document.body.classList.toggle("paused", paused);
  pause.title = paused ? "動画を再生" : "動画を一時停止";
  pause.setAttribute("aria-label", pause.title);
  playback();
  update();
};

// A full page of vertical travel separates the opening film and the product stage.
// All positions are derived from one playhead, including the print effect.
const canopy = photos[0],
  stage = photos[1],
  backs = $(".backdrops");
let position = 0,
  target = 0,
  follow = 0,
  timestamp = 0,
  size = 0,
  duration = 0,
  raf = 0;
const treeHold = 0.6,
  handoff = treeHold + 1,
  gripLength = 2.78;
function sceneSpan() {
  return (duration - handoff - gripLength) / (scenes.length - 2 + 0.42);
}
const wheelSteps = window.bindSceneWheel(passage, () => size, () => {
  const end = handoff + gripLength;
  const unit = sceneSpan();
  return [
    [0, 0],                                  // Painting detail
    [.38 + .20 * (end - .38), 800],          // Whole print on the platen
    [end + .06 * unit, 1350],                // Paper feed, print and reveal
    ...scenes.slice(2).map((_, i) => [end + unit * (i + 1), 790]),
    [duration + 1, 760]                      // Return to the normal page
  ];
});
function update() {
  const y = position / size;
  const slide = clamp(y - treeHold);
  const end = handoff + gripLength;
  const unit = sceneSpan();
  const t = y < end ? (y - handoff) / gripLength : 1 + (y - end) / unit;
  const index =
    y >= duration + 1
      ? -1
      : y < handoff
        ? 0
        : Math.min(scenes.length - 1, Math.max(1, Math.floor(t + 0.5)));
  const lifting = 0;
  canopy.style.transform = "translate3d(0," + -100 * lifting + "%,0)";
  canopy.style.visibility = slide >= 1 ? "hidden" : "visible";
  stage.style.visibility = t <= 1.84 ? "visible" : "hidden";
  stage.style.opacity = 1;
  const light=(index===4&&frame.dataset.print==="0")||(index===5&&frame.dataset.life==="0");
  backs.style.setProperty("--shade",light?0:smooth((t - 1.34) / 0.4));
  frame.style.setProperty("--approach",motion.matches?0:1-smooth((t-4.40)/.55));
  form(y<end ? clamp((y-.38)/(end-.38)) : t);
  scenes.forEach((el, i) => {
    const distance = t - i;
    if (i > 1) {
      const blend = motion.matches
        ? Number(i === index)
        : distance > 1
          ? 0
          : smooth((distance + 0.64) / 0.45);
      photos[i].style.opacity = blend;
      photos[i].style.visibility = blend ? "visible" : "hidden";
    }
    const textIntro = 1;
    const weight =
      i === 0
        ? textIntro * (1 - smooth((slide - 0.065) / 0.112))
        : i === 1
          ? smooth((t - 0.86) / 0.18) * (1 - smooth((t - 1.38) / 0.25))
          : smooth((distance + 0.39) / 0.26) *
            (1 - smooth((distance - 0.38) / 0.25));
    const alpha = motion.matches
      ? Number(i === index && (i !== 0 || y > 0.12))
      : i === 0 && slide >= 1
        ? 0
        : weight;
    el.style.opacity = alpha;
    el.style.visibility = alpha ? "visible" : "hidden";
    const heading = el.querySelector("h1,h2,p");
    if (!motion.matches) {
      if (i === 0) {
        el.style.transform = canopy.style.transform;
        heading.style.transform =
          "translate3d(0," + (1 - textIntro) * size * 0.13 + "px,0)";
      } else
        heading.style.transform =
          "translate3d(0," +
          -distance * size * (i === 1 ? 0.2 : 0.34) +
          "px,0)";
    } else {
      el.style.transform = "";
      heading.style.transform = "";
    }
    if (current !== index) {
      el.classList.toggle("live", index === i);
      el.inert = index !== i;
    }
  });
  sequence.forEach((e, i) =>
    e.classList.toggle(
      "is-active",
      i === Math.min(3, Math.floor(clamp((t - 1.78) / 0.66) * 4)),
    ),
  );
  $(".lightnav").classList.toggle(
    "ink",
    
      light || (y > duration + 0.92 &&
        $("footer").getBoundingClientRect().top > size * 0.075),
  );
  if (current !== index) {
    current = index;
    playback();
  }
  pause.hidden =
    motion.matches ||
    !photos[index]?.querySelector("video") ||
    (index === 0 && slide > 0.015);
}
// Damping for continuous inputs only. A wheel segment is already eased.
function advance(now) {
  raf = 0;
  const dt = Math.max(1, Math.min(48, now - timestamp));
  timestamp = now;
  const gain = 1 - Math.exp(-dt / 51);
  follow += (target - follow) * gain;
  position += (follow - position) * gain;
  if (Math.abs(target - position) < 0.23 && Math.abs(target - follow) < 0.23)
    position = follow = target;
  update();
  if (position !== target || follow !== target)
    raf = requestAnimationFrame(advance);
}
function sync() {
  cancelAnimationFrame(raf);
  raf = 0;
  size = Math.max(1, frame.offsetHeight);
  duration = passage.offsetHeight / size - 1;
  position =
    follow =
    target =
      Math.max(0, -passage.getBoundingClientRect().top);
  update();
}
function schedule() {
  target = Math.max(0, -passage.getBoundingClientRect().top);
  if (wheelSteps.active) {
    cancelAnimationFrame(raf);
    raf = 0;
    position = follow = target;
    update();
    return;
  }
  if (
    motion.matches ||
    target > size * 5.9 ||
    Math.abs(target - position) > size * 4.6
  ) {
    sync();
    return;
  }
  if (!raf) {
    timestamp = performance.now() - 12;
    raf = requestAnimationFrame(advance);
  }
}
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", sync);
addEventListener("pageshow", () => {
  sync();
  playback();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) sync();
  playback();
});
motion.onchange = () => {
  sync();
  playback();
};
for (const block of all(".picks")) {
  const pics = all(
    block.dataset.picks === "life" ? ".life > *" : ".phoneStack img",
  );
  const actions = [...block.querySelectorAll("button")];
  function select(index) {
    if(block.dataset.picks==="life"){
      frame.dataset.life=String(index);
      const intro=index===0;
      const chapter=block.closest('.scene');
      chapter.querySelector('h2').textContent=intro?'全体を見る':'次の場面。';
      const cta=block.querySelector('a');
      cta.href=intro?'product.html#voice':'product.html#day';
      cta.textContent=intro?'モデルを比較する':'次の場面を見る ↗';
    }else frame.dataset.print=String(index);
    pics.forEach((p, i) => {
      p.classList.toggle("chosen", i === index);
      p.setAttribute("aria-hidden", i !== index);
    });
    actions.forEach((b, i) => b.setAttribute("aria-pressed", i === index));
    if(size)update();
  }
  actions.forEach((btn, i) => {
    btn.onclick = () => select(i);
    btn.onkeydown = (e) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
        return;
      e.preventDefault();
      const next =
        (i +
          (["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1) +
          actions.length) %
        actions.length;
      actions[next].focus({ preventScroll: true });
      select(next);
    };
  });
}
for (let b of all("[data-open]"))
  b.onclick = () => {
    const dialog = document.getElementById(b.dataset.open);
    dialog.showModal();
    playback();
    update();
  };
for (let d of all("dialog")) {
  d.onclick = (e) => {
    if (e.target === d || e.target.closest("a,.close")) d.close();
  };
  d.onclose = () => {
    playback();
    update();
  };
}
sync();
