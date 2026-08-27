// ============================================
// AURUM — Admin Dashboard Module
// ============================================

(function() {
  'use strict';
  
  if (!window.location.pathname.includes('admin.html')) return;
  
  let allOrders = [];
  let allMenuItems = [];
  let deleteTargetId = null;
  
  // ---- VIEW NAVIGATION ----
  
  function switchView(viewName) {
    // Hide all views
    document.querySelectorAll('.admin-view').forEach(v => v.classList.add('d-none'));
    
    // Show target view
    const target = document.getElementById(`${viewName}View`);
    if (target) target.classList.remove('d-none');
    
    // Update sidebar active state
    document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
      link.classList.remove('active');
      if (link.dataset.view === viewName) link.classList.add('active');
    });
    
    // Update page title
    const titles = {
      dashboard: 'Dashboard',
      orders: 'Orders',
      menu: 'Menu Management',
      customers: 'Customers',
      settings: 'Settings'
    };
    const pageTitle = document.getElementById('adminPageTitle');
    if (pageTitle) pageTitle.textContent = titles[viewName] || viewName;
    
    // Load view data
    switch (viewName) {
      case 'dashboard': loadDashboardStats(); loadRecentOrders(); break;
      case 'orders': loadAllOrders(); break;
      case 'menu': loadAdminMenu(); break;
      case 'customers': loadCustomers(); break;
    }
    
    // Close mobile sidebar
    const sidebar = document.getElementById('adminSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (sidebar) sidebar.classList.remove('show');
    if (overlay) overlay.classList.remove('show');
  }
  
  // ---- DASHBOARD STATS ----
  
  async function loadDashboardStats() {
    if (typeof supabase === 'undefined' || !supabase) {
      animateCounter('statTotalOrders', 24);
      animateCounter('statRevenue', 3420, '$');
      animateCounter('statPending', 5);
      animateCounter('statMenuItems', 12);
      return;
    }
    
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Total orders today
      const { data: todayOrders, error: ordersErr } = await supabase
        .from('orders')
        .select('*')
        .gte('created_at', today.toISOString());
      
      if (!ordersErr && todayOrders) {
        animateCounter('statTotalOrders', todayOrders.length);
        
        const revenue = todayOrders.reduce((sum, o) => sum + parseFloat(o.total || 0), 0);
        animateCounter('statRevenue', revenue, '$');
        
        const pending = todayOrders.filter(o => o.status === 'Pending').length;
        animateCounter('statPending', pending);
        
        // Update pending badge in sidebar
        const badge = document.getElementById('pendingOrdersBadge');
        if (badge) {
          badge.textContent = pending;
          badge.style.display = pending > 0 ? 'inline-block' : 'none';
        }
      }
      
      // Total menu items
      const { count, error: menuErr } = await supabase
        .from('menu_items')
        .select('*', { count: 'exact', head: true });
      
      if (!menuErr) {
        animateCounter('statMenuItems', count || 0);
      }
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  }
  
  function animateCounter(elementId, target, prefix = '') {
    const el = document.getElementById(elementId);
    if (!el) return;
    
    const duration = 1000;
    const start = 0;
    const startTime = performance.now();
    
    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (target - start) * eased);
      
      if (prefix === '$') {
        el.textContent = `$${current.toLocaleString()}`;
      } else {
        el.textContent = current.toLocaleString();
      }
      
      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }
    
    requestAnimationFrame(update);
  }
  
  // ---- RECENT ORDERS (Dashboard) ----
  
  async function loadRecentOrders() {
    const container = document.getElementById('recentOrdersContainer');
    if (!container) return;
    
    if (typeof supabase === 'undefined' || !supabase) {
      container.innerHTML = '<p style="color:var(--text-secondary)">Connect Supabase to view orders.</p>';
      return;
    }
    
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      
      if (!data || data.length === 0) {
        container.innerHTML = '<p style="color:var(--text-secondary)">No orders yet.</p>';
        return;
      }
      
      container.innerHTML = `
        <div class="table-responsive">
          <table class="table table-aurum mb-0">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${data.map(order => `
                <tr>
                  <td>${typeof shortOrderId === 'function' ? shortOrderId(order.id) : order.id}</td>
                  <td>${order.customer_name || 'N/A'}</td>
                  <td>${typeof formatPrice === 'function' ? formatPrice(order.total) : '$'+order.total}</td>
                  <td>${typeof getStatusBadge === 'function' ? getStatusBadge(order.status) : `<span class="badge">${order.status}</span>`}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      console.error('Failed to load recent orders:', err);
      container.innerHTML = '<p style="color:var(--danger)">Failed to load orders.</p>';
    }
  }
  
  // ---- ALL ORDERS ----
  
  async function loadAllOrders() {
    const tableBody = document.getElementById('ordersTableBody');
    const cardContainer = document.getElementById('ordersCardContainer');
    const loading = document.getElementById('ordersLoadingState');
    const empty = document.getElementById('ordersEmptyState');
    
    if (loading) loading.style.display = 'block';
    if (empty) empty.classList.add('d-none');
    
    if (typeof supabase === 'undefined' || !supabase) {
      if (loading) loading.style.display = 'none';
      return;
    }
    
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      allOrders = data || [];
      if (loading) loading.style.display = 'none';
      
      renderOrders(allOrders);
    } catch (err) {
      console.error('Failed to load orders:', err);
      if (loading) loading.style.display = 'none';
      if (typeof showToast === 'function') showToast('Failed to load orders.', 'error');
    }
  }
  
  function renderOrders(orders) {
    const tableBody = document.getElementById('ordersTableBody');
    const cardContainer = document.getElementById('ordersCardContainer');
    const empty = document.getElementById('ordersEmptyState');
    
    if (!orders || orders.length === 0) {
      if (tableBody) tableBody.innerHTML = '';
      if (cardContainer) cardContainer.innerHTML = '';
      if (empty) empty.classList.remove('d-none');
      return;
    }
    
    if (empty) empty.classList.add('d-none');
    
    // Desktop table
    if (tableBody) {
      tableBody.innerHTML = orders.map(order => {
        const items = Array.isArray(order.items) ? order.items : [];
        const itemSummary = items.map(i => i.name).join(', ');
        const truncated = itemSummary.length > 40 ? itemSummary.substring(0, 40) + '...' : itemSummary;
        
        return `
          <tr>
            <td><strong>${typeof shortOrderId === 'function' ? shortOrderId(order.id) : order.id}</strong></td>
            <td>${order.customer_name || 'N/A'}</td>
            <td title="${itemSummary}">${truncated}</td>
            <td>${typeof formatPrice === 'function' ? formatPrice(order.total) : '$'+order.total}</td>
            <td>${typeof formatDate === 'function' ? formatDate(order.created_at) : order.created_at}</td>
            <td>${typeof getStatusBadge === 'function' ? getStatusBadge(order.status) : `<span class="badge">${order.status}</span>`}</td>
            <td>
              <div class="d-flex gap-2">
                <select class="form-select form-select-sm order-status-select" 
                        data-order-id="${order.id}" 
                        style="width:auto;min-width:120px">
                  <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
                  <option value="Preparing" ${order.status === 'Preparing' ? 'selected' : ''}>Preparing</option>
                  <option value="Ready" ${order.status === 'Ready' ? 'selected' : ''}>Ready</option>
                </select>
                <button class="btn btn-sm btn-dark-gold view-order-btn" data-order-id="${order.id}" title="View details">
                  <i class="bi bi-eye"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
      
      // Bind status selects
      tableBody.querySelectorAll('.order-status-select').forEach(select => {
        select.addEventListener('change', () => {
          updateOrderStatus(select.dataset.orderId, select.value);
        });
      });
      
      // Bind view buttons
      tableBody.querySelectorAll('.view-order-btn').forEach(btn => {
        btn.addEventListener('click', () => showOrderDetail(btn.dataset.orderId));
      });
    }
    
    // Mobile cards
    if (cardContainer) {
      cardContainer.innerHTML = orders.map(order => {
        const items = Array.isArray(order.items) ? order.items : [];
        return `
          <div class="card-aurum p-3 mb-3">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <strong>${typeof shortOrderId === 'function' ? shortOrderId(order.id) : order.id}</strong>
              ${typeof getStatusBadge === 'function' ? getStatusBadge(order.status) : `<span class="badge">${order.status}</span>`}
            </div>
            <p style="color:var(--text-secondary);font-size:0.85rem">${order.customer_name || 'N/A'}</p>
            <p style="color:var(--text-muted);font-size:0.8rem">${items.map(i => i.name).join(', ')}</p>
            <div class="d-flex justify-content-between align-items-center mt-2">
              <strong style="color:var(--gold-primary)">${typeof formatPrice === 'function' ? formatPrice(order.total) : '$'+order.total}</strong>
              <select class="form-select form-select-sm order-status-select" 
                      data-order-id="${order.id}" style="width:auto">
                <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
                <option value="Preparing" ${order.status === 'Preparing' ? 'selected' : ''}>Preparing</option>
                <option value="Ready" ${order.status === 'Ready' ? 'selected' : ''}>Ready</option>
              </select>
            </div>
          </div>
        `;
      }).join('');
      
      cardContainer.querySelectorAll('.order-status-select').forEach(select => {
        select.addEventListener('change', () => {
          updateOrderStatus(select.dataset.orderId, select.value);
        });
      });
    }
  }
  
  // ---- UPDATE ORDER STATUS ----
  
  async function updateOrderStatus(orderId, newStatus) {
    if (typeof supabase === 'undefined' || !supabase) {
      if (typeof showToast === 'function') showToast('Connect Supabase to update orders.', 'warning');
      return;
    }
    
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', orderId);
      
      if (error) throw error;
      
      if (typeof showToast === 'function') showToast(`Order ${typeof shortOrderId === 'function' ? shortOrderId(orderId) : orderId} updated to ${newStatus}`, 'success');
      
      // Refresh
      loadAllOrders();
      loadDashboardStats();
    } catch (err) {
      console.error('Failed to update order:', err);
      if (typeof showToast === 'function') showToast('Failed to update order status.', 'error');
    }
  }
  
  // ---- ORDER DETAIL ----
  
  function showOrderDetail(orderId) {
    const order = allOrders.find(o => o.id === orderId);
    if (!order) return;
    
    const body = document.getElementById('orderDetailBody');
    if (!body) return;
    
    const items = Array.isArray(order.items) ? order.items : [];
    
    body.innerHTML = `
      <div class="mb-3">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h6 style="color:var(--text-muted);margin:0">Order ${typeof shortOrderId === 'function' ? shortOrderId(order.id) : order.id}</h6>
          ${typeof getStatusBadge === 'function' ? getStatusBadge(order.status) : `<span class="badge">${order.status}</span>`}
        </div>
        <div class="mb-3" style="border-bottom:1px solid rgba(255,255,255,0.05);padding-bottom:1rem">
          <small style="color:var(--text-muted)">Customer</small>
          <p style="margin:0;color:var(--text-primary)">${order.customer_name || 'N/A'}</p>
          <small style="color:var(--text-muted)">${order.customer_email || ''} ${order.customer_phone ? '• ' + order.customer_phone : ''}</small>
        </div>
        <div class="mb-3">
          <small style="color:var(--text-muted)">Items</small>
          ${items.map(item => `
            <div class="d-flex justify-content-between align-items-center py-2" style="border-bottom:1px solid rgba(255,255,255,0.03)">
              <div class="d-flex align-items-center gap-2">
                <img src="${item.image || ''}" alt="${item.name}" style="width:40px;height:40px;border-radius:6px;object-fit:cover"
                     onerror="this.style.display='none'">
                <span>${item.name} <small style="color:var(--text-muted)">×${item.quantity}</small></span>
              </div>
              <span style="color:var(--gold-primary)">${typeof formatPrice === 'function' ? formatPrice(item.price * item.quantity) : '$'+(item.price * item.quantity)}</span>
            </div>
          `).join('')}
        </div>
        <div class="d-flex justify-content-between align-items-center pt-2" style="border-top:2px solid rgba(201,169,110,0.2)">
          <strong>Total</strong>
          <strong style="color:var(--gold-primary);font-size:1.2rem">${typeof formatPrice === 'function' ? formatPrice(order.total) : '$'+order.total}</strong>
        </div>
        ${order.special_instructions ? `
          <div class="mt-3 p-3" style="background:var(--bg-tertiary);border-radius:8px">
            <small style="color:var(--text-muted)">Special Instructions</small>
            <p style="margin:0;color:var(--text-secondary);font-size:0.9rem">${order.special_instructions}</p>
          </div>
        ` : ''}
        <small class="d-block mt-3" style="color:var(--text-muted)">Placed: ${typeof formatDate === 'function' ? formatDate(order.created_at) : order.created_at}</small>
      </div>
    `;
    
    if (typeof bootstrap !== 'undefined') {
      const modalEl = document.getElementById('orderDetailModal');
      if (modalEl) {
        const modal = new bootstrap.Modal(modalEl);
        modal.show();
      }
    }
  }
  
  // ---- ADMIN MENU MANAGEMENT ----
  
  async function loadAdminMenu() {
    const container = document.getElementById('adminMenuContainer');
    const loading = document.getElementById('menuLoadingStateAdmin');
    
    if (loading) loading.style.display = 'block';
    if (container) container.innerHTML = '';
    
    if (typeof supabase === 'undefined' || !supabase) {
      if (loading) loading.style.display = 'none';
      if (container) container.innerHTML = '<div class="col-12"><p style="color:var(--text-secondary)">Connect Supabase to manage menu.</p></div>';
      return;
    }
    
    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('*')
        .order('category', { ascending: true });
      
      if (error) throw error;
      
      allMenuItems = data || [];
      if (loading) loading.style.display = 'none';
      renderAdminMenu(allMenuItems);
    } catch (err) {
      console.error('Failed to load menu:', err);
      if (loading) loading.style.display = 'none';
      if (typeof showToast === 'function') showToast('Failed to load menu items.', 'error');
    }
  }
  
  function renderAdminMenu(items) {
    const container = document.getElementById('adminMenuContainer');
    if (!container) return;
    
    if (!items || items.length === 0) {
      container.innerHTML = `
        <div class="col-12 text-center py-5">
          <i class="bi bi-book" style="font-size:3rem;color:var(--text-muted)"></i>
          <p style="color:var(--text-secondary)" class="mt-2">No menu items yet. Add your first item!</p>
        </div>
      `;
      return;
    }
    
    container.innerHTML = items.map(item => `
      <div class="col-md-6 col-xl-4">
        <div class="card-aurum h-100">
          <div class="card-img-wrapper" style="height:160px">
            <img src="${item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80'}" 
                 alt="${item.name}" class="card-img-top" style="height:100%;object-fit:cover"
                 onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80'">
            <span class="card-category badge-category">${item.category}</span>
            ${!item.available ? '<span class="badge bg-danger position-absolute" style="top:10px;left:10px;font-size:0.7rem">Unavailable</span>' : ''}
          </div>
          <div class="card-body d-flex flex-column">
            <h6 class="card-title mb-1">${item.name}</h6>
            <p class="card-text small mb-2" style="flex:1">${item.description || ''}</p>
            <div class="d-flex justify-content-between align-items-center">
              <span class="card-price">${typeof formatPrice === 'function' ? formatPrice(item.price) : '$'+item.price}</span>
              <div class="d-flex gap-1">
                <button class="btn btn-sm btn-dark-gold toggle-avail-btn" 
                        data-id="${item.id}" data-available="${item.available}"
                        title="${item.available ? 'Mark unavailable' : 'Mark available'}">
                  <i class="bi ${item.available ? 'bi-eye' : 'bi-eye-slash'}"></i>
                </button>
                <button class="btn btn-sm btn-dark-gold edit-menu-btn" data-id="${item.id}" title="Edit">
                  <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-sm btn-danger delete-menu-btn" data-id="${item.id}" title="Delete" style="opacity:0.8">
                  <i class="bi bi-trash3"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `).join('');
    
    // Bind toggle availability
    container.querySelectorAll('.toggle-avail-btn').forEach(btn => {
      btn.addEventListener('click', () => toggleAvailability(btn.dataset.id, btn.dataset.available === 'true'));
    });
    
    // Bind edit
    container.querySelectorAll('.edit-menu-btn').forEach(btn => {
      btn.addEventListener('click', () => editMenuItem(btn.dataset.id));
    });
    
    // Bind delete
    container.querySelectorAll('.delete-menu-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        deleteTargetId = btn.dataset.id;
        if (typeof bootstrap !== 'undefined') {
          const modalEl = document.getElementById('deleteConfirmModal');
          if (modalEl) {
            const modal = new bootstrap.Modal(modalEl);
            modal.show();
          }
        }
      });
    });
  }
  
  // ---- ADD/EDIT MENU ITEM ----
  
  function resetMenuForm() {
    const idEl = document.getElementById('menuItemId');
    if (idEl) idEl.value = '';
    const formEl = document.getElementById('menuItemForm');
    if (formEl) formEl.reset();
    const availEl = document.getElementById('menuItemAvailable');
    if (availEl) availEl.checked = true;
    const titleEl = document.getElementById('menuItemModalTitle');
    if (titleEl) titleEl.textContent = 'Add Menu Item';
  }
  
  function editMenuItem(itemId) {
    const item = allMenuItems.find(i => i.id === itemId);
    if (!item) return;
    
    const idEl = document.getElementById('menuItemId');
    if (idEl) idEl.value = item.id;
    const nameEl = document.getElementById('menuItemName');
    if (nameEl) nameEl.value = item.name;
    const descEl = document.getElementById('menuItemDescription');
    if (descEl) descEl.value = item.description || '';
    const priceEl = document.getElementById('menuItemPrice');
    if (priceEl) priceEl.value = item.price;
    const catEl = document.getElementById('menuItemCategory');
    if (catEl) catEl.value = item.category;
    const imgEl = document.getElementById('menuItemImage');
    if (imgEl) imgEl.value = item.image_url || '';
    const availEl = document.getElementById('menuItemAvailable');
    if (availEl) availEl.checked = item.available;
    const titleEl = document.getElementById('menuItemModalTitle');
    if (titleEl) titleEl.textContent = 'Edit Menu Item';
    
    if (typeof bootstrap !== 'undefined') {
      const modalEl = document.getElementById('menuItemModal');
      if (modalEl) {
        const modal = new bootstrap.Modal(modalEl);
        modal.show();
      }
    }
  }
  
  async function saveMenuItem() {
    const id = document.getElementById('menuItemId')?.value;
    const name = document.getElementById('menuItemName')?.value.trim();
    const description = document.getElementById('menuItemDescription')?.value.trim();
    const price = parseFloat(document.getElementById('menuItemPrice')?.value);
    const category = document.getElementById('menuItemCategory')?.value;
    const image_url = document.getElementById('menuItemImage')?.value.trim();
    const available = document.getElementById('menuItemAvailable')?.checked;
    const btn = document.getElementById('saveMenuItemBtn');
    
    // Validate
    if (!name || isNaN(price) || !category) {
      if (typeof showToast === 'function') showToast('Please fill in name, price, and category.', 'warning');
      return;
    }
    
    if (price <= 0) {
      if (typeof showToast === 'function') showToast('Price must be greater than zero.', 'warning');
      return;
    }
    
    if (typeof supabase === 'undefined' || !supabase) {
      if (typeof showToast === 'function') showToast('Connect Supabase to save menu items.', 'warning');
      return;
    }
    
    if (window.AurumAuth) window.AurumAuth.setButtonLoading(btn, true);
    
    const itemData = { name, description, price, category, image_url, available };
    
    try {
      if (id) {
        // Update
        const { error } = await supabase
          .from('menu_items')
          .update(itemData)
          .eq('id', id);
        if (error) throw error;
        if (typeof showToast === 'function') showToast('Menu item updated.', 'success');
      } else {
        // Insert
        const { error } = await supabase
          .from('menu_items')
          .insert(itemData);
        if (error) throw error;
        if (typeof showToast === 'function') showToast('Menu item added.', 'success');
      }
      
      // Close modal and refresh
      if (typeof bootstrap !== 'undefined') {
        const modalEl = document.getElementById('menuItemModal');
        if (modalEl) {
          const modal = bootstrap.Modal.getInstance(modalEl);
          if (modal) modal.hide();
        }
      }
      resetMenuForm();
      loadAdminMenu();
    } catch (err) {
      console.error('Failed to save menu item:', err);
      if (typeof showToast === 'function') showToast('Failed to save menu item.', 'error');
    } finally {
      if (window.AurumAuth) window.AurumAuth.setButtonLoading(btn, false);
    }
  }
  
  // ---- DELETE MENU ITEM ----
  
  async function deleteMenuItem() {
    if (!deleteTargetId || typeof supabase === 'undefined' || !supabase) return;
    
    try {
      const { error } = await supabase
        .from('menu_items')
        .delete()
        .eq('id', deleteTargetId);
      
      if (error) throw error;
      
      if (typeof showToast === 'function') showToast('Menu item deleted.', 'success');
      
      if (typeof bootstrap !== 'undefined') {
        const modalEl = document.getElementById('deleteConfirmModal');
        if (modalEl) {
          const modal = bootstrap.Modal.getInstance(modalEl);
          if (modal) modal.hide();
        }
      }
      
      deleteTargetId = null;
      loadAdminMenu();
      loadDashboardStats();
    } catch (err) {
      console.error('Failed to delete menu item:', err);
      if (typeof showToast === 'function') showToast('Failed to delete menu item.', 'error');
    }
  }
  
  // ---- TOGGLE AVAILABILITY ----
  
  async function toggleAvailability(itemId, currentlyAvailable) {
    if (typeof supabase === 'undefined' || !supabase) return;
    
    try {
      const { error } = await supabase
        .from('menu_items')
        .update({ available: !currentlyAvailable })
        .eq('id', itemId);
      
      if (error) throw error;
      
      if (typeof showToast === 'function') showToast(`Item marked as ${!currentlyAvailable ? 'available' : 'unavailable'}.`, 'success');
      loadAdminMenu();
    } catch (err) {
      console.error('Failed to toggle availability:', err);
      if (typeof showToast === 'function') showToast('Failed to update availability.', 'error');
    }
  }
  
  // ---- CUSTOMERS ----
  
  async function loadCustomers() {
    const tableBody = document.getElementById('customersTableBody');
    if (!tableBody || typeof supabase === 'undefined' || !supabase) return;
    
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      tableBody.innerHTML = (data || []).map(profile => `
        <tr>
          <td>${profile.full_name || 'N/A'}</td>
          <td style="color:var(--text-muted)">${profile.id.substring(0, 8)}...</td>
          <td><span class="badge ${profile.role === 'admin' ? 'bg-warning text-dark' : 'bg-secondary'}">${profile.role}</span></td>
          <td style="color:var(--text-muted)">${profile.created_at ? (typeof formatDate === 'function' ? formatDate(profile.created_at) : profile.created_at) : 'N/A'}</td>
        </tr>
      `).join('');
    } catch (err) {
      console.error('Failed to load customers:', err);
    }
  }
  
  // ---- CSV EXPORT ----
  
  function exportOrdersCSV() {
    if (allOrders.length === 0) {
      if (typeof showToast === 'function') showToast('No orders to export.', 'warning');
      return;
    }
    
    const headers = ['Order ID', 'Customer', 'Email', 'Phone', 'Items', 'Total', 'Status', 'Date'];
    const rows = allOrders.map(order => {
      const items = Array.isArray(order.items) ? order.items.map(i => `${i.name}x${i.quantity}`).join('; ') : '';
      return [
        order.id,
        order.customer_name || '',
        order.customer_email || '',
        order.customer_phone || '',
        items,
        order.total,
        order.status,
        order.created_at
      ].map(v => `"${v}"`).join(',');
    });
    
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurum-orders-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    
    if (typeof showToast === 'function') showToast('Orders exported successfully.', 'success');
  }
  
  // ---- ORDER FILTERING ----
  
  function filterOrders() {
    const status = document.getElementById('ordersFilterSelect')?.value || 'all';
    const search = document.getElementById('ordersSearchInput')?.value.trim().toLowerCase() || '';
    
    let filtered = [...allOrders];
    
    if (status !== 'all') {
      filtered = filtered.filter(o => o.status === status);
    }
    
    if (search) {
      filtered = filtered.filter(o =>
        o.id.toLowerCase().includes(search) ||
        (o.customer_name && o.customer_name.toLowerCase().includes(search)) ||
        (o.customer_email && o.customer_email.toLowerCase().includes(search))
      );
    }
    
    renderOrders(filtered);
  }
  
  // ---- ADMIN MENU FILTERING ----
  
  function filterAdminMenu() {
    const category = document.getElementById('adminCategoryFilter')?.value || 'all';
    const search = document.getElementById('adminMenuSearch')?.value.trim().toLowerCase() || '';
    
    let filtered = [...allMenuItems];
    
    if (category !== 'all') {
      filtered = filtered.filter(i => i.category === category);
    }
    
    if (search) {
      filtered = filtered.filter(i => i.name.toLowerCase().includes(search));
    }
    
    renderAdminMenu(filtered);
  }
  
  // ---- REALTIME SUBSCRIPTION ----
  
  function subscribeToAdminUpdates() {
    if (typeof supabase === 'undefined' || !supabase) return;
    
    supabase
      .channel('admin-orders')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'orders'
      }, (payload) => {
        if (typeof showToast === 'function') showToast(`New order received! ${typeof shortOrderId === 'function' ? shortOrderId(payload.new.id) : payload.new.id}`, 'info');
        loadDashboardStats();
        loadAllOrders();
      })
      .subscribe();
  }
  
  // ---- INITIALIZATION ----
  
  document.addEventListener('DOMContentLoaded', () => {
    // Sidebar navigation
    document.querySelectorAll('.sidebar-nav .nav-link[data-view]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(link.dataset.view);
      });
    });
    
    // View All buttons
    document.querySelectorAll('[data-view]').forEach(el => {
      if (!el.closest('.sidebar-nav')) {
        el.addEventListener('click', () => switchView(el.dataset.view));
      }
    });
    
    // Mobile sidebar toggle
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('adminSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (sidebarToggle && sidebar) {
      sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('show');
        if (overlay) overlay.classList.toggle('show');
      });
    }
    
    if (overlay) {
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('show');
        overlay.classList.remove('show');
      });
    }
    
    // Menu item modal - reset on open for 'add'
    const addMenuBtn = document.getElementById('addMenuItemBtn');
    if (addMenuBtn) {
      addMenuBtn.addEventListener('click', resetMenuForm);
    }
    
    // Save menu item
    const saveBtn = document.getElementById('saveMenuItemBtn');
    if (saveBtn) {
      saveBtn.addEventListener('click', saveMenuItem);
    }
    
    // Delete confirmation
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', deleteMenuItem);
    }
    
    // Export CSV
    const exportBtn = document.getElementById('exportOrdersBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', exportOrdersCSV);
    }
    
    // Order filters
    const ordersFilter = document.getElementById('ordersFilterSelect');
    if (ordersFilter) ordersFilter.addEventListener('change', filterOrders);
    
    const ordersSearch = document.getElementById('ordersSearchInput');
    if (ordersSearch) {
      let timeout;
      ordersSearch.addEventListener('input', () => {
        clearTimeout(timeout);
        timeout = setTimeout(filterOrders, 300);
      });
    }
    
    // Menu filters
    const menuCatFilter = document.getElementById('adminCategoryFilter');
    if (menuCatFilter) menuCatFilter.addEventListener('change', filterAdminMenu);
    
    const menuSearch = document.getElementById('adminMenuSearch');
    if (menuSearch) {
      let timeout;
      menuSearch.addEventListener('input', () => {
        clearTimeout(timeout);
        timeout = setTimeout(filterAdminMenu, 300);
      });
    }
    
    // Auto-refresh stats every 30 seconds
    setInterval(() => {
      const dashView = document.getElementById('dashboardView');
      if (dashView && !dashView.classList.contains('d-none')) {
        loadDashboardStats();
      }
    }, 30000);
    
    // Initial load (after auth check completes)
    setTimeout(() => {
      loadDashboardStats();
      loadRecentOrders();
      subscribeToAdminUpdates();
    }, 1000);
  });
  
})();
