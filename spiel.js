'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const original = $('subtitle').textContent;
  const digest = 'd1bbd1f79497d19693bfc7762e0306b27f325d0d84e4f5662de9c39ac7e40bd8';
  const empty = () => Array(9).fill(null);
  const moves = [];
  let board = empty(), selected = null, pointer = null, revision = 0, solved = false;
  let stopShow = () => {};
  const valid = value => Number.isInteger(value) && value >= 0 && value < runePaths.length;

  // Die Schablonen im Vorrat bleiben zum erneuten Verwenden liegen.
  function piece(id) {
    const span = document.createElement('span');
    span.className = 'piece';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<span class="gem"><svg viewBox="0 0 100 100" focusable="false">' +
      '<path class="rim" d="M15 4H85L96 15V85L85 96H15L4 85V15Z"/>' +
      '<path class="letter" d="' + runePaths[id] + '"/></svg></span>';
    return span;
  }

  function button(parent, css, i) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = css;
    el.dataset.index = i;
    parent.append(el);
    return el;
  }

  const choices = runePaths.map((_, i) => {
    const el = button($('tray'), 'choice', i);
    el.setAttribute('aria-label', 'Rune ' + (i + 1));
    el.append(piece(i));
    return el;
  });
  const slots = board.map((_, i) => button($('slots'), 'slot', i));
  const announce = msg => { $('state').textContent = msg; };

  function hint(text = original, warning = false) {
    $('subtitle').textContent = text;
    $('subtitle').classList.toggle('issue', warning);
  }

  function select(id) {
    selected = id;
    choices.forEach((el, i) => el.setAttribute('aria-pressed', String(i === id)));
    $('game').classList.toggle('choosing', id !== null);
    if (id !== null) {
      hint('Tippe auf das gewünschte Feld.');
      announce('Rune ' + (id + 1) + ' ausgewählt. Wähle ein Feld.');
    } else {
      hint();
    }
  }

  function render(fresh = []) {
    const version = ++revision;
    select(null);
    board.forEach((id, i) => {
      const el = slots[i];
      el.className = 'slot ' + (id === null ? 'empty' : 'has');
      el.setAttribute('aria-label', 'Feld ' + (i + 1) + ', ' + (id === null ? 'leer' : 'Rune ' + (id + 1)));
      el.replaceChildren();
      if (id !== null) {
        el.append(piece(id));
        if (fresh.includes(i)) el.classList.add('fresh');
      }
    });
    $('undoBtn').disabled = moves.length === 0;
    $('clearBtn').disabled = !board.some(valid);
    const count = board.filter(valid).length;
    announce(count + ' von 9 Feldern belegt.');
    try { sessionStorage.setItem('siegel:felder', JSON.stringify(board)); } catch {}
    if (count === 9) check(version);
  }

  function change(update, fresh) {
    if (solved) return;
    const before = board.slice();
    update();
    if (before.some((value, i) => value !== board[i])) {
      moves.push(before);
      if (moves.length > 100) moves.shift();
    }
    render(fresh);
  }

  // Nur die vollständige Eingabe wird geprüft. Änderungen verwerfen eine laufende Prüfung.
  async function check(version) {
    const bytes = new TextEncoder().encode(board.join('.'));
    let result;
    try {
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      result = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    } catch {
      if (version === revision) hint('Öffne die Seite über HTTPS in einem aktuellen Browser.', true);
      return;
    }
    if (version !== revision || solved) return;
    if (result !== digest) {
      const msg = 'Das Siegel bleibt verschlossen. Versuche es erneut.';
      hint(msg, true);
      announce(msg);
      $('board').classList.remove('wrong');
      void $('board').offsetWidth;
      $('board').classList.add('wrong');
      return;
    }
    solved = true;
    cancelDrag();
    if ($('help').open) $('help').close();
    try { sessionStorage.removeItem('siegel:felder'); } catch {}
    $('reward').replaceChildren(...board.map(piece));
    $('game').hidden = true;
    $('win').hidden = false;
    $('congrats').focus({preventScroll:true});
    announce('Geschafft! Alle 24 Siegel sind gelöst.');
    showFireworks();
  }

  function activate(el) {
    const i = Number(el.dataset.index);
    if (el.classList.contains('choice')) {
      select(i === selected ? null : i);
    } else if (selected !== null || board[i] !== null) {
      change(() => { board[i] = selected; }, [i]);
    } else {
      hint('Wähle zuerst eine Rune aus.');
    }
  }

  function startDrag(event) {
    const source = event.target.closest('.choice,.slot');
    if (!source || solved || pointer || event.button !== 0 || !event.isPrimary) return;
    const from = source.classList.contains('slot') ? Number(source.dataset.index) : null;
    const rune = from === null ? Number(source.dataset.index) : board[from];
    pointer = {
      id:event.pointerId, source, from, rune,
      x:event.clientX, y:event.clientY, touch:event.pointerType === 'touch',
      target:null, ghost:null
    };
    if (event.pointerType === 'mouse') source.setPointerCapture(event.pointerId);
  }
  function slotAt(event) {
    return document.elementFromPoint(event.clientX, event.clientY)?.closest('.slot') || null;
  }

  function moveDrag(event) {
    const p = pointer;
    if (!p || p.id !== event.pointerId || p.rune === null) return;
    if (!p.ghost) {
      if (Math.hypot(event.clientX - p.x, event.clientY - p.y) < (p.touch ? 8 : 5)) return;
      select(null);
      p.source.classList.add('source');
      document.body.classList.add('dragging');
      p.ghost = piece(p.rune);
      p.ghost.id = 'ghost';
      p.size = Math.min(87, Math.max(50, slots[0].clientWidth * .86));
      p.ghost.style.width = p.ghost.style.height = p.size + 'px';
      document.body.append(p.ghost);
    }
    const x = event.clientX - p.size / 2;
    const y = event.clientY - p.size * (p.touch ? 1.15 : .5);
    p.ghost.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(-5deg)';
    const target = slotAt(event);
    if (p.target !== target) {
      p.target?.classList.remove('hover');
      p.target = target;
      target?.classList.add('hover');
    }
  }

  function cancelDrag() {
    const p = pointer;
    if (!p) return;
    pointer = null;
    p.ghost?.remove();
    p.source.classList.remove('source');
    p.target?.classList.remove('hover');
    document.body.classList.remove('dragging');
    if (p.source.hasPointerCapture(p.id)) p.source.releasePointerCapture(p.id);
  }

  let ignoreClick = false;
  function drop(event) {
    const p = pointer;
    if (!p || p.id !== event.pointerId) return;
    const target = slotAt(event);
    cancelDrag();
    if (!p.ghost) {
      if (p.touch) {
        ignoreClick = true;
        if (document.elementFromPoint(event.clientX,event.clientY)?.closest('button') === p.source) activate(p.source);
      }
      return;
    }
    ignoreClick = true;
    if (!target) return;
    const next = Number(target.dataset.index);
    if (next === p.from) return;
    change(() => {
      if (p.from !== null) board[p.from] = board[next];
      board[next] = p.rune;
    }, [p.from, next]);
  }
  document.addEventListener('pointerdown', event => {
    ignoreClick = false;
    startDrag(event);
  });
  document.addEventListener('pointermove', moveDrag);
  document.addEventListener('pointerup', drop);
  for (const type of ['pointercancel','lostpointercapture']) {
    document.addEventListener(type, event => {
      if (pointer?.id === event.pointerId) cancelDrag();
    });
  }
  window.addEventListener('blur', cancelDrag);
  document.addEventListener('click', event => {
    if (ignoreClick && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      ignoreClick = false;
      return;
    }
    const el = event.target.closest('.choice,.slot');
    if (el && !solved) {
      activate(el);
      if (!event.detail && selected !== null) (slots.find(e => e.classList.contains('empty')) || slots[0]).focus();
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (solved || $('help').open) return;
    if (event.key === 'Escape') { cancelDrag(); select(null); return; }
    if (pointer) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      $('undoBtn').click();
    }
    const el = event.target;
    if (!el.matches('.slot,.choice')) return;
    const inBoard = el.classList.contains('slot');
    const list = inBoard ? slots : choices;
    const columns = inBoard ? 3 : getComputedStyle($('tray')).gridTemplateColumns.split(' ').length;
    const step = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-columns, ArrowDown:columns}[event.key];
    const i = Number(el.dataset.index);
    if (step) {
      event.preventDefault();
      list[i+step]?.focus();
    }
    if (inBoard && ['Backspace','Delete'].includes(event.key)) {
      event.preventDefault();
      if (board[i] !== null) change(() => { board[i] = null; });
    }
  });
  $('undoBtn').onclick = () => { if (moves.length) { board = moves.pop(); render(); } };
  $('clearBtn').onclick = () => change(() => { board = empty(); });
  $('helpBtn').onclick = () => $('help').showModal();
  $('help').addEventListener('click', event => {
    if (event.target === $('help')) {
      const r = event.target.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) $('help').close();
    }
  });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function showFireworks(manual = false) {
    stopShow();
    $('clue').hidden = true;
    const still = motion.matches && !manual;
    $('again').textContent = still ? 'Feuerwerk abspielen' : 'Feuerwerk wiederholen';
    stopShow = window.celebrate($('sky'), { still, onFinish() {
      $('clue').hidden = false;
      announce($('clue').textContent.trim());
    }});
  }
  motion.addEventListener('change', () => { if (solved) showFireworks(); });
  $('again').onclick = () => showFireworks(true);
  $('restart').onclick = () => {
    stopShow();
    $('clue').hidden = true;
    solved = false;
    moves.length = 0;
    board = empty();
    $('reward').replaceChildren();
    $('win').hidden = true;
    $('game').hidden = false;
    render();
    choices[0].focus({preventScroll:true});
  };
  if (!motion.matches) {
    for (let i=0; i<56; i++) {
      const snow = document.createElement('i');
      const size = .9 + Math.random() * 2.2;
      snow.style.cssText = 'left:' + (Math.random()*106-6) + '%;width:' + size + 'px;height:' + size +
        'px;opacity:' + (.12+Math.random()*.52) + ';animation-duration:' + (14+Math.random()*20) +
        's;animation-delay:-' + (Math.random()*34) + 's;';
      $('snow').append(snow);
    }
  }
  try {
    const data = JSON.parse(sessionStorage.getItem('siegel:felder'));
    if (Array.isArray(data) && data.length === 9 && data.every(v => v === null || valid(v))) board = data;
  } catch {}
  render();
})();
