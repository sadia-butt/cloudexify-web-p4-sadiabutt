// ============================================
// AURUM — Orders Module
// ============================================

(function() {
  'use strict';
  
  if (!window.location.pathname.includes('index.html') && !window.location.pathname.endsWith('/')) return;
  
  // ---- PLACE ORDER ----
  
  async function placeOrder(e) {
    if (e) e.preventDefault();
    
    const cart = window.AurumCart ? window.AurumCart.getCart() : [];
    if (cart.length === 0) {
      showToast('Your cart is empty.', 'warning');
      return;
    }
    
    // Validate form
    const name = document.getElementById('checkoutName')?.value.trim();
    const email = document.getElementById('checkoutEmail')?.value.trim();
    const phone = document.getElementById('checkoutPhone')?.value.trim();
    const instructions = document.getElementById('checkoutInstructions')?.value.trim();
    
    if (!name || !email || !phone) {
      showToast('Please fill in all required fields.', 'warning');
      return;
    }
    
    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      showToast('Please enter a valid email address.', 'warning');
      return;
    }
    
    const btn = document.getElementById('placeOrderBtn');
    if (window.AurumAuth) window.AurumAuth.setButtonLoading(btn, true);
    
    const total = window.AurumCart.getCartTotal();
    const items = cart.map(item => ({
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      image: item.image
    }));
    
    if (typeof supabase === 'undefined' || !supabase) {
      // Demo mode
      setTimeout(() => {
        showOrderConfirmation({
          id: 'demo-' + Date.now().toString(36),
          total: total,
          status: 'Pending'
        });
        if (window.AurumAuth) window.AurumAuth.setButtonLoading(btn, false);
      }, 1500);
      return;
    }
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        showToast('Please sign in to place an order.', 'warning');
        if (window.AurumAuth) window.AurumAuth.setButtonLoading(btn, false);
        return;
      }
      
      const { data, error } = await supabase
        .from('orders')
        .insert({
          user_id: session.user.id,
          items: items,
          total: total,
          status: 'Pending',
          customer_name: name,
          customer_email: email,
          customer_phone: phone,
          special_instructions: instructions || null
        })
        .select()
        .single();
      
      if (error) throw error;
      
      showOrderConfirmation(data);
    } catch (err) {
      console.error('Order placement failed:', err);
      showToast('We couldn\'t place your order. Please try again.', 'error');
    } finally {
      if (window.AurumAuth) window.AurumAuth.setButtonLoading(btn, false);
    }
  }
  
  function showOrderConfirmation(order) {
    if (typeof bootstrap !== 'undefined') {
      // Close checkout modal
      const checkoutModalEl = document.getElementById('checkoutModal');
      if (checkoutModalEl) {
        const checkoutModal = bootstrap.Modal.getInstance(checkoutModalEl);
        if (checkoutModal) checkoutModal.hide();
      }
    }
    
    // Clear cart
    if (window.AurumCart) window.AurumCart.clearCart();
    
    // Reset checkout form
    const form = document.getElementById('checkoutForm');
    if (form) form.reset();
    
    // Show confirmation
    const confirmId = document.getElementById('confirmOrderId');
    const confirmTotal = document.getElementById('confirmOrderTotal');
    
    if (confirmId && typeof shortOrderId === 'function') confirmId.textContent = shortOrderId(order.id);
    if (confirmTotal && typeof formatPrice === 'function') confirmTotal.textContent = formatPrice(order.total);
    
    if (typeof bootstrap !== 'undefined') {
      setTimeout(() => {
        const confirmModalEl = document.getElementById('orderConfirmationModal');
        if (confirmModalEl) {
          const confirmModal = new bootstrap.Modal(confirmModalEl);
          confirmModal.show();
        }
      }, 400);
    }
    
    if (typeof showToast === 'function') showToast('Your order has been placed!', 'success');
  }
  
  // ---- ORDER HISTORY ----
  
  async function loadMyOrders() {
    const container = document.getElementById('myOrdersContainer');
    const loading = document.getElementById('ordersLoadingState');
    
    if (!container) return;
    
    if (loading) loading.style.display = 'block';
    container.innerHTML = '';
    
    if (typeof supabase === 'undefined' || !supabase) {
      if (loading) loading.style.display = 'none';
      container.innerHTML = `
        <div class="text-center py-4" style="color:var(--text-secondary)">
          <i class="bi bi-receipt" style="font-size:3rem;color:var(--text-muted)"></i>
          <p class="mt-2">Connect Supabase to view your order history.</p>
        </div>
      `;
      return;
    }
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        if (loading) loading.style.display = 'none';
        container.innerHTML = `
          <div class="text-center py-4" style="color:var(--text-secondary)">
            <i class="bi bi-lock" style="font-size:3rem;color:var(--text-muted)"></i>
            <p class="mt-2">Please <a href="login.html" class="auth-link" style="color:var(--gold-primary)">sign in</a> to view your orders.</p>
          </div>
        `;
        return;
      }
      
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      if (loading) loading.style.display = 'none';
      
      if (!data || data.length === 0) {
        container.innerHTML = `
          <div class="text-center py-4" style="color:var(--text-secondary)">
            <i class="bi bi-bag" style="font-size:3rem;color:var(--text-muted)"></i>
            <p class="mt-2">You haven't placed any orders yet.</p>
            <a href="#menuSection" class="btn btn-gold btn-sm mt-2" data-bs-dismiss="modal">Explore Menu</a>
          </div>
        `;
        return;
      }
      
      container.innerHTML = data.map(order => {
        const items = Array.isArray(order.items) ? order.items : [];
        const itemNames = items.map(i => `${i.name} ×${i.quantity}`).join(', ');
        
        return `
          <div class="card-aurum p-3 mb-3">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <div>
                <strong style="color:var(--text-primary)">${typeof shortOrderId === 'function' ? shortOrderId(order.id) : order.id}</strong>
                <small class="d-block" style="color:var(--text-muted)">${typeof formatDate === 'function' ? formatDate(order.created_at) : order.created_at}</small>
              </div>
              ${typeof getStatusBadge === 'function' ? getStatusBadge(order.status) : `<span class="badge">${order.status}</span>`}
            </div>
            <p style="color:var(--text-secondary);font-size:0.85rem;margin-bottom:0.75rem">${itemNames}</p>
            <div class="d-flex justify-content-between align-items-center">
              <span style="color:var(--gold-primary);font-weight:600">${typeof formatPrice === 'function' ? formatPrice(order.total) : '$'+order.total}</span>
              <div class="order-progress-mini">
                ${renderProgressIndicator(order.status)}
              </div>
            </div>
          </div>
        `;
      }).join('');
      
    } catch (err) {
      console.error('Failed to load orders:', err);
      if (loading) loading.style.display = 'none';
      container.innerHTML = `
        <div class="text-center py-4" style="color:var(--text-secondary)">
          <i class="bi bi-exclamation-circle" style="font-size:2rem;color:var(--danger)"></i>
          <p class="mt-2">Couldn't load your orders. Please try again.</p>
        </div>
      `;
    }
  }
  
  function renderProgressIndicator(status) {
    const steps = ['Pending', 'Preparing', 'Ready'];
    const currentIndex = steps.indexOf(status);
    
    return `
      <div class="order-progress" style="display:flex;align-items:center;gap:4px">
        ${steps.map((step, i) => {
          let dotClass = '';
          if (i < currentIndex) dotClass = 'completed';
          else if (i === currentIndex) dotClass = 'active';
          
          return `
            ${i > 0 ? `<div class="progress-line-mini ${i <= currentIndex ? 'completed' : ''}"></div>` : ''}
            <div class="progress-dot-mini ${dotClass}" title="${step}"></div>
          `;
        }).join('')}
      </div>
    `;
  }
  
  // ---- REALTIME SUBSCRIPTION ----
  
  function subscribeToOrderUpdates() {
    if (typeof supabase === 'undefined' || !supabase) return;
    
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) return;
      
      supabase
        .channel('order-updates')
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `user_id=eq.${session.user.id}`
        }, (payload) => {
          const order = payload.new;
          if (typeof showToast === 'function') showToast(`Order ${typeof shortOrderId === 'function' ? shortOrderId(order.id) : order.id} is now: ${order.status}`, 'info');
          // Refresh orders if modal is open
          const modal = document.getElementById('myOrdersModal');
          if (modal && modal.classList.contains('show')) {
            loadMyOrders();
          }
        })
        .subscribe();
    });
  }
  
  // ---- INITIALIZATION ----
  
  document.addEventListener('DOMContentLoaded', () => {
    // Place order button
    const placeOrderBtn = document.getElementById('placeOrderBtn');
    if (placeOrderBtn) {
      placeOrderBtn.addEventListener('click', placeOrder);
    }
    
    // My Orders modal - load when opened
    const myOrdersModal = document.getElementById('myOrdersModal');
    if (myOrdersModal) {
      myOrdersModal.addEventListener('show.bs.modal', loadMyOrders);
    }
    
    // My Orders nav link
    const myOrdersLink = document.getElementById('myOrdersLink');
    if (myOrdersLink && typeof bootstrap !== 'undefined') {
      myOrdersLink.addEventListener('click', (e) => {
        e.preventDefault();
        const modalEl = document.getElementById('myOrdersModal');
        if (modalEl) {
          const modal = new bootstrap.Modal(modalEl);
          modal.show();
        }
      });
    }
    
    // View My Orders button in confirmation modal
    const viewOrdersBtn = document.getElementById('viewOrdersBtn');
    if (viewOrdersBtn && typeof bootstrap !== 'undefined') {
      viewOrdersBtn.addEventListener('click', () => {
        const confirmModalEl = document.getElementById('orderConfirmationModal');
        if (confirmModalEl) {
          const confirmModal = bootstrap.Modal.getInstance(confirmModalEl);
          if (confirmModal) confirmModal.hide();
        }
        setTimeout(() => {
          const ordersModalEl = document.getElementById('myOrdersModal');
          if (ordersModalEl) {
            const ordersModal = new bootstrap.Modal(ordersModalEl);
            ordersModal.show();
          }
        }, 400);
      });
    }
    
    // Subscribe to realtime updates
    subscribeToOrderUpdates();
  });
  
  window.AurumOrders = {
    placeOrder,
    loadMyOrders
  };
  
})();
