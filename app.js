/* ==========================================================================
   Caldelícia do Arnaldo — Montador Exclusivo de Encomendas por Litro (1L)
   ========================================================================== */

(function () {
  'use strict';

  const WHATSAPP_CONTACTS = {
    arnaldo: '5581995969730',
    jane: '5581988284876',
  };

  // Apenas caldinhos por litro (bebidas/cervejas são exclusivamente presenciais)
  const FLAVORS_1L = [
    { id: 'feijao-preto', name: 'Feijão Preto', price: 70 },
    { id: 'feijao-mulato', name: 'Feijão Mulato', price: 70 },
    { id: 'costela', name: 'Caldo Costela', price: 70 },
    { id: 'verde', name: 'Caldo Verde', price: 70 },
    { id: 'macaxeira', name: 'Caldo Macaxeira', price: 70 },
    { id: 'peixe', name: 'Peixe', price: 70 },
    { id: 'maxixe', name: 'Maxixe', price: 70 },
    { id: 'sururu', name: 'Sururu', price: 70 },
    { id: 'camarao', name: 'Camarão', price: 70 },
    { id: 'bobo-camarao', name: 'Bobó de Camarão', price: 75, special: true },
  ];

  // Quantidade de litros por sabor
  const quantities = Object.fromEntries(FLAVORS_1L.map((f) => [f.id, 0]));

  // DOM
  const litersGrid = document.getElementById('liters-grid');
  const summaryLitersEl = document.getElementById('summary-liters');
  const summaryTotalEl = document.getElementById('summary-total');
  const waPreviewEl = document.getElementById('wa-preview');
  const customerNameInput = document.getElementById('customer-name');
  const packagingTypeSelect = document.getElementById('packaging-type');
  const pickupMethodSelect = document.getElementById('pickup-method');
  const orderDateInput = document.getElementById('order-date');
  const orderDateNative = document.getElementById('order-date-native');
  const openDatePickerBtn = document.getElementById('open-date-picker-btn');
  const orderTimeInput = document.getElementById('order-time');
  const timeSlotsEl = document.getElementById('time-slots');
  const orderNotesInput = document.getElementById('order-notes');
  const weekdayHintEl = document.getElementById('weekday-hint');
  const hoursHintEl = document.getElementById('hours-hint');
  const formErrorEl = document.getElementById('form-error');
  const toggleToppingsBtn = document.getElementById('toggle-toppings-btn');
  const toastEl = document.getElementById('toast');

  const WEEKDAYS_PT = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ];

  let toastTimer = null;

  function formatBRL(value) {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  }

  // Aceita DD/MM/AAAA (digitado) ou AAAA-MM-DD (calendário nativo)
  function parseDateInfo(val) {
    if (!val) return null;
    let y, m, d;
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      [y, m, d] = val.split('-').map(Number);
    } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(val)) {
      [d, m, y] = val.split('/').map(Number);
    } else {
      return null;
    }
    if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d);
    // Confere se a data existe de verdade (ex.: evita 31/02)
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
      return null;
    }
    const dayIndex = dt.getDay();
    const weekday = WEEKDAYS_PT[dayIndex];
    const br = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return { dayIndex, weekday, br, iso, full: `${weekday}, ${br}` };
  }

  function formatDateMask(raw) {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  }

  function toBRDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${day}/${m}/${y}`;
  }

  function buildSlots(startHour, startMin, endHour, endMin) {
    const slots = [];
    let mins = startHour * 60 + startMin;
    const end = endHour * 60 + endMin;
    while (mins <= end) {
      const h = String(Math.floor(mins / 60)).padStart(2, '0');
      const m = String(mins % 60).padStart(2, '0');
      slots.push(`${h}:${m}`);
      mins += 30;
    }
    return slots;
  }

  function getScheduleForDay(dayIndex) {
    // Quinta (4) e Sexta (5): 16h às 21h
    if (dayIndex === 4 || dayIndex === 5) {
      return {
        open: true,
        slots: buildSlots(16, 0, 21, 0),
        hint:
          dayIndex === 4
            ? 'Quinta (Dia do Clone): atendimento das 16h às 21h.'
            : 'Sexta-feira: atendimento das 16h às 21h.',
      };
    }
    // Sábado (6) e Domingo (0): 10h às 15h30
    if (dayIndex === 6 || dayIndex === 0) {
      return {
        open: true,
        slots: buildSlots(10, 0, 15, 30),
        hint: `${WEEKDAYS_PT[dayIndex]}: atendimento das 10h às 15h30.`,
      };
    }
    // Segunda (1), Terça (2), Quarta (3): fechado
    return {
      open: false,
      slots: [],
      hint: 'Não funcionamos de segunda a quarta. Escolha uma data entre Quinta e Domingo.',
    };
  }

  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // Diferença em dias entre hoje e a data escolhida (0 = hoje, negativo = passado)
  function daysFromToday(dateInfo) {
    if (!dateInfo) return 0;
    const [y, m, d] = dateInfo.iso.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target - today) / 86400000);
  }

  function updateDateHints() {
    const raw = (orderDateInput?.value || '').trim();
    const info = parseDateInfo(raw);

    if (orderDateNative) {
      orderDateNative.value = info ? info.iso : '';
    }

    if (weekdayHintEl) {
      weekdayHintEl.classList.remove('is-closed', 'is-warning');
      if (!raw) {
        weekdayHintEl.textContent = '';
      } else if (raw.length === 10 && !info) {
        weekdayHintEl.textContent = 'Data inválida. Confira dia, mês e ano.';
        weekdayHintEl.classList.add('is-closed');
      } else if (!info) {
        weekdayHintEl.textContent = 'Digite a data no formato DD/MM/AAAA.';
      } else {
        const diff = daysFromToday(info);
        if (diff < 0) {
          weekdayHintEl.textContent = 'Essa data já passou. Escolha uma data futura.';
          weekdayHintEl.classList.add('is-closed');
        } else if (diff < 2) {
          weekdayHintEl.textContent = `${info.full} · Pedido em cima da hora: sujeito à disponibilidade.`;
          weekdayHintEl.classList.add('is-warning');
        } else {
          weekdayHintEl.textContent = `Dia selecionado: ${info.full}`;
        }
      }
    }

    if (!orderTimeInput || !timeSlotsEl) return;

    const prevValue = orderTimeInput.value;

    if (!info) {
      orderTimeInput.value = '';
      timeSlotsEl.innerHTML =
        '<span class="time-slots__empty">Informe a data acima para ver os horários disponíveis.</span>';
      if (hoursHintEl) {
        hoursHintEl.textContent = '';
        hoursHintEl.classList.remove('is-closed');
      }
      return;
    }

    const schedule = getScheduleForDay(info.dayIndex);

    if (!schedule.open) {
      orderTimeInput.value = '';
      timeSlotsEl.innerHTML =
        '<span class="time-slots__empty is-closed">Fechado neste dia (funciona de Quinta a Domingo).</span>';
      if (weekdayHintEl) weekdayHintEl.classList.add('is-closed');
      if (hoursHintEl) {
        hoursHintEl.textContent = 'Quinta a Domingo';
        hoursHintEl.classList.add('is-closed');
      }
      return;
    }

    const validPrev = schedule.slots.includes(prevValue) ? prevValue : '';
    orderTimeInput.value = validPrev;

    timeSlotsEl.innerHTML = schedule.slots
      .map(
        (slot) =>
          `<button type="button" class="time-slot${slot === validPrev ? ' is-selected' : ''}" data-time="${slot}" aria-pressed="${slot === validPrev}">${slot}</button>`
      )
      .join('');

    if (hoursHintEl) {
      const range =
        info.dayIndex === 4 || info.dayIndex === 5 ? '16h às 21h' : '10h às 15h30';
      hoursHintEl.textContent = range;
      hoursHintEl.classList.remove('is-closed');
    }
  }

  function clearError() {
    if (formErrorEl) {
      formErrorEl.hidden = true;
      formErrorEl.textContent = '';
    }
    [customerNameInput, orderDateInput, orderTimeInput].forEach((el) =>
      el?.classList.remove('is-invalid')
    );
  }

  function validateOrder() {
    clearError();
    const { liters } = getTotals();

    if (liters === 0) {
      const msg = 'Selecione pelo menos 1 litro de caldinho antes de enviar.';
      if (formErrorEl) {
        formErrorEl.textContent = msg;
        formErrorEl.hidden = false;
      }
      showToast(msg);
      litersGrid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }

    if (!(customerNameInput?.value || '').trim()) {
      const msg = 'Informe seu nome para enviar a encomenda.';
      if (formErrorEl) {
        formErrorEl.textContent = msg;
        formErrorEl.hidden = false;
      }
      customerNameInput?.classList.add('is-invalid');
      customerNameInput?.focus();
      showToast(msg);
      return false;
    }

    if (!(orderDateInput?.value || '').trim()) {
      const msg = 'Escolha a data desejada para a encomenda.';
      if (formErrorEl) {
        formErrorEl.textContent = msg;
        formErrorEl.hidden = false;
      }
      orderDateInput?.classList.add('is-invalid');
      orderDateInput?.focus();
      showToast(msg);
      return false;
    }

    const dateInfo = parseDateInfo(orderDateInput.value);
    if (!dateInfo) {
      const msg = 'Digite uma data válida no formato DD/MM/AAAA.';
      if (formErrorEl) {
        formErrorEl.textContent = msg;
        formErrorEl.hidden = false;
      }
      orderDateInput?.classList.add('is-invalid');
      orderDateInput?.focus();
      showToast(msg);
      return false;
    }

    if (daysFromToday(dateInfo) < 0) {
      const msg = 'Essa data já passou. Escolha uma data futura.';
      if (formErrorEl) {
        formErrorEl.textContent = msg;
        formErrorEl.hidden = false;
      }
      orderDateInput?.classList.add('is-invalid');
      orderDateInput?.focus();
      showToast(msg);
      return false;
    }

    if (!getScheduleForDay(dateInfo.dayIndex).open) {
      const msg = 'Escolha uma data de funcionamento (Quinta a Domingo).';
      if (formErrorEl) {
        formErrorEl.textContent = msg;
        formErrorEl.hidden = false;
      }
      orderDateInput?.classList.add('is-invalid');
      orderDateInput?.focus();
      showToast(msg);
      return false;
    }

    if (!(orderTimeInput?.value || '').trim()) {
      const msg = 'Selecione o horário antes de enviar.';
      if (formErrorEl) {
        formErrorEl.textContent = msg;
        formErrorEl.hidden = false;
      }
      orderTimeInput?.classList.add('is-invalid');
      timeSlotsEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast(msg);
      return false;
    }

    return true;
  }

  function getSelectedToppings() {
    return Array.from(document.querySelectorAll('input[name="topping"]:checked')).map(
      (el) => el.value
    );
  }

  function getTotals() {
    let liters = 0;
    let total = 0;
    FLAVORS_1L.forEach((f) => {
      const q = quantities[f.id] || 0;
      liters += q;
      total += q * f.price;
    });
    return { liters, total };
  }

  // Atualiza só a linha alterada (mantém o foco no botão para quem usa teclado)
  function updateFlavorRow(id) {
    const row = litersGrid?.querySelector(`[data-flavor-id="${id}"]`);
    if (!row) return;
    const q = quantities[id] || 0;
    row.classList.toggle('is-selected', q > 0);
    const val = row.querySelector('.qty-val');
    if (val) {
      val.textContent = q;
      bumpElement(val);
    }
    const minus = row.querySelector('[data-delta="-1"]');
    if (minus) minus.disabled = q === 0;
  }

  function renderFlavors() {
    if (!litersGrid) return;
    litersGrid.innerHTML = FLAVORS_1L.map((f) => {
      const q = quantities[f.id] || 0;
      return `
        <div class="flavor-row ${q > 0 ? 'is-selected' : ''}" data-flavor-id="${f.id}">
          <div class="flavor-row__info">
            <strong>${f.name}</strong>
            <small>${formatBRL(f.price)} / Litro${f.special ? ' · Especial' : ''}</small>
          </div>
          <div class="qty-controls">
            <button type="button" class="qty-btn" data-delta="-1" aria-label="Diminuir litros de ${f.name}" ${q === 0 ? 'disabled' : ''}>−</button>
            <span class="qty-val">${q}</span>
            <button type="button" class="qty-btn" data-delta="1" aria-label="Adicionar 1 litro de ${f.name}">+</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function buildMessage() {
    const name = (customerNameInput?.value || '').trim();
    const packaging =
      packagingTypeSelect?.value || 'Garrafa térmica (devolver após o uso)';
    const pickup = pickupMethodSelect?.value || 'Retirada no Trailer (Setúbal)';
    const dateInfo = parseDateInfo(orderDateInput?.value || '');
    const timeVal = (orderTimeInput?.value || '').trim();
    const notes = (orderNotesInput?.value || '').trim();
    const toppings = getSelectedToppings();
    const { liters, total } = getTotals();

    const lines = [];
    lines.push('*Encomenda Caldinho*');
    lines.push('--------------------------------');
    if (name) lines.push(`*Cliente:* ${name}`);

    lines.push('*Sabores:*');
    const selected = FLAVORS_1L.filter((f) => quantities[f.id] > 0);
    if (selected.length > 0) {
      selected.forEach((f) => {
        const q = quantities[f.id];
        lines.push(`• ${q}L de ${f.name} — ${formatBRL(q * f.price)}`);
      });
    } else {
      lines.push('• (Escolha os sabores e a quantidade de litros)');
    }

    lines.push('');
    lines.push(
      `*Acompanhamentos:* ${toppings.length > 0 ? toppings.join(', ') : 'Sem acompanhamentos'}`
    );
    lines.push(`*Embalagem:* ${packaging}`);
    lines.push(`*Retirada/Entrega:* ${pickup}`);
    if (dateInfo || timeVal) {
      const dateLabel = dateInfo ? dateInfo.full : '';
      const when = [dateLabel, timeVal ? `às ${timeVal}` : ''].filter(Boolean).join(' ');
      lines.push(`*Data/Horário:* ${when}`);
    }
    if (notes) lines.push(`*Observação:* ${notes}`);

    if (liters > 0) {
      lines.push('');
      lines.push(`*Total (${liters} ${liters === 1 ? 'litro' : 'litros'}):* ${formatBRL(total)}`);
    }
    lines.push('--------------------------------');
    lines.push('Aguardo a confirmação. Obrigado(a)!');

    return lines.join('\n');
  }

  function bumpElement(el) {
    if (!el) return;
    el.classList.remove('is-popping');
    void el.offsetWidth;
    el.classList.add('is-popping');
  }

  function updateSummary(animateTotal = false) {
    const { liters, total } = getTotals();
    if (summaryLitersEl) {
      summaryLitersEl.textContent =
        liters === 1 ? '1 litro selecionado' : `${liters} litros selecionados`;
    }
    if (summaryTotalEl) {
      summaryTotalEl.textContent = formatBRL(total);
      if (animateTotal) bumpElement(summaryTotalEl);
    }
    if (waPreviewEl) waPreviewEl.textContent = buildMessage();
  }

  function bindEvents() {
    if (litersGrid) {
      litersGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.qty-btn');
        if (!btn) return;
        const row = btn.closest('.flavor-row');
        if (!row) return;
        const id = row.dataset.flavorId;
        const delta = Number(btn.dataset.delta);
        quantities[id] = Math.max(0, Math.min(20, (quantities[id] || 0) + delta));
        clearError();
        updateFlavorRow(id);
        updateSummary(true);
      });
    }

    const toppingBoxes = Array.from(document.querySelectorAll('input[name="topping"]'));
    const syncToggleLabel = () => {
      if (!toggleToppingsBtn) return;
      toggleToppingsBtn.textContent = toppingBoxes.every((b) => b.checked)
        ? 'Desmarcar todos'
        : 'Marcar todos';
    };

    if (toggleToppingsBtn) {
      toggleToppingsBtn.addEventListener('click', () => {
        const allChecked = toppingBoxes.every((b) => b.checked);
        toppingBoxes.forEach((b) => {
          b.checked = !allChecked;
        });
        syncToggleLabel();
        updateSummary();
      });
    }

    toppingBoxes.forEach((b) =>
      b.addEventListener('change', () => {
        syncToggleLabel();
        updateSummary();
      })
    );
    syncToggleLabel();

    // Mantém apenas letras (com acentos) e espaços em Nome
    const sanitizeLettersOnly = (el, regex) => {
      if (!el) return;
      el.addEventListener('input', () => {
        const cleaned = el.value.replace(regex, '');
        if (el.value !== cleaned) {
          el.value = cleaned;
        }
        clearError();
        updateSummary();
      });
    };

    sanitizeLettersOnly(customerNameInput, /[^\p{L}\s]/gu);
    sanitizeLettersOnly(orderNotesInput, /[^\p{L}\s,.;!?()-]/gu);

    [
      packagingTypeSelect,
      pickupMethodSelect,
    ].forEach((el) => {
      if (!el) return;
      const onChange = () => {
        clearError();
        updateSummary();
      };
      el.addEventListener('input', onChange);
      el.addEventListener('change', onChange);
    });

    // Máscara automática DD/MM/AAAA ao digitar a data
    if (orderDateInput) {
      orderDateInput.addEventListener('input', () => {
        const masked = formatDateMask(orderDateInput.value);
        if (orderDateInput.value !== masked) {
          orderDateInput.value = masked;
        }
        clearError();
        updateDateHints();
        updateSummary();
      });
    }

    // Ícone de calendário abre o seletor nativo e preenche DD/MM/AAAA
    if (openDatePickerBtn && orderDateNative) {
      openDatePickerBtn.addEventListener('click', () => {
        if (typeof orderDateNative.showPicker === 'function') {
          try {
            orderDateNative.showPicker();
            return;
          } catch {
            // fallback abaixo
          }
        }
        orderDateNative.focus();
        orderDateNative.click();
      });

      orderDateNative.addEventListener('change', () => {
        const info = parseDateInfo(orderDateNative.value);
        if (info && orderDateInput) {
          orderDateInput.value = info.br;
          clearError();
          updateDateHints();
          updateSummary();
        }
      });
    }

    // Seleção de horário via botões (chips)
    if (timeSlotsEl && orderTimeInput) {
      timeSlotsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.time-slot');
        if (!btn) return;
        const slot = btn.dataset.time;
        orderTimeInput.value = slot;
        timeSlotsEl.querySelectorAll('.time-slot').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-selected', active);
          b.setAttribute('aria-pressed', String(active));
        });
        clearError();
        updateSummary();
      });
    }

    // Enviar WhatsApp (Arnaldo ou Jane) — exige dados obrigatórios
    document.querySelectorAll('[data-wa-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const phone = WHATSAPP_CONTACTS[btn.dataset.waTarget];
        if (!phone) return;
        if (!validateOrder()) return;
        const url = `https://wa.me/${phone}?text=${encodeURIComponent(buildMessage())}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      });
    });

    // Copiar endereço
    const copyAddressBtn = document.getElementById('copy-address-btn');
    if (copyAddressBtn) {
      copyAddressBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(
            'Caldelícia do Arnaldo — Rua Major Armando de Souza Melo, 419, Setúbal, Recife - PE, 51130-040'
          );
          showToast('Endereço copiado!');
        } catch {
          showToast('Rua Major Armando de Souza Melo, 419 — Setúbal');
        }
      });
    }

    // Botão Voltar ao Topo + Sombra dinâmica do Header
    const backToTopBtn = document.getElementById('back-to-top');
    const headerEl = document.querySelector('.header');
    const onScroll = () => {
      const y = window.scrollY;
      if (backToTopBtn) backToTopBtn.classList.toggle('is-visible', y > 300);
      if (headerEl) headerEl.classList.toggle('is-scrolled', y > 16);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    if (backToTopBtn) {
      backToTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
    onScroll();
  }

  // Animações suaves de entrada ao rolar a página
  function setupScrollReveal() {
    const targets = document.querySelectorAll(
      '.section-head, .card, .rule-item, .footer__inner'
    );
    if (!targets.length) return;

    if (!('IntersectionObserver' in window)) {
      return;
    }

    targets.forEach((el, idx) => {
      el.classList.add('reveal');
      el.style.setProperty('--reveal-delay', `${(idx % 3) * 70}ms`);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target;
            el.classList.add('is-in');
            observer.unobserve(el);
            // Remove as classes da animação ao terminar, para não atrasar os efeitos de hover
            setTimeout(() => {
              el.classList.remove('reveal', 'is-in');
              el.style.removeProperty('--reveal-delay');
            }, 900);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
  }

  function init() {
    // Sugestão padrão de data: +2 dias, ajustando para o próximo dia de funcionamento (Qui a Dom)
    if (orderDateInput) {
      const today = new Date();
      if (orderDateNative) orderDateNative.min = toISODate(today);
      const d = new Date();
      d.setDate(d.getDate() + 2);
      while (!getScheduleForDay(d.getDay()).open) {
        d.setDate(d.getDate() + 1);
      }
      orderDateInput.value = toBRDate(d);
    }

    const yearEl = document.getElementById('footer-year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    updateDateHints();
    renderFlavors();
    updateSummary();
    bindEvents();
    setupScrollReveal();
  }

  init();
})();
