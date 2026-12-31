(function () {
  'use strict';

  // Ensure page always starts from the very top header on load/refresh
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);

  const PASTOR_WHATSAPP_DISPLAY = '9677772919';
  const PASTOR_WHATSAPP_INTL = '919677772919';
  const PASTOR_EMAIL = 'pastorkedwik@gmail.com';
  const TOTAL_QUESTIONS = 20;

  // Application state
  const state = {
    candidate: {
      name: '',
      age: null,
      phone: ''
    },
    paper: null,
    answers: {}, // { [questionNumber]: { key, label, text } }
    examActive: false,
    examSubmitted: false,
    examEndTime: null,
    examStartTime: null,
    timerInterval: null,
    submittedAt: null,
    timeTakenSeconds: 0,
    timedOut: false,
    pdfBlob: null,
    pdfFile: null,
    pdfUrl: null,
    pdfFilename: 'baptism-exam-answers.pdf',
    pdfDownloadedOnce: false
  };

  // DOM Elements
  const views = {
    register: document.getElementById('view-register'),
    notice: document.getElementById('view-notice'),
    exam: document.getElementById('view-exam'),
    result: document.getElementById('view-result')
  };

  const examStickyBar = document.getElementById('exam-sticky-bar');
  const stickyPaperBadge = document.getElementById('sticky-paper-badge');
  const stickyProgressText = document.getElementById('sticky-progress-text');
  const timerPill = document.getElementById('timer-pill');
  const timerDisplay = document.getElementById('timer-display');

  const registerForm = document.getElementById('register-form');
  const inputName = document.getElementById('candidate-name');
  const inputAge = document.getElementById('candidate-age');
  const inputPhone = document.getElementById('candidate-phone');
  const errorName = document.getElementById('error-name');
  const errorAge = document.getElementById('error-age');
  const errorPhone = document.getElementById('error-phone');
  const agePreviewBox = document.getElementById('age-preview-box');
  const agePreviewText = document.getElementById('age-preview-text');

  const noticeName = document.getElementById('notice-name');
  const noticeAge = document.getElementById('notice-age');
  const noticePhone = document.getElementById('notice-phone');
  const noticePaper = document.getElementById('notice-paper');
  const confirmNoticeCheck = document.getElementById('confirm-notice-check');
  const errorNoticeConfirm = document.getElementById('error-notice-confirm');
  const btnBackRegister = document.getElementById('btn-back-register');
  const btnStartExam = document.getElementById('btn-start-exam');

  const examForm = document.getElementById('exam-form');
  const examPaperHeading = document.getElementById('exam-paper-heading');
  const examCandidateLine = document.getElementById('exam-candidate-line');
  const examProgressFill = document.getElementById('exam-progress-fill');
  const examQuestionsContainer = document.getElementById('exam-questions-container');
  const footerAnsweredStatus = document.getElementById('footer-answered-status');

  const resultStatusPill = document.getElementById('result-status-pill');
  const resultHeading = document.getElementById('result-heading');
  const resultSubtext = document.getElementById('result-subtext');
  const resName = document.getElementById('res-name');
  const resAgePhone = document.getElementById('res-age-phone');
  const resPaper = document.getElementById('res-paper');
  const resStats = document.getElementById('res-stats');
  const reviewTimestamp = document.getElementById('review-timestamp');
  const resultAnswersPreview = document.getElementById('result-answers-preview');

  const pdfStatusBanner = document.getElementById('pdf-status-banner');
  const pdfSpinner = document.getElementById('pdf-spinner');
  const pdfStatusText = document.getElementById('pdf-status-text');
  const btnDownloadPdf = document.getElementById('btn-download-pdf');
  const btnNativeShare = document.getElementById('btn-native-share');
  const btnShareWhatsapp = document.getElementById('btn-share-whatsapp');
  const btnShareEmail = document.getElementById('btn-share-email');
  const btnPrintFallback = document.getElementById('btn-print-fallback');

  const confirmModal = document.getElementById('confirm-modal');
  const modalMessage = document.getElementById('modal-message');
  const modalCancel = document.getElementById('modal-cancel');
  const modalConfirm = document.getElementById('modal-confirm');
  const toastEl = document.getElementById('toast');
  const pdfStaging = document.getElementById('pdf-staging');

  let toastTimer = null;

  // ===========================
  // Helpers
  // ===========================
  function scrollToTopFromHeader() {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }

  function showView(viewKey) {
    Object.keys(views).forEach((key) => {
      views[key].classList.toggle('hidden', key !== viewKey);
    });
    examStickyBar.classList.toggle('hidden', viewKey !== 'exam');
    scrollToTopFromHeader();
  }

  function showToast(message, durationMs = 4000) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, durationMs);
  }

  function formatMMSS(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function sanitizeFilenamePart(str) {
    return (str || 'Candidate')
      .trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'Candidate';
  }

  function getPaperForAge(age) {
    return age >= 20 ? window.EXAM_PAPERS.adults : window.EXAM_PAPERS.youth;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ===========================
  // Step 1: Registration
  // ===========================
  function updateAgePreview() {
    const raw = inputAge.value.trim();
    const age = parseInt(raw, 10);
    if (!raw || Number.isNaN(age) || age < 10 || age > 110) {
      agePreviewBox.classList.add('hidden');
      return;
    }
    const paper = getPaperForAge(age);
    agePreviewText.textContent = `ஒதுக்கப்படும் வினாத்தாள்: ${paper.shortTitle}`;
    agePreviewBox.classList.remove('hidden');
  }

  inputAge.addEventListener('input', () => {
    updateAgePreview();
    errorAge.textContent = '';
    inputAge.classList.remove('input-invalid');
  });

  inputName.addEventListener('input', () => {
    errorName.textContent = '';
    inputName.classList.remove('input-invalid');
  });

  inputPhone.addEventListener('input', () => {
    errorPhone.textContent = '';
    inputPhone.classList.remove('input-invalid');
  });

  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = inputName.value.trim();
    const ageStr = inputAge.value.trim();
    const age = parseInt(ageStr, 10);
    const phoneRaw = inputPhone.value.trim();
    const phoneDigits = phoneRaw.replace(/\D/g, '');

    let valid = true;

    if (name.length < 2) {
      errorName.textContent = 'தயவுசெய்து உங்கள் முழுப் பெயரை உள்ளிடவும்.';
      inputName.classList.add('input-invalid');
      valid = false;
    }

    if (!ageStr || Number.isNaN(age) || age < 10 || age > 110) {
      errorAge.textContent = 'சரியான வயதை (10 – 110) உள்ளிடவும்.';
      inputAge.classList.add('input-invalid');
      valid = false;
    }

    if (phoneDigits.length < 10 || phoneDigits.length > 13) {
      errorPhone.textContent = 'சரியான 10 இலக்க தொலைபேசி எண்ணை உள்ளிடவும்.';
      inputPhone.classList.add('input-invalid');
      valid = false;
    }

    if (!valid) {
      const firstInvalid = registerForm.querySelector('.input-invalid');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    state.candidate = {
      name,
      age,
      phone: phoneRaw
    };
    state.paper = getPaperForAge(age);

    // Populate Step 2 Notice
    noticeName.textContent = state.candidate.name;
    noticeAge.textContent = `${state.candidate.age} வயது`;
    noticePhone.textContent = state.candidate.phone;
    noticePaper.textContent = state.paper.shortTitle;

    confirmNoticeCheck.checked = false;
    errorNoticeConfirm.textContent = '';

    showView('notice');
  });

  // ===========================
  // Step 2: Notice & Confirmation
  // ===========================
  btnBackRegister.addEventListener('click', () => {
    showView('register');
  });

  confirmNoticeCheck.addEventListener('change', () => {
    if (confirmNoticeCheck.checked) {
      errorNoticeConfirm.textContent = '';
    }
  });

  btnStartExam.addEventListener('click', () => {
    if (!confirmNoticeCheck.checked) {
      errorNoticeConfirm.textContent = 'தயவுசெய்து விதிமுறைகளை உறுதிப்படுத்தும் பெட்டியைத் தேர்ந்தெடுக்கவும்.';
      confirmNoticeCheck.focus();
      return;
    }
    startExam();
  });

  // ===========================
  // Step 3: Exam Execution & Timer
  // ===========================
  function renderExamQuestions() {
    const paper = state.paper;
    examQuestionsContainer.innerHTML = '';

    paper.parts.forEach((part) => {
      const partBanner = document.createElement('div');
      partBanner.className = 'part-banner';
      partBanner.innerHTML = `
        <h3>${escapeHtml(part.title)}</h3>
        <span class="part-marks">${escapeHtml(part.marksLabel)}</span>
      `;
      examQuestionsContainer.appendChild(partBanner);

      part.questions.forEach((q) => {
        const card = document.createElement('div');
        card.className = 'question-card';
        card.id = `q-card-${q.number}`;

        const optionsHtml =
          part.type === 'mcq'
            ? `<div class="options-list">
                ${q.options
                  .map(
                    (opt, idx) => `
                  <label class="option-label" for="q${q.number}_opt${idx}">
                    <input
                      type="radio"
                      id="q${q.number}_opt${idx}"
                      name="q_${q.number}"
                      value="${escapeHtml(opt.key)}"
                      data-qnum="${q.number}"
                      data-label="${escapeHtml(opt.key)}"
                      data-text="${escapeHtml(opt.text)}"
                    />
                    <span class="option-key">${escapeHtml(opt.key)})</span>
                    <span class="option-text">${escapeHtml(opt.text)}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>`
            : `<div class="options-tf-grid">
                ${['ஆம்', 'இல்லை']
                  .map(
                    (val, idx) => `
                  <label class="option-label" for="q${q.number}_tf${idx}">
                    <input
                      type="radio"
                      id="q${q.number}_tf${idx}"
                      name="q_${q.number}"
                      value="${val}"
                      data-qnum="${q.number}"
                      data-label="${val}"
                      data-text="${val}"
                    />
                    <span class="option-text">${val}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>`;

        card.innerHTML = `
          <div class="question-title-row">
            <span class="q-num">${q.number}</span>
            <p class="q-text">${escapeHtml(q.text)}</p>
          </div>
          ${optionsHtml}
        `;

        examQuestionsContainer.appendChild(card);
      });
    });
  }

  function updateAnswerProgress() {
    const answeredCount = Object.keys(state.answers).length;
    const pct = Math.round((answeredCount / TOTAL_QUESTIONS) * 100);
    stickyProgressText.textContent = `பதிலளித்தவை: ${answeredCount} / ${TOTAL_QUESTIONS}`;
    footerAnsweredStatus.textContent = `பதிலளித்த கேள்விகள்: ${answeredCount} / ${TOTAL_QUESTIONS}`;
    examProgressFill.style.width = `${pct}%`;
  }

  examQuestionsContainer.addEventListener('change', (e) => {
    const target = e.target;
    if (!target || target.type !== 'radio') return;

    const qNum = parseInt(target.dataset.qnum, 10);
    const label = target.dataset.label;
    const text = target.dataset.text;

    state.answers[qNum] = {
      key: label,
      text: text,
      display: label === text ? text : `${label}) ${text}`
    };

    const card = document.getElementById(`q-card-${qNum}`);
    if (card) {
      card.classList.add('question-answered');
      card.querySelectorAll('.option-label').forEach((lbl) => lbl.classList.remove('option-selected'));
      const parentLabel = target.closest('.option-label');
      if (parentLabel) parentLabel.classList.add('option-selected');
    }

    updateAnswerProgress();
  });

  function updateTimerUI(remainingSeconds) {
    timerDisplay.textContent = formatMMSS(remainingSeconds);
    timerPill.classList.remove('timer-warning', 'timer-danger');
    if (remainingSeconds <= 60) {
      timerPill.classList.add('timer-danger');
    } else if (remainingSeconds <= 180) {
      timerPill.classList.add('timer-warning');
    }
  }

  function startExam() {
    state.answers = {};
    state.examActive = true;
    state.examSubmitted = false;
    state.timedOut = false;

    const durationMs = state.paper.durationSeconds * 1000;
    state.examStartTime = Date.now();
    state.examEndTime = state.examStartTime + durationMs;

    stickyPaperBadge.textContent =
      state.paper.id === 'adults' ? 'வினாத்தாள் 1 (20+)' : 'வினாத்தாள் 2 (13–19)';
    examPaperHeading.textContent = state.paper.paperLabel;
    examCandidateLine.textContent = `தேர்வாளர்: ${state.candidate.name} (${state.candidate.age} வயது) • ${state.candidate.phone}`;

    renderExamQuestions();
    updateAnswerProgress();
    updateTimerUI(state.paper.durationSeconds);

    showView('exam');

    clearInterval(state.timerInterval);
    state.timerInterval = setInterval(() => {
      const remainingMs = state.examEndTime - Date.now();
      const remainingSec = Math.ceil(remainingMs / 1000);

      if (remainingSec <= 0) {
        updateTimerUI(0);
        clearInterval(state.timerInterval);
        finalizeExam(true);
      } else {
        updateTimerUI(remainingSec);
      }
    }, 500);
  }

  window.addEventListener('beforeunload', (e) => {
    if (state.examActive && !state.examSubmitted) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  examForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.examActive || state.examSubmitted) return;

    const answeredCount = Object.keys(state.answers).length;
    const unanswered = TOTAL_QUESTIONS - answeredCount;

    if (unanswered > 0) {
      modalMessage.textContent = `நீங்கள் இன்னும் ${unanswered} கேள்விகளுக்குப் பதிலளிக்கவில்லை. இப்போதே தேர்வைச் சமர்ப்பிக்க விரும்புகிறீர்களா?`;
      confirmModal.classList.remove('hidden');
    } else {
      finalizeExam(false);
    }
  });

  modalCancel.addEventListener('click', () => {
    confirmModal.classList.add('hidden');
  });

  modalConfirm.addEventListener('click', () => {
    confirmModal.classList.add('hidden');
    finalizeExam(false);
  });

  // ===========================
  // Step 4: Finalize, Preview & PDF Generation
  // ===========================
  function finalizeExam(isTimeout) {
    if (state.examSubmitted) return;
    state.examActive = false;
    state.examSubmitted = true;
    state.timedOut = isTimeout;
    clearInterval(state.timerInterval);

    state.submittedAt = new Date();
    const elapsedSec = Math.min(
      state.paper.durationSeconds,
      Math.max(1, Math.round((Date.now() - state.examStartTime) / 1000))
    );
    state.timeTakenSeconds = isTimeout ? state.paper.durationSeconds : elapsedSec;

    const answeredCount = Object.keys(state.answers).length;

    if (isTimeout) {
      resultStatusPill.textContent = 'நேரம் முடிந்தது — தானாகச் சமர்ப்பிக்கப்பட்டது';
      resultStatusPill.className = 'status-pill status-timeout';
      resultHeading.textContent = '15 நிமிட நேரம் முடிந்தது — தேர்வு சமர்ப்பிக்கப்பட்டது!';
    } else {
      resultStatusPill.textContent = 'தேர்வு வெற்றிகரமாக முடிந்தது';
      resultStatusPill.className = 'status-pill status-success';
      resultHeading.textContent = 'உங்கள் தேர்வு சமர்ப்பிக்கப்பட்டது!';
    }

    resName.textContent = state.candidate.name;
    resAgePhone.textContent = `${state.candidate.age} வயது • ${state.candidate.phone}`;
    resPaper.textContent = state.paper.shortTitle;
    resStats.textContent = `${answeredCount} / ${TOTAL_QUESTIONS} கேள்விகள் • ${formatMMSS(state.timeTakenSeconds)}`;

    const formattedTimestamp = state.submittedAt.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
    reviewTimestamp.textContent = formattedTimestamp;

    renderAnswersPreview();
    showView('result');

    // Generate PDF right away
    generateExamPdf(formattedTimestamp);
  }

  function renderAnswersPreview() {
    resultAnswersPreview.innerHTML = '';

    state.paper.parts.forEach((part) => {
      const partTitle = document.createElement('div');
      partTitle.className = 'review-part-title';
      partTitle.textContent = `${part.title} (${part.marksLabel})`;
      resultAnswersPreview.appendChild(partTitle);

      part.questions.forEach((q) => {
        const ans = state.answers[q.number];
        const item = document.createElement('div');
        item.className = 'review-q-item';

        const ansText = ans ? ans.display : 'பதிலளிக்கப்படவில்லை (Not Answered)';
        item.innerHTML = `
          <p class="review-q-text">${q.number}. ${escapeHtml(q.text)}</p>
          <span class="review-a-badge ${ans ? '' : 'unanswered'}">
            உங்கள் பதில்: ${escapeHtml(ansText)}
          </span>
        `;
        resultAnswersPreview.appendChild(item);
      });
    });
  }

  function createPdfPageShell(pageNumberPlaceholder) {
    const page = document.createElement('div');
    page.className = 'pdf-page';

    const logoSrc =
      window.SDA_DENIM_LOGO_DATA_URL || 'adventist-symbol-png--symbol/adventist-symbol--denim.png';

    const header = document.createElement('div');
    header.className = 'pdf-page-header';
    header.innerHTML = `
      <div class="pdf-brand-left">
        <img src="${logoSrc}" alt="SDA Logo" class="pdf-logo-img" />
        <div>
          <h2 class="pdf-church-title">Marthandam Seventh-Day Adventist Church</h2>
          <p class="pdf-church-sub">திருமுழுக்குத் தேர்வு விடைத்தாள் • Baptism Exam Answer Sheet</p>
        </div>
      </div>
      <span class="pdf-page-badge">${pageNumberPlaceholder}</span>
    `;

    const body = document.createElement('div');
    body.className = 'pdf-page-body';

    const footer = document.createElement('div');
    footer.className = 'pdf-page-footer';
    footer.innerHTML = `
      <span>Pastor Contact: WhatsApp ${PASTOR_WHATSAPP_DISPLAY} | Email: ${PASTOR_EMAIL}</span>
      <span class="pdf-footer-page-num"></span>
    `;

    page.appendChild(header);
    page.appendChild(body);
    page.appendChild(footer);

    return { page, body, header, footer };
  }

  function buildPdfQuestionElement(part, q) {
    const ans = state.answers[q.number];
    const block = document.createElement('div');
    block.className = 'pdf-q-block';

    let optionsListHtml = '';
    if (part.type === 'mcq') {
      optionsListHtml = `<ul class="pdf-options-mini">
        ${q.options
          .map((opt) => {
            const chosen = ans && ans.key === opt.key;
            return `<li class="${chosen ? 'pdf-opt-chosen' : ''}">${chosen ? '☑' : '☐'} ${escapeHtml(opt.key)}) ${escapeHtml(opt.text)}</li>`;
          })
          .join('')}
      </ul>`;
    } else {
      const yesChosen = ans && ans.key === 'ஆம்';
      const noChosen = ans && ans.key === 'இல்லை';
      optionsListHtml = `<ul class="pdf-options-mini">
        <li class="${yesChosen ? 'pdf-opt-chosen' : ''}">${yesChosen ? '☑' : '☐'} ஆம் &nbsp;&nbsp;&nbsp; <span class="${noChosen ? 'pdf-opt-chosen' : ''}">${noChosen ? '☑' : '☐'} இல்லை</span></li>
      </ul>`;
    }

    const ansText = ans ? ans.display : 'பதிலளிக்கப்படவில்லை (Not Answered)';

    block.innerHTML = `
      <p class="pdf-q-text">${q.number}. ${escapeHtml(q.text)}</p>
      ${optionsListHtml}
      <div class="pdf-answer-line ${ans ? '' : 'pdf-unanswered'}">
        தேர்ந்தெடுத்த பதில்: ${escapeHtml(ansText)}
      </div>
    `;
    return block;
  }

  function buildPaginatedPdfPages(formattedTimestamp) {
    pdfStaging.innerHTML = '';

    // Build all content nodes first
    const contentNodes = [];

    const candidateBox = document.createElement('div');
    candidateBox.className = 'pdf-candidate-box';
    const answeredCount = Object.keys(state.answers).length;
    candidateBox.innerHTML = `
      <div><strong>பெயர் (Name):</strong> ${escapeHtml(state.candidate.name)}</div>
      <div><strong>வயது (Age):</strong> ${state.candidate.age} வயது</div>
      <div><strong>தொலைபேசி (Phone):</strong> ${escapeHtml(state.candidate.phone)}</div>
      <div><strong>வினாத்தாள் (Paper):</strong> ${escapeHtml(state.paper.shortTitle)}</div>
      <div><strong>பதிலளித்தவை (Answered):</strong> ${answeredCount} / ${TOTAL_QUESTIONS}</div>
      <div><strong>நேரம் &amp; தேதி:</strong> ${formatMMSS(state.timeTakenSeconds)} (${escapeHtml(formattedTimestamp)})</div>
    `;
    contentNodes.push(candidateBox);

    state.paper.parts.forEach((part) => {
      const partBanner = document.createElement('div');
      partBanner.className = 'pdf-part-title';
      partBanner.textContent = `${part.title} (${part.marksLabel})`;
      contentNodes.push(partBanner);

      part.questions.forEach((q) => {
        contentNodes.push(buildPdfQuestionElement(part, q));
      });
    });

    // Paginate cleanly without splitting any question card across pages
    const pages = [];
    let current = createPdfPageShell('பக்கம் 1');
    pdfStaging.appendChild(current.page);
    pages.push(current);

    // Available content height inside 1123px A4 page:
    // Padding top 34 + bottom 30 = 64; header ~72; footer ~30 => max body height ~945px
    const MAX_BODY_HEIGHT = 935;

    for (let i = 0; i < contentNodes.length; i++) {
      const node = contentNodes[i];
      current.body.appendChild(node);

      if (current.body.scrollHeight > MAX_BODY_HEIGHT && current.body.children.length > 1) {
        current.body.removeChild(node);

        current = createPdfPageShell(`பக்கம் ${pages.length + 1}`);
        pdfStaging.appendChild(current.page);
        pages.push(current);
        current.body.appendChild(node);
      }
    }

    // Update page numbering labels
    const totalPages = pages.length;
    pages.forEach((p, idx) => {
      const badge = p.header.querySelector('.pdf-page-badge');
      const footerNum = p.footer.querySelector('.pdf-footer-page-num');
      if (badge) badge.textContent = `பக்கம் ${idx + 1} / ${totalPages}`;
      if (footerNum) footerNum.textContent = `Page ${idx + 1} of ${totalPages}`;
    });

    return pages.map((p) => p.page);
  }

  async function generateExamPdf(formattedTimestamp) {
    pdfStatusBanner.classList.remove('pdf-ready', 'pdf-error');
    pdfSpinner.classList.remove('hidden');
    pdfStatusText.textContent = 'உங்கள் தமிழ் விடைத்தாள் PDF உருவாக்கப்படுகிறது...';

    btnDownloadPdf.disabled = true;
    btnShareWhatsapp.disabled = true;
    btnShareEmail.disabled = true;
    btnNativeShare.disabled = true;

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      if (typeof window.html2canvas !== 'function' || !window.jspdf || !window.jspdf.jsPDF) {
        throw new Error('PDF libraries failed to load');
      }

      const pageElements = buildPaginatedPdfPages(formattedTimestamp);

      // Small delay to ensure images/fonts inside staging are laid out
      await new Promise((r) => setTimeout(r, 120));

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      for (let i = 0; i < pageElements.length; i++) {
        const canvas = await window.html2canvas(pageElements[i], {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false
        });
        const imgData = canvas.toDataURL('image/png');
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
      }

      const safeName = sanitizeFilenamePart(state.candidate.name);
      const paperTag = state.paper.id === 'adults' ? 'Adults' : 'Youth';
      state.pdfFilename = `SDA_Baptism_Exam_${paperTag}_${safeName}.pdf`;

      state.pdfBlob = pdf.output('blob');
      if (state.pdfUrl) URL.revokeObjectURL(state.pdfUrl);
      state.pdfUrl = URL.createObjectURL(state.pdfBlob);

      try {
        state.pdfFile = new File([state.pdfBlob], state.pdfFilename, {
          type: 'application/pdf'
        });
      } catch (_) {
        state.pdfFile = null;
      }

      // Enable actions
      btnDownloadPdf.disabled = false;
      btnShareWhatsapp.disabled = false;
      btnShareEmail.disabled = false;

      if (
        state.pdfFile &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [state.pdfFile] })
      ) {
        btnNativeShare.classList.remove('hidden');
        btnNativeShare.disabled = false;
      }

      pdfSpinner.classList.add('hidden');
      pdfStatusBanner.classList.add('pdf-ready');
      pdfStatusText.textContent = `PDF தயார்! (${state.pdfFilename})`;
      pdfStaging.innerHTML = '';
    } catch (err) {
      console.error('PDF generation failed:', err);
      pdfSpinner.classList.add('hidden');
      pdfStatusBanner.classList.add('pdf-error');
      pdfStatusText.textContent =
        'தானியங்கி PDF உருவாக்கத்தில் சிக்கல் ஏற்பட்டது. கீழே உள்ள "Print / Save PDF" பொத்தானைப் பயன்படுத்தி PDF சேமிக்கலாம்.';
      // Still allow WhatsApp / Email text summary & Print fallback
      btnShareWhatsapp.disabled = false;
      btnShareEmail.disabled = false;
    }
  }

  function triggerPdfDownload() {
    if (!state.pdfUrl) return false;
    const link = document.createElement('a');
    link.href = state.pdfUrl;
    link.download = state.pdfFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    state.pdfDownloadedOnce = true;
    return true;
  }

  function buildShareSummaryText() {
    const answeredCount = Object.keys(state.answers).length;
    return [
      'Marthandam Seventh-Day Adventist Church - திருமுழுக்குத் தேர்வு (Baptism Exam)',
      `பெயர் (Name): ${state.candidate.name}`,
      `வயது (Age): ${state.candidate.age}`,
      `தொலைபேசி (Phone): ${state.candidate.phone}`,
      `வினாத்தாள் (Paper): ${state.paper.shortTitle}`,
      `பதிலளித்தவை: ${answeredCount} / ${TOTAL_QUESTIONS}`,
      `எடுத்துக்கொண்ட நேரம்: ${formatMMSS(state.timeTakenSeconds)}`,
      '',
      `(என் விடைத்தாள் PDF கோப்பு: ${state.pdfFilename} இதில் இணைக்கப்பட்டுள்ளது / அனுப்பப்படுகிறது)`
    ].join('\n');
  }

  btnDownloadPdf.addEventListener('click', () => {
    if (triggerPdfDownload()) {
      showToast('PDF கோப்பு பதிவிறக்கப்பட்டது!');
    }
  });

  btnNativeShare.addEventListener('click', async () => {
    if (!state.pdfFile || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: `Baptism Exam - ${state.candidate.name}`,
        text: buildShareSummaryText(),
        files: [state.pdfFile]
      });
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        showToast('நேரடிப் பகிர்வு இயலவில்லை; PDF பதிவிறக்கி அனுப்பவும்.');
      }
    }
  });

  btnShareWhatsapp.addEventListener('click', async () => {
    // On mobile browsers that support file sharing, offer native PDF share or direct WA chat
    const downloaded = triggerPdfDownload();
    const message = buildShareSummaryText();
    const waUrl = `https://wa.me/${PASTOR_WHATSAPP_INTL}?text=${encodeURIComponent(message)}`;

    if (downloaded) {
      showToast('PDF பதிவிறக்கப்பட்டது! WhatsApp-ல் அந்த PDF கோப்பை Attach செய்து அனுப்பவும்.', 5500);
    }

    setTimeout(() => {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }, 350);
  });

  btnShareEmail.addEventListener('click', () => {
    const downloaded = triggerPdfDownload();
    const subject = `Baptism Exam Answer Sheet - ${state.candidate.name} (${state.paper.englishTitle})`;
    const body = buildShareSummaryText();
    const mailtoUrl = `mailto:${PASTOR_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    if (downloaded) {
      showToast('PDF பதிவிறக்கப்பட்டது! Email-ல் அந்த PDF கோப்பை Attach செய்து அனுப்பவும்.', 5500);
    }

    setTimeout(() => {
      window.location.href = mailtoUrl;
    }, 350);
  });

  btnPrintFallback.addEventListener('click', () => {
    window.print();
  });

  // Final guarantee to start from top header
  window.addEventListener('load', scrollToTopFromHeader);
})();
