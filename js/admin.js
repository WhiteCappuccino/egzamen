let currentPage = 1;
let currentStatusFilter = '';

// Загрузка всех заявок для админ-панели
async function loadAllApplications(page = 1, statusFilter = '') {
    try {
        const params = new URLSearchParams();
        if (statusFilter) params.append('status', statusFilter);
        params.append('page', page);
        params.append('limit', 10);
        
        const response = await fetch(`/api/admin/applications?${params.toString()}`, { credentials: 'include' });
        const data = await response.json();
        
        const container = document.querySelector('.container');
        if (!container) return;
        
        container.innerHTML = '';
        
        if (data.applications.length === 0) {
            container.innerHTML = '<p>Заявок пока нет</p>';
            return;
        }
        
        data.applications.forEach(application => {
            const appDiv = document.createElement('div');
            appDiv.className = 'obj';
            
            // Форматирование даты из YYYY-MM-DD в ДД.ММ.ГГГГ
            const startDate = new Date(application.start_date);
            const formattedDate = startDate.toLocaleDateString('ru-RU', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });
            
            // Определение цвета статуса
            let statusClass = 'status-new';
            if (application.status === 'Идет обучение') {
                statusClass = 'status-in-progress';
            } else if (application.status === 'Обучение завершено') {
                statusClass = 'status-completed';
            }
            
            appDiv.innerHTML = `
                <div class="number">Заявка номер ${application.id}</div>
                <div class="customer">Пользователь: ${application.full_name}</div>
                <div class="email">Email: ${application.email}</div>
                <div class="phone">Телефон: ${application.phone}</div>
                <div class="course">Курс: ${application.course_name}</div>
                <div class="date">Дата начала: ${formattedDate}</div>
                <div class="payment">Способ оплаты: ${application.payment_method}</div>
                <div class="status ${statusClass}">Статус: ${application.status}</div>
                <div class="status-controls">
                    <select class="status-select" id="status-${application.id}" name="status-${application.id}" onchange="updateApplicationStatus(${application.id}, this.value)">
                        <option value="Новая" ${application.status === 'Новая' ? 'selected' : ''}>Новая</option>
                        <option value="Идет обучение" ${application.status === 'Идет обучение' ? 'selected' : ''}>Идет обучение</option>
                        <option value="Обучение завершено" ${application.status === 'Обучение завершено' ? 'selected' : ''}>Обучение завершено</option>
                    </select>
                </div>
            `;
            container.appendChild(appDiv);
        });
        
        // Добавление пагинации
        if (data.pagination.pages > 1) {
            const pagination = createPagination(data.pagination);
            container.appendChild(pagination);
        }
        
        currentPage = page;
        currentStatusFilter = statusFilter;
    } catch (error) {
        console.error('Ошибка загрузки заявок:', error);
        if (error.message.includes('403')) {
            alert('Доступ запрещен. Требуются права администратора.');
            window.location.href = '/pages/auth/sign/index.html';
        }
    }
}

// Создание пагинации
function createPagination(pagination) {
    const paginationDiv = document.createElement('div');
    paginationDiv.className = 'pagination';
    
    const prevBtn = document.createElement('button');
    prevBtn.textContent = 'Назад';
    prevBtn.disabled = pagination.page === 1;
    prevBtn.onclick = () => loadAllApplications(pagination.page - 1, currentStatusFilter);
    paginationDiv.appendChild(prevBtn);
    
    const pageInfo = document.createElement('span');
    pageInfo.textContent = `Страница ${pagination.page} из ${pagination.pages}`;
    pageInfo.className = 'page-info';
    paginationDiv.appendChild(pageInfo);
    
    const nextBtn = document.createElement('button');
    nextBtn.textContent = 'Вперед';
    nextBtn.disabled = pagination.page === pagination.pages;
    nextBtn.onclick = () => loadAllApplications(pagination.page + 1, currentStatusFilter);
    paginationDiv.appendChild(nextBtn);
    
    return paginationDiv;
}

// Обновление статуса заявки
async function updateApplicationStatus(applicationId, newStatus) {
    try {
        const response = await fetch(`/api/admin/applications/${applicationId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({ status: newStatus })
        });

        const data = await response.json();
        if (response.ok && data.success) {
            // Показываем всплывающее сообщение
            showNotification(`Статус заявки изменен на "${newStatus}"`, 'success');
            loadAllApplications(currentPage, currentStatusFilter);
        } else {
            const message = data.errors?.join(', ') || data.error || 'Неизвестная ошибка';
            showNotification('Ошибка при изменении статуса: ' + message, 'error');
        }
    } catch (error) {
        console.error('Ошибка обновления статуса:', error);
        showNotification('Ошибка при изменении статуса заявки', 'error');
    }
}

// Показать уведомление
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Применение фильтра по статусу
function applyStatusFilter() {
    const filterSelect = document.getElementById('statusFilter');
    if (filterSelect) {
        const status = filterSelect.value;
        currentStatusFilter = status;
        loadAllApplications(1, status);
    }
}

// Проверка прав администратора
async function checkAdminAuth() {
    try {
        const response = await fetch('/api/auth/check', { credentials: 'include' });
        const data = await response.json();
        
        if (!data.authenticated || data.login !== 'Admin') {
            alert('Доступ запрещен! Требуются права администратора.');
            window.location.href = '/pages/auth/sign/index.html';
            return false;
        }
        
        return true;
    } catch (error) {
        console.error('Ошибка проверки авторизации:', error);
        window.location.href = '/pages/auth/sign/index.html';
        return false;
    }
}

// Добавление обработчиков событий
document.addEventListener('DOMContentLoaded', function() {
    if (window.location.pathname.includes('admin')) {
        checkAdminAuth().then(auth => {
            if (auth) {
                // Создание фильтра по статусу
                const header = document.querySelector('.header');
                if (header) {
                    const filterDiv = document.createElement('div');
                    filterDiv.className = 'admin-filters';
                    filterDiv.innerHTML = `
                        <label for="statusFilter">Фильтр по статусу:</label>
                        <select id="statusFilter" onchange="applyStatusFilter()">
                            <option value="">Все заявки</option>
                            <option value="Новая">Новая</option>
                            <option value="Идет обучение">Идет обучение</option>
                            <option value="Обучение завершено">Обучение завершено</option>
                        </select>
                    `;
                    header.appendChild(filterDiv);
                }
                
                loadAllApplications();
            }
        });
    }
});
