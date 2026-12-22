'use strict';
// Insert two runs into the original pinned chapters. Their lengths are measured in viewports.
// The wall controller and every original transition continue using their original local time.
window.FormStories = {
  create(wallLength) {
    const $ = (s, el = document) => el.querySelector(s),
      all = (s, el = document) => [...el.querySelectorAll(s)];
    const clamp = (t) => Math.min(1, Math.max(0, t)),
      part = (t, a, b) => clamp((t - a) / (b - a));
    const ease = (t) => t * t * (3 - 2 * t);
    const sections = all('.story');
    const reduced = matchMedia('(prefers-reduced-motion:reduce)');
    const firstStart = 5.44,
      firstSpan = 10.2,
      secondStart = 14.68 + firstSpan + wallLength,
      secondSpan = 6.1;
    const totalSpan = firstSpan + secondSpan;
    const starts = [
      firstStart,
      firstStart + 1.85,
      firstStart + 4.64,
      firstStart + 7.01,
      secondStart,
      secondStart + 2.57,
    ];
    const targets = Object.fromEntries(sections.map((el, i) => [el.id, starts[i] + 1.03]));
    document.documentElement.style.setProperty('--new-distance', totalSpan * 100 + 'vh');
    function clock(t) {
      return (
        t -
        Math.min(firstSpan, Math.max(0, t - firstStart)) -
        Math.min(secondSpan, Math.max(0, t - secondStart))
      );
    }
    const tracks = sections.map((el, i) => ({
      el,
      inner: $('.story-inner', el),
      start: starts[i],
      buttons: all('[data-state]', el),
      index: -1,
      previous: -1,
      manual: false,
      top: 0,
      height: 0,
      view: 0,
    }));
    const dial = $('.sundial'),
      inks = $('.inkmark'),
      counter = $('.craft-rule output');
    const split = $('.split-view'),
      slider = $('input', split);
    function setSplit(value) {
      const v = Math.max(28, Math.min(72, value));
      split.style.setProperty('--split', v + '%');
      slider.value = Math.round(v);
      slider.setAttribute('aria-valuetext', Math.round(v) + '% LCD, ' + Math.round(100 - v) + '% Form');
    }
    slider.oninput = () => {
      tracks[0].manual = true;
      setSplit(Number(slider.value));
    };
    slider.onpointerdown = () => {
      tracks[0].manual = true;
    };
    const portrait = $('.portrait-print'),
      lens = $('.lens'),
      portraits = all('img', portrait);
    let point = [0.435, 0.37],
      magnifying = false;
    function loupe(x, y) {
      const r = portrait.getBoundingClientRect(),
        w = r.width,
        h = r.height;
      if (!w || !h) return;
      const size = lens.offsetWidth,
        zoom = 2.22;
      x = Math.max(0.08, Math.min(0.92, x));
      y = Math.max(0.08, Math.min(0.92, y));
      lens.style.left = x * 100 + '%';
      lens.style.top = y * 100 + '%';
      lens.style.backgroundSize = w * zoom + 'px ' + h * zoom + 'px';
      lens.style.backgroundPosition = size / 2 - x * w * zoom + 'px ' + (size / 2 - y * h * zoom) + 'px';
    }
    portrait.onpointermove = (e) => {
      if (e.pointerType === 'touch') return;
      const b = portrait.getBoundingClientRect();
      magnifying = true;
      portrait.classList.add('studying');
      loupe((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
    };
    portrait.onpointerleave = () => {
      magnifying = false;
      portrait.classList.remove('studying');
      loupe(...point);
    };
    portrait.onclick = (e) => {
      portrait.classList.add('studying');
      clearTimeout(portrait.endTimer);
      portrait.endTimer = setTimeout(() => {
        if (!magnifying) portrait.classList.remove('studying');
      }, 2500);
      const b = portrait.getBoundingClientRect();
      loupe((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
    };
    const layers = [
      null,
      portraits,
      all('.detail-plates figure'),
      all('.season-plates img'),
      all('.editions>div'),
    ];
    const caption = all('.craft-notes p');
    const press = $('#reviews'),
      pressArt = $('.press-art'),
      links = all('[data-press]', press);
    // The same six covers are used at every breakpoint, including the compact reader.
    const covers = links.map((link) => {
      const panel = $('.press-cover', link);
      panel.setAttribute('aria-hidden', 'true');
      pressArt.append(panel);
      return panel;
    });
    const pager = $('.review-pager'),
      number = (n) => String(n).padStart(2, '0');
    function reveal(slides, i, last, type) {
      const next = slides[i],
        previous = slides[last];
      slides.forEach((el, j) => {
        el.getAnimations()
          .filter((a) => a.id === 'print-change')
          .forEach((a) => a.cancel());
        el.classList.toggle('live', j === i);
        el.classList.toggle('under', j === last);
        el.setAttribute('aria-hidden', String(i !== j));
      });
      if (!previous || reduced.matches) return;
      const forward =
        (last === slides.length - 1 && i === 0) || (i > last && !(last === 0 && i === slides.length - 1));
      const paint = (el, frames, time) =>
        el.animate(frames, { id: 'print-change', duration: time, easing: 'cubic-bezier(.32,0,.12,1)' });
      if (type === 1) {
        // Register both exposures on the same pixels as the print is scanned.
        paint(
          next,
          [
            { clipPath: forward ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)' },
            { clipPath: 'inset(0 0 0 0)' },
          ],
          640,
        );
      } else if (type === 3) {
        paint(next, [{ opacity: 0 }, { opacity: 1 }], 790);
      } else if (type === 2) {
        const from = forward
          ? 'polygon(112% 0,112% 0,100% 100%,100% 100%)'
          : 'polygon(0 0,0 0,-12% 100%,-12% 100%)';
        paint(next, [{ clipPath: from }, { clipPath: 'polygon(0 0,100% 0,100% 100%,0 100%)' }], 650);
      } else if (type === 4) {
        paint(
          next,
          [
            { transform: 'translate(21%,-6%) rotate(12deg)' },
            { transform: 'translate(30%,-10%) rotate(16deg)', offset: 0.3 },
            { transform: 'translate(-3%,3%) rotate(-7deg)' },
          ],
          720,
        );
      } else {
        const direction = forward ? 1 : -1;
        paint(
          previous,
          [
            { zIndex: 3, transform: 'none' },
            {
              zIndex: 3,
              transform: 'translate(' + -direction * 13 + '%,-114%) rotate(' + -direction * 7 + 'deg)',
            },
          ],
          550,
        );
        paint(next, [{ transform: 'translateY(16%) scale(1.04)' }, { transform: 'none' }], 660);
      }
    }
    function selectPress(i) {
      const last = tracks[5].index;
      if (last === i) return;
      tracks[5].index = i;
      press.dataset.selected = i;
      pressArt.href = links[i].href;
      pressArt.setAttribute('aria-label', links[i].getAttribute('aria-label'));
      const video = i >= 2;
      $('.press-action').textContent = video ? 'Watch video' : 'Read ' + (i === 0 ? 'review' : 'feature');
      $('output', pager).value = number(i + 1) + ' / ' + number(links.length);
      $('em', pager).textContent = $('.author', links[i]).firstChild.textContent;
      links.forEach((link, n) => link.classList.toggle('active', n === i));
      reveal(covers, i, last, 5);
    }
    function browse(step) {
      tracks[5].manual = true;
      selectPress((tracks[5].index + step + links.length) % links.length);
    }
    all('[data-review]').forEach((b) => (b.onclick = () => browse(+b.dataset.review)));
    links.forEach((link, i) => {
      const go = () => {
        tracks[5].manual = true;
        selectPress(i);
      };
      link.onpointermove = (e) => {
        if (e.pointerType !== 'touch') go();
      };
      link.onfocus = go;
    });
    pressArt.onfocus = () => {
      tracks[5].manual = true;
    };
    pressArt.onpointermove = (e) => {
      if (e.pointerType === 'mouse') tracks[5].manual = true;
    };
    // Swipe the reader independently of vertical page travel.
    let down;
    pressArt.addEventListener(
      'touchstart',
      (e) => {
        down = e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true },
    );
    pressArt.addEventListener(
      'touchend',
      (e) => {
        if (!down) return;
        const dx = e.changedTouches[0].clientX - down.clientX,
          dy = e.changedTouches[0].clientY - down.clientY;
        down = null;
        if (Math.abs(dx) > Math.max(38, Math.abs(dy) * 1.3)) {
          if (e.cancelable) e.preventDefault();
          browse(dx < 0 ? 1 : -1);
        }
      },
      { passive: false },
    );
    function select(tr, i) {
      if (tr.index === i) return;
      const last = tr.index;
      tr.index = i;
      tr.el.dataset.selected = i;
      const k = tracks.indexOf(tr);
      tr.buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === i));
      if (k === 4) layers[k].forEach((el, j) => el.style.setProperty('--order', (j - i + 4) % 4));
      if (k === 2) counter.value = number(i + 1) + ' / 03';
      if (k === 3) {
        dial.style.rotate = i * 105 + 'deg';
        if (
          !tr.el.inert &&
          (tr.el.style.visibility === 'visible' || document.elementFromPoint(2, 30)?.closest('#battery'))
        ) {
          $('.brand').classList.toggle('reverse-mark', i === 3);
        }
      }
      if (k === 1) inks.style.rotate = i * 90 + 'deg';
      if (layers[k]) reveal(layers[k], i, last, k);
      if (k === 1) {
        lens.style.backgroundImage = 'url("' + portraits[i].getAttribute('src') + '")';
        if (!magnifying) loupe(...point);
      }
      if (k === 2)
        caption.forEach((el, n) => {
          el.classList.toggle('live', i === n);
          el.setAttribute('aria-hidden', String(i !== n));
        });
    }
    tracks.forEach((t, k) => {
      t.buttons.forEach((b, i) => {
        b.onclick = () => {
          t.manual = true;
          select(t, i);
        };
      });
      t.el.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || (!t.buttons.length && k !== 5)) return;
        const step = e.key === 'ArrowLeft' ? -1 : 1;
        if (k === 5) {
          e.preventDefault();
          browse(step);
          if (e.target.closest('[data-press]')) links[t.index].focus({ preventScroll: true });
        } else if (e.target.closest('[data-state]')) {
          e.preventDefault();
          const b = t.buttons[(t.index + step + t.buttons.length) % t.buttons.length];
          b.focus({ preventScroll: true });
          b.click();
        }
      });
      if (k === 4) {
        const rack = $('.editions');
        rack.addEventListener('click', () => {
          t.manual = true;
          select(t, (t.index + 1) % 4);
        });
      }
    });
    let visibleIndex = -1,
      stationarySince = 0;
    // If the visitor pauses on a chapter, its sequence continues until they take control.
    function activate(k) {
      if (visibleIndex === k) return;
      if (visibleIndex >= 0) tracks[visibleIndex].manual = false;
      visibleIndex = k;
      stationarySince = performance.now();
    }
    const restart = () => {
      stationarySince = performance.now();
    };
    window.addEventListener('scroll', restart, { passive: true });
    document.addEventListener('visibilitychange', restart);
    document.addEventListener('focusout', restart);
    setInterval(() => {
      if (visibleIndex < 1 || document.hidden || reduced.matches || document.querySelector('dialog[open]'))
        return;
      const tr = tracks[visibleIndex];
      if (
        tr.manual ||
        (visibleIndex === 3 && tr.zooming) ||
        tr.el.matches(':focus-within') ||
        (visibleIndex === 1 && magnifying) ||
        performance.now() - stationarySince < 3450
      )
        return;
      if (visibleIndex === 5) selectPress((tr.index + 1) % links.length);
      else select(tr, (tr.index + 1) % tr.buttons.length);
      stationarySince = performance.now();
    }, 500);
    function run(k, v) {
      const t = tracks[k];
      const n = k === 5 ? links.length : t.buttons.length;
      const index = Math.min(n - 1, Math.floor(v * n));
      t.inner.style.setProperty('--travel', v);
      if (k === 0) {
        if (!t.manual) setSplit(50 + 11 * Math.sin((v - 0.2) * Math.PI * 1.4));
        return;
      }

      if (t.previous !== index) {
        if (t.previous >= 0 && !t.el.querySelector(':focus-visible')) t.manual = false;
        t.previous = index;
        if (!t.manual) {
          if (k === 5) selectPress(index);
          else select(t, index);
        }
        stationarySince = performance.now();
      }
    }
    function reset() {
      for (const [k, t] of tracks.entries()) {
        t.el.removeAttribute('style');
        t.el.inert = false;

        t.inner.removeAttribute('style');
        t.index = -1;
        t.previous = -1;
        t.zooming = false;
        t.manual = false;
        if (k === 5) selectPress(0);
        else if (k === 0) setSplit(50);
        else select(t, 0);
      }
      activate(-1);
      measure();
    }
    function measure() {
      for (const t of tracks) {
        t.top = t.el.offsetTop;
        t.height = t.el.offsetHeight;
        t.view = t.inner.offsetHeight;
      }
      loupe(...point);
      measureAperture();
    }
    function narrow(y, staticView) {
      let active = -1;
      for (const [k, t] of tracks.entries()) {
        const top = t.top - y,
          span = t.height - t.view;
        const inView = top < innerHeight && top + t.height > 0;

        if (!inView) continue;
        if (top < innerHeight * 0.54 && top + t.height > innerHeight * 0.46) active = k;
        if (staticView) continue;
        t.inner.style.setProperty('--intro', ease(part(top / innerHeight, 0.02, 0.9)));
        t.inner.style.setProperty('--lag', ease(part(top / innerHeight, 0, 0.72)));
        if (k === 5 && span < 40) continue;
        run(k, span > 20 ? part(-top / span, 0.03, 0.96) : part(-top / innerHeight, -0.61, 0.39));
      }
      activate(active);
    }
    // Section cuts are driven by scroll position in either direction.
    function edge(k, progress, exit) {
      const a = 1 - progress;
      if (progress === 1 && exit === 0) return 'none';
      switch (k) {
        case 0:
          return 'polygon(0 ' + a * 118 + '%,45% ' + a * 100 + '%,100% ' + a * 124 + '%,100% 125%,0 125%)';
        case 1:
          return 'circle(' + progress * 94 + '% at 50% 62%)';
        case 2:
          return 'polygon(' + a * 119 + '% 0,120% 0,120% 100%,' + a * 100 + '% 100%)';
        case 3:
          return 'polygon(0 ' + a * 121 + '%,70% ' + a * 100 + '%,100% ' + a * 107 + '%,100% 125%,0 125%)';
        case 4:
          return (
            'polygon(0 ' +
            a * 56 +
            '%,37% ' +
            a * 47 +
            '%,100% ' +
            a * 56 +
            '%,100% ' +
            (100 - a * 44) +
            '%,37% ' +
            (100 - a * 53) +
            '%,0 ' +
            (100 - a * 44) +
            '%)'
          );
        default: {
          const y = 100 * (1 - exit);
          return (
            'polygon(0 ' +
            a * 121 +
            '%,76% ' +
            a * 100 +
            '%,100% ' +
            a * 114 +
            '%,100% ' +
            (y + exit * (1 - exit) * 28) +
            '%,22% ' +
            (y - exit * (1 - exit) * 39) +
            '%,0 ' +
            (y + exit * (1 - exit) * 16) +
            '%)'
          );
        }
      }
    }
    // All four camera plates share a 624 × 468 opening centred on (1440, 1024).
    // Set the crop and the canyon camera from the same rectangle, including on resize.
    const plate = $('.season-plates');
    let aperture;
    function measureAperture() {
      const width = plate.offsetWidth,
        height = plate.offsetHeight;
      const stacked = getComputedStyle(plate).position === 'relative';
      const scale = stacked
        ? Math.min(width / 1152, height / 1090)
        : Math.max(width / 3450, Math.min(width / 2048, height / 1040));
      const x = width * (stacked ? 0.5 : 0.7),
        y = height * (stacked ? 0.46 : 0.5);
      const px = (name, v) => plate.style.setProperty('--wall-' + name, v + 'px');
      px('width', 2496 * scale);
      px('height', 2304 * scale);
      px('left', x - 1440 * scale);
      px('top', y - 1024 * scale);
      aperture = { x, y, w: 624 * scale, h: 468 * scale };
    }
    function enterCanyon(y, scene, art) {
      if (y >= 7.54) {
        scene.style.zIndex = '';
        scene.style.clipPath = 'none';
        art.style.transform = 'none';
        return;
      }
      const { x, y: cy, w, h } = aperture;
      const W = innerWidth,
        H = innerHeight;
      const move = ease(part(y, 6.24, 7.54));
      const scale = 1 + (Math.max(W / w, H / h) * 1.015 - 1) * move;
      const dx = move * (W / 2 - x),
        dy = move * (H / 2 - cy);
      const cx = x + dx,
        centerY = cy + dy;
      const windowWidth = w * scale,
        windowHeight = h * scale;
      const wall = tracks[3].inner;
      wall.style.transformOrigin = x + 'px ' + cy + 'px';
      wall.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + scale + ')';
      // Replace the winter print in place before the view expands to the full canyon.
      const open = ease(part(y, 5.84, 6.27));
      const left = cx - windowWidth / 2,
        right = cx + windowWidth / 2;
      const top = centerY + windowHeight * (0.5 - open),
        bottom = centerY + windowHeight / 2;
      scene.style.zIndex = '5';
      scene.style.clipPath =
        'inset(' + top + 'px ' + (W - right) + 'px ' + (H - bottom) + 'px ' + left + 'px)';
      // Fill the visible crop even when the frame and viewport have different aspect ratios.
      const fit = Math.max(
        Math.min((windowWidth + 3) / W, 1 + (2 * Math.abs(cx - W / 2)) / W),
        Math.min((windowHeight + 3) / H, 1 + (2 * Math.abs(centerY - H / 2)) / H),
      );
      wall.style.setProperty('--push', move);
      art.style.transform =
        'translate3d(' + (cx - W / 2) + 'px,' + (centerY - H / 2) + 'px,0) scale(' + fit + ')';
    }
    function wide(y, brand) {
      let active = -1;
      for (const [k, t] of tracks.entries()) {
        const end = k === 3 ? firstStart + firstSpan : k === 5 ? secondStart + secondSpan : starts[k + 1];
        const outEnd = end + (k === 3 ? 2.1 : k === 5 ? 1.7 : 0.84);
        if (y <= t.start || y >= outEnd) {
          if (t.el.style.visibility !== 'hidden') {
            t.el.style.visibility = 'hidden';
            t.el.inert = true;
          }
          continue;
        }
        const start = ease(part(y, t.start, t.start + 0.82));
        const exit = ease(part(y, end + (k === 5 ? 0.78 : 0), outEnd));
        const visible = start > 0.5 && (k === 3 ? exit < 0.985 : k === 5 ? exit < 0.55 : y < end + 0.41);
        if (t.el.inert !== !visible) t.el.inert = !visible;
        if (visible) active = k;
        t.el.style.visibility = 'visible';
        t.el.style.clipPath = edge(k, start, k === 5 ? exit : 0);
        const intro = 1 - ease(part(y, t.start + 0.09, t.start + 0.92));
        const lag = 1 - ease(part(y, t.start + 0.22, t.start + 1.01));
        t.inner.style.setProperty('--intro', intro);
        t.inner.style.setProperty('--lag', lag);
        t.inner.style.setProperty('--away', k === 3 ? 0 : exit);
        if (k === 3) t.zooming = y > end;
        if (k === 3 && y <= end + 0.361) {
          t.inner.style.setProperty('--push', 0);
          t.inner.style.transformOrigin = '69% 50%';
          t.inner.style.transform = 'scale(' + (1 + intro * 0.22) + ')';
        }
        run(k, part(y, t.start + 0.9, end - 0.08));
      }
      activate(active);
      if (active < 0) return false;
      brand.classList.toggle(
        'reverse-mark',
        active === 1 || active === 4 || (active === 3 && tracks[3].index === 3),
      );
      return true;
    }
    const process = () =>
      '<section class="process"><h2 id="sheet-heading">From words to art</h2><p>Inspect each stage of this sample sequence.</p><div>' +
      ['prompt', 'result', 'send']
        .map(
          (name, i) =>
            '<figure><img src="media/chapters/' +
            name +
            '.webp" alt="' +
            [
              'Process study',
              'Process study',
              'Process study',
            ][i] +
            '"><figcaption>' +
            ['Describe it', 'Review it', 'Send it'][i] +
            '</figcaption></figure>',
        )
        .join('') +
      '</div><a href="./destination.html#app">Get the free app ↗</a></section>';
    return { enterCanyon, firstSpan, totalSpan, targets, clock, reset, measure, narrow, wide, process };
  },
};
