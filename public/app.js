const form = document.getElementById('reportForm');
const itemsDiv = document.getElementById('items');
const searchInput = document.getElementById('search');
const filterType = document.getElementById('filterType');

async function fetchItems(){
  const q = encodeURIComponent(searchInput.value || '');
  const type = filterType.value ? `&type=${filterType.value}` : '';
  const res = await fetch(`/api/items?q=${q}${type}`);
  const rows = await res.json();
  renderItems(rows);
}

function renderItems(rows){
  if (!rows.length) { itemsDiv.innerHTML = '<p>No items found</p>'; return; }
  itemsDiv.innerHTML = rows.map(r => `
    <div class="item-card">
      <h3>${escapeHtml(r.name)} <small>(${r.type})</small></h3>
      <p>${escapeHtml(r.description || '')}</p>
      <p><b>Location:</b> ${escapeHtml(r.location || '')}</p>
      <p><b>Reported:</b> ${new Date(r.created_at).toLocaleString()}</p>
      ${r.photo ? `<img src="${r.photo}" class="thumb" />` : ''}
      <p><a href="#" onclick="showQR('${r.id}');return false;">Get QR / share</a></p>
    </div>
  `).join('');
}

function escapeHtml(text){
  if (!text) return '';
  return text.replace(/[&<>\"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const res = await fetch('/api/items', { method: 'POST', body: fd });
  if (!res.ok) return alert('Failed to submit');
  form.reset();
  fetchItems();
});

searchInput.addEventListener('input', debounce(fetchItems, 300));
filterType.addEventListener('change', fetchItems);

async function showQR(id){
  const res = await fetch(`/api/items/${id}/qr`);
  const data = await res.json();
  const w = window.open('', '_blank');
  w.document.write(`<img src="${data.dataUrl}" /><p><a href="${data.url}">${data.url}</a></p>`);
}

function debounce(fn, ms){
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(()=>fn(...a), ms); };
}

// initial load
fetchItems();