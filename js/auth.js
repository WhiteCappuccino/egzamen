// Функция отображения ошибок
function showErrors(errors, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    container.innerHTML = '';
    errors.forEach(error => {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = error;
        container.appendChild(errorDiv);
    });
}

// Валидация логина (латиница и цифры, минимум 6 символов)
function validateLogin(login) {
    if (!login || login.length < 6) {
        return 'Логин должен содержать минимум 6 символов';
    }
    if (!/^[a-zA-Z0-9]+$/.test(login)) {
        return 'Логин должен содержать только латиницу и цифры';
    }
    return null;
}

// Валидация пароля (минимум 8 символов)
function validatePassword(password) {
    if (!password || password.length < 8) {
        return 'Пароль должен содержать минимум 8 символов';
    }
    return null;
}

// Валидация ФИО (кириллица и пробелы)
function validateFullName(fullName) {
    if (!fullName || !/^[а-яёА-ЯЁ\s]+$/.test(fullName)) {
        return 'ФИО должно содержать только кириллицу и пробелы';
    }
    return null;
}

// Валидация телефона (формат 8(XXX)XXX-XX-XX)
function validatePhone(phone) {
    if (!phone || !/^8\(\d{3}\)\d{3}-\d{2}-\d{2}$/.test(phone)) {
        return 'Телефон должен быть в формате 8(XXX)XXX-XX-XX';
    }
    return null;
}

// Валидация email
function validateEmail(email) {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return 'Email должен быть в правильном формате';
    }
    return null;
}

// Функция регистрации пользователя
async function register() {
    const login = document.getElementById('login')?.value || document.getElementById('name')?.value;
    const password = document.getElementById('password').value;
    const fullName = document.getElementById('fio')?.value || document.getElementById('fullName')?.value;
    const phone = document.getElementById('phone').value;
    const email = document.getElementById('email').value;
    
    // Клиентская валидация
    const errors = [];
    const loginError = validateLogin(login);
    if (loginError) errors.push(loginError);
    
    const passwordError = validatePassword(password);
    if (passwordError) errors.push(passwordError);
    
    const fullNameError = validateFullName(fullName);
    if (fullNameError) errors.push(fullNameError);
    
    const phoneError = validatePhone(phone);
    if (phoneError) errors.push(phoneError);
    
    const emailError = validateEmail(email);
    if (emailError) errors.push(emailError);
    
    if (errors.length > 0) {
        showErrors(errors, 'register-errors');
        return;
    }
    
    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({ login, password, fullName, phone, email })
        });

        const data = await response.json();

        if (response.ok) {
            alert('Регистрация прошла успешно! Теперь вы можете войти.');
            window.location.href = '/pages/auth/sign/index.html';
        } else {
            showErrors(data.errors || [data.error], 'register-errors');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showErrors(['Произошла ошибка при регистрации'], 'register-errors');
    }
}

// Функция входа пользователя
async function login() {
    const login = document.getElementById('login').value;
    const password = document.getElementById('password').value;
    
    const errors = [];
    if (!login) {
        errors.push('Введите логин');
    }
    if (!password) {
        errors.push('Введите пароль');
    }
    
    if (errors.length > 0) {
        showErrors(errors, 'login-errors');
        return;
    }

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({ login, password })
        });

        const data = await response.json();

        if (response.ok) {
            if (data.success) {
                window.location.href = data.redirect;
            }
        } else {
            showErrors(data.errors || [data.error], 'login-errors');
        }
    } catch (error) {
        console.error('Ошибка входа:', error);
        showErrors(['Произошла ошибка при входе'], 'login-errors');
    }
}

// Функция выхода пользователя
async function logout() {
    try {
        const response = await fetch('/api/logout', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include'
        });

        if (response.ok) {
            window.location.href = '/pages/auth/sign/index.html';
        }
    } catch (error) {
        console.error('Ошибка:', error);
        window.location.href = '/pages/auth/sign/index.html';
    }
}

// Функция проверки авторизации
async function checkAuth() {
    try {
        const response = await fetch('/api/auth/check', {
            credentials: 'include'
        });
        const data = await response.json();
        
        if (!data.authenticated) {
            window.location.href = '/pages/auth/sign/index.html';
        }
        
        return data;
    } catch (error) {
        console.error('Ошибка:', error);
        window.location.href = '/pages/auth/sign/index.html';
    }
}

// Добавление обработчиков событий
document.addEventListener('DOMContentLoaded', function() {
    // Маска для телефона (формат 8(XXX)XXX-XX-XX)
    const phoneInputs = document.querySelectorAll('input[type="tel"]');
    
    phoneInputs.forEach(input => {
        input.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            let formattedValue = '';
            
            if (value.length > 0) {
                if (value[0] !== '8' && value[0] !== '7') {
                    value = '8' + value;
                }
                if (value[0] === '7') {
                    value = '8' + value.substring(1);
                }
                
                formattedValue = '8';
                if (value.length > 1) {
                    formattedValue += '(' + value.substring(1, 4);
                }
                if (value.length > 4) {
                    formattedValue += ')' + value.substring(4, 7);
                }
                if (value.length > 7) {
                    formattedValue += '-' + value.substring(7, 9);
                }
                if (value.length > 9) {
                    formattedValue += '-' + value.substring(9, 11);
                }
            }
            
            e.target.value = formattedValue;
        });
        
        input.addEventListener('focus', function(e) {
            if (e.target.value === '') {
                e.target.value = '8';
            }
        });
        
        input.addEventListener('blur', function(e) {
            if (e.target.value === '8') {
                e.target.value = '';
            }
        });
    });
    
    // Для страницы регистрации
    const registerForm = document.querySelector('.auth-form');
    if (registerForm && window.location.pathname.includes('register')) {
        registerForm.addEventListener('submit', function(e) {
            e.preventDefault();
            register();
        });
        
        if (!document.getElementById('register-errors')) {
            const errorContainer = document.createElement('div');
            errorContainer.id = 'register-errors';
            registerForm.insertBefore(errorContainer, registerForm.firstChild);
        }
    }
    
    // Для страницы входа
    if (registerForm && window.location.pathname.includes('sign')) {
        registerForm.addEventListener('submit', function(e) {
            e.preventDefault();
            login();
        });
        
        if (!document.getElementById('login-errors')) {
            const errorContainer = document.createElement('div');
            errorContainer.id = 'login-errors';
            registerForm.insertBefore(errorContainer, registerForm.firstChild);
        }
    }
});
