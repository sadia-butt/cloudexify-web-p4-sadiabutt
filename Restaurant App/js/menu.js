// ============================================
// AURUM — Menu Module
// ============================================

(function() {
  'use strict';
  
  // Only run on main page
  if (!window.location.pathname.includes('index.html') && !window.location.pathname.endsWith('/')) return;
  
  let allMenuItems = [];
  let currentCategory = 'all';
  let currentSearch = '';
  let currentSort = 'recommended';
  
  // ---- LOAD MENU ----
  
  async function loadMenu() {
    const container = document.getElementById('menuContainer');
    const loading = document.getElementById('menuLoadingState');
    const empty = document.getElementById('menuEmptyState');
    
    if (!container) return;
    
    // Show loading state
    if (loading) loading.style.display = 'grid';
    if (container) container.style.display = 'none';
    if (empty) empty.style.display = 'none';
    
    if (!supabase) {
      // Fallback demo data if Supabase not configured
      allMenuItems = getDemoMenuItems();
      renderMenu(allMenuItems);
      return;
    }
    
    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('*')
        .eq('available', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      allMenuItems = data || [];
      
      if (allMenuItems.length === 0) {
        // Use demo data if no items in database
        allMenuItems = getDemoMenuItems();
      }
      
      renderMenu(allMenuItems);
    } catch (err) {
      console.error('Failed to load menu:', err);
      showToast('We couldn\'t load the menu right now. Showing sample items.', 'warning');
      allMenuItems = getDemoMenuItems();
      renderMenu(allMenuItems);
    }
  }
  
  // ---- RENDER MENU ----
  
  function renderMenu(items) {
    const container = document.getElementById('menuContainer');
    const loading = document.getElementById('menuLoadingState');
    const empty = document.getElementById('menuEmptyState');
    
    if (loading) loading.style.display = 'none';
    
    if (!items || items.length === 0) {
      if (container) container.style.display = 'none';
      if (empty) empty.style.display = 'block';
      return;
    }
    
    if (container) container.style.display = 'grid';
    if (empty) empty.style.display = 'none';
    
    container.innerHTML = items.map((item, index) => `
      <article class="card-aurum animate-fade-in-up" style="animation-delay:${index * 0.05}s;opacity:0">
        <div class="card-img-wrapper">
          <img src="${item.image_url || getDefaultImage(item.category)}" 
               alt="${item.name}" 
               class="card-img-top" 
               loading="lazy"
               onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80'">
          <span class="card-category badge-category">${item.category}</span>
        </div>
        <div class="card-body">
          <h3 class="card-title">${item.name}</h3>
          <p class="card-text">${item.description || 'A carefully crafted culinary delight.'}</p>
          <div class="card-footer-custom">
            <span class="card-price">${formatPrice(item.price)}</span>
            <button class="btn btn-gold btn-sm add-to-cart-btn" 
                    data-id="${item.id}" 
                    data-name="${item.name}" 
                    data-price="${item.price}" 
                    data-image="${item.image_url || getDefaultImage(item.category)}"
                    aria-label="Add ${item.name} to cart">
              <i class="bi bi-plus-lg"></i> Add
            </button>
          </div>
        </div>
      </article>
    `).join('');
    
    // Bind add-to-cart buttons
    container.querySelectorAll('.add-to-cart-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const itemData = {
          id: btn.dataset.id,
          name: btn.dataset.name,
          price: parseFloat(btn.dataset.price),
          image: btn.dataset.image
        };
        
        if (typeof window.AurumCart !== 'undefined') {
          window.AurumCart.addToCart(itemData);
        }
      });
    });
  }
  
  // ---- FILTER ----
  
  function filterMenu() {
    let filtered = [...allMenuItems];
    
    // Category filter
    if (currentCategory !== 'all') {
      filtered = filtered.filter(item => item.category === currentCategory);
    }
    
    // Search filter
    if (currentSearch) {
      const query = currentSearch.toLowerCase();
      filtered = filtered.filter(item => 
        item.name.toLowerCase().includes(query) ||
        (item.description && item.description.toLowerCase().includes(query)) ||
        item.category.toLowerCase().includes(query)
      );
    }
    
    // Sort
    switch (currentSort) {
      case 'price-asc':
        filtered.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        filtered.sort((a, b) => b.price - a.price);
        break;
      case 'name-asc':
        filtered.sort((a, b) => a.name.localeCompare(b.name));
        break;
      default:
        // recommended - keep original order
        break;
    }
    
    renderMenu(filtered);
  }
  
  // ---- DEFAULT IMAGES BY CATEGORY ----
  
  function getDefaultImage(category) {
    const images = {
      'Starters': 'https://images.unsplash.com/photo-1541014741259-de529411b96a?w=400&q=80',
      'Main Course': 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=80',
      'Desserts': 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=400&q=80',
      'Beverages': 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=400&q=80'
    };
    return images[category] || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80';
  }
  
  // ---- DEMO DATA ----
  
  function getDemoMenuItems() {
    return [
      {
        id: 'demo-1',
        name: 'Truffle Burrata',
        description: 'Creamy burrata with black truffle shavings, heirloom tomatoes, and aged balsamic',
        price: 24.00,
        category: 'Starters',
        image_url: 'https://images.unsplash.com/photo-1608897013039-887f21d8c804?w=400&q=80',
        available: true
      },
      {
        id: 'demo-2',
        name: 'Seared Foie Gras',
        description: 'Pan-seared foie gras with caramelized figs and brioche toast',
        price: 32.00,
        category: 'Starters',
        image_url: 'https://images.unsplash.com/photo-1625943553852-781c6dd46faa?w=400&q=80',
        available: true
      },
      {
        id: 'demo-3',
        name: 'Lobster Bisque',
        description: 'Velvety lobster bisque with cognac cream and chive oil',
        price: 22.00,
        category: 'Starters',
        image_url: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=400&q=80',
        available: true
      },
      {
        id: 'demo-4',
        name: 'Wagyu Ribeye',
        description: 'A5 Wagyu ribeye with truffle jus, roasted bone marrow, and seasonal vegetables',
        price: 89.00,
        category: 'Main Course',
        image_url: 'https://images.unsplash.com/photo-1558030006-450675393462?w=400&q=80',
        available: true
      },
      {
        id: 'demo-5',
        name: 'Pan-Seared Sea Bass',
        description: 'Chilean sea bass with saffron risotto, asparagus, and champagne beurre blanc',
        price: 56.00,
        category: 'Main Course',
        image_url: 'https://images.unsplash.com/photo-1534604973900-c43ab4c2e0ab?w=400&q=80',
        available: true
      },
      {
        id: 'demo-6',
        name: 'Truffle Risotto',
        description: 'Arborio rice with black truffle, parmigiano reggiano, and white truffle oil',
        price: 42.00,
        category: 'Main Course',
        image_url: 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=400&q=80',
        available: true
      },
      {
        id: 'demo-7',
        name: 'Duck Confit',
        description: 'Slow-cooked duck leg with cherry gastrique and roasted fingerling potatoes',
        price: 48.00,
        category: 'Main Course',
        image_url: 'https://images.unsplash.com/photo-1432139509613-5c4255a1d197?w=400&q=80',
        available: true
      },
      {
        id: 'demo-8',
        name: 'Crème Brûlée',
        description: 'Classic Madagascar vanilla crème brûlée with fresh berries',
        price: 18.00,
        category: 'Desserts',
        image_url: 'https://images.unsplash.com/photo-1470124182917-cc6e71b22ecc?w=400&q=80',
        available: true
      },
      {
        id: 'demo-9',
        name: 'Chocolate Fondant',
        description: 'Valrhona dark chocolate fondant with gold leaf and vanilla bean ice cream',
        price: 22.00,
        category: 'Desserts',
        image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&q=80',
        available: true
      },
      {
        id: 'demo-10',
        name: 'Tiramisu',
        description: 'Traditional Italian tiramisu with mascarpone, espresso, and cocoa',
        price: 19.00,
        category: 'Desserts',
        image_url: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=400&q=80',
        available: true
      },
      {
        id: 'demo-11',
        name: 'Signature Gold Espresso',
        description: 'Double espresso with edible gold flakes and house-made amaretti',
        price: 12.00,
        category: 'Beverages',
        image_url: 'https://images.unsplash.com/photo-1510707577719-ae7c14805e3a?w=400&q=80',
        available: true
      },
      {
        id: 'demo-12',
        name: 'Elderflower Spritz',
        description: 'St-Germain elderflower liqueur with prosecco, soda, and fresh mint',
        price: 16.00,
        category: 'Beverages',
        image_url: 'https://images.unsplash.com/photo-1536935338788-846bb9981813?w=400&q=80',
        available: true
      }
    ];
  }
  
  // ---- INITIALIZATION ----
  
  document.addEventListener('DOMContentLoaded', () => {
    // Load menu
    loadMenu();
    
    // Category filter buttons
    const categoryFilters = document.getElementById('categoryFilters');
    if (categoryFilters) {
      categoryFilters.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-btn');
        if (!btn) return;
        
        // Update active state
        categoryFilters.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        currentCategory = btn.dataset.category || 'all';
        filterMenu();
      });
    }
    
    // Search input
    const searchInput = document.getElementById('menuSearchInput');
    if (searchInput) {
      let searchTimeout;
      searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          currentSearch = searchInput.value.trim();
          filterMenu();
        }, 300);
      });
    }
    
    // Sort select
    const sortSelect = document.getElementById('menuSortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        currentSort = sortSelect.value;
        filterMenu();
      });
    }
  });
  
  // Expose for external use
  window.AurumMenu = {
    loadMenu,
    filterMenu
  };
  
})();
