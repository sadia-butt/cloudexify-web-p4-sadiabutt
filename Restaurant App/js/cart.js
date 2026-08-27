// ============================================
// AURUM — Cart Module
// ============================================

(function() {
  'use strict';
  
  if (!window.location.pathname.includes('index.html') && !window.location.pathname.endsWith('/')) return;
  
  const CART_KEY = 'aurum_cart';
  
  function getCart() {
    try {
      return JSON.parse(sessionStorage.getItem(CART_KEY)) || [];
    } catch {
      return [];
    }
  }
  
  function saveCart(cart) {
    sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadge();
    renderCart();
  }
  
  function addToCart(item) {
    const cart = getCart();
    const existing = cart.find(i => i.id === item.id);
    
    if (existing) {
      existing.quantity += 1;
    } else {
      cart.push({
        id: item.id,
        name: item.name,
        price: item.price,
        image: item.image,
        quantity: 1
      });
    }
    
    saveCart(cart);
    showToast(`${item.name} added to your order.`, 'success');
  }
  
  function removeFromCart(itemId) {
    let cart = getCart();
    const item = cart.find(i => i.id === itemId);
    cart = cart.filter(i => i.id !== itemId);
    saveCart(cart);
    if (item) showToast(`${item.name} removed from order.`, 'info');
  }
  
  function updateQuantity(itemId, delta) {
    const cart = getCart();
    const item = cart.find(i => i.id === itemId);
    if (!item) return;
    
    item.quantity += delta;
    if (item.quantity <= 0) {
      removeFromCart(itemId);
      return;
    }
    
    saveCart(cart);
  }
  
  function getCartTotal() {
    return getCart().reduce((sum, item) => sum + (item.price * item.quantity), 0);
  }
  
  function getCartCount() {
    return getCart().reduce((sum, item) => sum + item.quantity, 0);
  }
  
  function clearCart() {
    sessionStorage.removeItem(CART_KEY);
    updateCartBadge();
    renderCart();
  }
  
  function updateCartBadge() {
    const badge = document.getElementById('cartBadge');
    if (!badge) return;
    const count = getCartCount();
    badge.textContent = count;
    badge.style.display = count > 0 ? 'flex' : 'none';
  }
  
  function renderCart() {
    const container = document.getElementById('cartItems');
    const emptyState = document.getElementById('cartEmptyState');
    const subtotalEl = document.getElementById('cartSubtotal');
    const totalEl = document.getElementById('cartTotal');
    const checkoutBtn = document.getElementById('checkoutBtn');
    const cartSummary = document.getElementById('cartSummary');
    
    const cart = getCart();
    
    if (!container) return;
    
    if (cart.length === 0) {
      container.innerHTML = '';
      if (emptyState) emptyState.style.display = 'block';
      if (cartSummary) cartSummary.style.display = 'none';
      if (checkoutBtn) checkoutBtn.disabled = true;
      return;
    }
    
    if (emptyState) emptyState.style.display = 'none';
    if (cartSummary) cartSummary.style.display = 'block';
    if (checkoutBtn) checkoutBtn.disabled = false;
    
    container.innerHTML = cart.map(item => `
      <div class="cart-item">
        <img src="${item.image}" alt="${item.name}" class="cart-item-img"
             onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=100&q=80'">
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${formatPrice(item.price)}</div>
        </div>
        <div class="cart-quantity">
          <button class="cart-qty-btn" data-id="${item.id}" data-delta="-1" aria-label="Decrease quantity">
            <i class="bi bi-dash"></i>
          </button>
          <span class="cart-qty-value">${item.quantity}</span>
          <button class="cart-qty-btn" data-id="${item.id}" data-delta="1" aria-label="Increase quantity">
            <i class="bi bi-plus"></i>
          </button>
        </div>
        <button class="cart-remove-btn" data-id="${item.id}" aria-label="Remove ${item.name}">
          <i class="bi bi-trash3"></i>
        </button>
      </div>
    `).join('');
    
    // Update totals
    const total = getCartTotal();
    if (subtotalEl) subtotalEl.textContent = formatPrice(total);
    if (totalEl) totalEl.textContent = formatPrice(total);
    
    // Bind quantity buttons
    container.querySelectorAll('.cart-qty-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        updateQuantity(btn.dataset.id, parseInt(btn.dataset.delta));
      });
    });
    
    // Bind remove buttons
    container.querySelectorAll('.cart-remove-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        removeFromCart(btn.dataset.id);
      });
    });
  }
  
  // ---- CHECKOUT ----
  
  function openCheckout() {
    const cart = getCart();
    if (cart.length === 0) {
      showToast('Your cart is empty.', 'warning');
      return;
    }
    
    // Check authentication
    if (typeof supabase !== 'undefined' && supabase) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (!session) {
          showToast('Please sign in to place an order.', 'warning');
          // Close cart offcanvas
          if (typeof bootstrap !== 'undefined') {
            const cartOffcanvasEl = document.getElementById('cartOffcanvas');
            if (cartOffcanvasEl) {
              const cartOffcanvas = bootstrap.Offcanvas.getInstance(cartOffcanvasEl);
              if (cartOffcanvas) cartOffcanvas.hide();
            }
          }
          setTimeout(() => window.location.href = 'login.html', 1500);
          return;
        }
        showCheckoutModal(session.user);
      });
    } else {
      showCheckoutModal(null);
    }
  }
  
  function showCheckoutModal(user) {
    const cart = getCart();
    const summaryEl = document.getElementById('checkoutOrderSummary');
    
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="checkout-items">
          ${cart.map(item => `
            <div class="d-flex justify-content-between align-items-center py-2" style="border-bottom:1px solid rgba(255,255,255,0.05)">
              <div>
                <span style="color:var(--text-primary)">${item.name}</span>
                <small style="color:var(--text-muted)"> × ${item.quantity}</small>
              </div>
              <span style="color:var(--gold-primary)">${formatPrice(item.price * item.quantity)}</span>
            </div>
          `).join('')}
          <div class="d-flex justify-content-between align-items-center pt-3 mt-2" style="border-top:2px solid rgba(201,169,110,0.2)">
            <strong style="font-size:1.1rem">Total</strong>
            <strong style="color:var(--gold-primary);font-size:1.2rem">${formatPrice(getCartTotal())}</strong>
          </div>
        </div>
      `;
    }
    
    // Pre-fill user info if available
    if (user) {
      const nameInput = document.getElementById('checkoutName');
      const emailInput = document.getElementById('checkoutEmail');
      if (nameInput && !nameInput.value) nameInput.value = user.user_metadata?.full_name || '';
      if (emailInput && !emailInput.value) emailInput.value = user.email || '';
    }
    
    // Close cart offcanvas and open checkout modal
    if (typeof bootstrap !== 'undefined') {
      const cartOffcanvasEl = document.getElementById('cartOffcanvas');
      if (cartOffcanvasEl) {
        const cartOffcanvas = bootstrap.Offcanvas.getInstance(cartOffcanvasEl);
        if (cartOffcanvas) cartOffcanvas.hide();
      }
      
      setTimeout(() => {
        const checkoutModalEl = document.getElementById('checkoutModal');
        if (checkoutModalEl) {
          const checkoutModal = new bootstrap.Modal(checkoutModalEl);
          checkoutModal.show();
        }
      }, 300);
    }
  }
  
  // ---- INITIALIZATION ----
  
  document.addEventListener('DOMContentLoaded', () => {
    updateCartBadge();
    renderCart();
    
    // Checkout button
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', openCheckout);
    }
  });
  
  // Expose globally
  window.AurumCart = {
    addToCart,
    removeFromCart,
    updateQuantity,
    getCart,
    getCartTotal,
    getCartCount,
    clearCart,
    renderCart,
    updateCartBadge
  };
  
})();
