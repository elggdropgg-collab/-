/**
 * WalletConnect — Система управления кошельками
 * 
 * Функционал:
 * - Регистрация и вход
 * - Пополнение кошелька (симуляция)
 * - Перевод средств между пользователями
 * - Просмотр истории операций
 * - Список пользователей
 */

// ==========================================
// Global State
// ==========================================
const state = {
    users: [],
    currentUser: null,
    currentView: 'auth',
    notifications: []
};

// ==========================================
// DOM Elements
// ==========================================
const elements = {
    authScreen: document.getElementById('auth-screen'),
    dashboardScreen: document.getElementById('dashboard-screen'),
    loginForm: document.getElementById('login-form'),
    registerForm: document.getElementById('register-form'),
    loginTab: document.querySelector('[data-tab="login"]'),
    registerTab: document.querySelector('[data-tab="register"]'),
    currentUsername: document.getElementById('current-username'),
    currentWalletId: document.getElementById('user-wallet-id'),
    balanceDisplay: document.getElementById('balance-display'),
    usersGrid: document.getElementById('users-grid'),
    transactionsList: document.getElementById('transactions-list'),
    toastContainer: document.getElementById('toast-container'),
    logoutBtn: document.getElementById('logout-btn')
};

// ==========================================
// Toast Notifications
// ==========================================
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    }[type] || 'ℹ';
    
    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <span class="toast-message">${escapeHtml(message)}</span>
        <button class="toast-close">&times;</button>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s ease-out';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function escapeHtml(str) {
    return str.replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;')
              .replace(/'/g, '&#039;');
}

// ==========================================
// Storage Helpers
// ==========================================
function getStoredData() {
    try {
        return JSON.parse(localStorage.getItem('walletconnect_data')) || null;
    } catch (e) {
        return null;
    }
}

function setStoredData(data) {
    localStorage.setItem('walletconnect_data', JSON.stringify(data));
}

function generateId() {
    return Math.random().toString(36).substring(2, 12).toUpperCase();
}

function generateWalletId() {
    return `WC-${generateId()}`;
}

// ==========================================
// User Model
// ==========================================
class User {
    constructor(username, email, password, initialBalance = 0) {
        this.id = generateWalletId();
        this.username = username;
        this.email = email;
        this.password = password; // В реальном приложении хешируйте!
        this.balance = initialBalance;
        this.createdAt = new Date().toISOString();
        this.lastLogin = null;
        this.isActive = true;
    }

    toJSON() {
        return {
            id: this.id,
            username: this.username,
            email: this.email,
            balance: this.balance,
            createdAt: this.createdAt,
            lastLogin: this.lastLogin,
            isActive: this.isActive
        };
    }

    static fromJSON(data) {
        return new User(data.username, data.email, data.password, data.balance);
    }
}

// ==========================================
// Transaction Model
// ==========================================
class Transaction {
    constructor(from, to, amount, type, note = '', timestamp = null) {
        this.id = generateId();
        this.from = from;
        this.to = to;
        this.amount = amount;
        this.type = type; // 'topup', 'transfer'
        this.note = note;
        this.timestamp = timestamp || new Date().toISOString();
        this.status = 'completed';
    }

    toJSON() {
        return {
            id: this.id,
            from: this.from,
            to: this.to,
            amount: this.amount,
            type: this.type,
            note: this.note,
            timestamp: this.timestamp,
            status: this.status
        };
    }

    static fromJSON(data) {
        return new Transaction(data.from, data.to, data.amount, data.type, data.note, data.timestamp);
    }
}

// ==========================================
// Core Functions
// ==========================================
function init() {
    // Load existing data
    const stored = getStoredData();
    
    if (stored && Array.isArray(stored.users) && stored.users.length > 0) {
        // Load users from storage
        state.users = stored.users.map(u => User.fromJSON(u));
        
        // Load transactions from storage
        if (stored.transactions) {
            state.transactions = stored.transactions.map(t => Transaction.fromJSON(t));
        }
        
        // If user is logged in and still valid
        if (stored.currentUser && stored.currentUser.id && state.users.some(u => u.id === stored.currentUser.id)) {
            state.currentUser = state.users.find(u => u.id === stored.currentUser.id);
            state.currentView = 'dashboard';
            renderDashboard();
            return;
        }
    }

    // Create demo users if none exist
    if (state.users.length === 0) {
        createDemoUsers();
    }

    // Render auth screen
    renderAuthScreen();
}

function createDemoUsers() {
    const demoUsers = [
        new User('alex_crypto', 'alex@example.com', 'password123', 2500),
        new User('sarah_trade', 'sarah@example.com', 'sarah456', 1800),
        new User('mike_wallet', 'mike@example.com', 'mike789', 3200),
        new User('lisa_funds', 'lisa@example.com', 'lisa012', 950)
    ];

    state.users = demoUsers;
    state.transactions = [
        new Transaction(demoUsers[0].id, demoUsers[1].id, 500, 'transfer', 'Оплата за услуги'),
        new Transaction(demoUsers[2].id, demoUsers[3].id, 300, 'transfer', 'Возврат за товар'),
        new Transaction(demoUsers[3].id, demoUsers[0].id, 1000, 'topup', 'Пополнение с карты'),
        new Transaction(demoUsers[1].id, demoUsers[2].id, 200, 'transfer', 'Бонус за рефералов')
    ];
    
    // Sort transactions by timestamp
    state.transactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

// ==========================================
// Auth Functions
// ==========================================
function handleLogin(username, password) {
    const user = state.users.find(u => u.username === username && u.password === password);
    
    if (user && user.isActive) {
        user.lastLogin = new Date().toISOString();
        state.currentUser = user;
        state.currentView = 'dashboard';
        
        // Save to storage
        const data = {
            users: state.users.map(u => u.toJSON()),
            transactions: state.transactions.map(t => t.toJSON()),
            currentUser: user.toJSON()
        };
        setStoredData(data);
        
        renderDashboard();
        return true;
    }
    
    showToast('Неверный логин или пароль', 'error');
    return false;
}

function handleRegister(username, email, password) {
    if (username.length < 3) {
        showToast('Логин должен содержать минимум 3 символа', 'warning');
        return false;
    }
    
    if (email.length < 5) {
        showToast('Неверный формат email', 'warning');
        return false;
    }
    
    if (password.length < 6) {
        showToast('Пароль должен содержать минимум 6 символов', 'warning');
        return false;
    }
    
    // Check if username already exists
    if (state.users.some(u => u.username === username)) {
        showToast('Логин уже занят', 'warning');
        return false;
    }
    
    const newUser = new User(username, email, password, 0);
    state.users.push(newUser);
    
    showToast(`Аккаунт успешно создан!`, 'success');
    
    // Save to storage
    const data = {
        users: state.users.map(u => u.toJSON()),
        transactions: state.transactions.map(t => t.toJSON())
    };
    setStoredData(data);
    
    return newUser;
}

function logout() {
    state.currentUser = null;
    state.currentView = 'auth';
    
    // Save to storage (without currentUser)
    const data = {
        users: state.users.map(u => u.toJSON()),
        transactions: state.transactions.map(t => t.toJSON())
    };
    setStoredData(data);
    
    renderAuthScreen();
    showToast('Вы вышли из системы', 'info');
}

// ==========================================
// Balance Functions
// ==========================================
function topUp(amount) {
    if (!amount || amount <= 0) {
        showToast('Некорректная сумма', 'warning');
        return false;
    }
    
    if (amount > 100000) {
        showToast('Максимальное пополнение — 100 000 ₽', 'warning');
        return false;
    }
    
    // Simulate top-up
    const user = state.currentUser;
    user.balance += amount;
    
    // Add transaction record
    const tx = new Transaction(user.id, user.id, amount, 'topup', `Пополнение: ${amount} ₽`);
    state.transactions.unshift(tx);
    
    showToast(`Кошелек пополнен на ${amount} ₽`, 'success');
    
    updateBalanceDisplay();
    
    // Save to storage
    const data = {
        users: state.users.map(u => u.toJSON()),
        transactions: state.transactions.map(t => t.toJSON())
    };
    setStoredData(data);
    
    return true;
}

function transfer(toId, amount) {
    if (!state.currentUser || !toId) {
        showToast('Некорректные данные', 'warning');
        return false;
    }
    
    if (amount <= 0) {
        showToast('Сумма должна быть больше 0', 'warning');
        return false;
    }
    
    if (amount > state.currentUser.balance) {
        showToast('Недостаточно средств на балансе', 'warning');
        return false;
    }
    
    const fromUser = state.currentUser;
    const toUser = state.users.find(u => u.id === toId);
    
    if (!toUser || !toUser.isActive) {
        showToast('Получатель не найден', 'warning');
        return false;
    }
    
    // Deduct from sender
    fromUser.balance -= amount;
    // Add to receiver
    toUser.balance += amount;
    
    // Add transaction records
    const txFrom = new Transaction(fromUser.id, toUser.id, amount, 'transfer', `Перевод: ${amount} ₽`);
    const txTo = new Transaction(toUser.id, fromUser.id, amount, 'transfer', `Получено: ${amount} ₽`);
    
    state.transactions.unshift(txFrom);
    state.transactions.unshift(txTo);
    
    showToast(`Переведено ${amount} ₽ пользователю ${toUser.username}`, 'success');
    
    updateBalanceDisplay();
    
    // Save to storage
    const data = {
        users: state.users.map(u => u.toJSON()),
        transactions: state.transactions.map(t => t.toJSON())
    };
    setStoredData(data);
    
    return true;
}

// ==========================================
// Rendering Functions
// ==========================================
function renderAuthScreen() {
    elements.currentUsername.textContent = '';
    elements.currentWalletId.textContent = '';
    
    elements.authScreen.classList.add('active');
    elements.dashboardScreen.classList.add('hidden');
    
    elements.loginTab.classList.add('active');
    elements.registerTab.classList.remove('active');
}

function renderDashboard() {
    if (!state.currentUser) return;
    
    elements.authScreen.classList.add('hidden');
    elements.dashboardScreen.classList.remove('hidden');
    
    // Update header
    elements.currentUsername.textContent = state.currentUser.username;
    elements.currentWalletId.textContent = state.currentUser.id;
    
    // Update balance display
    updateBalanceDisplay();
    
    // Render users list
    renderUsersList();
    
    // Render transactions
    renderTransactionsList();
}

function updateBalanceDisplay() {
    if (!state.currentUser) return;
    
    const balance = state.currentUser.balance;
    const formatted = balance.toLocaleString('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
    
    elements.balanceDisplay.textContent = formatted;
}

function renderUsersList() {
    const usersHtml = state.users.map(user => {
        const isMe = user.id === state.currentUser.id;
        const balanceClass = user.balance >= 1000 ? 'amount-success' :
                           user.balance >= 500 ? 'amount-warning' : 'amount-danger';
        
        return `
            <div class="user-card ${isMe ? 'active' : ''}" data-user-id="${user.id}">
                <div class="user-avatar">${user.username[0].toUpperCase()}</div>
                <div class="user-info">
                    <div class="user-name">${escapeHtml(user.username)}</div>
                    <div class="user-id">${user.id}</div>
                </div>
                <div class="user-balance">
                    <div class="balance ${balanceClass}">${user.balance.toLocaleString('ru-RU')} ₽</div>
                    <div class="status ${user.isActive ? 'online' : 'offline'}">
                        ${user.isActive ? 'Активен' : 'Блокирован'}
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    elements.usersGrid.innerHTML = usersHtml;
}

function renderTransactionsList() {
    const transactions = state.transactions.filter(t => 
        t.from === state.currentUser.id || t.to === state.currentUser.id
    );
    
    // Sort by timestamp descending
    transactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    const transactionsHtml = transactions.map(tx => {
        const icon = {
            'topup': '💰',
            'transfer': '💸'
        }[tx.type] || '📄';
        
        const amountClass = tx.from === state.currentUser.id ? 'outcome' : 'income';
        
        return `
            <div class="transaction-item">
                <div class="transaction-icon ${amountClass}">${icon}</div>
                <div class="transaction-details">
                    <div class="tx-title">
                        ${tx.from === state.currentUser.id 
                            ? `Отправлено ${escapeHtml(tx.to)}`
                            : `Получено от ${escapeHtml(tx.from)}`
                        }
                    </div>
                    <div class="tx-subtitle">${tx.type === 'topup' ? 'Пополнение' : 'Перевод'}</div>
                    ${tx.note ? `<div class="tx-note">${escapeHtml(tx.note)}</div>` : ''}
                </div>
                <div class="transaction-amount ${amountClass}">
                    <div class="amount">${tx.amount.toLocaleString('ru-RU')} ₽</div>
                    <div class="timestamp">${formatDate(tx.timestamp)}</div>
                </div>
            </div>
        `;
    }).join('');
    
    elements.transactionsList.innerHTML = transactionsHtml;
}

// ==========================================
// Event Handlers
// ==========================================
function setupEventListeners() {
    // Tab switching
    elements.loginTab.addEventListener('click', () => {
        elements.loginTab.classList.add('active');
        elements.registerTab.classList.remove('active');
        elements.loginForm.classList.add('active');
        elements.registerForm.classList.remove('active');
    });
    
    elements.registerTab.addEventListener('click', () => {
        elements.registerTab.classList.add('active');
        elements.loginTab.classList.remove('active');
        elements.registerForm.classList.add('active');
        elements.loginForm.classList.remove('active');
    });
    
    // Login form
    elements.loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = elements.loginForm.querySelector('#login-username')?.value?.trim() || '';
        const password = elements.loginForm.querySelector('#login-password')?.value?.trim() || '';
        
        if (handleLogin(username, password)) {
            showToast('Вход выполнен успешно', 'success');
        }
    });
    
    // Register form
    elements.registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = elements.registerForm.querySelector('#reg-username')?.value?.trim() || '';
        const email = elements.registerForm.querySelector('#reg-email')?.value?.trim() || '';
        const password = elements.registerForm.querySelector('#reg-password')?.value?.trim() || '';
        const confirm = elements.registerForm.querySelector('#reg-confirm')?.value?.trim() || '';
        
        if (handleRegister(username, email, password)) {
            // Switch to login tab
            elements.loginTab.click();
        }
    });
    
    // Logout
    if (elements.logoutBtn) {
        elements.logoutBtn.addEventListener('click', logout);
    }
    
    // Top-up button
    document.getElementById('top-up-btn')?.addEventListener('click', () => {
        document.getElementById('topup-modal').classList.add('active');
    });
    
    // Transfer button
    document.getElementById('transfer-btn')?.addEventListener('click', () => {
        document.getElementById('transfer-modal').classList.add('active');
    });
    
    // Close modals
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            if (modal) modal.classList.remove('active');
        });
    });
    
    // Close modals on backdrop click
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', () => {
            backdrop.closest('.modal').classList.remove('active');
        });
    });
    
    // Top-up form
    document.getElementById('topup-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const amount = parseFloat(document.getElementById('topup-amount').value);
        
        if (topUp(amount)) {
            document.getElementById('topup-modal').classList.remove('active');
            document.getElementById('topup-amount').value = '';
            updateBalanceDisplay();
        }
    });
    
    // Transfer form
    document.getElementById('transfer-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const toId = document.getElementById('transfer-to').value.trim();
        const amount = parseFloat(document.getElementById('transfer-amount').value);
        
        if (transfer(toId, amount)) {
            document.getElementById('transfer-modal').classList.remove('active');
            document.getElementById('transfer-to').value = '';
            document.getElementById('transfer-amount').value = '';
            updateBalanceDisplay();
        }
    });
    
    // Click on user card to view details
    document.querySelectorAll('.user-card').forEach(card => {
        card.addEventListener('click', () => {
            const userId = card.dataset.userId;
            const user = state.users.find(u => u.id === userId);
            
            if (user) {
                showToast(`Пользователь: ${user.username} (ID: ${user.id}) — Баланс: ${user.balance.toLocaleString('ru-RU')} ₽`, 'info');
            }
        });
    });
    
    // Keyboard shortcut for logout (Esc)
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && document.querySelector('.modal.active')) {
            document.querySelector('.modal.active').classList.remove('active');
        }
    });
}

// ==========================================
// Utility Functions
// ==========================================
function formatDate(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

function formatCurrency(amount) {
    return amount.toLocaleString('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    });
}

// ==========================================
// Initialize
// ==========================================
init();
setupEventListeners();

// ==========================================
// Export for potential future use
// ==========================================
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        state,
        User,
        Transaction,
        getStoredData,
        setStoredData,
        handleLogin,
        handleRegister,
        logout,
        topUp,
        transfer,
        renderDashboard,
        renderUsersList,
        renderTransactionsList
    };
}
