const detailList = document.querySelector('#details-list');
const form = document.querySelector('#cut-form');
const errorMessage = document.querySelector('#error-message');
const results = document.querySelector('#results');

const defaultDetails = [
  ['Стойка', 2400, 4],
  ['Поперечина', 1150, 8],
  ['Косынка', 680, 6]
];

function addDetail(name = '', length = '', quantity = 1) {
  const row = document.createElement('div');
  row.className = 'detail-row';
  row.innerHTML = `<input class="detail-name" type="text" placeholder="Например, Стойка" value="${name}">
    <input class="detail-length" type="number" min="1" step="1" placeholder="0" value="${length}" required>
    <input class="detail-quantity" type="number" min="1" step="1" placeholder="0" value="${quantity}" required>
    <button class="remove-detail" type="button" title="Удалить деталь">×</button>`;
  row.querySelector('.remove-detail').addEventListener('click', () => {
    if (detailList.children.length > 1) row.remove();
    else row.querySelectorAll('input').forEach(input => input.value = '');
  });
  detailList.appendChild(row);
}

defaultDetails.forEach(detail => addDetail(...detail));
document.querySelector('#add-detail').addEventListener('click', () => addDetail());
document.querySelector('#reset-form').addEventListener('click', () => {
  detailList.innerHTML = '';
  defaultDetails.forEach(detail => addDetail(...detail));
  document.querySelector('#stock-length').value = 6000;
  document.querySelector('#stock-quantity').value = 10;
  document.querySelector('#kerf').value = 3;
  errorMessage.textContent = '';
  results.classList.remove('has-results');
});

function getDetails() {
  return [...document.querySelectorAll('.detail-row')].map((row, index) => ({
    name: row.querySelector('.detail-name').value.trim() || `Деталь ${index + 1}`,
    length: Number(row.querySelector('.detail-length').value),
    quantity: Number(row.querySelector('.detail-quantity').value)
  })).filter(item => item.length > 0 && item.quantity > 0);
}

// Best-fit decreasing: every piece goes to the bar with the least remaining space.
function optimize(stockLength, stockQuantity, kerf, details) {
  const pieces = [];
  details.forEach(detail => {
    for (let i = 0; i < detail.quantity; i++) pieces.push({ ...detail, id: `${detail.name} ${i + 1}` });
  });
  pieces.sort((a, b) => b.length - a.length);
  const bars = [];
  pieces.forEach(piece => {
    let best = null;
    let bestRemaining = Infinity;
    bars.forEach(bar => {
      const required = piece.length + (bar.items.length ? kerf : 0);
      const remaining = bar.remaining - required;
      if (remaining >= 0 && remaining < bestRemaining) { best = bar; bestRemaining = remaining; }
    });
    if (!best) {
      best = { index: bars.length + 1, items: [], remaining: stockLength };
      bars.push(best);
    }
    const cut = piece.length + (best.items.length ? kerf : 0);
    best.items.push({ ...piece, cut });
    best.remaining -= cut;
  });
  return { pieces, bars, stockQuantity };
}

function render(result, stockLength, kerf) {
  const usedLength = result.pieces.reduce((sum, item) => sum + item.length, 0);
  const cutCount = result.pieces.length;
  const totalKerf = Math.max(0, cutCount - result.bars.length) * kerf;
  const totalAvailable = result.bars.length * stockLength;
  const waste = totalAvailable - usedLength - totalKerf;
  const efficiency = totalAvailable ? ((usedLength / totalAvailable) * 100) : 0;
  const savings = Math.max(0, result.stockQuantity - result.bars.length);
  document.querySelector('#result-meta').textContent = `${cutCount} деталей · ${new Date().toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'})}`;
  document.querySelector('#metrics').innerHTML = `
    <div class="metric primary"><div class="metric-label">Эффективность материала</div><div class="metric-value">${efficiency.toFixed(1)}<small>%</small></div></div>
    <div class="metric"><div class="metric-label">Заготовок использовано</div><div class="metric-value">${result.bars.length}<small> из ${result.stockQuantity} шт</small></div></div>
    <div class="metric"><div class="metric-label">Полезная длина</div><div class="metric-value">${formatNumber(usedLength)}<small> мм</small></div></div>
    <div class="metric"><div class="metric-label">Остаток и пропил</div><div class="metric-value">${formatNumber(waste)}<small> мм</small></div></div>`;
  document.querySelector('#bars').innerHTML = result.bars.map(bar => {
    const segments = bar.items.map(item => `<div class="bar-segment" style="width:${(item.length / stockLength) * 100}%" title="${item.name}: ${item.length} мм">${item.length >= stockLength * .13 ? item.name : ''}</div>`).join('');
    const wastePercent = (bar.remaining / stockLength) * 100;
    return `<div class="bar-row"><div class="bar-label">Заготовка ${String(bar.index).padStart(2, '0')}</div><div class="bar-track">${segments}<div class="waste" style="flex:${Math.max(wastePercent, .2)}"></div></div><div class="bar-tail">остаток ${formatNumber(bar.remaining)} мм</div></div>`;
  }).join('');
  results.classList.add('has-results');
  results.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function formatNumber(number) { return Math.round(number).toLocaleString('ru-RU'); }

form.addEventListener('submit', event => {
  event.preventDefault();
  errorMessage.textContent = '';
  const stockLength = Number(document.querySelector('#stock-length').value);
  const stockQuantity = Number(document.querySelector('#stock-quantity').value);
  const kerf = Number(document.querySelector('#kerf').value);
  const details = getDetails();
  if (!stockLength || stockLength <= 0 || !stockQuantity || stockQuantity <= 0 || kerf < 0 || !details.length) {
    errorMessage.textContent = 'Проверьте длину, количество и добавьте хотя бы одну деталь.';
    return;
  }
  if (details.some(item => item.length > stockLength)) {
    errorMessage.textContent = 'Одна из деталей длиннее заготовки — изменить раскрой невозможно.';
    return;
  }
  const result = optimize(stockLength, stockQuantity, kerf, details);
  if (result.bars.length > stockQuantity) errorMessage.textContent = `Нужно заготовок: ${result.bars.length}. В наличии только ${stockQuantity}. Показан расчёт с превышением.`;
  render(result, stockLength, kerf);
});
