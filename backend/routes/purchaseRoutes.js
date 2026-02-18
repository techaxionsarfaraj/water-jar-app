// ./routes/purchaseRoutes.js

import express from "express";
import { addPurchase, getPurchaseSummary } from "../controllers/purchaseController.js";

const router = express.Router();

router.post("/", addPurchase);
router.get("/summary", getPurchaseSummary);

export default router;
