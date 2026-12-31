/**
 * validation.js
 * Survey-aware client-side validation mirroring backend ValidationService.gs
 * for BOTH Survey 01 (13 questions) and Survey 02 (12 questions + Other + Paragraphs).
 */

(function (global) {
  'use strict';

  var SCHEMAS = {
    survey01: [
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
    ],
    survey02: [
      { key: 'q1', number: 1, section: 1, type: 'checkbox', hasOther: true, msg: 'Please select at least one difficulty.' },
      { key: 'q2', number: 2, section: 1, type: 'radio', msg: 'Please select an answer regarding Microsoft Excel.' },
      { key: 'q3', number: 3, section: 1, type: 'radio', msg: 'Please select an answer regarding PowerPoint.' },
      { key: 'q4', number: 4, section: 1, type: 'radio', msg: 'Please indicate how lack of equipment affects you.' },
      { key: 'q5', number: 5, section: 1, type: 'radio', msg: 'Please indicate how often technical problems occur.' },
      { key: 'q6', number: 6, section: 1, type: 'radio', msg: 'Please share your opinion about teacher training.' },
      { key: 'q7', number: 7, section: 2, type: 'radio', msg: 'Please select your level of agreement.' },
      { key: 'q8', number: 8, section: 2, type: 'radio', msg: 'Please select an answer regarding administrative tasks.' },
      { key: 'q9', number: 9, section: 2, type: 'checkbox', msg: 'Please select at least one option that would help you.' },
      { key: 'q10', number: 10, section: 2, type: 'radio', msg: 'Please indicate your interest in attending training sessions.' },
      { key: 'q11', number: 11, section: 3, type: 'paragraph', msg: 'Please describe the biggest challenge you face.' },
      { key: 'q12', number: 12, section: 3, type: 'paragraph', msg: 'Please share your suggestions.' }
    ]
  };

  function validateRespondentName(raw) {
    var trimmed = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!trimmed) {
      return { valid: false, value: '', message: 'Please enter your full name before starting a survey.' };
    }
    if (trimmed.length < 2) {
      return { valid: false, value: trimmed, message: 'Please enter at least 2 characters for your full name.' };
    }
    return { valid: true, value: trimmed, message: '' };
  }

  function collectAnswers(surveyId, form) {
    var schema = SCHEMAS[surveyId] || [];
    var answers = {};

    schema.forEach(function (q) {
      if (q.type === 'text') {
        var input = form.querySelector('[name="' + q.key + '"]');
        answers[q.key] = input ? input.value.replace(/\s+/g, ' ').trim() : '';
      } else if (q.type === 'paragraph') {
        var area = form.querySelector('[name="' + q.key + '"]');
        answers[q.key] = area ? area.value.replace(/\r\n/g, '\n').trim() : '';
      } else if (q.type === 'radio') {
        var checked = form.querySelector('input[name="' + q.key + '"]:checked');
        answers[q.key] = checked ? checked.value : '';
      } else if (q.type === 'checkbox') {
        var boxes = form.querySelectorAll('input[name="' + q.key + '"]:checked');
        answers[q.key] = Array.prototype.map.call(boxes, function (el) { return el.value; });
        if (q.hasOther) {
          var otherEl = form.querySelector('[name="' + q.key + '_other"]');
          answers[q.key + '_other'] = otherEl ? otherEl.value.replace(/\s+/g, ' ').trim() : '';
        }
      }
    });

    return answers;
  }

  function validateQuestion(q, answers) {
    var val = answers[q.key];
    if (q.type === 'text') {
      if (!val || val.length === 0) return q.msg;
      if (val.length < 2) return 'Please enter at least 2 characters.';
      return null;
    }
    if (q.type === 'paragraph') {
      if (!val || val.length === 0) return q.msg;
      if (val.length < 3) return 'Please write at least 3 characters.';
      return null;
    }
    if (q.type === 'radio') {
      return val ? null : q.msg;
    }
    if (q.type === 'checkbox') {
      if (!Array.isArray(val) || val.length === 0) return q.msg;
      if (q.hasOther && val.indexOf('Other') !== -1) {
        var otherText = String(answers[q.key + '_other'] || '').trim();
        if (!otherText) return 'Please specify your "Other" difficulty.';
      }
      return null;
    }
    return null;
  }

  function validateForm(surveyId, form) {
    var schema = SCHEMAS[surveyId] || [];
    var answers = collectAnswers(surveyId, form);
    var errors = [];
    var completedCount = 0;

    schema.forEach(function (q) {
      var errMsg = validateQuestion(q, answers);
      if (errMsg) {
        errors.push({ key: q.key, number: q.number, section: q.section, message: errMsg });
      } else {
        completedCount++;
      }
    });

    return {
      valid: errors.length === 0,
      errors: errors,
      answers: answers,
      completedCount: completedCount,
      totalCount: schema.length
    };
  }

  function setQuestionError(surveyId, key, message) {
    var container = document.getElementById(surveyId + '-view');
    if (!container) return;
    var card = container.querySelector('.question-card[data-question="' + key + '"]');
    var errorEl = container.querySelector('[data-error-for="' + key + '"]');
    if (card) {
      card.classList.toggle('has-error', Boolean(message));
      if (message) card.setAttribute('aria-invalid', 'true');
      else card.removeAttribute('aria-invalid');
    }
    if (errorEl) errorEl.textContent = message || '';
  }

  function clearAllErrors(surveyId) {
    (SCHEMAS[surveyId] || []).forEach(function (q) {
      setQuestionError(surveyId, q.key, '');
    });
  }

  global.SurveyPortalValidation = {
    SCHEMAS: SCHEMAS,
    validateRespondentName: validateRespondentName,
    collectAnswers: collectAnswers,
    validateQuestion: validateQuestion,
    validateForm: validateForm,
    setQuestionError: setQuestionError,
    clearAllErrors: clearAllErrors
  };
})(window);
