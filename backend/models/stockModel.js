// ./models/stockModel.js

import db from "../config/db.js"; // Assumes you have a db.js file exporting a MySQL pool/connection

export const getAllStockItems = () => {
  return db.query("SELECT * FROM stock_items");
};

export const insertStockItem = ({
  type,
  color,
  quantity,
  delivered_jars,
  remaining_jars,
  total_jars,
}) => {
  return db.query(
    `INSERT INTO stock_items (type, color, quantity, delivered_jars, remaining_jars, total_jars) 
     VALUES (?, ?, ?, ?, ?, ?)`,
    [type, color, quantity, delivered_jars, remaining_jars, total_jars]
  );
};

// export const updateStockItem = ({ id, type, color, quantity }) => {
//   return db.query(
//     "UPDATE stock_items SET type = ?, color = ?, quantity = ? WHERE id = ?",
//     [type, color, quantity, id]
//   );
// };

export const updateStockItem = async ({
  id,
  type,
  color,
  quantity,
  delivered_jars,
  total_jars,
  remaining_jars,
}) => {
  return db.query(
    `UPDATE stock_items 
     SET type = ?, color = ?, quantity = ?, delivered_jars = ?, total_jars = ?, remaining_jars = ?
     WHERE id = ?`,
    [type, color, quantity, delivered_jars, total_jars, remaining_jars, id]
  );
};


export const deleteStockItem = (id) => {
  const sql = "DELETE FROM stock_items WHERE id = ?";
  return db.query(sql, [id]);
};


export const addOrUpdateStockItem = async ({
  type,
  color,
  quantity,
  delivered_jars,
  total_jars,
}) => {
  // check if record exists
  const [rows] = await db.query(
    "SELECT * FROM stock_items WHERE type = ? AND color = ? LIMIT 1",
    [type, color]
  );

  if (rows.length > 0) {
    const existing = rows[0];

    // update existing record
    const newTotal = existing.total_jars + total_jars;
    const newDelivered = existing.delivered_jars + delivered_jars;
    const newRemaining = newTotal - newDelivered;
    const newQty = existing.quantity + quantity;

    await db.query(
      `UPDATE stock_items 
       SET quantity = ?, delivered_jars = ?, remaining_jars = ?, total_jars = ?
       WHERE id = ?`,
      [newQty, newDelivered, newRemaining, newTotal, existing.id]
    );

    return { updated: true };
  } else {
    const remaining_jars = total_jars - delivered_jars;

    await db.query(
      `INSERT INTO stock_items (type, color, quantity, delivered_jars, remaining_jars, total_jars) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [type, color, quantity, delivered_jars, remaining_jars, total_jars]
    );

    return { updated: false };
  }
};
