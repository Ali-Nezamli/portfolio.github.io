(() => {
    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = matchMedia('(pointer: fine)').matches;

    /* ---------- Preloader ---------- */
    const preloader = $('#preloader');
    const nameEl = $('#preloaderName');
    nameEl.innerHTML = [...nameEl.textContent].map((ch, i) =>
        `<span style="animation-delay:${i * 0.04}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');

    let progress = 0;
    let pageLoaded = false;
    window.addEventListener('load', () => { pageLoaded = true; });

    const finishLoading = () => {
        preloader.classList.add('done');
        document.body.classList.remove('is-loading');
        document.body.classList.add('ready');
        startCounters();
        setTimeout(() => preloader.remove(), 1200);
    };

    if (reduceMotion) {
        finishLoading();
    } else {
        const tick = setInterval(() => {
            // Creep toward 90% until the page has loaded, then finish
            progress += pageLoaded ? 8 : Math.max(0.6, (90 - progress) * 0.06);
            progress = Math.min(progress, pageLoaded ? 100 : 90);
            $('#preloaderBar').style.width = progress + '%';
            $('#preloaderCount').textContent = Math.round(progress) + '%';
            if (progress >= 100) { clearInterval(tick); setTimeout(finishLoading, 250); }
        }, 30);
        // Never block for long on slow image loads
        setTimeout(() => { pageLoaded = true; }, 2500);
    }

    /* ---------- Stat counters ---------- */
    function startCounters() {
        $$('[data-count]').forEach((el, i) => {
            const target = +el.dataset.count;
            const duration = 1800;
            const start = performance.now() + 800 + i * 120;
            const step = now => {
                const t = Math.min(Math.max((now - start) / duration, 0), 1);
                el.textContent = Math.round(target * (1 - Math.pow(1 - t, 4)));
                if (t < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        });
    }

    /* ---------- Typed roles ---------- */
    const typed = $('#typed');
    const roles = ['Senior Mobile Developer', 'Flutter Expert', 'iOS / SwiftUI Engineer', 'Mobile Team Lead'];
    if (!reduceMotion) {
        let r = 0, c = roles[0].length, deleting = true;
        const loop = () => {
            const word = roles[r];
            c += deleting ? -1 : 1;
            typed.textContent = word.slice(0, c);
            let delay = deleting ? 40 : 80;
            if (!deleting && c === word.length) { deleting = true; delay = 2200; }
            else if (deleting && c === 0) { deleting = false; r = (r + 1) % roles.length; delay = 300; }
            setTimeout(loop, delay);
        };
        setTimeout(loop, 3500);
    }

    /* ---------- Split section titles into words ---------- */
    $$('.split-words').forEach(el => {
        const walk = node => {
            [...node.childNodes].forEach(child => {
                if (child.nodeType === 3) {
                    const frag = document.createDocumentFragment();
                    child.textContent.split(/(\s+)/).forEach(part => {
                        if (!part) return;
                        if (/^\s+$/.test(part)) { frag.append(' '); return; }
                        const w = document.createElement('span');
                        w.className = 'w';
                        const inner = document.createElement('span');
                        inner.textContent = part;
                        w.append(inner);
                        frag.append(w);
                    });
                    child.replaceWith(frag);
                } else if (child.nodeType === 1) {
                    walk(child);
                }
            });
        };
        walk(el);
        $$('.w > span', el).forEach((s, i) => { s.style.transitionDelay = i * 0.06 + 's'; });
    });

    /* ---------- Reveal on scroll ---------- */
    const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('in');
            revealObserver.unobserve(entry.target);
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

    // Stagger siblings that enter together
    $$('.projects-grid, .bento').forEach(group => {
        $$('.reveal', group).forEach((el, i) => { el.style.transitionDelay = (i % 3) * 0.08 + 's'; });
    });
    $$('.reveal, .split-words').forEach(el => revealObserver.observe(el));

    /* ---------- About lead: words light up as you scroll ---------- */
    const lead = $('#aboutLead');
    lead.innerHTML = lead.textContent.split(' ').map(w => `<span class="dim">${w}</span>`).join(' ');
    const leadWords = $$('span', lead);

    /* ---------- Scroll-driven effects ---------- */
    const nav = $('#nav');
    const progressBar = $('#scrollProgress');
    const timeline = $('#timeline');
    const timelineFill = $('#timelineFill');
    const jobs = $$('.job');
    let lastY = 0;

    const onScroll = () => {
        const y = scrollY;
        const vh = innerHeight;
        const max = document.documentElement.scrollHeight - vh;

        progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
        nav.classList.toggle('scrolled', y > 40);
        nav.classList.toggle('hidden', y > lastY && y > 600 && !document.body.classList.contains('menu-open'));
        lastY = y;

        // Timeline fill
        const tr = timeline.getBoundingClientRect();
        const p = Math.min(Math.max((vh * 0.6 - tr.top) / tr.height, 0), 1);
        timelineFill.style.transform = `scaleY(${p})`;
        jobs.forEach(job => {
            job.classList.toggle('active', job.querySelector('.job-dot').getBoundingClientRect().top < vh * 0.6);
        });

        // About lead word highlight
        const lr = lead.getBoundingClientRect();
        const lp = Math.min(Math.max((vh * 0.85 - lr.top) / (lr.height + vh * 0.35), 0), 1);
        const lit = Math.floor(lp * leadWords.length);
        leadWords.forEach((w, i) => w.classList.toggle('dim', i >= lit));

        updateActiveLink();
    };

    let scrollTicking = false;
    addEventListener('scroll', () => {
        if (scrollTicking) return;
        scrollTicking = true;
        requestAnimationFrame(() => { onScroll(); scrollTicking = false; });
    }, { passive: true });

    /* ---------- Active nav link + sliding pill ---------- */
    const navLinks = $$('#navLinks a');
    const pill = $('#navPill');
    const sections = navLinks.map(a => $(a.getAttribute('href')));
    let activeLink = null;

    const movePill = link => {
        if (!link) { pill.style.opacity = 0; return; }
        pill.style.opacity = 1;
        pill.style.width = link.offsetWidth + 'px';
        pill.style.transform = `translateX(${link.offsetLeft}px)`;
    };

    function updateActiveLink() {
        let current = null;
        sections.forEach((sec, i) => {
            if (sec.getBoundingClientRect().top < innerHeight * 0.4) current = navLinks[i];
        });
        if ($('#contact').getBoundingClientRect().top < innerHeight * 0.5) current = null;
        if (current === activeLink) return;
        navLinks.forEach(a => a.classList.toggle('active', a === current));
        activeLink = current;
        movePill(current);
    }

    navLinks.forEach(a => {
        a.addEventListener('mouseenter', () => movePill(a));
    });
    $('#navLinks').addEventListener('mouseleave', () => movePill(activeLink));
    addEventListener('resize', () => movePill(activeLink));

    /* ---------- Mobile menu ---------- */
    const menuBtn = $('#menuBtn');
    const setMenu = open => {
        document.body.classList.toggle('menu-open', open);
        menuBtn.setAttribute('aria-expanded', open);
        menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        document.body.style.overflow = open ? 'hidden' : '';
    };
    menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
    $$('#mobileMenu a').forEach(a => a.addEventListener('click', () => setMenu(false)));

    /* ---------- Experience: expand highlights ---------- */
    $$('.job-more').forEach(btn => {
        const label = btn.querySelector('span');
        const original = label.textContent;
        btn.addEventListener('click', () => {
            const job = btn.closest('.job');
            const open = job.classList.toggle('expanded');
            btn.setAttribute('aria-expanded', open);
            label.textContent = open ? 'Show less' : original;
        });
    });

    /* ---------- Project modal ---------- */
    const cards = $$('.project-card');
    const modal = $('#modal');
    const panel = $('#modalPanel');
    let currentIndex = 0;
    let lastFocus = null;

    const fillModal = i => {
        currentIndex = (i + cards.length) % cards.length;
        const card = cards[currentIndex];
        const img = card.querySelector('img');
        panel.style.setProperty('--tint', card.style.getPropertyValue('--tint'));
        $('#modalImg').src = img.src;
        $('#modalImg').alt = img.alt;
        $('#modalIndex').textContent = `Project ${card.querySelector('.project-index').textContent}`;
        // First text node only, so a "Latest" badge isn't part of the title
        $('#modalTitle').textContent = card.querySelector('.project-title').firstChild.textContent.trim();
        $('#modalDesc').textContent = card.querySelector('.project-desc').textContent;
        $('#modalTags').innerHTML = card.querySelector('.project-tags').innerHTML;
        // Some apps are only on one store
        [['#modalIos', card.dataset.ios], ['#modalAndroid', card.dataset.android]].forEach(([sel, url]) => {
            $(sel).href = url || '#';
            $(sel).hidden = !url;
        });
    };

    const openModal = i => {
        lastFocus = document.activeElement;
        fillModal(i);
        modal.classList.add('open');
        document.body.style.overflow = 'hidden';
        setTimeout(() => $('.modal-close', modal).focus(), 50);
    };

    const closeModal = () => {
        modal.classList.remove('open');
        document.body.style.overflow = '';
        if (lastFocus) lastFocus.focus();
    };

    cards.forEach((card, i) => card.addEventListener('click', () => openModal(i)));
    $$('[data-close]', modal).forEach(el => el.addEventListener('click', closeModal));
    $('#modalPrev').addEventListener('click', () => fillModal(currentIndex - 1));
    $('#modalNext').addEventListener('click', () => fillModal(currentIndex + 1));
    addEventListener('keydown', e => {
        if (e.key === 'Escape' && document.body.classList.contains('menu-open')) setMenu(false);
        if (!modal.classList.contains('open')) return;
        if (e.key === 'Escape') closeModal();
        if (e.key === 'ArrowRight') fillModal(currentIndex + 1);
        if (e.key === 'ArrowLeft') fillModal(currentIndex - 1);
    });

    /* ---------- Copy email ---------- */
    const toast = $('#toast');
    $('#copyEmail').addEventListener('click', async e => {
        const email = e.currentTarget.dataset.email;
        try {
            await navigator.clipboard.writeText(email);
        } catch {
            location.href = 'mailto:' + email;
            return;
        }
        toast.classList.add('show');
        clearTimeout(toast._t);
        toast._t = setTimeout(() => toast.classList.remove('show'), 2200);
    });

    $('#year').textContent = new Date().getFullYear();

    /* ---------- Pointer effects (desktop only) ---------- */
    if (finePointer && !reduceMotion) {
        document.body.classList.add('has-cursor');
        const dot = $('#cursorDot');
        const ring = $('#cursorRing');
        const glow = $('#pageGlow');
        let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, gx = mx, gy = my;

        addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });

        const follow = () => {
            rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
            gx += (mx - gx) * 0.06; gy += (my - gy) * 0.06;
            dot.style.transform = `translate(${mx}px, ${my}px)`;
            ring.style.transform = `translate(${rx}px, ${ry}px)`;
            glow.style.transform = `translate(${gx}px, ${gy}px)`;
            requestAnimationFrame(follow);
        };
        follow();

        document.addEventListener('mouseover', e => {
            ring.classList.toggle('hover', !!e.target.closest('a, button, .chip'));
        });
        document.addEventListener('mouseleave', () => { dot.style.opacity = ring.style.opacity = 0; });
        document.addEventListener('mouseenter', () => { dot.style.opacity = ring.style.opacity = ''; });

        // Magnetic buttons
        $$('.magnetic').forEach(el => {
            el.addEventListener('mousemove', e => {
                const r = el.getBoundingClientRect();
                const x = e.clientX - r.left - r.width / 2;
                const y = e.clientY - r.top - r.height / 2;
                el.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
            });
            el.addEventListener('mouseleave', () => { el.style.transform = ''; });
        });

        // 3D tilt + spotlight on project cards
        cards.forEach(card => {
            card.addEventListener('mousemove', e => {
                const r = card.getBoundingClientRect();
                const px = (e.clientX - r.left) / r.width;
                const py = (e.clientY - r.top) / r.height;
                card.style.setProperty('--mx', px * 100 + '%');
                card.style.setProperty('--my', py * 100 + '%');
                card.style.transform = `perspective(1000px) rotateX(${(0.5 - py) * 6}deg) rotateY(${(px - 0.5) * 6}deg) translateY(-6px)`;
            });
            card.addEventListener('mouseleave', () => { card.style.transform = ''; });
        });

        // Spotlight on bento cards
        $$('.bento-card').forEach(card => {
            card.addEventListener('mousemove', e => {
                const r = card.getBoundingClientRect();
                card.style.setProperty('--mx', e.clientX - r.left + 'px');
                card.style.setProperty('--my', e.clientY - r.top + 'px');
            });
        });

        // Avatar parallax
        const avatar = $('#avatarWrap');
        $('.hero').addEventListener('mousemove', e => {
            const x = e.clientX / innerWidth - 0.5;
            const y = e.clientY / innerHeight - 0.5;
            avatar.style.transform = `perspective(800px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
        });
    }

    /* ---------- Hero particle constellation ---------- */
    const canvas = $('#hero-canvas');
    const ctx = canvas.getContext('2d');
    const hero = $('.hero');
    let particles = [];
    let w, h, dpr;
    let heroVisible = true;
    const mouse = { x: -9999, y: -9999 };

    const resize = () => {
        dpr = Math.min(devicePixelRatio || 1, 2);
        w = hero.offsetWidth; h = hero.offsetHeight;
        canvas.width = w * dpr; canvas.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const count = Math.round(Math.min(90, (w * h) / 16000));
        particles = Array.from({ length: count }, () => ({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: (Math.random() - 0.5) * 0.35,
            vy: (Math.random() - 0.5) * 0.35,
            r: Math.random() * 1.6 + 0.4
        }));
    };

    hero.addEventListener('mousemove', e => {
        const r = hero.getBoundingClientRect();
        mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    });
    hero.addEventListener('mouseleave', () => { mouse.x = mouse.y = -9999; });

    const draw = () => {
        ctx.clearRect(0, 0, w, h);
        const linkDist = 120;
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            // Gentle push away from the cursor
            const dx = p.x - mouse.x, dy = p.y - mouse.y;
            const d = Math.hypot(dx, dy);
            if (d < 140) { p.x += (dx / d) * 1.2; p.y += (dy / d) * 1.2; }

            p.x += p.vx; p.y += p.vy;
            if (p.x < 0 || p.x > w) p.vx *= -1;
            if (p.y < 0 || p.y > h) p.vy *= -1;

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(200, 200, 255, 0.6)';
            ctx.fill();

            for (let j = i + 1; j < particles.length; j++) {
                const q = particles[j];
                const dist = Math.hypot(p.x - q.x, p.y - q.y);
                if (dist < linkDist) {
                    ctx.strokeStyle = `rgba(124, 92, 255, ${(1 - dist / linkDist) * 0.35})`;
                    ctx.lineWidth = 0.6;
                    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
                }
            }
            if (d < 180) {
                ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - d / 180) * 0.5})`;
                ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
            }
        }
        if (heroVisible) requestAnimationFrame(draw);
    };

    if (!reduceMotion) {
        resize();
        let resizeTimer;
        addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); });
        new IntersectionObserver(([entry]) => {
            const was = heroVisible;
            heroVisible = entry.isIntersecting;
            if (heroVisible && !was) requestAnimationFrame(draw);
        }).observe(hero);
        requestAnimationFrame(draw);
    }

    onScroll();
})();
