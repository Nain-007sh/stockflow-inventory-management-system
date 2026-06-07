/**
 * StockFlow — Inventory Management System
 * ==========================================
 * Architecture: Single-file vanilla JS module pattern
 * Sections:
 *  1. Constants & Config
 *  2. State
 *  3. LocalStorage Helpers
 *  4. Utility Functions
 *  5. Validation Engine
 *  6. Stats & Dashboard
 *  7. Render Engine (Table & Rows)
 *  8. Search / Filter / Sort
 *  9. Form: Add Product
 * 10. Edit Product (Modal)
 * 11. Delete Product (Modal)
 * 12. CSV Export
 * 13. Dark Mode
 * 14. Navbar Alerts
 * 15. Toast Notification
 * 16. UI Helpers
 * 17. Event Listeners
 * 18. Bootstrap Modal Instances
 * 19. Init
 */
 
'use strict';
 
/* ═══════════════════════════════════════════════
   1. CONSTANTS & CONFIG
═══════════════════════════════════════════════ */
const LS_KEY        = 'stockflow_products';
const LS_DARK_KEY   = 'stockflow_dark_mode';
const CATEGORIES    = ['Electronics', 'Clothing', 'Grocery', 'Accessories', 'Other'];
 
// Category icons mapping for display
const CATEGORY_ICONS = {
  Electronics:  'bi-cpu-fill',
  Clothing:     'bi-bag-fill',
  Grocery:      'bi-basket-fill',
  Accessories:  'bi-watch',
  Other:        'bi-grid-fill',
};
 
/* ═══════════════════════════════════════════════
   2. STATE
═══════════════════════════════════════════════ */
let state = {
  products:    [],       // Array of product objects
  nextId:      1,        // Auto-increment ID tracker
  searchQuery: '',       // Current search string
  filterCat:   '',       // Category filter
  filterStatus:'',       // Status filter
  sortKey:     'id-asc', // Sort option
  pendingDeleteId: null, // ID of product queued for deletion
};
 
/* ═══════════════════════════════════════════════
   3. LOCALSTORAGE HELPERS
═══════════════════════════════════════════════ */
 
/**
 * Persist products and nextId to localStorage
 */
function saveToStorage() {
  const payload = {
    products: state.products,
    nextId:   state.nextId,
  };
  localStorage.setItem(LS_KEY, JSON.stringify(payload));
}
 
/**
 * Load products and nextId from localStorage
 */
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.products)) {
      state.products = data.products;
      state.nextId   = data.nextId || (state.products.length + 1);
    }
  } catch (e) {
    console.warn('StockFlow: Failed to parse localStorage data.', e);
    state.products = [];
    state.nextId   = 1;
  }
}
 
/* ═══════════════════════════════════════════════
   4. UTILITY FUNCTIONS
═══════════════════════════════════════════════ */
 
/**
 * Determine stock status from quantity
 * @param {number} qty
 * @returns {'In Stock'|'Low Stock'|'Out of Stock'}
 */
function getStatus(qty) {
  if (qty > 10)  return 'In Stock';
  if (qty >= 1)  return 'Low Stock';
  return 'Out of Stock';
}
 
/**
 * Format a number as currency string
 * @param {number} value
 * @returns {string}
 */
function formatPrice(value) {
  return new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
 
/**
 * Escape HTML to prevent XSS when rendering user-supplied text
 * @param {string} str
 * @returns {string}
 */
function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}
 
/**
 * Get today's formatted date string
 * @returns {string}
 */
function getFormattedDate() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    year:    'numeric',
    month:   'short',
    day:     'numeric',
  });
}
 
/**
 * Animate a stat card value element
 * @param {HTMLElement} el
 */
function pulseElement(el) {
  el.classList.remove('stat-pulse');
  // Force reflow to restart animation
  void el.offsetWidth;
  el.classList.add('stat-pulse');
}
 
/* ═══════════════════════════════════════════════
   5. VALIDATION ENGINE
═══════════════════════════════════════════════ */
 
/**
 * Generic validator — validates one field and shows/hides error
 * @param {string} inputId
 * @param {string} errorId
 * @param {string} value
 * @param {(v:string)=>string|null} ruleFn  — returns error string or null
 * @returns {boolean} valid
 */
function validateField(inputId, errorId, value, ruleFn) {
  const input = document.getElementById(inputId);
  const errEl = document.getElementById(errorId);
  const msg   = ruleFn(value);
 
  if (msg) {
    input.classList.add('is-invalid');
    errEl.textContent = msg;
    errEl.classList.add('visible');
    return false;
  } else {
    input.classList.remove('is-invalid');
    errEl.textContent = '';
    errEl.classList.remove('visible');
    return true;
  }
}
 
/**
 * Clear all validation feedback in a form
 * @param {string[]} inputIds
 * @param {string[]} errorIds
 */
function clearValidation(inputIds, errorIds) {
  inputIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('is-invalid');
  });
  errorIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = ''; el.classList.remove('visible'); }
  });
}
 
/**
 * Validate the Add Product form
 * @returns {{ valid: boolean, data?: object }}
 */
function validateAddForm() {
  const name  = document.getElementById('productName').value.trim();
  const cat   = document.getElementById('productCategory').value;
  const price = document.getElementById('productPrice').value.trim();
  const qty   = document.getElementById('productQuantity').value.trim();
 
  let valid = true;
 
  valid = validateField('productName', 'nameError', name, v => {
    if (!v) return '⚠ Product name is required.';
    if (v.length < 2) return '⚠ Name must be at least 2 characters.';
    return null;
  }) && valid;
 
  valid = validateField('productCategory', 'categoryError', cat, v => {
    if (!v) return '⚠ Please select a category.';
    return null;
  }) && valid;
 
  valid = validateField('productPrice', 'priceError', price, v => {
    if (!v) return '⚠ Price is required.';
    const n = parseFloat(v);
    if (isNaN(n) || n <= 0) return '⚠ Price must be a positive number.';
    return null;
  }) && valid;
 
  valid = validateField('productQuantity', 'quantityError', qty, v => {
    if (v === '') return '⚠ Quantity is required.';
    const n = parseInt(v, 10);
    if (isNaN(n) || n < 0) return '⚠ Quantity must be 0 or greater.';
    if (!Number.isInteger(parseFloat(v))) return '⚠ Quantity must be a whole number.';
    return null;
  }) && valid;
 
  if (!valid) return { valid: false };
 
  return {
    valid: true,
    data: {
      name:     name,
      category: cat,
      price:    parseFloat(parseFloat(price).toFixed(2)),
      quantity: parseInt(qty, 10),
    },
  };
}
 
/**
 * Validate the Edit Product form
 * @returns {{ valid: boolean, data?: object }}
 */
function validateEditForm() {
  const name  = document.getElementById('editName').value.trim();
  const cat   = document.getElementById('editCategory').value;
  const price = document.getElementById('editPrice').value.trim();
  const qty   = document.getElementById('editQuantity').value.trim();
 
  let valid = true;
 
  valid = validateField('editName', 'editNameError', name, v => {
    if (!v) return '⚠ Product name is required.';
    if (v.length < 2) return '⚠ Name must be at least 2 characters.';
    return null;
  }) && valid;
 
  valid = validateField('editCategory', 'editCategoryError', cat, v => {
    if (!v) return '⚠ Please select a category.';
    return null;
  }) && valid;
 
  valid = validateField('editPrice', 'editPriceError', price, v => {
    if (!v) return '⚠ Price is required.';
    const n = parseFloat(v);
    if (isNaN(n) || n <= 0) return '⚠ Price must be a positive number.';
    return null;
  }) && valid;
 
  valid = validateField('editQuantity', 'editQuantityError', qty, v => {
    if (v === '') return '⚠ Quantity is required.';
    const n = parseInt(v, 10);
    if (isNaN(n) || n < 0) return '⚠ Quantity must be 0 or greater.';
    if (!Number.isInteger(parseFloat(v))) return '⚠ Quantity must be a whole number.';
    return null;
  }) && valid;
 
  if (!valid) return { valid: false };
 
  return {
    valid: true,
    data: {
      name:     name,
      category: cat,
      price:    parseFloat(parseFloat(price).toFixed(2)),
      quantity: parseInt(qty, 10),
    },
  };
}
 
/* ═══════════════════════════════════════════════
   6. STATS & DASHBOARD
═══════════════════════════════════════════════ */
 
/**
 * Recalculate and update all four stat cards
 */
function updateStats() {
  const products = state.products;
 
  const total      = products.length;
  const inStock    = products.filter(p => p.quantity > 10).length;
  const lowStock   = products.filter(p => p.quantity >= 1 && p.quantity <= 10).length;
  const outOfStock = products.filter(p => p.quantity === 0).length;
 
  // Update DOM
  setStatValue('statTotal',      total);
  setStatValue('statInStock',    inStock);
  setStatValue('statLowStock',   lowStock);
  setStatValue('statOutOfStock', outOfStock);
 
  // Update navbar low-stock badge
  updateNavBadge(lowStock + outOfStock);
}
 
/**
 * Set a stat card value and animate it
 * @param {string} id
 * @param {number} value
 */
function setStatValue(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  const prev = parseInt(el.textContent, 10) || 0;
  el.textContent = value;
  if (prev !== value) pulseElement(el);
}
 
/**
 * Update the navbar alert badge for low/out-of-stock
 * @param {number} count
 */
function updateNavBadge(count) {
  const badge = document.getElementById('navLowStockBadge');
  if (!badge) return;
  if (count > 0) {
    badge.textContent = count > 99 ? '99+' : count;
    badge.style.display = 'flex';
  } else {
    badge.style.display = 'none';
  }
}
 
/* ═══════════════════════════════════════════════
   7. RENDER ENGINE
═══════════════════════════════════════════════ */
 
/**
 * Full render: apply filters/sort, draw rows, update count
 */
function renderTable() {
  const filtered = getFilteredSorted();
  const tbody    = document.getElementById('productTableBody');
  const empty    = document.getElementById('emptyState');
  const footer   = document.getElementById('tableFooter');
  const countBadge = document.getElementById('inventoryCountBadge');
 
  tbody.innerHTML = '';
 
  if (filtered.length === 0) {
    empty.style.display = 'flex';
    footer.style.display = 'none';
 
    // Tailor empty state message
    const desc = document.getElementById('emptyStateDesc');
    if (state.searchQuery || state.filterCat || state.filterStatus) {
      desc.textContent = 'No products match your current search or filters. Try adjusting them.';
    } else {
      desc.textContent = 'Your inventory is empty. Add your first product using the form above.';
    }
  } else {
    empty.style.display = 'none';
    footer.style.display = 'block';
    filtered.forEach(product => {
      tbody.appendChild(createRow(product));
    });
  }
 
  // Update footer info
  const info = document.getElementById('tableInfo');
  info.textContent = `Showing ${filtered.length} of ${state.products.length} product${state.products.length !== 1 ? 's' : ''}`;
 
  // Update inventory count badge
  countBadge.textContent = `${state.products.length} item${state.products.length !== 1 ? 's' : ''}`;
}
 
/**
 * Create a <tr> DOM element for a product
 * @param {object} product
 * @returns {HTMLTableRowElement}
 */
function createRow(product) {
  const status   = getStatus(product.quantity);
  const badgeCls = getStatusBadgeClass(status);
  const qtyCls   = getQtyCellClass(status);
  const catIcon  = CATEGORY_ICONS[product.category] || 'bi-grid-fill';
 
  const tr = document.createElement('tr');
  tr.dataset.id = product.id;
 
  tr.innerHTML = `
    <td>
      <span class="product-id-chip">#${String(product.id).padStart(3, '0')}</span>
    </td>
    <td>
      <span class="product-name-cell" title="${escHtml(product.name)}">${escHtml(product.name)}</span>
    </td>
    <td>
      <span class="category-pill">
        <i class="bi ${catIcon}" aria-hidden="true"></i>
        ${escHtml(product.category)}
      </span>
    </td>
    <td>
      <span class="price-cell">PKR ${formatPrice(product.price)}</span>
    </td>
    <td>
      <span class="qty-cell ${qtyCls}" aria-label="${product.quantity} units">${product.quantity}</span>
    </td>
    <td>
      <span class="badge-status ${badgeCls}" aria-label="Status: ${status}">${status}</span>
    </td>
    <td>
      <div class="actions-wrap">
        <button class="action-btn action-btn--edit"
                aria-label="Edit ${escHtml(product.name)}"
                title="Edit product"
                onclick="openEditModal(${product.id})">
          <i class="bi bi-pencil-fill" aria-hidden="true"></i>
        </button>
        <button class="action-btn action-btn--delete"
                aria-label="Delete ${escHtml(product.name)}"
                title="Delete product"
                onclick="openDeleteModal(${product.id})">
          <i class="bi bi-trash3-fill" aria-hidden="true"></i>
        </button>
      </div>
    </td>
  `;
 
  return tr;
}
 
/**
 * Map status string to CSS badge class
 * @param {string} status
 * @returns {string}
 */
function getStatusBadgeClass(status) {
  const map = {
    'In Stock':     'badge-status--instock',
    'Low Stock':    'badge-status--lowstock',
    'Out of Stock': 'badge-status--outofstock',
  };
  return map[status] || '';
}
 
/**
 * Map status to quantity cell CSS class
 * @param {string} status
 * @returns {string}
 */
function getQtyCellClass(status) {
  const map = {
    'In Stock':     'qty-ok',
    'Low Stock':    'qty-low',
    'Out of Stock': 'qty-out',
  };
  return map[status] || '';
}
 
/* ═══════════════════════════════════════════════
   8. SEARCH / FILTER / SORT
═══════════════════════════════════════════════ */
 
/**
 * Returns filtered and sorted copy of products for display
 * @returns {object[]}
 */
function getFilteredSorted() {
  let list = [...state.products];
 
  // — Search (name + category)
  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    list = list.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  }
 
  // — Category filter
  if (state.filterCat) {
    list = list.filter(p => p.category === state.filterCat);
  }
 
  // — Status filter
  if (state.filterStatus) {
    list = list.filter(p => getStatus(p.quantity) === state.filterStatus);
  }
 
  // — Sort
  const [key, dir] = state.sortKey.split('-');
  list.sort((a, b) => {
    let va, vb;
    if (key === 'id')    { va = a.id;       vb = b.id; }
    if (key === 'name')  { va = a.name.toLowerCase(); vb = b.name.toLowerCase(); }
    if (key === 'price') { va = a.price;    vb = b.price; }
    if (key === 'qty')   { va = a.quantity; vb = b.quantity; }
 
    if (va < vb) return dir === 'asc' ? -1 : 1;
    if (va > vb) return dir === 'asc' ? 1 : -1;
    return 0;
  });
 
  return list;
}
 
/* ═══════════════════════════════════════════════
   9. FORM: ADD PRODUCT
═══════════════════════════════════════════════ */
 
/**
 * Handle the Add Product form submission
 * @param {Event} e
 */
function handleAddProduct(e) {
  e.preventDefault();
  const result = validateAddForm();
  if (!result.valid) return;
 
  const product = {
    id:       state.nextId++,
    ...result.data,
    createdAt: new Date().toISOString(),
  };
 
  state.products.unshift(product); // Newest first in storage
  saveToStorage();
  updateStats();
  renderTable();
  resetAddForm();
  showToast(`✓ "${product.name}" added successfully!`, 'success');
 
  // Smooth scroll to table
  document.getElementById('inventorySection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
 
/**
 * Reset the Add Product form and clear validation
 */
function resetAddForm() {
  document.getElementById('productForm').reset();
  clearValidation(
    ['productName', 'productCategory', 'productPrice', 'productQuantity'],
    ['nameError', 'categoryError', 'priceError', 'quantityError']
  );
}
 
/* ═══════════════════════════════════════════════
   10. EDIT PRODUCT (MODAL)
═══════════════════════════════════════════════ */
 
/**
 * Open the Edit modal and populate it with product data
 * Called from inline onclick in table rows
 * @param {number} id
 */
function openEditModal(id) {
  const product = state.products.find(p => p.id === id);
  if (!product) return;
 
  document.getElementById('editProductId').value  = product.id;
  document.getElementById('editName').value        = product.name;
  document.getElementById('editCategory').value    = product.category;
  document.getElementById('editPrice').value       = product.price;
  document.getElementById('editQuantity').value    = product.quantity;
 
  clearValidation(
    ['editName', 'editCategory', 'editPrice', 'editQuantity'],
    ['editNameError', 'editCategoryError', 'editPriceError', 'editQuantityError']
  );
 
  modalInstances.edit.show();
}
 
/**
 * Handle saving edits from the Edit Modal
 */
function handleSaveEdit() {
  const result = validateEditForm();
  if (!result.valid) return;
 
  const id  = parseInt(document.getElementById('editProductId').value, 10);
  const idx = state.products.findIndex(p => p.id === id);
  if (idx === -1) return;
 
  state.products[idx] = {
    ...state.products[idx],
    ...result.data,
    updatedAt: new Date().toISOString(),
  };
 
  saveToStorage();
  updateStats();
  renderTable();
  modalInstances.edit.hide();
  showToast(`✓ "${result.data.name}" updated successfully!`, 'success');
}
 
/* ═══════════════════════════════════════════════
   11. DELETE PRODUCT (MODAL)
═══════════════════════════════════════════════ */
 
/**
 * Open the Delete confirmation modal
 * Called from inline onclick in table rows
 * @param {number} id
 */
function openDeleteModal(id) {
  const product = state.products.find(p => p.id === id);
  if (!product) return;
 
  state.pendingDeleteId = id;
  document.getElementById('deleteProductName').textContent = `"${product.name}"`;
  modalInstances.deleteConfirm.show();
}
 
/**
 * Perform the actual deletion after user confirms
 */
function handleConfirmDelete() {
  const id  = state.pendingDeleteId;
  if (!id) return;
 
  const product = state.products.find(p => p.id === id);
  const name    = product ? product.name : 'Product';
 
  state.products = state.products.filter(p => p.id !== id);
  state.pendingDeleteId = null;
 
  saveToStorage();
  updateStats();
  renderTable();
  modalInstances.deleteConfirm.hide();
  showToast(`🗑 "${name}" deleted.`, 'danger');
}
 
/* ═══════════════════════════════════════════════
   12. CSV EXPORT
═══════════════════════════════════════════════ */
 
/**
 * Export all products (unfiltered) to a CSV file download
 */
function exportToCSV() {
  if (state.products.length === 0) {
    showToast('⚠ No products to export.', 'warning');
    return;
  }
 
  const headers = ['ID', 'Product Name', 'Category', 'Price (PKR)', 'Quantity', 'Status', 'Created At'];
  const rows    = state.products.map(p => [
    `#${String(p.id).padStart(3, '0')}`,
    `"${p.name.replace(/"/g, '""')}"`,
    p.category,
    p.price.toFixed(2),
    p.quantity,
    getStatus(p.quantity),
    p.createdAt ? new Date(p.createdAt).toLocaleString() : '',
  ]);
 
  const csv  = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const link = document.createElement('a');
 
  link.href     = url;
  link.download = `stockflow-inventory-${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
 
  showToast(`✓ Exported ${state.products.length} products to CSV.`, 'success');
}
 
/* ═══════════════════════════════════════════════
   13. DARK MODE
═══════════════════════════════════════════════ */
 
/**
 * Apply or remove dark mode
 * @param {boolean} enable
 */
function applyDarkMode(enable) {
  document.body.classList.toggle('dark-mode', enable);
  const icon = document.getElementById('themeIcon');
  if (icon) {
    icon.className = enable ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
  }
  localStorage.setItem(LS_DARK_KEY, enable ? '1' : '0');
}
 
/**
 * Toggle dark mode
 */
function toggleDarkMode() {
  const isDark = document.body.classList.contains('dark-mode');
  applyDarkMode(!isDark);
}
 
/* ═══════════════════════════════════════════════
   14. TOAST NOTIFICATION
═══════════════════════════════════════════════ */
 
/**
 * Show a toast message
 * @param {string} message
 * @param {'success'|'danger'|'warning'|''} type
 */
function showToast(message, type = '') {
  const toastEl = document.getElementById('appToast');
  const msgEl   = document.getElementById('toastMessage');
 
  if (!toastEl || !msgEl) return;
 
  // Reset classes
  toastEl.className = 'toast align-items-center border-0';
  if (type) toastEl.classList.add(`toast--${type}`);
 
  msgEl.textContent = message;
  modalInstances.toast.show();
}
 
/* ═══════════════════════════════════════════════
   15. UI HELPERS
═══════════════════════════════════════════════ */
 
/**
 * Set the header date display
 */
function setHeaderDate() {
  const el = document.getElementById('headerDate');
  if (el) el.textContent = getFormattedDate();
}
 
/**
 * Set the footer year
 */
function setFooterYear() {
  const el = document.getElementById('footerYear');
  if (el) el.textContent = new Date().getFullYear();
}
 
/**
 * Handle the search input (debounced)
 */
let searchDebounceTimer = null;
function handleSearch(value) {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    state.searchQuery = value.trim();
    // Show/hide clear button
    const clearBtn = document.getElementById('clearSearchBtn');
    if (clearBtn) clearBtn.style.display = value ? 'flex' : 'none';
    renderTable();
  }, 200);
}
 
/* ═══════════════════════════════════════════════
   16. EVENT LISTENERS
═══════════════════════════════════════════════ */
 
function attachEventListeners() {
 
  // — Add Product Form submit
  const form = document.getElementById('productForm');
  if (form) form.addEventListener('submit', handleAddProduct);
 
  // — Clear form button
  const clearFormBtn = document.getElementById('clearFormBtn');
  if (clearFormBtn) clearFormBtn.addEventListener('click', resetAddForm);
 
  // — Save Edit button (in modal)
  const saveEditBtn = document.getElementById('saveEditBtn');
  if (saveEditBtn) saveEditBtn.addEventListener('click', handleSaveEdit);
 
  // — Confirm Delete button
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
  if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', handleConfirmDelete);
 
  // — CSV Export button
  const exportBtn = document.getElementById('exportCsvBtn');
  if (exportBtn) exportBtn.addEventListener('click', exportToCSV);
 
  // — Dark Mode toggle
  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) themeBtn.addEventListener('click', toggleDarkMode);
 
  // — Search input
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', e => handleSearch(e.target.value));
  }
 
  // — Clear search button
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      const si = document.getElementById('searchInput');
      if (si) si.value = '';
      clearSearchBtn.style.display = 'none';
      state.searchQuery = '';
      renderTable();
    });
  }
 
  // — Category filter
  const catFilter = document.getElementById('categoryFilter');
  if (catFilter) {
    catFilter.addEventListener('change', e => {
      state.filterCat = e.target.value;
      renderTable();
    });
  }
 
  // — Status filter
  const statusFilter = document.getElementById('statusFilter');
  if (statusFilter) {
    statusFilter.addEventListener('change', e => {
      state.filterStatus = e.target.value;
      renderTable();
    });
  }
 
  // — Sort select
  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', e => {
      state.sortKey = e.target.value;
      renderTable();
    });
  }
 
  // — Live validation on blur (Add form)
  attachLiveValidation('productName',     'nameError',     v => !v.trim() ? '⚠ Product name is required.' : v.trim().length < 2 ? '⚠ Name must be at least 2 characters.' : null);
  attachLiveValidation('productCategory', 'categoryError', v => !v ? '⚠ Please select a category.' : null, 'change');
  attachLiveValidation('productPrice',    'priceError',    v => { const n = parseFloat(v); return !v ? '⚠ Price is required.' : (isNaN(n) || n <= 0) ? '⚠ Price must be a positive number.' : null; });
  attachLiveValidation('productQuantity', 'quantityError', v => { if (v === '') return '⚠ Quantity is required.'; const n = parseInt(v,10); return (isNaN(n)||n<0) ? '⚠ Quantity must be 0 or greater.' : null; });
 
  // — Live validation on blur (Edit form)
  attachLiveValidation('editName',     'editNameError',     v => !v.trim() ? '⚠ Product name is required.' : null);
  attachLiveValidation('editPrice',    'editPriceError',    v => { const n = parseFloat(v); return !v ? '⚠ Price is required.' : (isNaN(n)||n<=0) ? '⚠ Price must be positive.' : null; });
  attachLiveValidation('editQuantity', 'editQuantityError', v => { if (v==='') return '⚠ Quantity is required.'; const n=parseInt(v,10); return (isNaN(n)||n<0) ? '⚠ Quantity must be 0 or greater.' : null; });
 
  // — Keyboard: Enter in edit modal triggers save
  const editForm = document.getElementById('editForm');
  if (editForm) {
    editForm.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); handleSaveEdit(); }
    });
  }
}
 
/**
 * Attach blur-based live validation to a field
 * @param {string} inputId
 * @param {string} errorId
 * @param {Function} ruleFn
 * @param {string} eventType
 */
function attachLiveValidation(inputId, errorId, ruleFn, eventType = 'blur') {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.addEventListener(eventType, () => {
    validateField(inputId, errorId, el.value, ruleFn);
  });
  // Also clear error on input
  if (eventType !== 'change') {
    el.addEventListener('input', () => {
      el.classList.remove('is-invalid');
      const errEl = document.getElementById(errorId);
      if (errEl) { errEl.textContent = ''; errEl.classList.remove('visible'); }
    });
  }
}
 
/* ═══════════════════════════════════════════════
   17. BOOTSTRAP MODAL INSTANCES
═══════════════════════════════════════════════ */
 
const modalInstances = {};
 
function initModalInstances() {
  modalInstances.edit          = new bootstrap.Modal(document.getElementById('editModal'));
  modalInstances.deleteConfirm = new bootstrap.Modal(document.getElementById('deleteModal'));
  modalInstances.toast         = new bootstrap.Toast(document.getElementById('appToast'), {
    delay: 3500,
    autohide: true,
  });
 
  // Clear pending delete ID when delete modal is dismissed
  document.getElementById('deleteModal').addEventListener('hidden.bs.modal', () => {
    state.pendingDeleteId = null;
  });
}
 
/* ═══════════════════════════════════════════════
   18. EXPOSE GLOBAL FUNCTIONS (for inline onclick)
═══════════════════════════════════════════════ */
// These must be on window so inline onclick attributes can reach them
window.openEditModal   = openEditModal;
window.openDeleteModal = openDeleteModal;
 
/* ═══════════════════════════════════════════════
   19. INIT
═══════════════════════════════════════════════ */
 
/**
 * Application entry point
 */
function init() {
  // Load persisted data
  loadFromStorage();
 
  // Apply saved dark mode preference
  const savedDark = localStorage.getItem(LS_DARK_KEY);
  if (savedDark === '1') applyDarkMode(true);
 
  // Init Bootstrap modals
  initModalInstances();
 
  // Setup event listeners
  attachEventListeners();
 
  // Render initial table
  renderTable();
 
  // Update stats
  updateStats();
 
  // UI helpers
  setHeaderDate();
  setFooterYear();
 
  console.log('%c StockFlow Initialized ✓', 'color:#4f46e5;font-weight:bold;font-size:14px;');
  console.log(`%c ${state.products.length} products loaded from LocalStorage.`, 'color:#10b981;font-size:12px;');
}
 
// Start the application when DOM is ready
document.addEventListener('DOMContentLoaded', init);