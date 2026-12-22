'use strict';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const part = (x, a, b) => clamp((x - a) / (b - a));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const flowQuery = matchMedia('(max-width:900px),(max-aspect-ratio:1/1),(prefers-reduced-motion:reduce)');
  const reduceQuery = matchMedia('(prefers-reduced-motion:reduce)');
  const arrow = '<svg aria-hidden="true" viewBox="0 0 104 100"><use href="#arrow"/></svg>';
  const base = './destination.html#';
  const models = [
    {
      id: 7,
      size: '—',
      price: '—',
      position: 'Study',
      res: '—',
      dims: '—',
      shot: 'mini',
      copy: 'Select this view to inspect the sample.',
    },
    {
      id: 13,
      size: '—',
      price: '—',
      position: 'Study',
      res: '—',
      dims: '—',
      shot: 'desk',
      copy: 'Select this view to inspect the sample.',
    },
    {
      id: 31,
      size: '—',
      price: '—',
      position: 'Study',
      res: '—',
      dims: '—',
      shot: 'bedroom',
      copy: 'Select this view to inspect the sample.',
    },
  ];
  const ideas = [
    [
      'Study 1',
      'Study 2',
      'art0',
      'Inspect the selected composition and move between the different views.',
    ],
    [
      'Study 3',
      'Study 4',
      'art1',
      'Inspect the selected composition and move between the different views.',
    ],
    [
      'Study 5',
      'Study 6',
      'art2',
      'Inspect the selected composition and move between the different views.',
    ],
    [
      'Study 7',
      'Study 8',
      'art3',
      'Inspect the selected composition and move between the different views.',
    ],
    [
      'Study 9',
      'Study 10',
      'art4',
      'Inspect the selected composition and move between the different views.',
    ],
    [
      'Study 11',
      'Study 12',
      'art5',
      'Inspect the selected composition and move between the different views.',
    ],
  ];
  const action = (label, attr) => '<button class="action" ' + attr + '>' + label + arrow + '</button>';
  const link = (label, url) => '<a class="action" href="' + base + url + '">' + label + arrow + '</a>';
  const img = (name, alt = '') => '<img src="media/' + name + '.webp" alt="' + alt + '">';
  const heading = (text) => '<h2 id="sheet-heading">' + text + '</h2>';
  const stock = (m) => (m.id === 13 ? 'Sample A' : 'Sample B');
  const gs = window.gsap;
  const menu = $('#menu'),
    toggle = $('#toggle'),
    sheet = $('#sheet'),
    film = $('#film'),
    movie = $('video', film),
    reel = $('.preview video');
  const scenes = $$('.scene');
  let flow = flowQuery.matches,
    reduced = reduceQuery.matches,
    navOpen = false,
    lastFocus,
    smooth,
    galleryActive = -1,
    selectedIndex = -1;
  let W = innerWidth,
    H = innerHeight,
    px = 0.5,
    py = 0.5,
    tx = 0.5,
    ty = 0.5,
    dirty = true,
    lastY = -1,
    playing = false;
  const points = {
    home: 0,
    spaces: 1.68,
    craft: 5.04,
    paper: 6.86,
    art: 9.62,
    ideas: 13.06,
    shop: 16.52,
    support: 19.78,
    footer: 21.3,
  };
  const shopStart = 16.55,
    shopEnd = 18.18;
  const each = (selector, fn) => $$(selector).forEach(fn);
  each('.action,.support>*,.biglinks a', (e) => e.insertAdjacentHTML('beforeend', arrow));
  // The physical frame stays fixed. Only the pixels inside its aperture change.
  const mockPrint = (shot) =>
    '<span class="framed"><img class="body-photo" src="media/13-wood.webp" alt="Form 13"><span class="window">' +
    img(shot) +
    '</span></span>';
  $('.features').innerHTML = ideas
    .map(
      ([name, tag, shot], i) =>
        '<button class="feature" data-idea="' +
        i +
        '"><span>' +
        (i + 1) +
        '</span>' +
        mockPrint(shot) +
        '<span>' +
        name +
        '</span><span>' +
        tag +
        '</span></button>',
    )
    .join('');
  $('.feature-print .window').innerHTML = ideas.map((v) => img(v[2])).join('');
  const presentation = (m, finish = 'wood') => {
    const wall = m.id === 7 ? 6 : m.id === 13 ? 7 : 8;
    return (
      '<span class="home-study size-' +
      m.id +
      '"><img class="surface" alt="" src="media/art' +
      wall +
      '.webp"><img class="hardware" alt="Form ' +
      m.id +
      ' in a room" src="media/' +
      m.id +
      '-' +
      finish +
      '.webp"></span>'
    );
  };
  $('.product-track').innerHTML = models
    .map(
      (m) =>
        '<button class="product" data-model="' +
        m.id +
        '"><figure>' +
        presentation(m, m.id === 31 ? 'horizontal' : 'wood') +
        '</figure><span class="product-name"><span>Form ' +
        m.id +
        ' · ' +
        m.size +
        '</span>' +
        arrow +
        '</span><small>' +
        m.price +
        ' &nbsp; / &nbsp; ' +
        stock(m) +
        '</small></button>',
    )
    .join('');
  $('#year').textContent = new Date().getFullYear();
  let hovered = -1;
  const galleryPhotos = $$('.feature-print .window img');
  const shutter = [
    'polygon(0 0, 49% 0, 100% 0, 100% 0, 100% 2%, 51% -32%, 0 1%, 0 0)',
    'polygon(0 99%, 52% 120%, 100% 99%, 100% 100%, 100% 100%, 50% 100%, 0 100%, 0 100%)',
    'polygon(0 0, 0% 0, 1% 0, -23% 39%, 0% 100%, 0 100%, 0 100%, 0 58%)',
    'polygon(100% 0,100% 0,100% 0,100% 65%,100% 100%,100% 100%,100% 100%,119% 51%)',
    'polygon(0 52%,36% 52%,100% 52%,100% 52%,100% 52%,36% 52%,0 52%,0 52%)',
    'polygon(52% 0,52% 0,52% 0,52% 64%,52% 100%,52% 100%,52% 100%,52% 64%)',
  ];
  const reveal = 'polygon(0 0,49% 0,100% 0,100% 40%,100% 100%,51% 100%,0 100%,0 58%)';
  function showIdea(i) {
    if (i === galleryActive || i < 0) return;
    const old = galleryActive;
    galleryActive = i;
    $$('.feature').forEach((item, k) => item.classList.toggle('chosen', i === k));
    $('.idea-index').textContent = '0' + (i + 1) + ' — 0' + ideas.length;
    $('.feature-print').setAttribute('aria-label', 'Explore ' + ideas[i][0]);
    if (flow) return;
    gs.killTweensOf(galleryPhotos);
    for (const [k, item] of galleryPhotos.entries()) {
      gs.set(item, {
        opacity: k === i || k === old ? 1 : 0,
        zIndex: k === i ? 2 : k === old ? 1 : 0,
        clipPath: reveal,
        scale: 1,
      });
    }
    if (old !== -1)
      gs.fromTo(
        galleryPhotos[i],
        { clipPath: shutter[i], scale: 1.12 },
        { clipPath: reveal, scale: 1, ease: 'power3.inOut', duration: 0.55 },
      );
  }
  $('.feature-print').onclick = () => openModal(sheet, info(galleryActive));
  each('.feature', (el, i) => {
    el.onpointermove = () => {
      if (!flow && (hovered !== i || galleryActive !== i)) {
        hovered = i;
        showIdea(i);
      }
    };
    el.onfocus = () => {
      if (!flow) showIdea(i);
    };
  });
  $('.features').onscroll = () => {
    if (!flow) return;
    const offsets = $$('.feature').map((e) => {
      const b = e.getBoundingClientRect();
      return Math.abs(b.left + b.width / 2 - W / 2);
    });
    showIdea(offsets.indexOf(Math.min(...offsets)));
  };
  const zoom = $('#zoom');
  let currentModel,
    currentFinish = 'wood',
    currentView = 'front';
  function productViewer(m) {
    currentModel = m;
    currentFinish = 'wood';
    currentView = 'front';
    return (
      '<figure class="model-shot" data-shape="' +
      m.id +
      '"><button class="big-view" data-enlarge aria-label="Enlarge Form ' +
      m.id +
      '">' +
      img(m.id + '-wood', 'Form ' + m.id + ' in walnut') +
      '</button><div class="angles" aria-label="Product views">' +
      [
        ['front', 'Front'],
        ['angle', m.id === 13 ? 'Walnut angle' : 'Angle'],
        ['room', 'In a room'],
        ['detail', 'Detail'],
      ]
        .map(
          ([v, n]) =>
            '<button data-view="' + v + '" aria-pressed="' + (v === 'front') + '">' + n + '</button>',
        )
        .join('') +
      '</div></figure>'
    );
  }
  function showView(view, key) {
    if (key) currentFinish = key.split('-')[1];
    currentView = view;
    const el = $('.big-view'),
      m = currentModel,
      id = m.id;
    if (view === 'angle' && id === 13 && currentFinish !== 'wood') {
      currentFinish = 'wood';
      each('[data-finish]', (b) => b.setAttribute('aria-pressed', b.dataset.finish === '13-wood'));
    }
    const name = id + '-' + currentFinish;
    let asset = img(name, 'Form ' + id + ' front');
    if (view === 'angle') {
      const version = currentFinish === 'wood' ? id + '-angle' : name + '-angle';
      asset = img(version, 'Form ' + id + ' at an angle');
    }
    if (view === 'room') asset = presentation(m, currentFinish);
    if (view === 'detail') asset = img(name, 'Form ' + id + ' surface detail');
    el.dataset.view = view;
    el.innerHTML = asset;
    el.classList.toggle('detail-view', view === 'detail');
    each('.angles button', (btn) => btn.setAttribute('aria-pressed', btn.dataset.view === view));
    if (!reduced)
      gs.fromTo(
        el.firstElementChild,
        { clipPath: 'polygon(0 0,0 0,0 66%,0 100%,0 100%)' },
        {
          clipPath: 'polygon(0 0,100% 0,100% 66%,100% 100%,0 100%)',
          duration: 0.38,
          ease: 'power2.out',
          clearProps: 'clipPath',
        },
      );
    $('.detail').scrollTop = 0;
  }
  function enlarge() {
    const stage = $('.zoom-stage');
    stage.innerHTML = $('.big-view').innerHTML;
    stage.firstElementChild.removeAttribute('style');
    stage.classList.remove('closer');
    stage.style.setProperty('--x', '50%');
    stage.style.setProperty('--y', '50%');
    zoom.showModal();
    lock();
    if (currentView === 'detail') stage.classList.add('closer');
  }
  $('.zoom-stage').onclick = (e) => {
    const el = e.currentTarget;
    el.style.setProperty('--x', (e.clientX / innerWidth) * 100 + '%');
    el.style.setProperty('--y', (e.clientY / innerHeight) * 100 + '%');
    el.classList.toggle('closer');
  };
  $('.zoom-stage').onpointermove = (e) => {
    if (e.pointerType !== 'mouse') return;
    e.currentTarget.style.setProperty('--x', (e.clientX / innerWidth) * 100 + '%');
    e.currentTarget.style.setProperty('--y', (e.clientY / innerHeight) * 100 + '%');
  };
  $('.close', zoom).onclick = () => zoom.close();
  zoom.onclose = lock;
  const movieButton = $('.movie-action');
  const movieIcon = () => {
    movieButton.classList.toggle('stopped', movie.paused);
    $('span', movieButton).textContent = movie.paused ? 'Play' : 'Pause';
    movieButton.setAttribute('aria-label', (movie.paused ? 'Play' : 'Pause') + ' film');
  };
  movie.onplay = movie.onpause = movieIcon;
  movieButton.onclick = () => (movie.paused ? movie.play().catch(() => {}) : movie.pause());
  film.onpointermove = (e) => {
    if (flow) return;
    movieButton.style.left = e.clientX + 'px';
    movieButton.style.top = e.clientY + 'px';
    movieButton.classList.toggle('away', e.clientY > H - 76 || e.target.closest('.close') !== null);
  };
  const guide = $('.dot-guide');
  each('.product,.feature-print', (item) => {
    item.addEventListener('pointerenter', (e) => {
      if (!flow && e.pointerType === 'mouse') guide.classList.add('seen');
    });
    item.addEventListener('pointerleave', () => guide.classList.remove('seen'));
    item.addEventListener('pointermove', (e) => {
      guide.style.left = e.clientX + 'px';
      guide.style.top = e.clientY + 'px';
    });
    item.addEventListener('click', () => guide.classList.remove('seen'));
  });
  each('.support>*', (row) => row.insertAdjacentHTML('afterbegin', arrow));
  function productPage(m) {
    const finishes = ['Walnut', m.id === 13 ? 'White' : 'Silver', 'Black'];
    const attrs = [
      ['Screen', m.size + ''],
      ['Resolution', m.res],
      ['Dimensions (mm)', m.dims],
      ['Placement', m.position],
      ['Charging', '—'],
    ];
    return (
      productViewer(m) +
      '<section><span>' +
      stock(m) +
      ' &nbsp; / &nbsp; ' +
      m.price +
      ' USD</span>' +
      heading('Form ' + m.id) +
      '<p>' +
      m.copy +
      '</p><div class="finish" aria-label="Preview a finish">' +
      finishes
        .map(
          (n, i) =>
            '<button aria-pressed="' +
            (i === 0) +
            '" data-finish="' +
            m.id +
            '-' +
            ['wood', 'pale', 'black'][i] +
            '">' +
            n +
            '</button>',
        )
        .join('') +
      '</div><dl>' +
      attrs.map(([a, b]) => '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>').join('') +
      '</dl>' +
      link((m.id === 13 ? 'Order' : 'Sample B') + ' Form ' + m.id, '/products/item-' + m.id) +
      '<p><small>Visual study. Use the controls to inspect each view.</small></p></section>'
    );
  }
  const compare = () => {
    const rows = [
      ['Screen', 'size'],
      ['Frame (mm)', 'dims'],
      ['Resolution', 'res'],
      ['Placement', 'position'],
      ['Price', 'price'],
    ];
    return (
      '<section class="comparison">' +
      heading('Compare Form') +
      '<div class="scale-compare" aria-label="Relative outer dimensions">' +
      models
        .map(
          (m, i) =>
            '<button style="--frame-size:' +
            ([170, 416.3, 903][i] / 903) * 100 +
            '%" data-model="' +
            m.id +
            '">' +
            img(m.id + '-wood', 'Form ' + m.id) +
            '<span>Form ' +
            m.id +
            '</span></button>',
        )
        .join('') +
      '</div>' +
      '<p>Visual study. Use the controls to inspect each view.</p><table><thead><tr><th>Model</th>' +
      models.map((m) => '<th><button data-model="' + m.id + '">Form ' + m.id + '</button></th>').join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          ([title, field]) =>
            '<tr><th>' + title + '</th>' + models.map((m) => '<td>' + m[field] + '</td>').join('') + '</tr>',
        )
        .join('') +
      '</tbody></table><p>Visual study. Use the controls to inspect each view.</p>' +
      action('Explore Form 13', 'data-model="13"') +
      '</section>'
    );
  };
  const faq = [
    [
      'Inspect the selected composition and move between the different views.',
      'Inspect the selected composition and move between the different views.',
    ],
    [
      'Study 13',
      'Inspect the selected composition and move between the different views.',
    ],
    [
      'Study 14',
      'Inspect the selected composition and move between the different views.',
    ],
    [
      'Study 15',
      'Inspect the selected composition and move between the different views.',
    ],
  ];
  function info(id) {
    if (id === 'compare') return compare();
    if (id === 'help')
      return (
        '<figure>' +
        img('wall') +
        '</figure><section>' +
        heading('Support') +
        faq.map(([q, a]) => '<details><summary>' + q + '</summary><p>' + a + '</p></details>').join('') +
        '<p><a href="' +
        base +
        '/pages/manuals">User manuals</a><a href="' +
        base +
        '/pages/contact">Contact us</a></p>' +
        link('Help center', '/blogs/help') +
        '</section>'
      );
    if (id === 'paper')
      return (
        '<figure>' +
        img('walnut', 'Sample surface') +
        '</figure><section>' +
        heading('Material study') +
        '<h3>Visual study. Use the controls to inspect each view.</h3><p>Visual study. Use the controls to inspect each view.</p><p>Visual study. Use the controls to inspect each view.</p>' +
        action('Compare sizes', 'data-info="compare"') +
        '</section>'
      );
    const [title, tag, shot, copy] = ideas[Number(id)];
    return (
      '<figure>' +
      img(shot) +
      '</figure><section>' +
      heading(title) +
      '<h3>' +
      tag +
      '</h3><p>' +
      copy +
      '</p>' +
      link('Get the app', '/pages/app-download') +
      '</section>'
    );
  }
  function lock() {
    const stop = sheet.open || film.open || navOpen || zoom.open;
    document.documentElement.classList.toggle('lock', stop);
    $('main').inert = stop;
    stop ? smooth?.stop() : smooth?.start();
    dirty = true;
  }
  function openModal(modal, content) {
    if (modal === sheet) {
      $('.detail').innerHTML = content;
      $('.detail').scrollTop = 0;
    }
    if (!modal.open) {
      lastFocus = document.activeElement;
      modal.showModal();
      lock();
    }
    $('.close', modal).focus({ preventScroll: true });
    if (!reduced)
      gs.fromTo(
        modal === sheet ? $('.detail') : movie,
        { clipPath: 'polygon(0 0,0 0,0 32%,0 100%,0 100%)' },
        {
          clipPath: 'polygon(0 0,100% 0,100% 32%,100% 100%,0 100%)',
          duration: 0.62,
          ease: 'power3.out',
          clearProps: 'clipPath',
        },
      );
    if (modal === film) {
      movieButton.classList.remove('away');
      movieButton.style.removeProperty('left');
      movieButton.style.removeProperty('top');
      movieButton.hidden = false;
      movie.currentTime = 0;
      movie.play().catch(() => {});
    }
  }
  for (const modal of [sheet, film]) {
    modal.onclose = () => {
      if (modal === film) {
        movie.pause();
        movieButton.hidden = true;
      }
      lock();
      lastFocus?.focus({ preventScroll: true });
    };
    $('.close', modal).onclick = () => modal.close();
    modal.onclick = (e) => {
      if (e.target === modal) modal.close();
    };
  }
  movie.onended = () => film.close();
  function openNav(open) {
    navOpen = open;
    lock();
    toggle.setAttribute('aria-expanded', open);
    document.body.classList.toggle('open-nav', open);
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    gs.killTweensOf([menu, ...menu.children, ...$$('.biglinks a')]);
    const closed = 'polygon(0 0,0% 0,0% 40%,0% 100%,0 100%)',
      full = 'polygon(0 0,100% 0,100% 40%,100% 100%,0 100%)';
    if (open) {
      menu.hidden = false;
      drawGrid($('canvas', menu));
      gs.fromTo(
        menu,
        { clipPath: closed },
        { clipPath: full, duration: reduced ? 0 : 0.48, ease: 'power3.out' },
      );
      if (!reduced)
        gs.fromTo(
          [...menu.children],
          { clipPath: closed },
          { clipPath: full, duration: 0.62, stagger: 0.08, ease: 'power3.inOut', clearProps: 'clipPath' },
        );
      if (!reduced)
        gs.fromTo(
          '.biglinks a',
          { yPercent: 50, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.45,
            stagger: 0.045,
            delay: 0.29,
            clearProps: 'transform,opacity',
          },
        );
      toggle.focus({ preventScroll: true });
    } else {
      gs.to(menu, {
        clipPath: closed,
        duration: reduced ? 0 : 0.42,
        ease: 'power3.inOut',
        onComplete: () => {
          menu.hidden = true;
        },
      });
      toggle.focus({ preventScroll: true });
    }
  }
  toggle.onclick = () => openNav(!navOpen);
  each('.biglinks a', (a) => {
    a.onpointerenter = a.onfocus = () => {
      if (flow) return;
      const frame = $('.menu-image'),
        src = 'media/' + a.dataset.shot + '.webp';
      if (frame.lastElementChild.getAttribute('src') === src) return;
      frame.insertAdjacentHTML('beforeend', img(a.dataset.shot));
      const next = frame.lastElementChild;
      gs.fromTo(
        next,
        { scale: 1.09, clipPath: 'polygon(0 0,0 0,0 100%,0 100%)' },
        {
          scale: 1,
          clipPath: 'polygon(0 0,100% 0,100% 100%,0 100%)',
          duration: 0.56,
          ease: 'power3.out',
          onComplete: () => {
            while (next.previousElementSibling) next.previousElementSibling.remove();
          },
        },
      );
    };
  });
  document.addEventListener('click', (e) => {
    const el = e.target.closest('a,button');
    if (!el) return;
    const d = el.dataset;
    if (d.play !== undefined) openModal(film);
    if (d.model) {
      const back = sheet.open && !!$('.comparison', sheet);
      openModal(sheet, productPage(models.find((m) => m.id == d.model)));
      if (back)
        $('.model-shot+section').insertAdjacentHTML(
          'afterbegin',
          '<button class="back-link" data-info="compare">← Compare sizes</button>',
        );
    }
    if (d.view) showView(d.view);
    if (d.page) toSlide(Number(d.page));
    if (d.enlarge !== undefined) enlarge();
    if (d.finish) {
      const stay = currentView === 'angle' && currentModel.id === 13 ? 'front' : currentView;
      showView(stay, d.finish);
      each('[data-finish]', (b) => b.setAttribute('aria-pressed', b === el));
    }
    if (d.idea !== undefined || d.info) openModal(sheet, info(d.idea ?? d.info));
    const hash = el.getAttribute('href');
    if (d.jump || hash?.startsWith('#')) {
      e.preventDefault();
      jump(d.jump || hash.slice(1));
    }
  });
  /* Geometry shared by the hero, navigation and footer. */

  const move = (el, x = 0, y = 0, s = 1) =>
    (el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + s + ')');
  const poly = (el, p) =>
    (el.style.clipPath =
      'polygon(' + p.map(([x, y]) => x.toFixed(3) + '% ' + y.toFixed(3) + '%').join(',') + ')');
  const shape = (el, start, end, t) =>
    poly(
      el,
      start.map(([x, y], i) => [mix(x, end[i][0], t), mix(y, end[i][1], t)]),
    );
  function drawGrid(canvas) {
    const w = canvas.offsetWidth,
      h = canvas.offsetHeight;
    if (!w || !h) return;
    const r = Math.min(devicePixelRatio, 1.5);
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
      canvas.width = Math.round(w * r);
      canvas.height = Math.round(h * r);
    }
    const c = canvas.getContext('2d');
    c.setTransform(r, 0, 0, r, 0, 0);
    c.clearRect(0, 0, w, h);
    const footer = canvas.closest('footer');
    const gap = flow ? Math.max(24, W * 0.066) : W * 0.0178;
    const x = px * w;
    c.lineWidth = flow ? 0.8 : Math.max(0.62, W * 0.00035);
    c.strokeStyle = footer ? 'rgba(250,250,250,.28)' : 'rgba(51,51,51,.42)';
    c.beginPath();
    for (let i = -7; i < w / gap + 4; i++) {
      const u = i * gap,
        d = Math.exp(-Math.pow((u - x) / (0.138 * w), 2));
      const v = h * (0.31 + 0.16 * Math.sin(i * 0.21 + px * 4) + d * (py - 0.5) * 0.3);
      const b = h * (0.76 + 0.08 * Math.sin(i * 0.26 + px * 5));
      const shift = (gap * d * 3.45 * (u - x)) / (0.14 * w);
      c.moveTo(u + shift, -2);
      c.lineTo(u + v * 0.24 + shift, v);
      c.lineTo(u + (2 * v - b) * 0.24 + shift, b);
      c.lineTo(u + (2 * v - 2 * b + h) * 0.24 + shift, h + 2);
    }
    c.stroke();
  }
  function jump(id, instant = false, update = true) {
    if (!Object.hasOwn(points, id)) return;
    if (navOpen) openNav(false);
    if (update && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    const pos = flow
      ? points[id] < 11
        ? reduced
          ? Math.max(0, document.getElementById(id).getBoundingClientRect().top + scrollY - 70)
          : points[id] * screenHeight * mobileFactor
        : Math.max(0, document.getElementById(id).getBoundingClientRect().top + scrollY - 42)
      : points[id] * H;
    if (smooth)
      smooth.scrollTo(pos, {
        immediate: instant,
        duration: 0.95,
        force: true,
        easing: (t) => 1 - Math.pow(1 - t, 4),
      });
    else scrollTo({ top: pos, behavior: instant || reduced ? 'instant' : 'smooth' });
    dirty = true;
  }
  window.addEventListener('popstate', () => jump(location.hash.slice(1) || 'home', false, false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navOpen) openNav(false);
    if (e.key === 'Tab' && navOpen) {
      const end = $$('.small-links a').at(-1);
      if (!e.shiftKey && document.activeElement === end) {
        e.preventDefault();
        toggle.focus();
      }
      if (e.shiftKey && document.activeElement === toggle) {
        e.preventDefault();
        end.focus();
      }
    }
    if (
      e.defaultPrevented ||
      sheet.open ||
      film.open ||
      navOpen ||
      flow ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const arr = Object.entries(points);
      const next =
        e.key === 'ArrowRight'
          ? arr.find(([, v]) => v > scrollY / H + 0.12)
          : arr.reverse().find(([, v]) => v < scrollY / H - 0.12);
      if (next) jump(next[0]);
    }
  });
  const shopStrip = $('.product-track'),
    rows = $('.features'),
    print = $('.feature-print'),
    eye = $('.eye');
  const titles = [$('#idea-title'), $('#shop-title')];
  const mobileFactor = 0.715;
  const screen = $('.cinema');
  let screenHeight = innerHeight;
  each(
    '[data-room]',
    (button, i) =>
      (button.onclick = () => {
        const destination = [1.68, 2.63, 3.55][i] * (flow ? screenHeight * mobileFactor : H);
        if (reduced) {
          window.FormGallery?.move([1.68, 2.63, 3.55][i], true);
          return;
        }
        if (smooth) smooth.scrollTo(destination, { duration: 0.72 });
        else scrollTo({ top: destination, behavior: 'smooth' });
      }),
  );
  // Map horizontal drag one-to-one onto the pinned portion of the page.
  const rail = shopStrip.parentElement;
  let drag = null,
    suppress = false,
    slide = 0;
  function scrub(distance) {
    if (!shopRange) return;
    const to = mix(shopStart, shopEnd, clamp(distance / shopRange)) * H;
    smooth ? smooth.scrollTo(to, { immediate: true }) : scrollTo(0, to);
  }
  function toSlide(direction) {
    const next = Math.min(2, Math.max(0, slide + direction));
    const dest = mix(shopStart, shopEnd, next / 2) * H;
    if (smooth) smooth.scrollTo(dest, { duration: 0.6 });
    else scrollTo({ top: dest, behavior: 'smooth' });
  }
  rail.addEventListener(
    'wheel',
    (ev) => {
      if (flow || Math.abs(ev.deltaX) <= Math.abs(ev.deltaY) || ev.ctrlKey) return;
      ev.preventDefault();
      ev.stopPropagation();
      scrub(shopRange * part(scrollY / H, shopStart, shopEnd) + ev.deltaX);
    },
    { passive: false },
  );
  rail.addEventListener('pointerdown', (ev) => {
    if (flow || !ev.isPrimary || ev.button !== 0) return;
    suppress = false;
    drag = {
      id: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      pos: shopRange * part(scrollY / H, shopStart, shopEnd),
      moved: false,
    };
  });
  window.addEventListener('pointermove', (ev) => {
    if (!drag || drag.id !== ev.pointerId || flow) return;
    const x = drag.x - ev.clientX,
      y = drag.y - ev.clientY;
    if (!drag.moved) {
      if (Math.max(Math.abs(x), Math.abs(y)) < 6) return;
      if (Math.abs(x) < Math.abs(y)) {
        drag = null;
        return;
      }
      rail.setPointerCapture(ev.pointerId);
      drag.moved = true;
      suppress = true;
    }
    scrub(drag.pos + x);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    window.addEventListener(type, (e) => {
      if (drag && drag.id === e.pointerId) {
        drag = null;
        setTimeout(() => (suppress = false), 150);
      }
    });
  rail.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail !== 0) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
  const eyeBlink = () => {
    if (reduced) return;
    gs.killTweensOf(eye);
    gs.fromTo(
      eye,
      { scaleY: 1 },
      { scaleY: 0.045, repeat: 1, yoyo: true, duration: 0.13, ease: 'power2.in', clearProps: 'transform' },
    );
  };
  eye.addEventListener('pointerenter', eyeBlink);
  let blinked = false;
  const footLines = $('canvas', scenes[4]);
  let shopRange = 0,
    rowPixels = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      if (flow || e.pointerType === 'touch') return;
      tx = e.clientX / W;
      ty = e.clientY / H;
      if (scrollY > 14.8 * H && scrollY < 19.5 * H) {
        const r = eye.getBoundingClientRect();
        $('path', eye).style.transform =
          'translate(' + (tx - 0.5) * r.width * 0.22 + 'px,' + (ty - 0.5) * r.height * 0.26 + 'px)';
      }
    },
    { passive: true },
  );
  $('.features').onpointerleave = () => {
    hovered = -1;
    if (!flow) showIdea(selectedIndex);
  };
  function fitLine(el, width, max = 1.35) {
    const ratio = Math.min(max, width / el.offsetWidth);
    el.style.transform = 'scaleX(' + ratio + ')';
  }
  function measure() {
    W = innerWidth;
    H = innerHeight;
    flow = flowQuery.matches;
    reduced = reduceQuery.matches;
    screenHeight = reduced ? innerHeight : screen.offsetHeight;
    const shopTitle = titles[1];
    window.FormGallery?.resize();
    fitLine(shopTitle.firstElementChild, flow ? W * 0.88 : W * 0.64);
    fitLine(shopTitle.lastElementChild, flow ? W * 0.685 : W * 0.47);
    shopRange = Math.max(0, shopStrip.offsetWidth - shopStrip.parentElement.offsetWidth);

    rowPixels = rows.children[0].offsetHeight;
    each('canvas[data-lines]', drawGrid);
    dirty = true;
  }
  function setup() {
    smooth?.destroy();
    smooth = null;
    if (!flowQuery.matches && window.Lenis)
      smooth = new Lenis({ lerp: 0.105, smoothWheel: true, wheelMultiplier: 1.05, autoResize: true });
    for (const el of [
      ...scenes,
      ...titles,
      print,
      rows,
      shopStrip,
      eye,
      $('path', eye),
      $('.shop-copy'),
      ...$$('.support>*'),
      ...$$('.product'),
      $('.shop-body'),
      $('.shop-head'),
      $('.framed', print),
      $('.foot-brand'),
      $('.foot-links'),
      $('.dot-guide'),
    ])
      el.removeAttribute('style');
    each('.headline>span', (e) => e.removeAttribute('style'));
    scenes.forEach((el) => (el.inert = false));
    gs.killTweensOf(eye);
    $('.dot-guide').classList.remove('seen');
    blinked = false;
    galleryActive = -1;
    selectedIndex = -1;
    measure();
    showIdea(0);
    lock();
  }
  function mobile(y) {
    const t = reduced ? 1.68 : y / (screenHeight * mobileFactor);
    if (!reduced) window.FormGallery?.move(t);
    const theme = !reduced && (t < 0.9 || (t > 8.46 && t < 11.16));
    $('.mast').classList.toggle('on-ink', theme);
    $('.mast').classList.toggle('pinned', y > screenHeight * 0.45);
  }
  const boundaries = [
    [0, 12.2],
    [11, 16.48],
    [14.98, 19.54],
    [18.23, 21.3],
    [20.1, 22],
  ];
  const infoCopy = $('.shop-copy'),
    entries = $$('.support>*'),
    cards = $$('.product');
  function desktop(y) {
    const focus = [0, 11.56, 15.8, 18.95, 20.87].filter((v) => v <= y).length - 1;
    for (const [i, el] of scenes.entries()) {
      const vis = y >= boundaries[i][0] && y <= boundaries[i][1] ? 'visible' : 'hidden';
      if (el.style.visibility !== vis) el.style.visibility = vis;
      if (el.inert !== (focus !== i)) el.inert = focus !== i;
    }
    if (focus < 1 || focus > 2) guide.classList.remove('seen');
    if (y < 12.24) window.FormGallery?.move(y);
    $('.mast').classList.toggle('on-ink', y < 0.68 || (y > 3.11 && y < 4.13) || (y > 8.48 && y < 11.89));
    $('.mast').classList.toggle(
      'pinned',
      y > 11.7 || (y > 5.96 && y < 7.8) || (y > 0.51 && y < 1.32) || (y > 8.17 && y < 8.9),
    );
    const [, ideasScene, shop, support, foot] = scenes;
    if (y >= 11 && y <= 16.48) {
      const open = ease(part(y, 11.04, 12.14)),
        end = ease(part(y, 15.03, 16.43));
      shape(
        ideasScene,
        [
          [0, 50],
          [33, 50],
          [100, 50],
          [100, 50],
          [39, 50],
          [0, 50],
        ],
        [
          [0, 0],
          [33, -19],
          [100, 0],
          [100, 100],
          [39, 129],
          [0, 100],
        ],
        open,
      );
      // Center each numbered row on the same optical axis as the large print.
      const pos = (y - 12.92) / 0.292;
      const offset =
        -rowPixels * (pos + 0.5) +
        H * 0.72 * (1 - ease(part(y, 12.05, 12.9))) -
        H * 0.45 * ease(part(y, 14.4, 15.07));
      move(rows, 0, offset);
      const index = Math.round(clamp(pos / (ideas.length - 1)) * (ideas.length - 1));
      if (index !== selectedIndex) {
        selectedIndex = index;
        hovered = -1;
        showIdea(index);
      }
      const enter = ease(part(y, 12.31, 12.94)),
        exit = ease(part(y, 14.96, 15.55));
      const photo = $('.framed', print);
      const c = enter * (1 - exit);
      titles[0].style.opacity = String(1 - c * 0.5);
      photo.style.transform = 'scale(' + (0.7 + 0.3 * c) + ')';
      shape(
        photo,
        [
          [0, 51],
          [27, 51],
          [66, 51],
          [100, 51],
          [100, 51],
          [71, 51],
          [33, 51],
          [0, 51],
        ],
        [
          [0, 0],
          [27, -19],
          [66, -4],
          [100, 0],
          [100, 100],
          [71, 119],
          [33, 102],
          [0, 100],
        ],
        c,
      );
      // A fast anchor jump may skip the entire exit interval. Never override a hidden parent.
      print.style.visibility = c > 0 ? 'inherit' : 'hidden';
      print.style.pointerEvents = c > 0.83 ? 'auto' : 'none';
      ideasScene.style.filter = end ? 'brightness(' + (1 - end * 0.6) + ')' : 'none';
    }
    if (y >= 14.98 && y <= 19.54) {
      const rise = ease(part(y, 15, 16.27)),
        end = ease(part(y, 18.24, 19.5));
      shape(
        shop,
        [
          [0, 120],
          [22, 100],
          [100, 160],
          [100, 160],
          [0, 160],
        ],
        [
          [0, 0],
          [22, -6],
          [100, 0],
          [100, 100],
          [0, 100],
        ],
        rise,
      );
      move(shop, 0, -H * 0.12 * end);
      const first = 1 - ease(part(y, 15.47, 16.27)),
        second = 1 - ease(part(y, 15.55, 16.39));
      titles[1].children[0].style.translate = -0.25 * W * first + 'px 0';
      titles[1].children[1].style.translate = 0.38 * W * second + 'px 0';
      shop.style.setProperty('--rule', ease(part(y, 15.26, 16.24)));
      eye.style.translate = '0 ' + -H * 0.22 * first + 'px';
      if (y > 16.28 && !blinked) {
        blinked = true;
        eyeBlink();
      }
      if (y < 15.7) blinked = false;
      move(infoCopy, 0, H * 0.27 * second);
      const t = part(y, shopStart, shopEnd);
      move(shopStrip, W * 0.51 * (1 - ease(part(y, 15.27, 16.34))) - shopRange * t, 0);
      cards.forEach((card, i) => {
        card.style.translate =
          '0 ' + H * 0.1 * (1 - ease(part(y, 15.52 + i * 0.09, 16.26 + i * 0.09))) + 'px';
      });
      slide = Math.round(t * 2);
      const indicator = '0' + (slide + 1) + ' / 03';
      if ($('.pager output').textContent !== indicator) $('.pager output').textContent = indicator;
      $('[data-page="-1"]').disabled = slide === 0 && t < 0.01;
      $('[data-page="1"]').disabled = slide === 2 && t > 0.99;
      shop.style.filter = end ? 'brightness(' + (1 - 0.55 * end) + ')' : 'none';
    }
    if (y >= 18.23) {
      const enter = ease(part(y, 18.24, 19.5)),
        exit = ease(part(y, 20.16, 21.3));
      entries.forEach((row, i) => {
        move(row, 0, H * (1 - enter) * (1 - i * 0.33333));
      });
      move(support, 0, -H * exit * 0.48);
      support.style.filter = exit ? 'brightness(' + (1 - 0.8 * exit) + ')' : 'none';
      move(foot, 0, H * (1 - exit));
      move($('.foot-links'), 0, (1 - exit) * H * 0.28);
      move($('.foot-brand'), 0, (1 - exit) * H * 0.14);
    }
  }
  function tick(time) {
    smooth?.raf(time * 1000);
    const y = scrollY,
      dx = tx - px,
      dy = ty - py,
      moving = Math.abs(dx) + Math.abs(dy) > 0.0005;
    if (moving && !flow) {
      px += dx * 0.118;
      py += dy * 0.118;
      if (navOpen) drawGrid($('canvas', menu));
      else if (y > H * 20.1) drawGrid(footLines);
    }
    if (lastY !== y || dirty) {
      dirty = false;
      lastY = y;
      flow ? mobile(y) : desktop(y / H);
      const run = !reduced && !film.open && !sheet.open && !navOpen && y < 0.65 * H && !document.hidden;
      if (run !== playing) {
        playing = run;
        if (run)
          reel.play().catch(() => {
            playing = false;
          });
        else reel.pause();
      }
    }
  }
  setup();
  document.addEventListener('visibilitychange', () => {
    dirty = true;
  });
  window.addEventListener('resize', () => {
    if (flow === flowQuery.matches && (!flow || innerHeight > innerWidth === H > W)) {
      const y = scrollY / H;
      measure();
      if (!flow) {
        smooth?.resize();
        smooth ? smooth.scrollTo(y * H, { immediate: true, force: true }) : scrollTo(0, y * H);
      }
    } else setup();
  });
  flowQuery.addEventListener('change', setup);
  reduceQuery.addEventListener('change', setup);
  gs.ticker.add(tick);
  document.fonts.ready.then(measure);
  window.addEventListener('gallery-ready', () => {
    dirty = true;
    measure();
  });
  if (location.hash) requestAnimationFrame(() => jump(location.hash.slice(1), true, false));
  if (!reduced)
    gs.fromTo(
      '.lead h1 > span',
      { yPercent: 18, clipPath: 'inset(0 0 100% 0)' },
      {
        duration: 1.05,
        stagger: 0.1,
        yPercent: 0,
        clipPath: 'inset(-12% -6% -12% -4%)',
        ease: 'power3.inOut',
        clearProps: 'transform,clipPath',
      },
    );
})();
