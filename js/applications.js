// Загрузка заявок пользователя
async function loadUserApplications() {
    try {
        const res = await fetch('/api/applications', { credentials: 'include' });
        const applications = await res.json();
        const container = document.getElementById('applications-container');
        if (!container) return;
        container.innerHTML = '';
        if (!applications.length) {
            container.innerHTML = '<p>У вас пока нет заявок на обучение</p>';
            return;
        }
        applications.forEach(app => {
            const startDate = new Date(app.start_date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
            const card = document.createElement('div');
            card.className = 'obj';
            const review = app.status === 'Обучение завершено' && !app.has_review
                ? `<div class="review-section"><button class="review-btn" onclick="showReviewForm(${app.id})">Оставить отзыв</button></div>`
                : app.has_review ? '<div class="review-section"><p class="review-note">Отзыв оставлен</p></div>' : '';
            card.innerHTML = `
                <div class="number">Заявка номер ${app.id}</div>
                <div class="course">Курс: ${app.course_name}</div>
                <div class="date">Дата начала: ${startDate}</div>
                <div class="payment">Способ оплаты: ${app.payment_method}</div>
                <div class="status">Статус: ${app.status}</div>
                ${review}
            `;
            container.appendChild(card);
        });
    } catch (e) {
        console.error('Ошибка загрузки заявок:', e);
    }
}

// Загрузка курсов для формы создания заявки
async function loadCourses() {
    try {
        const res = await fetch('/api/courses', { credentials: 'include' });
        const courses = await res.json();
        const select = document.getElementById('course');
        if (!select) return;
        select.innerHTML = '<option value="">Выберите курс</option>';
        courses.forEach(c => {
            const option = document.createElement('option');
            option.value = c.id;
            option.textContent = c.name;
            select.appendChild(option);
        });
    } catch (e) {
        console.error('Ошибка загрузки курсов:', e);
    }
}

// Создание новой заявки на обучение
async function createApplication() {
    const courseId = document.getElementById('course').value;
    const startDate = document.getElementById('startDate').value;
    const paymentMethod = document.getElementById('paymentMethod').value;
    
    if (!courseId || !startDate || !paymentMethod) {
        alert('Пожалуйста, заполните все поля');
        return;
    }
    
    try {
        const response = await fetch('/api/applications', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                courseId: parseInt(courseId),
                startDate: startDate,
                paymentMethod: paymentMethod
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showToast('Заявка успешно отправлена', 'success');
            window.location.href = '/index.html';
        } else {
            const errors = data.errors || [data.error || 'Ошибка при создании заявки'];
            showToast(errors.join('\n'), 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showToast('Произошла ошибка при создании заявки', 'error');
    }
}

// Показать форму отзыва
function showReviewForm(applicationId) {
    const form = document.createElement('div');
    form.className = 'review-form-overlay';
    form.innerHTML = `
        <div class="review-form">
            <h3>Оставить отзыв</h3>
            <div class="form-group">
                <label for="rating">Оценка (1-5):</label>
                <select id="reviewRating" name="reviewRating" required>
                    <option value="">Выберите оценку</option>
                    <option value="5">5 - Отлично</option>
                    <option value="4">4 - Хорошо</option>
                    <option value="3">3 - Удовлетворительно</option>
                    <option value="2">2 - Плохо</option>
                    <option value="1">1 - Очень плохо</option>
                </select>
            </div>
            <div class="form-group">
                <label for="comment">Комментарий:</label>
                <textarea id="reviewComment" name="reviewComment" rows="4"></textarea>
            </div>
            <div class="form-actions">
                <button onclick="submitReview(${applicationId})">Отправить</button>
                <button onclick="closeReviewForm()">Отмена</button>
            </div>
        </div>
    `;
    document.body.appendChild(form);
}

// Закрыть форму отзыва
function closeReviewForm() {
    const overlay = document.querySelector('.review-form-overlay');
    if (overlay) {
        overlay.remove();
    }
}

// Отправить отзыв
async function submitReview(applicationId) {
    const rating = parseInt(document.getElementById('reviewRating').value);
    const comment = document.getElementById('reviewComment').value;
    
    if (!rating) {
        alert('Пожалуйста, выберите оценку');
        return;
    }
    
    try {
        const response = await fetch('/api/reviews', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                applicationId: applicationId,
                rating: rating,
                comment: comment
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showToast('Отзыв отправлен', 'success');
            closeReviewForm();
            loadUserApplications();
        } else {
            const errors = data.errors || [data.error || 'Ошибка при отправке отзыва'];
            showToast(errors.join('\n'), 'error');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        showToast('Произошла ошибка при отправке отзыва', 'error');
    }
}

// Простое уведомление без системных окон
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    requestAnimationFrame(() => toast.classList.add('show'));
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 200);
    }, 2500);
}

// Добавление обработчиков событий
document.addEventListener('DOMContentLoaded', function() {
    // Для страницы заявок
    const pathname = window.location.pathname;
    const isMainPage = (pathname === '/' || pathname.endsWith('/index.html')) &&
        !pathname.includes('auth') &&
        !pathname.includes('admin') &&
        !pathname.includes('create');

    if (isMainPage) {
        checkAuth().then(() => {
            loadUserApplications();
            
            const createBtn = document.querySelector('.create');
            if (createBtn) {
                createBtn.addEventListener('click', function() {
                    window.location.href = '/pages/create/index.html';
                });
            }
        });
    }
    
    // Для страницы создания заявки
    if (window.location.pathname.includes('create')) {
        checkAuth().then(() => {
            loadCourses();
            
            // Маска для даты (формат ДД.ММ.ГГГГ)
            const dateInput = document.getElementById('startDate');
            if (dateInput) {
                dateInput.addEventListener('input', function(e) {
                    let value = e.target.value.replace(/\D/g, '');
                    let formattedValue = '';
                    
                    if (value.length > 0) {
                        formattedValue = value.substring(0, 2);
                        if (value.length > 2) {
                            formattedValue += '.' + value.substring(2, 4);
                        }
                        if (value.length > 4) {
                            formattedValue += '.' + value.substring(4, 8);
                        }
                    }
                    
                    e.target.value = formattedValue;
                });
            }
            
            const form = document.querySelector('.auth-form');
            if (form) {
                form.addEventListener('submit', function(e) {
                    e.preventDefault();
                    createApplication();
                });
            }
        });
    }
});
