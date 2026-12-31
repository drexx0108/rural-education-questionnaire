/**
 * app.js
 * Initializes global navigation, mobile drawer, Lucide icons, active scroll-spy,
 * questionnaire module, and live results dashboard.
 */

(function () {
  'use strict';

  function initIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function initFooterYear() {
    var yearEl = document.getElementById('footer-year');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
  }

  function initMobileMenu() {
    var btn = document.getElementById('mobile-menu-btn');
    var drawer = document.getElementById('mobile-drawer');
    var iconOpen = document.getElementById('menu-icon-open');
    var iconClose = document.getElementById('menu-icon-close');

    if (!btn || !drawer) return;

    function closeMenu() {
      drawer.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (iconOpen) iconOpen.classList.remove('hidden');
      if (iconClose) iconClose.classList.add('hidden');
    }

    function toggleMenu() {
      var willOpen = drawer.hidden;
      drawer.hidden = !willOpen;
      btn.setAttribute('aria-expanded', String(willOpen));
      if (iconOpen) iconOpen.classList.toggle('hidden', willOpen);
      if (iconClose) iconClose.classList.toggle('hidden', !willOpen);
    }

    btn.addEventListener('click', toggleMenu);
    drawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 900 && !drawer.hidden) {
        closeMenu();
      }
    });
  }

  function setActiveNav(id) {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      link.classList.toggle('active', link.getAttribute('data-nav') === id);
    });
  }

  function initNavScrollSpy() {
    var sectionIds = ['home', 'questionnaire', 'results', 'about'];
    var elements = sectionIds
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);

    if (!elements.length) return;

    var ticking = false;

    function updateFromScroll() {
      ticking = false;
      var header = document.getElementById('site-header');
      var offset = (header ? header.offsetHeight : 74) + 110;
      var scrollBottom = window.scrollY + window.innerHeight;
      var docHeight = document.documentElement.scrollHeight;

      if (scrollBottom >= docHeight - 40) {
        setActiveNav(elements[elements.length - 1].id);
        return;
      }

      var currentId = elements[0].id;
      for (var i = 0; i < elements.length; i++) {
        var rect = elements[i].getBoundingClientRect();
        if (rect.top <= offset) {
          currentId = elements[i].id;
        }
      }
      setActiveNav(currentId);
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateFromScroll);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('hashchange', function () {
      setTimeout(updateFromScroll, 80);
    });
    updateFromScroll();
  }

  function boot() {
    initIcons();
    initFooterYear();
    initMobileMenu();
    initNavScrollSpy();

    if (window.RuralEduQuestionnaire) {
      window.RuralEduQuestionnaire.init();
    }
    if (window.RuralEduDashboard) {
      window.RuralEduDashboard.init();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
