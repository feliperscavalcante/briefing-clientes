/**
 * Motor do formulário.
 * Lê as perguntas de questions.js, decide quais mostrar conforme as respostas,
 * calcula o perfil do cliente e monta a mensagem final para o WhatsApp.
 * Não há servidor: o progresso fica salvo no navegador do cliente.
 */
(function () {
  'use strict';

  var CFG = window.BRIEFING_CONFIG;
  var QUESTIONS = window.BRIEFING_QUESTIONS;
  if (!CFG || !QUESTIONS) { return; }

  var view = document.getElementById('view');
  var nav = document.getElementById('nav');
  var progress = document.getElementById('progress');
  var fill = document.getElementById('progressFill');
  var stepLabel = document.getElementById('stepLabel');
  document.getElementById('brand').textContent = CFG.studioName;

  var state = { stage: 'welcome', currentId: null, answers: {}, fromReview: false };
  var resume = null;
  var advanceTimer = null;
  // Perguntas já respondidas pelo link (ex.: ?nome=Camila). Ficam fora do fluxo, mas entram na revisão.
  var hidden = {};

  /* ---------- Ícones (SVG fixo, sem conteúdo do usuário) ---------- */

  function svg(inner) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }
  var ICONS = {
    back: svg('<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>'),
    next: svg('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    skip: svg('<path d="m5 4 10 8-10 8z"/><path d="M19 5v14"/>'),
    save: svg('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>'),
    send: svg('<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>'),
    copy: svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>')
  };

  function icon(name) {
    var s = document.createElement('span');
    s.className = 'icon';
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name];
    return s;
  }

  /* ---------- Ajudantes de DOM ---------- */

  function append(el, c) {
    if (c === null || c === undefined || c === false) { return; }
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) { return; }
      if (k === 'class') { el.className = v; }
      else if (k.slice(0, 2) === 'on') { el.addEventListener(k.slice(2), v); }
      else { el.setAttribute(k, v === true ? '' : v); }
    });
    for (var i = 2; i < arguments.length; i++) { append(el, arguments[i]); }
    return el;
  }

  /* ---------- Armazenamento local ---------- */

  function load() {
    try {
      var raw = window.localStorage.getItem(CFG.storageKey);
      if (!raw) { return; }
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') { return; }
      state.answers = saved.answers || {};
      if (saved.stage && saved.stage !== 'welcome' && Object.keys(state.answers).length) {
        resume = { stage: saved.stage, currentId: saved.currentId || null };
      }
    } catch (e) { /* navegador sem armazenamento: segue sem salvar */ }
  }

  function save() {
    try { window.localStorage.setItem(CFG.storageKey, JSON.stringify(state)); } catch (e) { /* ignora */ }
  }

  function clearSaved() {
    try { window.localStorage.removeItem(CFG.storageKey); } catch (e) { /* ignora */ }
  }

  /* ---------- Perfil e perguntas visíveis ---------- */

  function makeCtx() {
    var score = 0;
    var max = 0;
    var known = true;
    QUESTIONS.forEach(function (q) {
      if (!q.scored) { return; }
      var best = 0;
      q.options.forEach(function (o) { best = Math.max(best, o.score || 0); });
      max += best;
      var ans = state.answers[q.id];
      var hit = null;
      q.options.forEach(function (o) { if (o.value === ans) { hit = o; } });
      if (hit) { score += hit.score || 0; } else { known = false; }
    });
    return {
      a: state.answers,
      score: score,
      max: max,
      known: known,
      tier: known && score >= CFG.premiumThreshold ? 'premium' : 'standard'
    };
  }

  // Perguntas que o cliente vai ver, na ordem.
  function visibleQuestions(ctx) {
    return QUESTIONS.filter(function (q) { return !hidden[q.id] && (!q.when || q.when(ctx)); });
  }

  // Perguntas que têm resposta válida para a revisão e a mensagem (inclui as pré-preenchidas pelo link).
  function answerableQuestions(ctx) {
    return QUESTIONS.filter(function (q) { return !q.when || q.when(ctx); });
  }

  function val(q, key, ctx) {
    return typeof q[key] === 'function' ? q[key](ctx) : q[key];
  }

  function optionsFor(q, ctx) {
    var o = q.options;
    if (typeof o === 'function') { return o(ctx); }
    return o || [];
  }

  function indexOf(list, id) {
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return i; } }
    return -1;
  }

  function firstName(name) {
    return String(name || '').trim().split(/\s+/)[0];
  }

  function displayValue(q, ctx) {
    var v = state.answers[q.id];
    var opts;
    if (q.type === 'choice') {
      opts = optionsFor(q, ctx);
      for (var i = 0; i < opts.length; i++) { if (opts[i].value === v) { return opts[i].label; } }
      return '';
    }
    if (q.type === 'multi') {
      opts = optionsFor(q, ctx);
      var otherText = String(state.answers[q.id + '__outro'] || '').trim();
      return (Array.isArray(v) ? v : []).map(function (x) {
        for (var j = 0; j < opts.length; j++) {
          if (opts[j].value === x) {
            if (opts[j].other) { return otherText ? opts[j].label + ': ' + otherText : ''; }
            return opts[j].label;
          }
        }
        return '';
      }).filter(Boolean).join(', ');
    }
    return String(v === undefined || v === null ? '' : v).trim();
  }

  function hasAnswer(q, ctx) {
    return q.type !== 'note' && displayValue(q, ctx) !== '';
  }

  function firstMissing(list, ctx) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].required && !hasAnswer(list[i], ctx)) { return list[i]; }
    }
    return null;
  }

  function validate(q, ctx) {
    if (q.type === 'multi') {
      var selected = Array.isArray(state.answers[q.id]) ? state.answers[q.id] : [];
      var all = optionsFor(q, ctx);
      for (var k = 0; k < all.length; k++) {
        if (all[k].other && selected.indexOf(all[k].value) !== -1 && !String(state.answers[q.id + '__outro'] || '').trim()) {
          return 'Conte em poucas palavras o que é "' + all[k].label + '".';
        }
      }
    }
    var empty = !hasAnswer(q, ctx);
    if (empty) {
      if (!q.required) { return null; }
      return (q.type === 'choice' || q.type === 'multi') ? 'Escolha uma opção para continuar.' : 'Preencha este campo para continuar.';
    }
    if (q.type === 'tel') {
      var digits = displayValue(q, ctx).replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 13) { return 'Confira o número. Ele precisa ter o DDD.'; }
    }
    return null;
  }

  /* ---------- Navegação ---------- */

  function go(stage, id) {
    clearTimeout(advanceTimer);
    state.stage = stage;
    state.currentId = id || null;
    save();
    render();
    window.scrollTo(0, 0);
  }

  function next() {
    var ctx = makeCtx();
    var list = visibleQuestions(ctx);
    if (state.fromReview) {
      var miss = firstMissing(list, ctx);
      if (miss && miss.id !== state.currentId) { go('question', miss.id); return; }
      state.fromReview = false;
      go('review');
      return;
    }
    var i = indexOf(list, state.currentId);
    if (i < 0 || i >= list.length - 1) { go('review'); } else { go('question', list[i + 1].id); }
  }

  function back() {
    var list = visibleQuestions(makeCtx());
    if (state.fromReview) { state.fromReview = false; go('review'); return; }
    if (state.stage === 'review') { go('question', list[list.length - 1].id); return; }
    var i = indexOf(list, state.currentId);
    if (i <= 0) { go('welcome'); } else { go('question', list[i - 1].id); }
  }

  /* ---------- Mensagem final ---------- */

  function refCode(ctx) {
    return (ctx.tier === 'premium' ? 'PRM' : 'STD') + '-' + ctx.score;
  }

  function buildMessage() {
    var ctx = makeCtx();
    var list = answerableQuestions(ctx).filter(function (q) { return hasAnswer(q, ctx); });
    var lines = [];
    var name = displayValue({ id: 'negocio', type: 'text' }, ctx);
    lines.push('*' + CFG.messageTitle + (name ? ': ' + name : '') + '*');
    lines.push('Ref: ' + refCode(ctx));
    lines.push('');
    list.forEach(function (q) {
      lines.push('*' + q.label + '*');
      lines.push(displayValue(q, ctx));
      lines.push('');
    });
    var extra = String(state.answers.extra || '').trim();
    if (extra) {
      lines.push('*Algo mais*');
      lines.push(extra);
      lines.push('');
    }
    return lines.join('\n').trim();
  }

  function sendUrl() {
    return 'https://wa.me/' + String(CFG.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent(buildMessage());
  }

  function attachments(ctx) {
    var a = ctx.a;
    var out = [];
    if (ctx.tier === 'premium') {
      out.push('Um retrato seu, com boa luz natural (rosto ou meio corpo)');
      out.push('Fotos do seu espaço de trabalho, se quiser que apareçam na página');
    } else {
      out.push('Suas melhores fotos, de preferência os arquivos originais, sem filtro');
    }
    if (a.identidade === 'completa' || a.identidade === 'logo') {
      out.push('Logotipo e, se tiver, o manual de marca com cores e fontes');
    }
    if (a.reconhecimento === 'sim') {
      out.push('Links ou prints das entrevistas e matérias');
    }
    return out;
  }

  /* ---------- Renderização ---------- */

  function setNav(left, right) {
    nav.textContent = '';
    nav.appendChild(h('div', { class: 'nav-inner' },
      h('div', { class: 'nav-left' }, left),
      h('div', { class: 'nav-right' }, right)));
  }

  function backButton() {
    return h('button', { type: 'button', class: 'btn btn-ghost btn-back', 'aria-label': 'Voltar', onclick: back },
      icon('back'), h('span', { class: 'btn-label' }, 'Voltar'));
  }

  function focusAfterRender(el) {
    if (!el) { return; }
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
  }

  function render() {
    var ctx = makeCtx();
    var list = visibleQuestions(ctx);
    var q = null;
    view.textContent = '';
    nav.className = 'nav' + (state.stage === 'review' ? ' nav--review' : '');
    if (state.stage === 'question') {
      var i = indexOf(list, state.currentId);
      if (i < 0) {
        if (list.length) { state.currentId = list[0].id; i = 0; } else { state.stage = 'review'; }
      }
      if (state.stage === 'question') { q = list[i]; }
    }
    if (state.stage === 'welcome') { renderWelcome(list); }
    else if (state.stage === 'review') { renderReview(ctx, list); }
    else { renderQuestion(ctx, list, q); }
    updateProgress(list);
  }

  function updateProgress(list) {
    var pct = 0;
    var label = '';
    if (state.stage === 'review') {
      pct = 100;
      label = 'Revisão final';
    } else if (state.stage === 'question') {
      var i = indexOf(list, state.currentId);
      var total = list.length;
      var remaining = total - i;
      var min = Math.ceil(remaining * CFG.secondsPerStep / 60);
      pct = Math.round(i / total * 100);
      label = 'Passo ' + (i + 1) + ' de ' + total + ' · ' + (min <= 1 ? 'menos de 1 min' : 'cerca de ' + min + ' min');
    }
    fill.style.width = pct + '%';
    progress.setAttribute('aria-valuenow', String(pct));
    stepLabel.textContent = label;
  }

  /* Tela de boas-vindas */
  function renderWelcome(list) {
    var first = firstName(state.answers.contato_nome);
    var minutes = Math.max(1, Math.round(list.length * CFG.secondsPerStep / 60));
    var restartArmed = false;

    function row(name, text) {
      return h('li', { class: 'welcome-row' }, h('span', { class: 'welcome-icon' }, icon(name)), h('span', null, text));
    }

    view.appendChild(h('div', { class: 'q' },
      h('p', { class: 'eyebrow' }, 'Briefing da página'),
      h('h1', { class: 'q-title q-title--big', id: 'q-title', tabindex: '-1' },
        first ? 'Oi, ' + first + '! ' : '',
        'Vamos montar ',
        h('span', { class: 'hl' }, 'a sua página'),
        '.'),
      h('p', { class: 'q-help q-help--big' },
        'Com estas perguntas eu entendo o seu negócio e crio uma página com a sua cara. Não existe resposta certa ou errada.'),
      h('ul', { class: 'welcome-list' },
        row('clock', 'Leva cerca de ' + minutes + ' minutos'),
        row('skip', 'Não sabe uma resposta? Pule e siga em frente'),
        row('save', 'Suas respostas ficam salvas neste aparelho')),
      resume ? h('p', { class: 'notice' }, 'Você já começou a responder. Dá para continuar de onde parou.') : null));

    var start = h('button', { type: 'button', class: 'btn btn-primary btn-lg' },
      resume ? 'Continuar de onde parei' : 'Começar', icon('next'));
    start.addEventListener('click', function () {
      if (resume) {
        var target = resume;
        resume = null;
        state.stage = target.stage;
        state.currentId = target.currentId;
        go(target.stage, target.currentId);
      } else {
        go('question', list[0].id);
      }
    });

    var left = null;
    if (resume) {
      var restart = h('button', { type: 'button', class: 'btn btn-text' }, 'Recomeçar');
      restart.addEventListener('click', function () {
        if (!restartArmed) {
          restartArmed = true;
          restart.textContent = 'Apagar tudo? Toque de novo';
          setTimeout(function () { restartArmed = false; restart.textContent = 'Recomeçar'; }, 3500);
          return;
        }
        clearSaved();
        state.answers = {};
        state.fromReview = false;
        resume = null;
        render();
      });
      left = restart;
    }
    setNav(left, start);
    focusAfterRender(document.getElementById('q-title'));
  }

  /* Pergunta */
  function renderQuestion(ctx, list, q) {
    var errEl = h('p', { class: 'error', id: 'err', 'aria-live': 'polite' });
    var title = val(q, 'title', ctx);
    var help = val(q, 'help', ctx);
    var field = null;
    var focusTarget = null;
    var submitBtn = null;
    var required = !!q.required;

    function showError(msg) {
      errEl.textContent = msg || '';
      if (field && field.setAttribute) { field.setAttribute('aria-invalid', msg ? 'true' : 'false'); }
    }

    function submit() {
      var msg = validate(q, makeCtx());
      if (msg) { showError(msg); return; }
      next();
    }

    function refreshSubmit() {
      if (!submitBtn) { return; }
      var empty = !hasAnswer(q, makeCtx());
      var skipMode = !required && empty && q.type !== 'note';
      submitBtn.className = 'btn ' + (skipMode ? 'btn-ghost' : 'btn-primary');
      submitBtn.textContent = '';
      submitBtn.appendChild(document.createTextNode(q.type === 'note' ? (q.button || 'Continuar') : (skipMode ? 'Pular' : 'Continuar')));
      submitBtn.appendChild(icon(skipMode ? 'skip' : 'next'));
    }

    if (q.type === 'text' || q.type === 'tel' || q.type === 'textarea') {
      var isArea = q.type === 'textarea';
      field = h(isArea ? 'textarea' : 'input', {
        class: 'field',
        id: 'field',
        name: q.id,
        rows: isArea ? String(q.rows || 4) : null,
        type: isArea ? null : (q.type === 'tel' ? 'tel' : 'text'),
        inputmode: q.inputmode || null,
        autocomplete: q.autocomplete || 'off',
        placeholder: q.placeholder || null,
        'aria-labelledby': 'q-title',
        'aria-describedby': 'err'
      });
      field.value = state.answers[q.id] || '';
      field.addEventListener('input', function () {
        state.answers[q.id] = field.value;
        save();
        showError('');
        refreshSubmit();
      });
      field.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && (!isArea || e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          submit();
        }
      });
      focusTarget = field;
    } else if (q.type === 'choice') {
      field = h('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': 'q-title' });
      optionsFor(q, ctx).forEach(function (o) {
        var selected = state.answers[q.id] === o.value;
        var btn = h('button', { type: 'button', class: 'opt', role: 'radio', 'aria-checked': String(selected) },
          h('span', { class: 'opt-mark' }, icon('check')),
          h('span', { class: 'opt-text' },
            h('span', { class: 'opt-label' }, o.label),
            o.desc ? h('span', { class: 'opt-desc' }, o.desc) : null));
        btn.addEventListener('click', function () {
          state.answers[q.id] = o.value;
          save();
          Array.prototype.forEach.call(field.children, function (c) { c.setAttribute('aria-checked', 'false'); });
          btn.setAttribute('aria-checked', 'true');
          showError('');
          clearTimeout(advanceTimer);
          advanceTimer = setTimeout(next, 260);
        });
        field.appendChild(btn);
      });
    } else if (q.type === 'multi') {
      var multiOpts = optionsFor(q, ctx);
      var validValues = multiOpts.map(function (o) { return o.value; });
      // remove escolhas antigas que não existem mais nas opções atuais (ex.: o tipo de negócio mudou)
      state.answers[q.id] = (Array.isArray(state.answers[q.id]) ? state.answers[q.id] : []).filter(function (x) {
        return validValues.indexOf(x) !== -1;
      });
      var group = h('div', { class: 'options', role: 'group', 'aria-labelledby': 'q-title' });
      var otherWrap = null;
      var otherInput = null;

      var multiButtons = [];
      var otherOpt = multiOpts.filter(function (o) { return o.other; })[0];

      // Reflete o estado salvo nos botões e mostra ou esconde o campo de "Outro".
      function syncMulti() {
        multiButtons.forEach(function (item) {
          item.btn.setAttribute('aria-checked', String(state.answers[q.id].indexOf(item.o.value) !== -1));
        });
        if (otherWrap && otherOpt) { otherWrap.hidden = state.answers[q.id].indexOf(otherOpt.value) === -1; }
      }

      multiOpts.forEach(function (o) {
        var on = state.answers[q.id].indexOf(o.value) !== -1;
        var btn = h('button', { type: 'button', class: 'opt opt--multi', role: 'checkbox', 'aria-checked': String(on) },
          h('span', { class: 'opt-mark' }, icon('check')),
          h('span', { class: 'opt-text' }, h('span', { class: 'opt-label' }, o.label)));
        btn.addEventListener('click', function () {
          var arr = state.answers[q.id];
          var at = arr.indexOf(o.value);
          var turningOn = at === -1;
          if (turningOn) {
            if (o.exclusive) {
              // "Não sei dizer" e similares não combinam com as outras opções
              arr.length = 0;
            } else {
              multiOpts.forEach(function (x) {
                var xi = arr.indexOf(x.value);
                if (x.exclusive && xi !== -1) { arr.splice(xi, 1); }
              });
              if (q.max && arr.length >= q.max) {
                showError('Escolha até ' + q.max + ' opções. Desmarque uma para trocar.');
                syncMulti();
                return;
              }
            }
            arr.push(o.value);
          } else {
            arr.splice(at, 1);
          }
          syncMulti();
          if (o.other && turningOn && otherInput) { focusAfterRender(otherInput); }
          save();
          showError('');
          refreshSubmit();
        });
        multiButtons.push({ o: o, btn: btn });
        group.appendChild(btn);
      });

      if (otherOpt) {
        otherInput = h('input', {
          class: 'field field--other', type: 'text', id: 'other-field', name: q.id + '_outro',
          autocomplete: 'off', placeholder: q.otherPlaceholder || 'Descreva com as suas palavras',
          'aria-label': 'Descreva: ' + otherOpt.label
        });
        otherInput.value = state.answers[q.id + '__outro'] || '';
        otherInput.addEventListener('input', function () {
          state.answers[q.id + '__outro'] = otherInput.value;
          save();
          showError('');
          refreshSubmit();
        });
        otherInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
        });
        otherWrap = h('div', { class: 'other-wrap' }, otherInput);
        otherWrap.hidden = state.answers[q.id].indexOf(otherOpt.value) === -1;
      }
      field = h('div', { class: 'multi' }, group, otherWrap);
    } else if (q.type === 'note') {
      field = h('p', { class: 'note-body' }, val(q, 'body', ctx));
    }

    view.appendChild(h('div', { class: 'q' },
      q.section ? h('p', { class: 'eyebrow' }, q.section) : null,
      h('h1', { class: 'q-title', id: 'q-title', tabindex: '-1' }, title),
      help ? h('p', { class: 'q-help' }, help) : null,
      field,
      errEl));

    var showSubmit = q.type !== 'choice' || !required;
    if (showSubmit) {
      submitBtn = h('button', { type: 'button', class: 'btn btn-primary', onclick: submit });
      refreshSubmit();
    }
    setNav(backButton(), submitBtn);
    focusAfterRender(focusTarget || document.getElementById('q-title'));
  }

  /* Revisão final */
  function renderReview(ctx, list) {
    var answered = answerableQuestions(ctx).filter(function (q) { return hasAnswer(q, ctx); });
    var missing = list.filter(function (q) { return q.required && !hasAnswer(q, ctx); });
    var list2 = attachments(ctx);

    var summary = h('div', { class: 'summary' });
    answered.forEach(function (q) {
      var edit = h('button', { type: 'button', class: 'btn-edit', 'aria-label': 'Editar: ' + q.label }, 'Editar');
      edit.addEventListener('click', function () {
        delete hidden[q.id];
        state.fromReview = true;
        go('question', q.id);
      });
      summary.appendChild(h('div', { class: 'row' },
        h('span', { class: 'row-label' }, q.label),
        edit,
        h('span', { class: 'row-value' }, displayValue(q, ctx))));
    });

    var extra = h('textarea', {
      class: 'field', id: 'extra', name: 'extra', rows: '3',
      placeholder: 'Opcional', autocomplete: 'off', 'aria-labelledby': 'extra-label'
    });
    extra.value = state.answers.extra || '';

    var preview = h('textarea', { class: 'preview', id: 'preview', readonly: true, rows: '10', 'aria-label': 'Prévia da mensagem' });
    var details = h('details', { class: 'details' }, h('summary', null, 'Ver a mensagem que será enviada'), preview);

    var sendLink = h('a', { class: 'btn btn-primary', href: '#', target: '_blank', rel: 'noopener' }, icon('send'), 'Enviar pelo WhatsApp');

    function updateSend() {
      preview.value = buildMessage();
      sendLink.setAttribute('href', sendUrl());
    }
    extra.addEventListener('input', function () {
      state.answers.extra = extra.value;
      save();
      updateSend();
    });

    var copyLabel = h('span', null, 'Copiar respostas');
    var copyBtn = h('button', { type: 'button', class: 'btn btn-ghost' }, icon('copy'), copyLabel);
    copyBtn.addEventListener('click', function () {
      function done(ok) {
        copyLabel.textContent = ok ? 'Copiado!' : 'Selecione e copie o texto abaixo';
        if (!ok) { details.open = true; preview.focus(); preview.select(); }
        setTimeout(function () { copyLabel.textContent = 'Copiar respostas'; }, 2500);
      }
      var text = buildMessage();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });

    view.appendChild(h('div', { class: 'q' },
      h('p', { class: 'eyebrow' }, 'Quase lá'),
      h('h1', { class: 'q-title', id: 'q-title', tabindex: '-1' }, 'Confira antes de enviar'),
      h('p', { class: 'q-help' }, 'Toque em Editar para mudar qualquer resposta.'),
      missing.length
        ? h('p', { class: 'notice' }, 'Ainda falta responder ' + missing.length + (missing.length === 1 ? ' pergunta importante.' : ' perguntas importantes.'))
        : null,
      summary,
      h('label', { class: 'extra-label', id: 'extra-label', for: 'extra' }, 'Quer acrescentar mais alguma coisa?'),
      extra,
      h('div', { class: 'checklist' },
        h('p', { class: 'checklist-title' }, 'Para completar, envie também pelo WhatsApp:'),
        h('ul', null, list2.map(function (t) { return h('li', null, icon('check'), h('span', null, t)); }))),
      h('div', { class: 'review-actions' }, copyBtn),
      details));

    updateSend();

    var primary = sendLink;
    if (missing.length) {
      primary = h('button', { type: 'button', class: 'btn btn-primary' }, 'Responder o que falta', icon('next'));
      primary.addEventListener('click', function () {
        state.fromReview = true;
        go('question', missing[0].id);
      });
    }
    setNav(backButton(), primary);
    focusAfterRender(document.getElementById('q-title'));
  }

  /* ---------- Início ---------- */

  load();
  try {
    var params = new URLSearchParams(window.location.search);
    var preName = params.get('nome');
    if (preName && preName.trim()) {
      state.answers.contato_nome = preName.trim().slice(0, 80);
      hidden.contato_nome = true;
    }
  } catch (e) { /* ignora */ }
  render();
})();
