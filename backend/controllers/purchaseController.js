// Add purchase log
// Add new stock purchase
export const addPurchase = async (req, res) => {
  try {
    const { type, color, quantity, supplier, cost } = req.body;

    // 1️⃣ Insert into purchase_log
    const [purchase] = await db.query(
      "INSERT INTO purchase_log (type, color, quantity, supplier, cost) VALUES (?, ?, ?, ?, ?)",
      [type, color, quantity, supplier, cost]
    );

    // 2️⃣ Check if stock_item exists
    const [rows] = await db.query(
      "SELECT * FROM stock_items WHERE type=? AND color=? LIMIT 1",
      [type, color]
    );

    let stockItemId;
    if (rows.length > 0) {
      stockItemId = rows[0].id;
      await db.query("UPDATE stock_items SET quantity = quantity + ? WHERE id=?", [quantity, stockItemId]);
    } else {
      const [result] = await db.query(
        "INSERT INTO stock_items (type, color, quantity) VALUES (?, ?, ?)",
        [type, color, quantity]
      );
      stockItemId = result.insertId;
    }

    // 3️⃣ Insert into stock_transactions
    await db.query(
      "INSERT INTO stock_transactions (stock_item_id, type, color, qty_change, reason, reference_id) VALUES (?, ?, ?, ?, 'purchase', ?)",
      [stockItemId, type, color, quantity, purchase.insertId]
    );

    res.status(201).json({ message: "Purchase recorded & stock updated" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to record purchase" });
  }
};

// Delivery / Return 
export const addTransaction = async (req, res) => {
  try {
    const { type, color, transaction_type, quantity } = req.body;
    await db.query(
      "INSERT INTO stock_transactions (type, color, transaction_type, quantity) VALUES (?, ?, ?, ?)",
      [type, color, transaction_type, quantity]
    );
    res.json({ message: "Transaction logged successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


// Get summary totals
export const getPurchaseSummary = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT type, color, SUM(quantity) AS total_quantity
       FROM purchase_logs
       GROUP BY type, color`
    );
    res.json(rows);
  } catch (err) {
    console.error("Fetch summary error:", err);
    res.status(500).json({ error: err.message });
  }
};


// Final Stock
export const getFinalStockSummary = async (req, res) => {
  try {
    // Purchases
    const [purchases] = await db.query(
      `SELECT type, color, SUM(quantity) AS total_purchased
       FROM purchase_logs
       GROUP BY type, color`
    );

    // Transactions
    const [transactions] = await db.query(
      `SELECT type, color,
        SUM(CASE WHEN transaction_type='delivery' THEN quantity ELSE 0 END) AS total_delivered,
        SUM(CASE WHEN transaction_type='return' THEN quantity ELSE 0 END) AS total_returned
       FROM stock_transactions
       GROUP BY type, color`
    );

    // Merge results
    const stockMap = {};

    // Add purchases
    purchases.forEach(p => {
      const key = `${p.type}-${p.color}`;
      stockMap[key] = {
        type: p.type,
        color: p.color,
        purchased: p.total_purchased,
        delivered: 0,
        returned: 0,
        final: p.total_purchased,
      };
    });

    // Apply transactions
    transactions.forEach(t => {
      const key = `${t.type}-${t.color}`;
      if (!stockMap[key]) {
        stockMap[key] = {
          type: t.type,
          color: t.color,
          purchased: 0,
          delivered: 0,
          returned: 0,
          final: 0,
        };
      }
      stockMap[key].delivered = t.total_delivered;
      stockMap[key].returned = t.total_returned;
      stockMap[key].final =
        stockMap[key].purchased - t.total_delivered + t.total_returned;
    });

    res.json(Object.values(stockMap));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
