// ============================================
// AURUM — Authentication Module
// ============================================

(function() {
  'use strict';
  
  // Check if we're on the admin page
  const isAdminPage = window.location.pathname.includes('admin.html');
  const isLoginPage = window.location.pathname.includes('login.html');
  const isRegisterPage = window.location.pathname.includes('register.html');
  const isMainPage = window.location.pathname.includes('index.html') || window.location.pathname.endsWith('/');
  
  // ---- AUTH STATE MANAGEMENT ----
  
  async function checkAuthState() {
    if (!supabase) return null;
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (session) {
        await updateUIForLoggedInUser(session.user);
        return session.user;
      } else {
        updateUIForLoggedOutUser();
        return null;
      }
    } catch (err) {
      console.error('Auth state check failed:', err);
      updateUIForLoggedOutUser();
      return null;
    }
  }
  
  async function getUserProfile(userId) {
    if (!supabase) return null;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to get profile:', err);
      return null;
    }
  }
  
  async function updateUIForLoggedInUser(user) {
    const profile = await getUserProfile(user.id);
    const fullName = profile?.full_name || user.email?.split('@')[0] || 'User';
    
    // Update navbar elements (index.html)
    const loginBtn = document.getElementById('loginNavBtn');
    const userDropdown = document.getElementById('userDropdown');
    const userName = document.getElementById('userName');
    const adminLink = document.getElementById('adminNavLink');
    
    if (loginBtn) loginBtn.style.display = 'none';
    if (userDropdown) userDropdown.style.display = 'flex';
    if (userName) userName.textContent = fullName;
    
    // Show admin link if user is admin
    if (profile?.role === 'admin' && adminLink) {
      adminLink.style.display = 'block';
    }
    
    // Admin page: check role
    if (isAdminPage) {
      if (!profile || profile.role !== 'admin') {
        showToast('Access denied. Admin privileges required.', 'error');
        setTimeout(() => window.location.href = 'index.html', 1500);
        return;
      }
      // Show admin layout
      const overlay = document.getElementById('adminLoadingOverlay');
      const layout = document.getElementById('adminLayout');
      if (overlay) overlay.style.display = 'none';
      if (layout) layout.style.display = 'flex';
      
      const adminUserName = document.getElementById('adminUserName');
      if (adminUserName) adminUserName.textContent = fullName;
    }
    
    // If on login/register page and already logged in, redirect
    if (isLoginPage || isRegisterPage) {
      window.location.href = 'index.html';
    }
  }
  
  function updateUIForLoggedOutUser() {
    // Update navbar elements (index.html)
    const loginBtn = document.getElementById('loginNavBtn');
    const userDropdown = document.getElementById('userDropdown');
    
    if (loginBtn) loginBtn.style.display = 'inline-flex';
    if (userDropdown) userDropdown.style.display = 'none';
    
    // Admin page: redirect to login
    if (isAdminPage) {
      window.location.href = 'login.html';
    }
  }
  
  // ---- LOGIN ----
  
  async function handleLogin(e) {
    e.preventDefault();
    if (!supabase) {
      showLoginError('Service unavailable. Please try again later.');
      return;
    }
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn = document.getElementById('loginBtn');
    
    if (!email || !password) {
      showLoginError('Please fill in all fields.');
      return;
    }
    
    setButtonLoading(btn, true);
    hideLoginError();
    
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });
      
      if (error) {
        // Don't reveal if email exists or not
        showLoginError('Invalid email or password. Please try again.');
        return;
      }
      
      showToast('Welcome back!', 'success');
      
      // Check if admin, redirect appropriately
      const profile = await getUserProfile(data.user.id);
      if (profile?.role === 'admin') {
        setTimeout(() => window.location.href = 'admin.html', 1000);
      } else {
        setTimeout(() => window.location.href = 'index.html', 1000);
      }
    } catch (err) {
      showLoginError('An unexpected error occurred. Please try again.');
    } finally {
      setButtonLoading(btn, false);
    }
  }
  
  // ---- REGISTER ----
  
  async function handleRegister(e) {
    e.preventDefault();
    if (!supabase) {
      showRegisterError('Service unavailable. Please try again later.');
      return;
    }
    
    const fullName = document.getElementById('regFullName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('regConfirmPassword').value;
    const btn = document.getElementById('registerBtn');
    
    // Validation
    if (!fullName || !email || !password || !confirmPassword) {
      showRegisterError('Please fill in all fields.');
      return;
    }
    
    if (password.length < 6) {
      showRegisterError('Password must be at least 6 characters.');
      return;
    }
    
    if (password !== confirmPassword) {
      showRegisterError('Passwords do not match.');
      return;
    }
    
    setButtonLoading(btn, true);
    hideRegisterError();
    
    try {
      // Sign up with Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName
          }
        }
      });
      
      if (error) {
        if (error.message.includes('already registered')) {
          showRegisterError('An account with this email already exists.');
        } else {
          showRegisterError('Registration failed. Please try again.');
        }
        return;
      }
      
      // Create profile in profiles table
      if (data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .insert({
            id: data.user.id,
            full_name: fullName,
            role: 'customer'
          });
        
        if (profileError) {
          console.error('Profile creation error:', profileError);
          // Don't show error to user - auth succeeded
        }
      }
      
      // Show success
      const form = document.getElementById('registerForm');
      const success = document.getElementById('registerSuccess');
      if (form) form.style.display = 'none';
      if (success) success.classList.remove('d-none');
      
      showToast('Account created successfully!', 'success');
      
      // If Supabase email confirmation is disabled, auto-redirect
      if (data.session) {
        setTimeout(() => window.location.href = 'index.html', 2000);
      }
    } catch (err) {
      showRegisterError('An unexpected error occurred. Please try again.');
    } finally {
      setButtonLoading(btn, false);
    }
  }
  
  // ---- LOGOUT ----
  
  async function handleLogout() {
    if (!supabase) return;
    try {
      await supabase.auth.signOut();
      sessionStorage.removeItem('aurum_cart');
      showToast('You have been logged out.', 'info');
      setTimeout(() => window.location.href = 'index.html', 1000);
    } catch (err) {
      console.error('Logout failed:', err);
      showToast('Logout failed. Please try again.', 'error');
    }
  }
  
  // ---- HELPERS ----
  
  function showLoginError(msg) {
    const el = document.getElementById('loginError');
    const text = document.getElementById('loginErrorText');
    if (el && text) {
      text.textContent = msg;
      el.style.display = 'flex';
    }
  }
  
  function hideLoginError() {
    const el = document.getElementById('loginError');
    if (el) el.style.display = 'none';
  }
  
  function showRegisterError(msg) {
    const el = document.getElementById('registerError');
    const text = document.getElementById('registerErrorText');
    if (el && text) {
      text.textContent = msg;
      el.style.display = 'flex';
    }
  }
  
  function hideRegisterError() {
    const el = document.getElementById('registerError');
    if (el) el.style.display = 'none';
  }
  
  function setButtonLoading(btn, loading) {
    if (!btn) return;
    const text = btn.querySelector('.btn-text');
    const loader = btn.querySelector('.btn-loader');
    if (loading) {
      btn.disabled = true;
      if (text) text.classList.add('d-none');
      if (loader) loader.classList.remove('d-none');
    } else {
      btn.disabled = false;
      if (text) text.classList.remove('d-none');
      if (loader) loader.classList.add('d-none');
    }
  }
  
  // ---- INITIALIZATION ----
  
  document.addEventListener('DOMContentLoaded', () => {
    // Check auth state on every page
    checkAuthState();
    
    // Listen for auth changes
    if (supabase) {
      supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' && !isLoginPage && !isRegisterPage) {
          checkAuthState();
        } else if (event === 'SIGNED_OUT') {
          updateUIForLoggedOutUser();
        }
      });
    }
    
    // Bind login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', handleLogin);
    }
    
    // Bind register form
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
      registerForm.addEventListener('submit', handleRegister);
    }
    
    // Bind logout buttons
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleLogout();
      });
    }
    
    const adminLogoutBtn = document.getElementById('adminLogoutBtn');
    if (adminLogoutBtn) {
      adminLogoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        handleLogout();
      });
    }
    
    // Navbar scroll effect (index.html)
    if (isMainPage) {
      window.addEventListener('scroll', () => {
        const navbar = document.getElementById('mainNavbar');
        if (navbar) {
          if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
          } else {
            navbar.classList.remove('scrolled');
          }
        }
      });
    }
  });
  
  // Expose necessary functions globally
  window.AurumAuth = {
    checkAuthState,
    getUserProfile,
    handleLogout,
    setButtonLoading
  };
  
})();
