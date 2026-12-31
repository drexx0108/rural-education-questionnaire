/**
 * questionnaire.js
 * Manages the one-page, four-section expandable questionnaire:
 * - All 4 sections expanded by default
 * - Collapsing/expanding preserves all answers
 * - Live progress counter (X / 13 Questions Completed — Y%)
 * - Section stepper active state via scroll tracking
 * - Validation highlighting, auto-expanding collapsed sections, smooth scrolling
 * - Submission lock, loading spinner, backend confirmation before success message
 */

(function (global) {
  'use strict';

  var form = null;
  var isSubmitting = false;

  function setSectionExpanded(sectionEl, expand) {
    if (!sectionEl) return;
    var toggleBtn = sectionEl.querySelector('.section-toggle-btn');
    var labelEl = toggleBtn ? toggleBtn.querySelector('.toggle-status-label') : null;

    if (expand) {
      sectionEl.classList.remove('collapsed');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
      if (labelEl) labelEl.textContent = 'Collapse';
    } else {
      sectionEl.classList.add('collapsed');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
      if (labelEl) labelEl.textContent = 'Expand';
    }
  }

  function updateProgress() {
    if (!form) return;
    var answers = global.RuralEduValidation.collectAnswers(form);
    var total = global.RuralEduValidation.QUESTION_META.length;
    var completed = 0;

    global.RuralEduValidation.QUESTION_META.forEach(function (q) {
      var isValid = !global.RuralEduValidation.validateQuestion(q, answers[q.key]);
      var card = form.querySelector('.question-card[data-question="' + q.key + '"]');
      if (card) {
        card.classList.toggle('answered', isValid);
      }
      if (isValid) {
        completed++;
        // Clear error dynamically once user fixes the question
        if (card && card.classList.contains('has-error')) {
          global.RuralEduValidation.setQuestionError(q.key, '');
        }
      }
    });

    var pct = Math.round((completed / total) * 100);
    var textEl = document.getElementById('progress-text');
    var fillEl = document.getElementById('progress-fill');
    var trackEl = document.getElementById('progress-track');

    if (textEl) {
      textEl.textContent = completed + ' / ' + total + ' Questions Completed — ' + pct + '%';
    }
    if (fillEl) {
      fillEl.style.width = pct + '%';
    }
    if (trackEl) {
      trackEl.setAttribute('aria-valuenow', String(completed));
    }

    // Hide top validation summary banner once everything is completed
    if (completed === total) {
      var vBanner = document.getElementById('validation-banner');
      if (vBanner) vBanner.classList.add('hidden');
    }
  }

  function updateActiveStep(sectionNumber) {
    var steps = document.querySelectorAll('.section-stepper .step-link');
    steps.forEach(function (link) {
      var num = Number(link.getAttribute('data-step'));
      link.classList.toggle('active', num === Number(sectionNumber));
    });
  }

  function bindSectionScrollSpy() {
    var sections = Array.prototype.slice.call(document.querySelectorAll('.q-section'));
    if (!sections.length) return;

    var ticking = false;

    function updateFromScroll() {
      ticking = false;
      var header = document.getElementById('site-header');
      var stickyBar = document.getElementById('questionnaire-sticky-bar');
      var stickyHeight = 0;
      if (stickyBar && window.getComputedStyle(stickyBar).position === 'sticky') {
        stickyHeight = stickyBar.offsetHeight;
      }
      var offset = (header ? header.offsetHeight : 74) + stickyHeight + 80;

      var activeNum = sections[0].getAttribute('data-section');
      for (var i = 0; i < sections.length; i++) {
        var rect = sections[i].getBoundingClientRect();
        if (rect.top <= offset) {
          activeNum = sections[i].getAttribute('data-section');
        }
      }
      updateActiveStep(activeNum);
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateFromScroll);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateFromScroll();
  }

  function setSubmitButtonLoading(loading, statusMsg) {
    var btn = document.getElementById('submit-btn');
    var statusEl = document.getElementById('submit-status-text');
    if (btn) {
      btn.disabled = loading;
      var label = btn.querySelector('.btn-label');
      var spinner = btn.querySelector('.btn-loading');
      if (label) label.classList.toggle('hidden', loading);
      if (spinner) spinner.classList.toggle('hidden', !loading);
    }
    if (statusEl) {
      statusEl.textContent = statusMsg || '';
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    var validationBanner = document.getElementById('validation-banner');
    var validationDetail = document.getElementById('validation-banner-detail');
    var submitErrBanner = document.getElementById('submit-error-banner');
    var submitErrDetail = document.getElementById('submit-error-detail');

    if (submitErrBanner) submitErrBanner.classList.add('hidden');
    global.RuralEduValidation.clearAllErrors();

    var result = global.RuralEduValidation.validateForm(form);

    if (!result.valid) {
      result.errors.forEach(function (err) {
        global.RuralEduValidation.setQuestionError(err.key, err.message);
      });

      var missingNums = result.errors.map(function (e) { return 'Q' + e.number; }).join(', ');
      if (validationBanner && validationDetail) {
        validationDetail.textContent =
          result.errors.length +
          ' unanswered question(s): ' +
          missingNums +
          '. Highlighted below.';
        validationBanner.classList.remove('hidden');
      }

      // Auto-expand collapsed section containing the first unanswered question and scroll to it
      var firstErr = result.errors[0];
      var sectionEl = document.getElementById('section-' + firstErr.section);
      if (sectionEl && sectionEl.classList.contains('collapsed')) {
        setSectionExpanded(sectionEl, true);
      }

      var card = form.querySelector('.question-card[data-question="' + firstErr.key + '"]');
      if (card) {
        setTimeout(function () {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          var focusTarget = card.querySelector('input');
          if (focusTarget) focusTarget.focus({ preventScroll: true });
        }, 60);
      }
      return;
    }

    if (validationBanner) validationBanner.classList.add('hidden');

    var honeypotInput = form.querySelector('#website_url');
    var honeypot = honeypotInput ? honeypotInput.value : '';

    isSubmitting = true;
    setSubmitButtonLoading(true, 'Sending your response securely to Google Forms…');

    global.RuralEduAPI.submitQuestionnaire(result.answers, honeypot, function (msg) {
      setSubmitButtonLoading(true, msg);
    })
      .then(function () {
        // Backend explicitly confirmed the Google Form submission succeeded
        isSubmitting = false;
        setSubmitButtonLoading(false, '');

        form.classList.add('hidden');
        var stickyBar = document.getElementById('questionnaire-sticky-bar');
        if (stickyBar) stickyBar.classList.add('hidden');

        var successCard = document.getElementById('submission-success-card');
        if (successCard) {
          successCard.classList.remove('hidden');
          var header = document.getElementById('site-header');
          var offset = (header ? header.offsetHeight : 74) + 32;
          var targetY = successCard.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
        }

        // Refresh dashboard statistics after confirmed submission
        if (global.RuralEduDashboard && typeof global.RuralEduDashboard.refresh === 'function') {
          setTimeout(function () {
            global.RuralEduDashboard.refresh(true);
          }, 1200);
        }
      })
      .catch(function (err) {
        isSubmitting = false;
        setSubmitButtonLoading(false, '');
        if (submitErrBanner && submitErrDetail) {
          submitErrDetail.textContent =
            (err && err.message) ||
            'An unexpected error occurred while submitting your response. Your answers have been kept so you can try again.';
          submitErrBanner.classList.remove('hidden');
          submitErrBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
  }

  function resetForAnotherSubmission() {
    if (!form) return;
    form.reset();
    global.RuralEduValidation.clearAllErrors();
    updateProgress();

    document.querySelectorAll('.q-section').forEach(function (sec) {
      setSectionExpanded(sec, true);
    });

    var successCard = document.getElementById('submission-success-card');
    var stickyBar = document.getElementById('questionnaire-sticky-bar');
    if (successCard) successCard.classList.add('hidden');
    if (stickyBar) stickyBar.classList.remove('hidden');
    form.classList.remove('hidden');

    var qSection = document.getElementById('questionnaire');
    if (qSection) qSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function init() {
    form = document.getElementById('rural-questionnaire-form');
    if (!form) return;

    // Ensure all 4 sections start expanded by default
    document.querySelectorAll('.q-section').forEach(function (sec) {
      setSectionExpanded(sec, true);
    });

    // Individual collapse/expand buttons (answers preserved)
    document.querySelectorAll('.section-toggle-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-target');
        var sectionEl = document.getElementById(targetId);
        if (!sectionEl) return;
        var shouldExpand = sectionEl.classList.contains('collapsed');
        setSectionExpanded(sectionEl, shouldExpand);
      });
    });

    // Expand All / Collapse All buttons
    var expandAllBtn = document.getElementById('expand-all-btn');
    var collapseAllBtn = document.getElementById('collapse-all-btn');
    if (expandAllBtn) {
      expandAllBtn.addEventListener('click', function () {
        document.querySelectorAll('.q-section').forEach(function (sec) {
          setSectionExpanded(sec, true);
        });
      });
    }
    if (collapseAllBtn) {
      collapseAllBtn.addEventListener('click', function () {
        document.querySelectorAll('.q-section').forEach(function (sec) {
          setSectionExpanded(sec, false);
        });
      });
    }

    // Section stepper links auto-expand target section if collapsed
    document.querySelectorAll('.section-stepper .step-link').forEach(function (link) {
      link.addEventListener('click', function () {
        var stepNum = link.getAttribute('data-step');
        var sec = document.getElementById('section-' + stepNum);
        if (sec && sec.classList.contains('collapsed')) {
          setSectionExpanded(sec, true);
        }
        updateActiveStep(stepNum);
      });
    });

    // Track changes & typing live
    form.addEventListener('change', updateProgress);
    form.addEventListener('input', updateProgress);
    form.addEventListener('submit', handleSubmit);

    var anotherBtn = document.getElementById('submit-another-btn');
    if (anotherBtn) {
      anotherBtn.addEventListener('click', resetForAnotherSubmission);
    }

    bindSectionScrollSpy();
    updateProgress();
  }

  global.RuralEduQuestionnaire = {
    init: init,
    updateProgress: updateProgress,
    setSectionExpanded: setSectionExpanded
  };
})(window);
