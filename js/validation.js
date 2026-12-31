/**
 * validation.js
 * Client-side validation for all 13 required questionnaire items.
 * Mirrors backend ValidationService.gs rules strictly.
 */

(function (global) {
  'use strict';

  var QUESTION_META = [
    { key: 'q1', number: 1, section: 1, type: 'radio', msg: 'Please select your teaching experience.' },
    { key: 'q2', number: 2, section: 1, type: 'text', msg: 'Please enter the subject you teach.' },
    { key: 'q3', number: 3, section: 1, type: 'radio', msg: 'Please select your school location.' },
    { key: 'q4', number: 4, section: 1, type: 'checkbox', msg: 'Please select at least one grade you teach.' },
    { key: 'q5', number: 5, section: 2, type: 'checkbox', msg: 'Please select at least one difficulty you face.' },
    { key: 'q6', number: 6, section: 2, type: 'radio', msg: 'Please indicate your access to teaching materials.' },
    { key: 'q7', number: 7, section: 2, type: 'radio', msg: 'Please indicate whether pupils face difficulties understanding lessons.' },
    { key: 'q8', number: 8, section: 2, type: 'radio', msg: 'Please indicate whether the rural environment affects academic performance.' },
    { key: 'q9', number: 9, section: 3, type: 'radio', msg: 'Please indicate whether your school has a stable internet connection.' },
    { key: 'q10', number: 10, section: 3, type: 'radio', msg: 'Please indicate whether classrooms are adequately equipped.' },
    { key: 'q11', number: 11, section: 3, type: 'radio', msg: 'Please indicate your access to technological tools.' },
    { key: 'q12', number: 12, section: 3, type: 'radio', msg: 'Please describe your working conditions.' },
    { key: 'q13', number: 13, section: 4, type: 'checkbox', msg: 'Please select at least one suggested improvement.' }
  ];

  function collectAnswers(form) {
    var answers = {};

    QUESTION_META.forEach(function (q) {
      if (q.type === 'text') {
        var input = form.querySelector('[name="' + q.key + '"]');
        answers[q.key] = input ? input.value.replace(/\s+/g, ' ').trim() : '';
      } else if (q.type === 'radio') {
        var checked = form.querySelector('input[name="' + q.key + '"]:checked');
        answers[q.key] = checked ? checked.value : '';
      } else if (q.type === 'checkbox') {
        var boxes = form.querySelectorAll('input[name="' + q.key + '"]:checked');
        answers[q.key] = Array.prototype.map.call(boxes, function (el) {
          return el.value;
        });
      }
    });

    return answers;
  }

  function validateQuestion(q, value) {
    if (q.type === 'text') {
      if (!value || value.length === 0) return q.msg;
      if (value.length < 2) return 'Please enter at least 2 characters for the subject you teach.';
      return null;
    }
    if (q.type === 'radio') {
      return value ? null : q.msg;
    }
    if (q.type === 'checkbox') {
      return Array.isArray(value) && value.length > 0 ? null : q.msg;
    }
    return null;
  }

  function validateForm(form) {
    var answers = collectAnswers(form);
    var errors = [];
    var completedCount = 0;

    QUESTION_META.forEach(function (q) {
      var errMsg = validateQuestion(q, answers[q.key]);
      if (errMsg) {
        errors.push({
          key: q.key,
          number: q.number,
          section: q.section,
          message: errMsg
        });
      } else {
        completedCount++;
      }
    });

    return {
      valid: errors.length === 0,
      errors: errors,
      answers: answers,
      completedCount: completedCount,
      totalCount: QUESTION_META.length
    };
  }

  function setQuestionError(key, message) {
    var card = document.querySelector('.question-card[data-question="' + key + '"]');
    var errorEl = document.getElementById('error-' + key);
    if (card) {
      if (message) {
        card.classList.add('has-error');
        card.setAttribute('aria-invalid', 'true');
      } else {
        card.classList.remove('has-error');
        card.removeAttribute('aria-invalid');
      }
    }
    if (errorEl) {
      errorEl.textContent = message || '';
    }
  }

  function clearAllErrors() {
    QUESTION_META.forEach(function (q) {
      setQuestionError(q.key, '');
    });
  }

  global.RuralEduValidation = {
    QUESTION_META: QUESTION_META,
    collectAnswers: collectAnswers,
    validateQuestion: validateQuestion,
    validateForm: validateForm,
    setQuestionError: setQuestionError,
    clearAllErrors: clearAllErrors
  };
})(window);
