// --- CLIENT-SIDE JAVASCRIPT ---
let currentUser = null;
let authToken = null;

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('auth-form');
    const output = document.getElementById('output');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const name = document.getElementById('name').value.trim();

        if (!username || !password || !name) {
            alert('Все поля обязательны!');
            return;
        }

        try {
            const response = await fetch('/api/auth', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();

            if (response.ok) {
                console.log('✅ Authenticated as:', data.username);
                currentUser = data;
                authToken = data.token;

                // Обновляем интерфейс
                updateUI(data);

                if (data.isAdmin) {
                    alert(`Добро пожаловать, ${data.username}! 🎩 Вы администратор.`);
                } else {
                    alert(`Добро пожаловать, ${data.username}! 💎 Ваш баланс: ${data.points.toLocaleString()} баллов`);
                }
            } else {
                console.error('❌ Auth failed:', data.error);
                alert(`Ошибка: ${data.error}`);
            }
        } catch (err) {
            console.error('❌ Network error:', err);
            alert('Ошибка сети: ' + err.message);
        }
    });

    // Кнопка для проверки баланса
    const checkBalanceBtn = document.createElement('button');
    checkBalanceBtn.textContent = '📊 Проверить баланс';
    checkBalanceBtn.id = 'check-balance-btn';
    document.body.appendChild(checkBalanceBtn);

    checkBalanceBtn.addEventListener('click', async () => {
        if (!currentUser) {
            alert('Сначала войдите в систему!');
            return;
        }

        try {
            const response = await fetch('/api/points', {
                method: 'GET',
                headers: { 'Authorization': `Bearer ${authToken}` }
            });

            const data = await response.json();
            if (response.ok) {
                const points = new Intl.NumberFormat('ru-RU', {
                    style: 'currency',
                    currency: 'RUB',
                    minimumFractionDigits: 0
                }).format(data.points);

                alert(`💎 Ваш баланс: ${points}\n\nАккаунт: ${data.username}\nСтатус: ${data.isAdmin ? 'Администратор' : 'Обычный пользователь'}`);
            }
        } catch (err) {
            console.error('❌ Error fetching balance:', err);
        }
    });

    // Кнопка для перевода
    const transferBtn = document.createElement('button');
    transferBtn.textContent = '💸 Перевести баллы';
    transferBtn.id = 'transfer-btn';
    document.body.appendChild(transferBtn);

    transferBtn.addEventListener('click', async () => {
        if (!currentUser) {
            alert('Сначала войдите в систему!');
            return;
        }

        const toUsername = prompt('Введите username получателя:');
        const amount = parseFloat(prompt(`Введите сумму (у вас ${currentUser.points.toLocaleString()} баллов):`));

        if (!toUsername || isNaN(amount) || amount <= 0) {
            alert('Некорректные данные!');
            return;
        }

        try {
            const response = await fetch('/api/transfer', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authToken}`
                },
                body: JSON.stringify({ to: toUsername, amount: amount })
            });

            const data = await response.json();
            if (response.ok) {
                alert(`✅ Перевод успешен!\n\nОтправлено: ${amount.toLocaleString()} баллов\n\nОтправитель: ${data.from}\nПолучатель: ${data.to}\n\nНовый баланс: ${data.fromBalance.toLocaleString()} баллов`);
            } else {
                alert(`Ошибка: ${data.error}`);
            }
        } catch (err) {
            console.error('❌ Error transferring:', err);
        }
    });

    // Кнопка для просмотра транзакций
    const transactionsBtn = document.createElement('button');
    transactionsBtn.textContent = '📜 История транзакций';
    transactionsBtn.id = 'transactions-btn';
    document.body.appendChild(transactionsBtn);

    transactionsBtn.addEventListener('click', async () => {
        if (!currentUser) return;

        try {
            const response = await fetch('/api/transactions', {
                method: 'GET',
                headers: { 'Authorization': `Bearer ${authToken}` }
            });

            const data = await response.json();
            if (response.ok) {
                displayTransactions(data.transactions);
            }
        } catch (err) {
            console.error('❌ Error fetching transactions:', err);
        }
    });
});

// --- UI HELPER FUNCTIONS ---
function updateUI(data) {
    // Обновляем заголовок
    document.title = `${data.username} | Secure Auth System`;

    // Скрываем форму
    document.getElementById('auth-form').style.display = 'none';

    // Показываем баланс
    const points = new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        minimumFractionDigits: 0
    }).format(data.points);

    // Добавляем информацию о пользователе
    const infoDiv = document.createElement('div');
    infoDiv.id = 'user-info';
    infoDiv.innerHTML = `
        <h2>👤 ${data.username} ${data.isAdmin ? '🎩 Администратор' : ''}</h2>
        <p>Имя: ${data.name}</p>
        <p>💎 Баланс: <strong>${points}</strong></p>
        <p>📅 Создан: ${formatDate(data.createdAt)}</p>
        <hr>
    `;
    document.getElementById('output').appendChild(infoDiv);

    // Добавляем кнопку регистрации
    const registerForm = document.createElement('form');
    registerForm.id = 'register-form';
    registerForm.innerHTML = `
        <h3>🆕 Регистрация нового аккаунта</h3>
        <form id="register-form-inner">
            <label>Username: <input type="text" id="reg-username" required></label><br>
            <label>Password: <input type="password" id="reg-password" required></label><br>
            <label>Name: <input type="text" id="reg-name" required></label><br>
            <button type="submit">Регистрация</button>
        </form>
    `;
    document.getElementById('output').appendChild(registerForm);

    // Обработчик регистрации
    registerForm.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('reg-username').value.trim();
        const password = document.getElementById('reg-password').value;
        const name = document.getElementById('reg-name').value.trim();

        try {
            const response = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password, name })
            });

            const data = await response.json();
            if (response.ok) {
                alert(`✅ Регистрация успешна!\nUsername: ${data.username}\nPoints: ${data.points.toLocaleString()}`);
            } else {
                alert(`Ошибка: ${data.error}`);
            }
        } catch (err) {
            console.error('❌ Registration error:', err);
        }
    });
}

function displayTransactions(transactions) {
    const infoDiv = document.getElementById('user-info');
    const txDiv = document.createElement('div');
    txDiv.id = 'transactions-panel';
    txDiv.innerHTML = `<h3>📜 История транзакций</h3>`;
    infoDiv.appendChild(txDiv);

    if (!transactions || transactions.length === 0) {
        txDiv.innerHTML += '<p>Нет транзакций.</p>';
        return;
    }

    transactions.forEach(tx => {
        const txEl = document.createElement('div');
        txEl.style.padding = '8px';
        txEl.style.borderBottom = '1px solid #ddd';
        txEl.innerHTML = `
            <strong>${tx.timestamp}</strong><br>
            ${tx.from} → ${tx.to}: ${tx.amount.toLocaleString()} баллов<br>
            <small>ID: ${tx.id}</small>
        `;
        txDiv.appendChild(txEl);
    });
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}
