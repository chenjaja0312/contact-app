const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new Database('contacts.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

db.prepare('DELETE FROM contacts').run();

console.log('資料庫連線與資料表初始化成功！');

function isValidPhone(phone) {
  return /^[0-9]+$/.test(phone);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const validCategories = ['朋友', '家人', '同學', '老師'];

function isValidCategory(category) {
  return validCategories.includes(category);
}

// 查詢全部聯絡人
app.get('/contacts', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT *
      FROM contacts
      ORDER BY id DESC
    `).all();

    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: '資料庫查詢失敗' });
  }
});

// 搜尋聯絡人
app.get('/contacts/search', (req, res) => {
  const keyword = req.query.keyword || '';

  try {
    const rows = db.prepare(`
      SELECT *
      FROM contacts
      WHERE name LIKE ?
         OR phone LIKE ?
         OR email LIKE ?
         OR category LIKE ?
      ORDER BY id DESC
    `).all(
      `%${keyword}%`,
      `%${keyword}%`,
      `%${keyword}%`,
      `%${keyword}%`
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: '搜尋失敗' });
  }
});

// 新增聯絡人
app.post('/contacts', (req, res) => {
  const { name, phone, email, category } = req.body;

  if (!name || !phone || !email || !category) {
    return res.status(400).json({
      error: '姓名、電話、Email 與分類不可為空'
    });
  }

  if (!isValidPhone(phone)) {
    return res.status(400).json({
      error: '電話只能輸入數字，不能包含英文或符號'
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      error: 'Email 格式不正確'
    });
  }

  if (!isValidCategory(category)) {
    return res.status(400).json({
      error: '分類只能是：朋友、家人、同學、老師'
    });
  }

  try {
    const result = db.prepare(`
      INSERT INTO contacts (name, phone, email, category)
      VALUES (?, ?, ?, ?)
    `).run(name, phone, email, category);

    res.status(201).json({
      message: '新增成功',
      id: result.lastInsertRowid
    });
  } catch (error) {
    if (error.message.includes('contacts.name')) {
      return res.status(400).json({ error: '此姓名已存在，不能重複新增' });
    }

    if (error.message.includes('contacts.phone')) {
      return res.status(400).json({ error: '此電話已存在，不能重複新增' });
    }

    if (error.message.includes('contacts.email')) {
      return res.status(400).json({ error: '此 Email 已存在，不能重複新增' });
    }

    console.error('新增錯誤：', error);

    res.status(500).json({
      error: error.message
});
  }
});

// 修改聯絡人
app.put('/contacts/:id', (req, res) => {
  const { name, phone, email, category } = req.body;
  const { id } = req.params;

  if (!name || !phone || !email || !category) {
    return res.status(400).json({
      error: '姓名、電話、Email 與分類不可為空'
    });
  }

  if (!isValidPhone(phone)) {
    return res.status(400).json({
      error: '電話只能輸入數字，不能包含英文或符號'
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      error: 'Email 格式不正確'
    });
  }

  if (!isValidCategory(category)) {
    return res.status(400).json({
      error: '分類只能是：朋友、家人、同學、老師'
    });
  }

  try {
    const result = db.prepare(`
      UPDATE contacts
      SET name = ?, phone = ?, email = ?, category = ?
      WHERE id = ?
    `).run(name, phone, email, category, id);

    if (result.changes === 0) {
      return res.status(404).json({
        error: '找不到此聯絡人'
      });
    }

    res.json({ message: '修改成功' });
  } catch (error) {
    if (error.message.includes('contacts.name')) {
      return res.status(400).json({ error: '此姓名已被其他聯絡人使用' });
    }

    if (error.message.includes('contacts.phone')) {
      return res.status(400).json({ error: '此電話已被其他聯絡人使用' });
    }

    if (error.message.includes('contacts.email')) {
      return res.status(400).json({ error: '此 Email 已被其他聯絡人使用' });
    }

    res.status(500).json({ error: '資料庫修改失敗' });
  }
});

// 刪除聯絡人
app.delete('/contacts/:id', (req, res) => {
  const { id } = req.params;

  try {
    const result = db.prepare(`
      DELETE FROM contacts
      WHERE id = ?
    `).run(id);

    if (result.changes === 0) {
      return res.status(404).json({
        error: '找不到此聯絡人'
      });
    }

    res.json({ message: '刪除成功' });
  } catch (error) {
    console.error('刪除錯誤：', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`伺服器已啟動：http://localhost:${PORT}`);
});