'use strict';

const categories = [
  ['Combustível','fuel','#b7ff00'], ['Manutenção','wrench','#9bd600'],
  ['Pneus','circle-dot','#79ab13'], ['Seguro','shield','#638635'],
  ['IPVA','landmark','#617c4c'], ['Depreciação','trending-down','#d4ff4d'],
  ['Estacionamento','square-parking','#526b38'], ['Multas','receipt-text','#3f502d'],
  ['Financiamento','credit-card','#87a95e']
];
const periods = { mensal:'Mensal', anual:'Anual', vida:'Por vida útil', avulsa:'Avulsa' };
const storeKey = 'autocost.data.v1';
const sessionKey = 'autocost.session';
const currency = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'});
const numeric = new Intl.NumberFormat('pt-BR');
const money = value => currency.format(value);
const dateISO = (date = new Date()) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0,10);
};
const formatDate = value => value.split('-').reverse().join('/');
const uid = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);

function readData() {
  const saved = localStorage.getItem(storeKey);
  if (saved !== null) {
    const data = JSON.parse(saved);
    if (!Array.isArray(data?.vehicles) || !Array.isArray(data.expenses) || !Array.isArray(data.changes)) {
      throw new Error('Formato de dados do AutoCost inválido.');
    }
    return data;
  }
  const vehicle = {id:'civic-demo', brand:'Honda', model:'Civic', year:2022, version:'Touring', plate:'ABC1D23', chassis:'9ZZDEMX22N0000001', fuel:'Gasolina', odometer:42000, km:1000, value:142900, demo:true};
  const values = [500,1800,3200,2400,1440,4800,100,40,150];
  const recurrence = ['mensal','anual','vida','anual','anual','anual','mensal','mensal','mensal'];
  const expenses = categories.map(([category], i) => ({
    id:'demo-' + i, vehicle:vehicle.id, category, amount:values[i], periodicity:recurrence[i],
    date:dateISO().slice(0,7)+'-01', description:'Despesa de demonstração', lifeKm:i === 2 ? 40000 : 0
  }));
  const initial = {vehicles:[vehicle], expenses, changes:[]};
  saveData(initial);
  return initial;
}

function saveData(data) {
  localStorage.setItem(storeKey, JSON.stringify(data));
}

function calculate(vehicle, expenses, reference = dateISO().slice(0,7)) {
  const byCategory = Object.fromEntries(categories.map(([name]) => [name, 0]));
  const year = reference.slice(0,4);
  let annual = 0;
  for (const expense of expenses) {
    if (expense.vehicle !== vehicle.id) continue;
    const month = expense.date.slice(0,7);
    if (month > reference) continue;
    if (expense.periodicity === 'avulsa') {
      if (month === reference) byCategory[expense.category] += expense.amount;
      if (month.slice(0,4) === year) annual += expense.amount;
      continue;
    }
    let monthly = expense.amount;
    if (expense.periodicity === 'anual') monthly /= 12;
    if (expense.periodicity === 'vida') monthly = expense.lifeKm > 0 ? expense.amount * vehicle.km / expense.lifeKm : 0;
    byCategory[expense.category] += monthly;
    const monthsInYear = month.slice(0,4) === year ? 13 - Number(month.slice(5,7)) : 12;
    annual += monthly * monthsInYear;
  }
  const monthly = Object.values(byCategory).reduce((total, amount) => total + amount,0);
  return {monthly, annual, perKm:vehicle.km > 0 ? monthly / vehicle.km : 0, byCategory};
}

function logExpense(data, action, expense, before = null) {
  const vehicle = data.vehicles.find(item => item.id === expense.vehicle);
  data.changes.unshift({action, at:new Date().toISOString(), vehicle:vehicle ? vehicle.brand + ' ' + vehicle.model : 'Veículo removido', before, after:action === 'Exclusão' ? null : expense});
}
