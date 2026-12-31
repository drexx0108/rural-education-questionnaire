/**
 * questionnaire.js
 * Controls BOTH independent single-page questionnaires (survey01 and survey02):
 * - Preserves Respondent Name from the homepage (never re-asked inside a survey)
 * - Expand/collapse sections preserving all entered answers
 * - Dynamic "Other" text input for Survey 02 Question 1
 * - Live progress indicator (X / Total — Y%)
 * - Dirty-check prompt when returning to homepage with unsaved answers
 * - Duplicate-click protection + confirmed submission before clearing form
 */

(function (global) {
  'use strict';

  var states = {
    survey01: { formId: 'form-survey01', viewId: 'survey01-view', isSubmitting: false, isDirty: false },
    survey02: { formId: 'form-survey02', viewId: 'survey02-view', isSubmitting: false, isDirty: false }
  };

  function getRespondentName() {
    var input = document.getElementById('respondent-name-input');
    return input ? input.value.replace(/\s+/g, ' ').trim() : '';
  }

  function setSectionExpanded(sectionEl, expand) {
    if (!sectionEl) return;
    var btn = sectionEl.querySelector('.section-toggle-btn');
    var label = btn ? btn.querySelector('.toggle-status-label') : null;
    sectionEl.classList.toggle('collapsed', !expand);
    if (btn) btn.setAttribute('aria-expanded', String(expand));
    if (label) label.textContent = expand ? 'Collapse' : 'Expand';
  }

  function toggleOtherInput(surveyId) {
    if (surveyId !== 'survey02') return;
    var form = document.getElementById(states.survey02.formId);
    if (!form) return;
    var otherCheckbox = form.querySelector('input[name="q1"][value="Other"]');
    var wrap = document.getElementById('s2-q1-other-wrap');
    var textInput = document.getElementById('s2-q1-other-input');
    var show = Boolean(otherCheckbox && otherCheckbox.checked);
    if (wrap) wrap.classList.toggle('hidden', !show);
    if (textInput) {
      textInput.required = show;
      if (show) textInput.focus();
    }
  }

  function updateProgress(surveyId) {
    var st = states[surveyId];
    if (!st) return;
    var form = document.getElementById(st.formId);
    if (!form) return;

    var schema = global.SurveyPortalValidation.SCHEMAS[surveyId];
    var answers = global.SurveyPortalValidation.collectAnswers(surveyId, form);
    var completed = 0;

    schema.forEach(function (q) {
      var isValid = !global.SurveyPortalValidation.validateQuestion(q, answers);
      var card = form.querySelector('.question-card[data-question="' + q.key + '"]');
      if (card) {
        card.classList.toggle('answered', isValid);
        if (isValid && card.classList.contains('has-error')) {
          global.SurveyPortalValidation.setQuestionError(surveyId, q.key, '');
        }
      }
      if (isValid) completed++;
    });

    st.isDirty = completed > 0;
    var pct = Math.round((completed / schema.length) * 100);
    var textEl = document.getElementById(surveyId + '-progress-text');
    var fillEl = document.getElementById(surveyId + '-progress-fill');
    var trackEl = document.getElementById(surveyId + '-progress-track');

    if (textEl) textEl.textContent = completed + ' / ' + schema.length + ' Questions Completed — ' + pct + '%';
    if (fillEl) fillEl.style.width = pct + '%';
    if (trackEl) trackEl.setAttribute('aria-valuenow', String(completed));

    if (completed === schema.length) {
      var vb = document.getElementById(surveyId + '-validation-banner');
      if (vb) vb.classList.add('hidden');
    }
  }

  function updateRespondentBadges(name) {
    ['survey01', 'survey02'].forEach(function (sid) {
      var badge = document.getElementById(sid + '-respondent-name-display');
      if (badge) badge.textContent = name || '—';
    });
  }

  function setSubmitLoading(surveyId, loading, msg) {
    var btn = document.getElementById(surveyId + '-submit-btn');
    var statusEl = document.getElementById(surveyId + '-submit-status');
    if (btn) {
      btn.disabled = loading;
      var label = btn.querySelector('.btn-label');
      var spinner = btn.querySelector('.btn-loading');
      if (label) label.classList.toggle('hidden', loading);
      if (spinner) spinner.classList.toggle('hidden', !loading);
    }
    if (statusEl) statusEl.textContent = msg || '';
  }

  function handleSubmit(surveyId, event) {
    event.preventDefault();
    var st = states[surveyId];
    if (!st || st.isSubmitting) return;

    var form = document.getElementById(st.formId);
    var nameCheck = global.SurveyPortalValidation.validateRespondentName(getRespondentName());
    if (!nameCheck.valid) {
      if (global.SurveyPortalApp) {
        global.SurveyPortalApp.showHomeAndFocusName(nameCheck.message);
      }
      return;
    }

    var vBanner = document.getElementById(surveyId + '-validation-banner');
    var vDetail = document.getElementById(surveyId + '-validation-detail');
    var eBanner = document.getElementById(surveyId + '-error-banner');
    var eDetail = document.getElementById(surveyId + '-error-detail');

    if (eBanner) eBanner.classList.add('hidden');
    global.SurveyPortalValidation.clearAllErrors(surveyId);

    var result = global.SurveyPortalValidation.validateForm(surveyId, form);
    if (!result.valid) {
      result.errors.forEach(function (err) {
        global.SurveyPortalValidation.setQuestionError(surveyId, err.key, err.message);
      });
      if (vBanner && vDetail) {
        vDetail.textContent =
          result.errors.length +
          ' required question(s) need attention: ' +
          result.errors.map(function (e) { return 'Q' + e.number; }).join(', ') +
          '.';
        vBanner.classList.remove('hidden');
      }

      var first = result.errors[0];
      var secEl = document.querySelector('#' + st.viewId + ' .q-section[data-section="' + first.section + '"]');
      if (secEl && secEl.classList.contains('collapsed')) {
        setSectionExpanded(secEl, true);
      }
      var card = form.querySelector('.question-card[data-question="' + first.key + '"]');
      if (card) {
        setTimeout(function () {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          var focusEl = card.querySelector('input, textarea');
          if (focusEl) focusEl.focus({ preventScroll: true });
        }, 60);
      }
      return;
    }

    if (vBanner) vBanner.classList.add('hidden');

    var honeypotEl = form.querySelector('.honeypot-input');
    var honeypot = honeypotEl ? honeypotEl.value : '';

    st.isSubmitting = true;
    setSubmitLoading(surveyId, true, 'Submitting your responses…');

    global.SurveyPortalAPI.submitQuestionnaire(
      surveyId,
      nameCheck.value,
      result.answers,
      honeypot,
      function (msg) { setSubmitLoading(surveyId, true, msg); }
    )
      .then(function () {
        st.isSubmitting = false;
        st.isDirty = false;
        setSubmitLoading(surveyId, false, '');

        // Reset ONLY after confirmed backend success
        form.reset();
        global.SurveyPortalValidation.clearAllErrors(surveyId);
        if (surveyId === 'survey02') toggleOtherInput('survey02');
        updateProgress(surveyId);

        if (global.SurveyPortalApp) {
          global.SurveyPortalApp.showConfirmation(surveyId, nameCheck.value);
        }

        if (global.SurveyPortalDashboard) {
          setTimeout(function () {
            global.SurveyPortalDashboard.refresh(surveyId, false);
          }, 1000);
        }
      })
      .catch(function (err) {
        st.isSubmitting = false;
        setSubmitLoading(surveyId, false, '');
        if (eBanner && eDetail) {
          eDetail.textContent =
            (err && err.message) ||
            'An error occurred while submitting. Your answers are preserved so you can try again.';
          eBanner.classList.remove('hidden');
          eBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
  }

  function hasUnsavedAnswers(surveyId) {
    return Boolean(states[surveyId] && states[surveyId].isDirty);
  }

  function bindSurvey(surveyId) {
    var st = states[surveyId];
    var view = document.getElementById(st.viewId);
    var form = document.getElementById(st.formId);
    if (!view || !form) return;

    // Expand all sections by default
    view.querySelectorAll('.q-section').forEach(function (sec) {
      setSectionExpanded(sec, true);
    });

    // Individual section collapse/expand preserving all answers
    view.querySelectorAll('.section-toggle-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = document.getElementById(btn.getAttribute('data-target'));
        if (!target) return;
        setSectionExpanded(target, target.classList.contains('collapsed'));
      });
    });

    // Expand/Collapse all controls
    var expBtn = view.querySelector('[data-action="expand-all"]');
    var colBtn = view.querySelector('[data-action="collapse-all"]');
    if (expBtn) {
      expBtn.addEventListener('click', function () {
        view.querySelectorAll('.q-section').forEach(function (s) { setSectionExpanded(s, true); });
      });
    }
    if (colBtn) {
      colBtn.addEventListener('click', function () {
        view.querySelectorAll('.q-section').forEach(function (s) { setSectionExpanded(s, false); });
      });
    }

    // Section quick-jump stepper links
    view.querySelectorAll('.step-link').forEach(function (link) {
      link.addEventListener('click', function () {
        var secNum = link.getAttribute('data-step');
        var sec = view.querySelector('.q-section[data-section="' + secNum + '"]');
        if (sec && sec.classList.contains('collapsed')) setSectionExpanded(sec, true);
        view.querySelectorAll('.step-link').forEach(function (el) {
          el.classList.toggle('active', el.getAttribute('data-step') === secNum);
        });
      });
    });

    // Back-to-homepage buttons with unsaved answer guard
    view.querySelectorAll('[data-action="back-home"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (st.isDirty) {
          var leave = global.confirm('You have unanswered or unsaved answers in this survey. Return to the homepage? Your current answers will be kept in case you come back.');
          if (!leave) return;
        }
        if (global.SurveyPortalApp) {
          global.SurveyPortalApp.showHome();
        }
      });
    });

    if (surveyId === 'survey02') {
      var otherCb = form.querySelector('input[name="q1"][value="Other"]');
      if (otherCb) {
        otherCb.addEventListener('change', function () { toggleOtherInput('survey02'); });
      }
    }

    form.addEventListener('change', function () { updateProgress(surveyId); });
    form.addEventListener('input', function () { updateProgress(surveyId); });
    form.addEventListener('submit', function (e) { handleSubmit(surveyId, e); });

    updateProgress(surveyId);
  }

  function init() {
    bindSurvey('survey01');
    bindSurvey('survey02');
  }

  global.SurveyPortalQuestionnaire = {
    init: init,
    updateRespondentBadges: updateRespondentBadges,
    updateProgress: updateProgress,
    hasUnsavedAnswers: hasUnsavedAnswers
  };
})(window);
