/**
 * app.js
 * Platform controller for the unified two-survey portal:
 *   Homepage (Name + Survey 01 / 02 cards) -> Survey View -> Confirmation -> Results
 */

(function (global) {
  'use strict';

  var VIEW_IDS = ['home-view', 'survey01-view', 'survey02-view', 'confirmation-view'];

  function initIcons() {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  function initFooterYear() {
    var el = document.getElementById('footer-year');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  function setActiveNav(key) {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      link.classList.toggle('active', link.getAttribute('data-nav') === key);
    });
  }

  function showOnlyView(viewId, scrollTarget) {
    VIEW_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.toggle('hidden', id !== viewId);
    });
    if (scrollTarget) {
      var t = document.getElementById(scrollTarget);
      if (t) {
        t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showHome(scrollSectionId) {
    showOnlyView('home-view', scrollSectionId || null);
    setActiveNav(scrollSectionId || 'home');
  }

  function showHomeAndFocusName(message) {
    showOnlyView('home-view', 'respondent-card');
    setActiveNav('home');
    setNameError(message || 'Please enter your full name before starting a survey.');
    var input = document.getElementById('respondent-name-input');
    if (input) {
      setTimeout(function () { input.focus(); }, 250);
    }
  }

  function setNameError(message) {
    var input = document.getElementById('respondent-name-input');
    var err = document.getElementById('respondent-name-error');
    var card = document.getElementById('respondent-card');
    if (err) err.textContent = message || '';
    if (input) input.classList.toggle('input-error', Boolean(message));
    if (card) card.classList.toggle('has-error', Boolean(message));
  }

  function openSurvey(surveyId) {
    var input = document.getElementById('respondent-name-input');
    var check = global.SurveyPortalValidation.validateRespondentName(input ? input.value : '');
    if (!check.valid) {
      showHomeAndFocusName(check.message);
      return;
    }

    if (input) input.value = check.value;
    setNameError('');
    if (global.SurveyPortalQuestionnaire) {
      global.SurveyPortalQuestionnaire.updateRespondentBadges(check.value);
    }

    var target = surveyId === 'survey02' ? 'survey02-view' : 'survey01-view';
    showOnlyView(target);
    setActiveNav(surveyId);
    initIcons();
  }

  function showConfirmation(surveyId, respondentName) {
    var titleEl = document.getElementById('confirmation-survey-name');
    var nameEl = document.getElementById('confirmation-respondent-name');
    var viewResultsBtn = document.getElementById('confirmation-view-results');

    if (titleEl) {
      titleEl.textContent =
        surveyId === 'survey02'
          ? 'Survey 02 — Technology Use in Schools'
          : 'Survey 01 — Challenges of Teaching in the Countryside';
    }
    if (nameEl) nameEl.textContent = respondentName || '';
    if (viewResultsBtn) {
      viewResultsBtn.onclick = function () {
        showHome('results');
        if (global.SurveyPortalDashboard) {
          global.SurveyPortalDashboard.selectSurvey(surveyId);
        }
      };
    }

    showOnlyView('confirmation-view');
    setActiveNav('home');
    initIcons();
  }

  function initMobileMenu() {
    var btn = document.getElementById('mobile-menu-btn');
    var drawer = document.getElementById('mobile-drawer');
    var openIcon = document.getElementById('menu-icon-open');
    var closeIcon = document.getElementById('menu-icon-close');
    if (!btn || !drawer) return;

    function close() {
      drawer.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (openIcon) openIcon.classList.remove('hidden');
      if (closeIcon) closeIcon.classList.add('hidden');
    }

    btn.addEventListener('click', function () {
      var willOpen = drawer.hidden;
      drawer.hidden = !willOpen;
      btn.setAttribute('aria-expanded', String(willOpen));
      if (openIcon) openIcon.classList.toggle('hidden', willOpen);
      if (closeIcon) closeIcon.classList.toggle('hidden', !willOpen);
    });

    drawer.querySelectorAll('a, button').forEach(function (el) {
      el.addEventListener('click', close);
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 900 && !drawer.hidden) close();
    });
  }

  function bindNavigation() {
    document.querySelectorAll('[data-open-survey]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openSurvey(btn.getAttribute('data-open-survey'));
      });
    });

    document.querySelectorAll('[data-go-home]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var sec = el.getAttribute('data-go-section') || null;
        showHome(sec);
      });
    });

    var nameInput = document.getElementById('respondent-name-input');
    if (nameInput) {
      nameInput.addEventListener('input', function () {
        if (nameInput.value.trim().length >= 2) {
          setNameError('');
        }
      });
      nameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          var cards = document.querySelector('.survey-cards-grid');
          if (cards) cards.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }
  }

  function boot() {
    initIcons();
    initFooterYear();
    initMobileMenu();
    bindNavigation();

    if (global.SurveyPortalQuestionnaire) global.SurveyPortalQuestionnaire.init();
    if (global.SurveyPortalDashboard) global.SurveyPortalDashboard.init();
  }

  global.SurveyPortalApp = {
    showHome: showHome,
    showHomeAndFocusName: showHomeAndFocusName,
    openSurvey: openSurvey,
    showConfirmation: showConfirmation
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
