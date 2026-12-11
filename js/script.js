'use strict';

const page = document.body.dataset.page;
const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

function get(id) {
  return document.getElementById(id);
}

function nameOf(vehicle) {
  return vehicle.brand + ' ' + vehicle.model;
}

function syncIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function notice(message, error = false) {
  const target = get('notice');
  target.textContent = message;
  target.className = error ? 'notice error' : 'notice success';
}

function commitData(data, updated) {
  try {
    saveData(updated);
  } catch {
    notice('Não foi possível gravar os dados no navegador. Verifique o armazenamento e tente novamente.', true);
    return false;
  }
  Object.assign(data, updated);
  return true;
}

function login() {
  const form = get('login-form');
  const password = form.elements.password;
  const toggle = get('show-password');

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    get('password-show-icon').hidden = show;
    get('password-hide-icon').hidden = !show;
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      readData();
      localStorage.setItem(sessionKey, 'active');
    } catch {
      notice('Não foi possível acessar os dados locais. Verifique o armazenamento do navegador e tente novamente.', true);
      return;
    }
    location.href = 'dashboard.html';
  });
}

function setupMenu() {
  const toggle = get('menu-toggle');

  toggle.addEventListener('click', () => {
    const open = get('sidebar').classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  get('logout').addEventListener('click', () => {
    try {
      localStorage.removeItem(sessionKey);
    } catch {
      notice('Não foi possível encerrar o acesso. Verifique o armazenamento do navegador e tente novamente.', true);
      return;
    }
    location.href = 'index.html';
  });
}

function confirmDeletion(title, message, onConfirm) {
  const modal = get('delete-dialog');
  get('delete-title').textContent = title;
  get('delete-message').textContent = message;
  modal.returnValue = 'cancel';

  modal.addEventListener('close', () => {
    if (modal.returnValue === 'confirm') onConfirm();
  }, {once: true});

  modal.showModal();
}

function addVehicleOptions(select, vehicles) {
  for (const vehicle of vehicles) {
    select.add(new Option(nameOf(vehicle) + ' · ' + vehicle.year, vehicle.id));
  }
}

function expenseLink(id) {
  return 'despesas.html?veiculo=' + encodeURIComponent(id);
}


function dashboard(data) {
  const selector = get('vehicle-select');
  const vehicles = data.vehicles;
  const hasVehicles = vehicles.length > 0;

  get('empty-garage').hidden = hasVehicles;
  get('vehicle-dashboard').hidden = !hasVehicles;
  get('register-expense').hidden = !hasVehicles;
  if (!hasVehicles) {
    get('dashboard-description').textContent = 'Acompanhe os custos dos seus veículos.';
    return;
  }

  // O seletor recebe uma opção para cada veículo cadastrado.
  addVehicleOptions(selector, vehicles);

  const requestedVehicle = vehicles.find(vehicle => vehicle.id === params.get('veiculo'));
  if (requestedVehicle) selector.value = requestedVehicle.id;
  showVehicle(vehicles.find(vehicle => vehicle.id === selector.value));

  selector.addEventListener('change', () => {
    const vehicle = vehicles.find(item => item.id === selector.value);
    params.set('veiculo', vehicle.id);
    history.replaceState(null, '', 'dashboard.html?' + params.toString());
    showVehicle(vehicle);
    syncIcons();
  });

  get('fipe').addEventListener('click', () => get('fipe-dialog').showModal());

  function showVehicle(vehicle) {
    const costs = calculate(vehicle, data.expenses);
    const hasMileage = vehicle.km > 0;

    // Os elementos já existem no HTML. Aqui só preenchemos seus valores.
    get('register-expense').href = expenseLink(vehicle.id);
    get('vehicle-hero').classList.toggle('demo-car', Boolean(vehicle.demo));
    get('vehicle-plate').textContent = vehicle.plate;
    get('vehicle-version').textContent = vehicle.version || vehicle.fuel;
    get('vehicle-km').textContent = numeric.format(vehicle.km) + ' km/mês';
    get('monthly-cost').textContent = money(costs.monthly);
    get('reference-month').textContent = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric'
    }).format(new Date());
    get('annual-cost').textContent = money(costs.annual);
    get('cost-per-km').textContent = hasMileage ? money(costs.perKm) : '—';
    get('cost-per-km-note').textContent = hasMileage ? 'Por quilômetro rodado' : 'Informe a rodagem mensal';
    get('vehicle-count').textContent = vehicles.length;
    get('market-value').textContent = money(vehicle.value);
    get('fipe-vehicle').textContent = nameOf(vehicle) + ' · ' + vehicle.year;
    get('fipe-value').textContent = money(vehicle.value);

    renderExpenseChart(costs);
  }
}

function renderExpenseChart(costs) {
  const template = get('chart-row-template');
  const rows = get('chart-rows');
  const segments = [];
  let start = 0;

  get('chart-total').textContent = money(costs.monthly);
  rows.replaceChildren();
  const sortedCategories = [...categories].sort(([first], [second]) =>
    costs.byCategory[second] - costs.byCategory[first]
  );

  for (const [name, glyph, color] of sortedCategories) {
    const value = costs.byCategory[name];
    const percent = costs.monthly > 0 ? (value / costs.monthly) * 100 : 0;
    const row = template.content.cloneNode(true);
    const bar = row.querySelector('.track span');

    row.querySelector('i').setAttribute('data-lucide', glyph);
    row.querySelector('.category-name').textContent = name;
    row.querySelector('strong').textContent = money(value);
    bar.style.width = percent + '%';
    bar.style.backgroundColor = color;
    rows.append(row);

    if (percent > 0) {
      const end = start + percent;
      segments.push(color + ' ' + start + '% ' + end + '%');
      start = end;
    }
  }

  get('category-donut').style.background = segments.length
    ? 'conic-gradient(' + segments.join(', ') + ')'
    : '';
}

function vehicles(data) {
  const list = get('vehicle-list');
  const template = get('vehicle-card-template');

  function showVehicles() {
    list.replaceChildren();
    get('empty-garage').hidden = data.vehicles.length > 0;

    for (const vehicle of data.vehicles) {
      // O HTML fornece o modelo do cartão. O JS copia e preenche um por veículo.
      const card = template.content.cloneNode(true);
      const id = encodeURIComponent(vehicle.id);

      card.querySelector('.vehicle-name').textContent = nameOf(vehicle);
      card.querySelector('.vehicle-info').textContent =
        [vehicle.year, vehicle.version, vehicle.plate].filter(Boolean).join(' · ');
      card.querySelector('.vehicle-mileage').textContent =
        vehicle.fuel + ' · ' + numeric.format(vehicle.odometer) + ' km';
      card.querySelector('.vehicle-cost strong').textContent =
        money(calculate(vehicle, data.expenses).monthly);
      card.querySelector('.view-costs').href = 'dashboard.html?veiculo=' + id;
      card.querySelector('.edit-vehicle').href = 'cadastro-veiculo.html?id=' + id;
      card.querySelector('.remove').addEventListener('click', () => deleteVehicle(vehicle));
      list.append(card);
    }

    syncIcons();
  }

  function deleteVehicle(vehicle) {
    const expenses = data.expenses.filter(expense => expense.vehicle === vehicle.id);
    const message = 'O veículo e ' + expenses.length + ' despesa(s) associada(s) serão removidos.';

    confirmDeletion('Excluir veículo?', message, () => {
      const updated = {...data, changes: [...data.changes]};
      for (const expense of expenses) logExpense(updated, 'Exclusão', expense, expense);
      updated.expenses = data.expenses.filter(expense => expense.vehicle !== vehicle.id);
      updated.vehicles = data.vehicles.filter(item => item.id !== vehicle.id);
      if (!commitData(data, updated)) return;
      showVehicles();
      notice('Veículo excluído com sucesso.');
    });
  }

  showVehicles();
}

function vehicleForm(data) {
  const id = params.get('id');
  const existing = data.vehicles.find(vehicle => vehicle.id === id);
  const form = get('vehicle-form');
  const fields = form.elements;

  if (id && !existing) {
    get('vehicle-editor').hidden = true;
    get('missing-vehicle').hidden = false;
    return;
  }

  fields.year.max = new Date().getFullYear() + 1;

  if (existing) {
    get('page-title').textContent = 'Editar veículo';
    for (const field of fields) {
      if (field.name) field.value = existing[field.name] ?? '';
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();

    const brand = fields.brand.value.trim();
    const model = fields.model.value.trim();
    const plate = fields.plate.value.toUpperCase().replace('-', '');
    const chassis = fields.chassis.value.toUpperCase();

    if (!brand || !model) {
      notice('Preencha marca e modelo.', true);
      return;
    }
    const duplicate = data.vehicles.some(vehicle =>
      vehicle.id !== id && (vehicle.plate === plate || vehicle.chassis === chassis)
    );
    if (duplicate) {
      notice('Já existe um veículo com esta placa ou este chassi.', true);
      return;
    }

    const year = Number(fields.year.value);
    const vehicle = {
      id: id ?? uid(),
      brand,
      model,
      year,
      version: fields.version.value.trim(),
      plate,
      chassis,
      fuel: fields.fuel.value,
      odometer: Number(fields.odometer.value),
      km: Number(fields.km.value),
      value: Number(fields.value.value),
      demo: Boolean(existing?.demo && brand === 'Honda' && model === 'Civic' && year === 2022)
    };

    const vehicles = existing
      ? data.vehicles.map(item => item.id === id ? vehicle : item)
      : [...data.vehicles, vehicle];
    if (!commitData(data, {...data, vehicles})) return;
    location.href = 'veiculos.html?status=vehicle';
  });
}

function expenseForm(data) {
  const id = params.get('id');
  const existing = data.expenses.find(expense => expense.id === id);
  const form = get('expense-form');
  const fields = form.elements;

  if (id && !existing) {
    get('expense-editor').hidden = true;
    get('missing-expense').hidden = false;
    return;
  }

  if (existing) get('page-title').textContent = 'Editar despesa';
  if (data.vehicles.length === 0) {
    get('expense-editor').hidden = true;
    get('empty-garage').hidden = false;
    return;
  }

  addVehicleOptions(fields.vehicle, data.vehicles);
  const selectedVehicle = existing?.vehicle ?? params.get('veiculo');
  if (data.vehicles.some(vehicle => vehicle.id === selectedVehicle)) {
    fields.vehicle.value = selectedVehicle;
  }

  fields.date.max = dateISO();
  fields.date.value = dateISO();

  const detailFields = get('category-detail').querySelectorAll('[data-category]');
  if (existing) {
    get('cancel-form').href = 'historico.html';
    fields.category.value = existing.category;
    fields.amount.value = existing.amount;
    fields.date.value = existing.date;
    fields.periodicity.value = existing.periodicity;
    fields.lifeKm.value = existing.lifeKm || '';
    fields.description.value = existing.description ?? '';

    for (const label of detailFields) {
      if (label.dataset.category === existing.category) {
        label.querySelector('input').value = existing.detail ?? '';
      }
    }
  }

  function updateCategory() {
    for (const label of detailFields) {
      const show = label.dataset.category === fields.category.value;
      label.hidden = !show;
      label.querySelector('input').disabled = !show;
    }
  }

  function updateLife() {
    const show = fields.periodicity.value === 'vida';
    get('life-detail').hidden = !show;
    fields.lifeKm.required = show;
    fields.lifeKm.disabled = !show;
  }

  fields.category.addEventListener('change', updateCategory);
  fields.periodicity.addEventListener('change', updateLife);
  updateCategory();
  updateLife();

  function fillExample(category, amount, periodicity, description) {
    fields.category.value = category;
    fields.amount.value = amount;
    fields.periodicity.value = periodicity;
    fields.date.value = dateISO();
    fields.description.value = description;
    updateCategory();
    updateLife();
    notice('Dados fictícios preenchidos. Revise os campos antes de salvar.');
    fields.amount.focus();
  }

  get('ocr').addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;

    if (file.type.startsWith('image/') || file.type === 'application/pdf') {
      fillExample('Combustível', 180, 'avulsa', ('OCR simulado · ' + file.name).slice(0, 500));
    } else {
      notice('Selecione uma imagem ou um PDF para a simulação.', true);
    }

    event.target.value = '';
  });

  get('debts').addEventListener('click', () => {
    fillExample('IPVA', 1440, 'anual', 'Débito de IPVA fictício · importação simulada');
  });

  form.addEventListener('submit', event => {
    event.preventDefault();

    // FormData lê os campos do formulário e ignora os que estão desabilitados.
    const values = new FormData(form);
    const vehicle = values.get('vehicle');
    const category = values.get('category');
    const periodicity = values.get('periodicity');
    const amount = Number(values.get('amount'));
    const lifeKm = Number(values.get('lifeKm'));
    const hasVehicle = data.vehicles.some(item => item.id === vehicle);
    const hasCategory = categories.some(([name]) => name === category);
    const validLife = periodicity !== 'vida' || (Number.isFinite(lifeKm) && lifeKm > 0);

    if (!hasVehicle || !hasCategory || !Object.hasOwn(periods, periodicity) ||
        !Number.isFinite(amount) || amount <= 0 || !validLife) {
      notice('Revise o veículo, a categoria, o valor e a periodicidade da despesa.', true);
      return;
    }

    const expense = {
      id: id ?? uid(),
      vehicle,
      category,
      amount,
      date: values.get('date'),
      periodicity,
      description: values.get('description').trim(),
      lifeKm,
      detail: (values.get('detail') ?? '').trim()
    };

    const expenses = existing
      ? data.expenses.map(item => item.id === id ? expense : item)
      : [...data.expenses, expense];
    const updated = {...data, expenses, changes: [...data.changes]};
    logExpense(updated, existing ? 'Edição' : 'Inclusão', expense, existing);
    if (!commitData(data, updated)) return;
    location.href = 'dashboard.html?veiculo=' + encodeURIComponent(vehicle) + '&status=expense';
  });
}

const detailLabels = {
  'Combustível': 'Litros',
  'Manutenção': 'Serviço realizado',
  'Pneus': 'Quantidade de pneus',
  'Seguro': 'Seguradora',
  'IPVA': 'Exercício',
  'Depreciação': 'Critério de estimativa',
  'Estacionamento': 'Local',
  'Multas': 'Número do auto',
  'Financiamento': 'Parcela ou contrato'
};

function snapshot(expense) {
  const parts = [
    expense.category,
    money(expense.amount),
    formatDate(expense.date),
    periods[expense.periodicity]
  ];

  if (expense.lifeKm) parts.push(numeric.format(expense.lifeKm) + ' km de vida útil');
  if (expense.description) parts.push(expense.description);
  if (expense.detail) parts.push((detailLabels[expense.category] ?? 'Detalhe') + ': ' + expense.detail);
  return parts.join(' · ');
}

function historyView(data) {
  const filters = get('filters');
  const fields = filters.elements;
  const table = get('expense-table');
  const rows = get('expense-rows');
  const template = get('expense-row-template');

  addVehicleOptions(fields.vehicle, data.vehicles);
  get('add-expense').hidden = data.vehicles.length === 0;

  function renderRows() {
    const vehicle = fields.vehicle.value;
    const category = fields.category.value;
    const start = fields.start.value;
    const end = fields.end.value;
    const invalidPeriod = Boolean(start && end && start > end);

    rows.replaceChildren();
    get('invalid-period').hidden = !invalidPeriod;
    get('empty-history').hidden = true;
    table.hidden = true;
    if (invalidPeriod) return;

    const expenses = data.expenses.filter(expense =>
      (!vehicle || expense.vehicle === vehicle) &&
      (!category || expense.category === category) &&
      (!start || expense.date >= start) &&
      (!end || expense.date <= end)
    );
    expenses.sort((first, second) => second.date.localeCompare(first.date));

    table.hidden = expenses.length === 0;
    get('empty-history').hidden = expenses.length > 0;

    for (const expense of expenses) {
      const row = template.content.cloneNode(true);
      const registeredVehicle = data.vehicles.find(item => item.id === expense.vehicle);

      row.querySelector('.expense-date').textContent = formatDate(expense.date);
      row.querySelector('.expense-vehicle').textContent =
        registeredVehicle ? nameOf(registeredVehicle) : 'Veículo removido';
      row.querySelector('.expense-category').textContent = expense.category;
      row.querySelector('.description-cell').textContent = expense.description || '—';
      row.querySelector('.expense-period').textContent = periods[expense.periodicity];
      row.querySelector('.expense-amount').textContent = money(expense.amount);
      row.querySelector('.edit-expense').href = 'despesas.html?id=' + encodeURIComponent(expense.id);
      row.querySelector('.delete-expense').addEventListener('click', () => deleteExpense(expense));
      rows.append(row);
    }
    syncIcons();
  }

  function deleteExpense(expense) {
    const message = expense.category + ' · ' + money(expense.amount) + ' · ' + formatDate(expense.date);
    confirmDeletion('Excluir despesa?', message, () => {
      const expenses = data.expenses.filter(item => item.id !== expense.id);
      const updated = {...data, expenses, changes: [...data.changes]};
      logExpense(updated, 'Exclusão', expense, expense);
      if (!commitData(data, updated)) return;
      renderRows();
      notice('Despesa excluída. Os indicadores foram atualizados.');
    });
  }

  filters.addEventListener('input', renderRows);
  filters.addEventListener('submit', event => event.preventDefault());
  filters.addEventListener('reset', () => setTimeout(renderRows, 0));
  get('audit').addEventListener('click', () => showAudit(data.changes));
  renderRows();
}

function showAudit(changes) {
  const entries = get('audit-entries');
  const template = get('audit-entry-template');
  entries.replaceChildren();
  get('empty-audit').hidden = changes.length > 0;

  for (const change of changes) {
    const entry = template.content.cloneNode(true);
    const before = entry.querySelector('.audit-before');
    const after = entry.querySelector('.audit-after');
    entry.querySelector('.audit-action').textContent = change.action + ' · ' + change.vehicle;
    entry.querySelector('.audit-date').textContent = new Date(change.at).toLocaleString('pt-BR');
    before.hidden = !change.before;
    after.hidden = !change.after;
    if (change.before) before.querySelector('span').textContent = snapshot(change.before);
    if (change.after) after.querySelector('span').textContent = snapshot(change.after);
    entries.append(entry);
  }

  get('audit-dialog').showModal();
}

window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});

function start() {
  let signedIn;
  let data;
  try {
    signedIn = localStorage.getItem(sessionKey);
    if (page !== 'index' && signedIn) data = readData();
  } catch {
    const error = document.createElement('main');
    error.className = 'content';
    const message = document.createElement('p');
    message.className = 'notice error';
    message.setAttribute('role', 'alert');
    message.textContent = 'Não foi possível carregar os dados locais do AutoCost. Verifique se o navegador permite o armazenamento neste site e tente novamente.';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn action primary';
    retry.textContent = 'Tentar novamente';
    retry.addEventListener('click', () => location.reload());
    error.append(message, retry);
    app.after(error);
    return;
  }

  if (page === 'index') {
    if (signedIn) {
      location.replace('dashboard.html');
      return;
    }
    login();
  } else {
    if (!signedIn) {
      location.replace('index.html');
      return;
    }

    setupMenu();
    const screens = {
      dashboard,
      veiculos: vehicles,
      'cadastro-veiculo': vehicleForm,
      despesas: expenseForm,
      historico: historyView
    };
    screens[page](data);

    const status = params.get('status');
    if (status === 'vehicle' || status === 'expense') {
      const message = status === 'vehicle'
        ? 'Veículo salvo com sucesso.'
        : 'Despesa salva. Os indicadores foram atualizados.';
      notice(message);
      params.delete('status');
      const query = params.toString();
      history.replaceState(null, '', location.pathname + (query ? '?' + query : ''));
    }
  }

  app.hidden = false;
  syncIcons();
}

start();
