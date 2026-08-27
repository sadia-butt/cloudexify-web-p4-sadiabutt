// ============================================
// AURUM — Supabase Configuration
// ============================================
// IMPORTANT: Replace these with your actual Supabase project credentials
// Get them from: https://supabase.com → Your Project → Settings → API
// ============================================

const SUPABASE_URL = 'YOUR_SUPABASE_URL';       // e.g., https://xxxxxxxxxxxx.supabase.co
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY'; // e.g., eyJhbGciOiJIUzI1NiIs...

// ============================================
// DO NOT use your service_role key here!
// The anon key is safe for frontend use.
// ============================================

const supabase = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

if (!supabase) {
  console.error('Supabase SDK not loaded. Make sure the Supabase CDN script is included before this file.');
}

// Toast notification helper (used across all modules)
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  
  const toast = document.createElement('div');
  toast.className = `toast-aurum toast-${type}`;
  
  const icons = {
    success: 'bi-check-circle-fill',
    error: 'bi-exclamation-circle-fill',
    warning: 'bi-exclamation-triangle-fill',
    info: 'bi-info-circle-fill'
  };
  
  toast.innerHTML = `
    <div class="d-flex align-items-center gap-3">
      <i class="bi ${icons[type] || icons.info}" style="font-size:1.2rem"></i>
      <span class="toast-message">${message}</span>
      <button class="toast-close ms-auto" aria-label="Close">
        <i class="bi bi-x-lg"></i>
      </button>
    </div>
  `;
  
  container.appendChild(toast);
  
  // Trigger animation
  requestAnimationFrame(() => {
    toast.classList.add('show');
  });
  
  // Close button
  toast.querySelector('.toast-close').addEventListener('click', () => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  });
  
  // Auto dismiss after 4 seconds
  setTimeout(() => {
    if (toast.parentNode) {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }
  }, 4000);
}

// Format price helper
function formatPrice(price) {
  return `$${parseFloat(price).toFixed(2)}`;
}

// Format date helper
function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Format short order ID
function shortOrderId(id) {
  return id ? '#' + id.substring(0, 8).toUpperCase() : '';
}

// Get status badge HTML
function getStatusBadge(status) {
  const statusClass = {
    'Pending': 'badge-pending',
    'Preparing': 'badge-preparing',
    'Ready': 'badge-ready'
  };
  const statusIcon = {
    'Pending': '🟡',
    'Preparing': '🟠',
    'Ready': '🟢'
  };
  return `<span class="badge ${statusClass[status] || 'badge-pending'}">${statusIcon[status] || ''} ${status}</span>`;
}
