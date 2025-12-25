const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cors({ origin: true, credentials: true }));
app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

// Настройка сессий
app.use(session({
    secret: 'korokki-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, sameSite: 'lax', path: '/' }
}));

// Подключение к базе данных
const db = new Database('./koroknet.db');

// Инициализация базы данных
// Создание таблиц
db.exec(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    login TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

db.exec(`CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

db.exec(`CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    start_date DATE NOT NULL,
    payment_method TEXT NOT NULL CHECK(payment_method IN ('наличными', 'переводом по номеру телефона')),
    status TEXT NOT NULL DEFAULT 'Новая' CHECK(status IN ('Новая', 'Идет обучение', 'Обучение завершено')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
)`);

db.exec(`CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    application_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    rating INTEGER CHECK(rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(application_id)
)`);

// Добавление администратора (логин: Admin, пароль: KorokNET)
const adminExists = db.prepare('SELECT COUNT(*) as count FROM users WHERE login = ?').get('Admin');
if (adminExists.count === 0) {
    const hash = bcrypt.hashSync('KorokNET', 10);
    db.prepare('INSERT INTO users (login, password, full_name, phone, email) VALUES (?, ?, ?, ?, ?)')
        .run('Admin', hash, 'Администратор', '8(000)000-00-00', 'admin@korokki.ru');
}

// Добавление курсов
const courses = [
    ['Основы алгоритмизации и программирования', 'Курс по основам программирования и алгоритмам'],
    ['Основы веб-дизайна', 'Курс по созданию веб-дизайна и интерфейсов'],
    ['Основы проектирования баз данных', 'Курс по проектированию и работе с базами данных']
];

const insertCourse = db.prepare('INSERT OR IGNORE INTO courses (name, description) VALUES (?, ?)');
courses.forEach(course => {
    insertCourse.run(course);
});

// Маршруты для страниц
app.get('/', isAuthenticated, (req, res) => {
    try {
        res.sendFile(path.join(__dirname, 'pages', 'home', 'index.html'));
    } catch (err) {
        console.error('Ошибка отправки главной страницы:', err);
        res.status(500).send('Ошибка сервера');
    }
});

app.get('/index.html', isAuthenticated, (req, res) => {
    try {
        res.sendFile(path.join(__dirname, 'pages', 'home', 'index.html'));
    } catch (err) {
        console.error('Ошибка отправки index.html:', err);
        res.status(500).send('Ошибка сервера');
    }
});

app.get('/pages/auth/sign/index.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'pages/auth/sign/index.html'));
});

app.get('/pages/auth/register/index.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'pages/auth/register/index.html'));
});

app.get('/pages/create/index.html', isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'pages/create/index.html'));
});

app.get('/pages/admin/index.html', isAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'pages/admin/index.html'));
});

// Роуты для статических файлов
app.use('/styles', express.static(path.join(__dirname, 'styles')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/public', express.static(path.join(__dirname, 'public')));

// Middleware для проверки авторизации
function isAuthenticated(req, res, next) {
    if (req.session.userId) {
        next();
    } else {
        res.redirect('/pages/auth/sign/index.html');
    }
}

// Middleware для проверки администратора
function isAdmin(req, res, next) {
    if (req.session.userId && req.session.login === 'Admin') {
        next();
    } else {
        res.status(403).json({ error: 'Доступ запрещен' });
    }
}

// API роуты

// Регистрация
app.post('/api/register', (req, res) => {
    const { login, password, fullName, phone, email } = req.body;
    
    // Валидация
    const errors = [];
    
    // Логин: латиница и цифры, минимум 6 символов
    if (!login || !/^[a-zA-Z0-9]{6,}$/.test(login)) {
        errors.push('Логин должен содержать минимум 6 символов (только латиница и цифры)');
    }
    
    // Пароль: минимум 8 символов
    if (!password || password.length < 8) {
        errors.push('Пароль должен содержать минимум 8 символов');
    }
    
    // ФИО: кириллица и пробелы
    if (!fullName || !/^[а-яёА-ЯЁ\s]+$/.test(fullName)) {
        errors.push('ФИО должно содержать только кириллицу и пробелы');
    }
    
    // Телефон: формат 8(XXX)XXX-XX-XX
    if (!phone || !/^8\(\d{3}\)\d{3}-\d{2}-\d{2}$/.test(phone)) {
        errors.push('Телефон должен быть в формате 8(XXX)XXX-XX-XX');
    }
    
    // Email: стандартный формат
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push('Email должен быть в правильном формате');
    }

    if (errors.length > 0) {
        return res.status(400).json({ errors });
    }

    try {
        // Хеширование пароля
        const hash = bcrypt.hashSync(password, 10);

        // Добавление пользователя
        const stmt = db.prepare('INSERT INTO users (login, password, full_name, phone, email) VALUES (?, ?, ?, ?, ?)');
        const result = stmt.run(login, hash, fullName, phone, email);
        
        res.json({ success: true, message: 'Пользователь успешно зарегистрирован' });
    } catch (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ errors: ['Логин или email уже существуют'] });
        }
        res.status(500).json({ error: 'Ошибка базы данных' });
    }
});

// Авторизация
app.post('/api/login', (req, res) => {
    const { login, password } = req.body;

    if (!login || !password) {
        return res.status(400).json({ errors: ['Логин и пароль обязательны'] });
    }

    try {
        const user = db.prepare('SELECT * FROM users WHERE login = ?').get(login);

        if (!user) {
            return res.status(401).json({ errors: ['Неверный логин или пароль'] });
        }

        const result = bcrypt.compareSync(password, user.password);

        if (!result) {
            return res.status(401).json({ errors: ['Неверный логин или пароль'] });
        }

        req.session.userId = user.id;
        req.session.login = user.login;
        
        if (user.login === 'Admin') {
            res.json({ success: true, redirect: '/pages/admin/index.html' });
        } else {
            res.json({ success: true, redirect: '/index.html' });
        }
    } catch (err) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Получение курсов
app.get('/api/courses', (req, res) => {
    try {
        const courses = db.prepare('SELECT * FROM courses ORDER BY name').all();
        res.json(courses);
    } catch (err) {
        res.status(500).json({ error: 'Ошибка базы данных' });
    }
});

// Создание заявки на обучение
app.post('/api/applications', isAuthenticated, (req, res) => {
    const { courseId, startDate, paymentMethod } = req.body;
    const userId = req.session.userId;

    const errors = [];
    
    if (!courseId) {
        errors.push('Необходимо выбрать курс');
    }
    
    if (!startDate) {
        errors.push('Необходимо указать дату начала обучения');
    } else {
        // Проверка формата даты ДД.ММ.ГГГГ
        if (!/^\d{2}\.\d{2}\.\d{4}$/.test(startDate)) {
            errors.push('Дата должна быть в формате ДД.ММ.ГГГГ');
        }
    }
    
    if (!paymentMethod || !['наличными', 'переводом по номеру телефона'].includes(paymentMethod)) {
        errors.push('Необходимо выбрать способ оплаты');
    }

    if (errors.length > 0) {
        return res.status(400).json({ errors });
    }

    try {
        // Преобразование даты из ДД.ММ.ГГГГ в YYYY-MM-DD
        const [day, month, year] = startDate.split('.');
        const sqlDate = `${year}-${month}-${day}`;
        
        const stmt = db.prepare('INSERT INTO applications (user_id, course_id, start_date, payment_method) VALUES (?, ?, ?, ?)');
        const result = stmt.run(userId, courseId, sqlDate, paymentMethod);
        res.json({ success: true, applicationId: result.lastInsertRowid });
    } catch (err) {
        console.error('Ошибка создания заявки:', err);
        res.status(500).json({ error: 'Ошибка базы данных' });
    }
});

// Получение заявок пользователя
app.get('/api/applications', isAuthenticated, (req, res) => {
    const userId = req.session.userId;
    
    try {
        const applications = db.prepare(`SELECT a.*, c.name as course_name, 
                (SELECT COUNT(*) FROM reviews WHERE application_id = a.id) as has_review
                FROM applications a 
                JOIN courses c ON a.course_id = c.id 
                WHERE a.user_id = ? 
                ORDER BY a.created_at DESC`).all(userId);
        res.json(applications);
    } catch (err) {
        console.error('Ошибка получения заявок:', err);
        res.status(500).json({ error: 'Ошибка базы данных' });
    }
});

// Получение всех заявок (для админа)
app.get('/api/admin/applications', isAdmin, (req, res) => {
    try {
        const statusFilter = req.query.status || '';
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;
        
        let query = `SELECT a.*, c.name as course_name, u.full_name, u.email, u.phone,
                (SELECT COUNT(*) FROM reviews WHERE application_id = a.id) as has_review
                FROM applications a 
                JOIN courses c ON a.course_id = c.id 
                JOIN users u ON a.user_id = u.id`;
        
        const params = [];
        if (statusFilter) {
            query += ' WHERE a.status = ?';
            params.push(statusFilter);
        }
        
        query += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);
        
        const applications = db.prepare(query).all(...params);
        
        // Получение общего количества
        let countQuery = 'SELECT COUNT(*) as total FROM applications';
        const countParams = [];
        if (statusFilter) {
            countQuery += ' WHERE status = ?';
            countParams.push(statusFilter);
        }
        const total = db.prepare(countQuery).get(...countParams).total;
        
        res.json({ 
            applications, 
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (err) {
        console.error('Ошибка получения заявок:', err);
        res.status(500).json({ error: 'Ошибка базы данных' });
    }
});

// Изменение статуса заявки (для админа) - поддержка PUT и POST
function handleStatusUpdate(req, res) {
    // Принимаем статус как из тела JSON, так и из query на случай проблем с парсингом тела
    const status = req.body.status || req.query.status;
    const applicationId = req.params.id;

    if (!['Новая', 'Идет обучение', 'Обучение завершено'].includes(status)) {
        return res.status(400).json({ errors: ['Неверный статус'] });
    }

    try {
        const stmt = db.prepare('UPDATE applications SET status = ? WHERE id = ?');
        const result = stmt.run(status, applicationId);
        
        if (result.changes === 0) {
            return res.status(404).json({ error: 'Заявка не найдена' });
        }
        res.json({ success: true });
    } catch (err) {
        console.error('Ошибка обновления статуса заявки:', err);
        res.status(500).json({ error: 'Ошибка базы данных' });
    }
}

app.put('/api/admin/applications/:id/status', isAdmin, handleStatusUpdate);
app.post('/api/admin/applications/:id/status', isAdmin, handleStatusUpdate);

// Создание отзыва
app.post('/api/reviews', isAuthenticated, (req, res) => {
    const { applicationId, rating, comment } = req.body;
    const userId = req.session.userId;
    
    const errors = [];
    
    // Проверка, что заявка существует и принадлежит пользователю
    const application = db.prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?').get(applicationId, userId);
    if (!application) {
        return res.status(404).json({ errors: ['Заявка не найдена'] });
    }
    
    // Проверка, что обучение завершено
    if (application.status !== 'Обучение завершено') {
        return res.status(400).json({ errors: ['Отзыв можно оставить только после завершения обучения'] });
    }
    
    // Проверка, что отзыв еще не оставлен
    const existingReview = db.prepare('SELECT * FROM reviews WHERE application_id = ?').get(applicationId);
    if (existingReview) {
        return res.status(400).json({ errors: ['Отзыв уже оставлен для этой заявки'] });
    }
    
    if (!rating || rating < 1 || rating > 5) {
        errors.push('Рейтинг должен быть от 1 до 5');
    }
    
    if (errors.length > 0) {
        return res.status(400).json({ errors });
    }

    try {
        const stmt = db.prepare('INSERT INTO reviews (application_id, user_id, rating, comment) VALUES (?, ?, ?, ?)');
        const result = stmt.run(applicationId, userId, rating, comment || '');
        res.json({ success: true, reviewId: result.lastInsertRowid });
    } catch (err) {
        console.error('Ошибка создания отзыва:', err);
        res.status(500).json({ error: 'Ошибка базы данных' });
    }
});

// Выход
app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// Проверка авторизации
app.get('/api/auth/check', (req, res) => {
    if (req.session.userId) {
        res.json({ authenticated: true, login: req.session.login });
    } else {
        res.json({ authenticated: false });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

// 404 handler
app.use((req, res) => {
    console.log('404 для URL:', req.originalUrl);
    res.status(404).send('<h1>Страница не найдена</h1><p>URL: ' + req.originalUrl + '</p>');
});

// Запуск сервера
app.listen(PORT, HOST, () => {
    console.log(`Сервер запущен на ${HOST}:${PORT}`);
});
