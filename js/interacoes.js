/*
 * Casa dos Tecidos — camada de interatividade e animações.
 * Independente do script principal: só lê o estado global (siteConfig, fabricsCatalog)
 * e observa o DOM. Respeita "prefers-reduced-motion".
 */
(function () {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    /* ---------- 1. Revelar elementos ao rolar ---------- */
    function autoTagReveal() {
        // Blocos principais de cada seção (exceto o hero, que já tem atrasos próprios)
        $$('section:not(#inicio) > div > *').forEach((el, i) => {
            if (el.hasAttribute('data-reveal') || el.matches('script, template')) return;
            if (el.querySelector('[data-reveal]')) return;
            el.setAttribute('data-reveal', '');
        });
    }

    let revealObserver = null;
    function setupReveal() {
        autoTagReveal();
        const targets = $$('[data-reveal]');
        if (reduceMotion || !('IntersectionObserver' in window)) {
            targets.forEach(el => el.classList.add('is-visible'));
            return;
        }
        revealObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        targets.forEach(el => revealObserver.observe(el));
    }

    /* ---------- 2. Entrada escalonada dos itens das grades dinâmicas ---------- */
    function animateGridChildren(grid) {
        if (reduceMotion) return;
        Array.from(grid.children).forEach((child, idx) => {
            child.classList.remove('grid-item-enter');
            void child.offsetWidth; // reinicia a animação
            child.style.setProperty('--enter-delay', `${Math.min(idx, 8) * 70}ms`);
            child.classList.add('grid-item-enter');
            // Remove a classe ao terminar para não travar o efeito de inclinação
            child.addEventListener('animationend', () => child.classList.remove('grid-item-enter'), { once: true });
        });
    }

    function watchDynamicGrids() {
        ['catalog-grid', 'inspirations-gallery-grid', 'about-pillars-grid', 'hero-swatch-grid'].forEach(id => {
            const grid = document.getElementById(id);
            if (!grid) return;
            let scheduled = false;
            const run = () => {
                scheduled = false;
                animateGridChildren(grid);
                if (id === 'catalog-grid') {
                    bindTilt($$('#catalog-grid > *'), 4);
                    updateCatalogDots();
                }
            };
            new MutationObserver(() => {
                if (!scheduled) { scheduled = true; requestAnimationFrame(run); }
            }).observe(grid, { childList: true });
            // Primeira animação quando a grade entrar na tela
            if ('IntersectionObserver' in window && !reduceMotion) {
                const io = new IntersectionObserver((entries) => {
                    if (entries[0].isIntersecting) { run(); io.disconnect(); }
                }, { threshold: 0.05 });
                io.observe(grid);
            } else {
                run();
            }
        });
    }

    /* ---------- 3. Cabeçalho, barra de progresso, scrollspy e voltar ao topo ---------- */
    function setupScrollUi() {
        const header = $('#site-header');
        const progress = $('#scroll-progress');
        const backTop = $('#back-to-top');
        const compareBar = $('#compare-floating-bar');
        let ticking = false;

        const update = () => {
            ticking = false;
            const y = window.scrollY;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const ratio = max > 0 ? Math.min(1, y / max) : 0;
            header?.classList.toggle('is-scrolled', y > 24);
            progress?.style.setProperty('--progress', ratio.toFixed(4));
            if (backTop) {
                const compareOpen = compareBar && !compareBar.classList.contains('hidden');
                backTop.classList.toggle('is-visible', y > 700 && !compareOpen);
                backTop.style.setProperty('--progress', ratio.toFixed(4));
            }
        };
        window.addEventListener('scroll', () => {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        update();

        // Scrollspy: destaca no menu a seção visível
        const links = $$('#desktop-nav .nav-link');
        const sections = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
        if ('IntersectionObserver' in window && sections.length) {
            const spy = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === `#${entry.target.id}`));
                });
            }, { rootMargin: '-45% 0px -50% 0px' });
            sections.forEach(sec => spy.observe(sec));
        }
    }

    /* ---------- 4. Inclinação 3D com brilho ---------- */
    function bindTilt(elements, maxDeg) {
        if (!finePointer || reduceMotion) return;
        elements.forEach(el => {
            if (el.dataset.tiltBound) return;
            el.dataset.tiltBound = '1';
            el.classList.add('tilt-card');
            el.addEventListener('pointermove', (e) => {
                const r = el.getBoundingClientRect();
                const px = (e.clientX - r.left) / r.width;
                const py = (e.clientY - r.top) / r.height;
                el.classList.add('is-tilting');
                el.style.transform = `perspective(900px) rotateX(${((0.5 - py) * maxDeg).toFixed(2)}deg) rotateY(${((px - 0.5) * maxDeg).toFixed(2)}deg) translateY(-4px)`;
                el.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
                el.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
            });
            el.addEventListener('pointerleave', () => {
                el.classList.remove('is-tilting');
                el.style.transform = '';
            });
        });
    }

    /* ---------- 5. Paralaxe das amostras flutuantes do hero ---------- */
    function setupHeroParallax() {
        const hero = $('#inicio');
        const chips = $$('[data-parallax]');
        if (!hero || !chips.length || !finePointer || reduceMotion) return;
        const base = chips.map(c => getComputedStyle(c).transform === 'none' ? '' : getComputedStyle(c).transform);
        hero.addEventListener('pointermove', (e) => {
            const r = hero.getBoundingClientRect();
            const dx = (e.clientX - r.left) / r.width - 0.5;
            const dy = (e.clientY - r.top) / r.height - 0.5;
            chips.forEach((chip, i) => {
                const depth = parseFloat(chip.dataset.parallax) || 10;
                chip.style.transform = `translate(${(dx * depth).toFixed(1)}px, ${(dy * depth).toFixed(1)}px) ${base[i]}`;
            });
        });
        hero.addEventListener('pointerleave', () => chips.forEach((chip, i) => { chip.style.transform = base[i]; }));
    }

    /* ---------- 6. Palavra rotativa no hero ---------- */
    function setupRotatingWord() {
        const el = $('#hero-rotating-word');
        if (!el) return;
        const words = ['vestidos de festa', 'alfaiataria sob medida', 'cortinas e decoração', 'estofados e almofadas', 'noivas e madrinhas', 'moda casual'];
        if (reduceMotion) return;
        let idx = 0;
        setInterval(() => {
            if (document.hidden) return;
            el.classList.add('is-leaving');
            setTimeout(() => {
                idx = (idx + 1) % words.length;
                el.textContent = words[idx];
                el.classList.remove('is-leaving');
                el.classList.add('is-entering');
                requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-entering')));
            }, 350);
        }, 2600);
    }

    /* ---------- 7. Contador animado (ex: +500) ---------- */
    function setupCountUp() {
        $$('[data-countup]').forEach(el => {
            const match = (el.textContent || '').trim().match(/^(\D*)(\d+)(\D*)$/);
            if (!match || reduceMotion) return;
            const [, prefix, num, suffix] = match;
            const target = parseInt(num, 10);
            const run = () => {
                const start = performance.now();
                const duration = 1400;
                const step = (now) => {
                    const t = Math.min(1, (now - start) / duration);
                    const eased = 1 - Math.pow(1 - t, 3);
                    el.textContent = `${prefix}${Math.round(target * eased)}${suffix}`;
                    if (t < 1) requestAnimationFrame(step);
                };
                requestAnimationFrame(step);
            };
            const io = new IntersectionObserver((entries) => {
                if (entries[0].isIntersecting) { run(); io.disconnect(); }
            });
            io.observe(el);
        });
    }

    /* ---------- 8. Faixa animada com os tecidos do catálogo ---------- */
    function setupMarquee() {
        const track = $('#marquee-track');
        if (!track) return;
        let fabrics = [];
        try { fabrics = Array.isArray(fabricsCatalog) ? fabricsCatalog : []; } catch (_) { fabrics = []; }
        const items = fabrics.map(f => ({ name: f.name, hex: f.colors?.[0]?.hex || '#C92519' }));
        if (!items.length) { track.parentElement.style.display = 'none'; return; }
        const escape = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const group = `<div class="marquee-group">${items.map(it =>
            `<span class="marquee-item"><span class="marquee-dot" style="background:${escape(it.hex)}"></span>${escape(it.name)}</span><span class="marquee-sep">✦</span>`
        ).join('')}<span class="marquee-item">Corte a partir de 0,5 m</span><span class="marquee-sep">✦</span></div>`;
        track.innerHTML = group + group; // duplicado para o loop contínuo
    }

    /* ---------- 9. Pontinhos do carrossel do catálogo (celular) ---------- */
    function updateCatalogDots() {
        const grid = $('#catalog-grid');
        const dots = $('#catalog-dots');
        if (!grid || !dots) return;
        const cards = Array.from(grid.children).filter(c => !c.classList.contains('col-span-full'));
        dots.innerHTML = cards.length > 1 ? cards.map((_, i) => `<span class="${i === 0 ? 'is-active' : ''}"></span>`).join('') : '';
    }
    function setupCatalogCarousel() {
        const grid = $('#catalog-grid');
        const dots = $('#catalog-dots');
        if (!grid || !dots) return;
        let ticking = false;
        grid.addEventListener('scroll', () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                ticking = false;
                const first = grid.firstElementChild;
                if (!first) return;
                const step = first.getBoundingClientRect().width + 16;
                const active = Math.round(grid.scrollLeft / step);
                Array.from(dots.children).forEach((d, i) => d.classList.toggle('is-active', i === active));
            });
        }, { passive: true });
        updateCatalogDots();
    }

    /* ---------- 10. Badge do carrinho pulando quando muda ---------- */
    function setupCartBadgeBump() {
        const badge = $('#cart-badge');
        if (!badge) return;
        let last = badge.textContent;
        new MutationObserver(() => {
            if (badge.textContent === last) return;
            const grew = parseInt(badge.textContent, 10) > parseInt(last, 10);
            last = badge.textContent;
            if (!grew || reduceMotion) return;
            badge.classList.remove('is-bumping');
            void badge.offsetWidth;
            badge.classList.add('is-bumping');
        }).observe(badge, { childList: true, characterData: true, subtree: true });
    }

    /* ---------- 11. Rodapé com os dados configurados no painel ---------- */
    function syncFooter() {
        let cfg = {};
        try { cfg = siteConfig || {}; } catch (_) { return; }
        const setText = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
        setText('footer-address-text', cfg.address);
        setText('footer-hours-text', cfg.hours);
        setText('footer-phone-text', (cfg.phoneDisplay || '').split('•')[0].trim());
        setText('footer-year', String(new Date().getFullYear()));
        const wa = (cfg.whatsappNumber || '').replace(/\D/g, '');
        const waLink = document.getElementById('footer-whatsapp-link');
        if (waLink && wa) waLink.href = `https://wa.me/${wa}`;
        const ig = (cfg.instagramHandle || '').replace(/^@/, '').trim();
        const igLink = document.getElementById('footer-instagram-link');
        if (igLink && /^[A-Za-z0-9._]+$/.test(ig)) igLink.href = `https://www.instagram.com/${ig}/`;
    }

    function init() {
        window.__ctInteracoesReady = true;
        setupReveal();
        watchDynamicGrids();
        setupScrollUi();
        bindTilt($$('[data-tilt]'), 6);
        setupHeroParallax();
        setupRotatingWord();
        setupCountUp();
        setupMarquee();
        setupCatalogCarousel();
        setupCartBadgeBump();
        syncFooter();
        // Mantém o rodapé em dia quando o painel admin salva alterações
        document.addEventListener('submit', () => setTimeout(syncFooter, 0), true);
        // Dados novos vindos da nuvem (Supabase): atualiza faixa animada e rodapé
        document.addEventListener('ct:data-updated', () => { setupMarquee(); syncFooter(); });
    }

    // Roda depois do script principal ter carregado catálogo e configurações
    if (document.readyState === 'complete') init();
    else window.addEventListener('load', init);
})();
