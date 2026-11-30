require("dotenv").config();
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/drcafe_pos";
const TAX_RATE = 0.02;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Serve static HTML/JS/CSS files from the parent folder (C:\IAAS)
const FRONTEND_DIR = path.join(__dirname, "..");
app.use(express.static(FRONTEND_DIR));

// --- Mongoose Schemas & Models ---

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  staffId: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  role: { type: String, default: "Staff" },
  passwordHash: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
const Admin = mongoose.model("Admin", adminSchema);

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1 }
});
const Counter = mongoose.model("Counter", counterSchema);

const ingredientSpecSchema = new mongoose.Schema(
  {
    itemName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    unit: { type: String, default: "Units" }
  },
  { _id: false }
);

const menuSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  name: { type: String, required: true, unique: true },
  category: {
    type: String,
    enum: ["Coffee", "Non-Coffee", "Food", "Snack", "Pastries"],
    required: true
  },
  price: { type: Number, required: true, min: 0 },
  isDrink: { type: Boolean, default: false },
  img: { type: String, default: "" },
  ingredientsNeeded: { type: String, default: "" },
  ingredients: { type: [ingredientSpecSchema], default: [] },
  recipe: { type: [ingredientSpecSchema], default: [] },
  active: { type: Boolean, default: true }
});
const Menu = mongoose.model("Menu", menuSchema);

const orderItemSchema = new mongoose.Schema(
  {
    id: Number,
    name: { type: String, required: true },
    category: { type: String, default: "" },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 },
    sugar: { type: String, default: "N/A" },
    ice: { type: String, default: "N/A" },
    note: { type: String, default: "" }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  customer: { type: String, default: "Guest" },
  mode: { type: String, default: "Dine-in" },
  table: { type: String, default: null },
  paymentMethod: { type: String, default: "Cash" },
  status: {
    type: String,
    enum: ["Pending", "Preparing", "Ready", "Served"],
    default: "Pending"
  },
  items: {
    type: [orderItemSchema],
    validate: v => Array.isArray(v) && v.length > 0
  },
  subtotal: { type: Number, required: true, min: 0 },
  tax: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  createdAt: { type: Date, default: Date.now }
});
const Order = mongoose.model("Order", orderSchema);

// Dedicated MongoDB `sales` collection updated whenever a customer orders or cancels
const saleLineItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    category: { type: String, default: "Other" },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  customer: { type: String, default: "Guest" },
  mode: { type: String, default: "Dine-in" },
  paymentMethod: { type: String, default: "Cash" },
  status: { type: String, default: "Pending" },
  items: { type: [saleLineItemSchema], default: [] },
  subtotal: { type: Number, required: true, min: 0 },
  tax: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  createdAt: { type: Date, default: Date.now }
});
const Sale = mongoose.model("Sale", saleSchema);

const inventorySchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  sub: { type: String, default: "" },
  category: { type: String, default: "Supplies" },
  qty: { type: Number, default: 0, min: 0 },
  draftQty: { type: Number, default: 0, min: 0 },
  unit: { type: String, default: "Units" },
  min: { type: Number, default: 5, min: 0 }
});
const Inventory = mongoose.model("Inventory", inventorySchema);

const stockLogSchema = new mongoose.Schema({
  itemId: Number,
  itemName: { type: String, required: true },
  action: { type: String, required: true },
  previousQty: { type: Number, required: true },
  newQty: { type: Number, required: true },
  delta: { type: Number, required: true },
  unit: { type: String, default: "Units" },
  reference: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now }
});
const StockLog = mongoose.model("StockLog", stockLogSchema);

// --- Seed Default Inventory (24 Ingredients) & 20 Menu Items ---

const DEFAULT_INVENTORY = [
  { id: 1, name: "Coffee Beans", sub: "Medium Roast", category: "Beans", qty: 14.5, draftQty: 14.5, unit: "kg", min: 5 },
  { id: 2, name: "Milk", sub: "Whole Fresh Milk", category: "Dairy", qty: 28, draftQty: 28, unit: "L", min: 10 },
  { id: 3, name: "Condensed Milk", sub: "Sweetened", category: "Dairy", qty: 8.5, draftQty: 8.5, unit: "L", min: 3 },
  { id: 4, name: "Eggs", sub: "Large", category: "Dairy", qty: 60, draftQty: 60, unit: "Units", min: 18 },
  { id: 5, name: "Cheese", sub: "Cheddar Sauce & Slices", category: "Dairy", qty: 6, draftQty: 6, unit: "kg", min: 2 },
  { id: 6, name: "Mozzarella Cheese", sub: "Block / Sticks", category: "Dairy", qty: 5, draftQty: 5, unit: "kg", min: 2 },
  { id: 7, name: "Butter", sub: "Unsalted", category: "Dairy", qty: 4.5, draftQty: 4.5, unit: "kg", min: 2 },
  { id: 8, name: "Chocolate Syrup", sub: "Dark Belgian", category: "Syrups & Powders", qty: 5.5, draftQty: 5.5, unit: "L", min: 2 },
  { id: 9, name: "Matcha Powder", sub: "Ceremonial Grade", category: "Syrups & Powders", qty: 2.4, draftQty: 2.4, unit: "kg", min: 0.8 },
  { id: 10, name: "Strawberry Puree", sub: "Fruit Compote", category: "Syrups & Powders", qty: 4.2, draftQty: 4.2, unit: "L", min: 1.5 },
  { id: 11, name: "Brown Sugar Syrup", sub: "Muscovado", category: "Syrups & Powders", qty: 4.8, draftQty: 4.8, unit: "L", min: 1.5 },
  { id: 12, name: "Sugar", sub: "White Refined", category: "Pantry", qty: 9.2, draftQty: 9.2, unit: "kg", min: 3 },
  { id: 13, name: "Flour", sub: "All-Purpose", category: "Pantry", qty: 8, draftQty: 8, unit: "kg", min: 3 },
  { id: 14, name: "Jasmine Rice", sub: "Steamed Grains", category: "Pantry", qty: 20, draftQty: 20, unit: "kg", min: 6 },
  { id: 15, name: "Bread Loaf", sub: "Brioche & Sliced", category: "Pantry", qty: 48, draftQty: 48, unit: "Units", min: 15 },
  { id: 16, name: "Baking Powder", sub: "Pastry Leavener", category: "Pantry", qty: 2.5, draftQty: 2.5, unit: "kg", min: 0.5 },
  { id: 17, name: "Chicken Breast", sub: "Fillet & Shredded", category: "Meat & Produce", qty: 12, draftQty: 12, unit: "kg", min: 4 },
  { id: 18, name: "Spam", sub: "Classic Luncheon Meat", category: "Meat & Produce", qty: 24, draftQty: 24, unit: "Units", min: 8 },
  { id: 19, name: "French Fries", sub: "Shoestring Cut", category: "Meat & Produce", qty: 15, draftQty: 15, unit: "kg", min: 5 },
  { id: 20, name: "Tortilla Chips", sub: "Corn Nachos", category: "Meat & Produce", qty: 10, draftQty: 10, unit: "kg", min: 3 },
  { id: 21, name: "Onion", sub: "White Rings", category: "Meat & Produce", qty: 8, draftQty: 8, unit: "kg", min: 3 },
  { id: 22, name: "Napkins", sub: "Dispenser", category: "Supplies", qty: 2500, draftQty: 2500, unit: "Units", min: 500 },
  { id: 23, name: "Cups", sub: "12oz & 16oz", category: "Supplies", qty: 5000, draftQty: 5000, unit: "Units", min: 1000 },
  { id: 24, name: "Pastry Boxes", sub: "Takeout & Meal Box", category: "Supplies", qty: 300, draftQty: 300, unit: "Units", min: 50 }
];

const DEFAULT_MENU = [
  {
    id: 1, name: "Cafe Latte", category: "Coffee", price: 100, isDrink: true, img: "images/cafe latte.jpeg",
    recipe: [
      { itemName: "Coffee Beans", amount: 0.02 },
      { itemName: "Milk", amount: 0.2 },
      { itemName: "Cups", amount: 1 }
    ]
  },
  {
    id: 2, name: "Spanish Latte", category: "Coffee", price: 115, isDrink: true, img: "images/spanish latte.jpeg",
    recipe: [
      { itemName: "Coffee Beans", amount: 0.02 },
      { itemName: "Milk", amount: 0.2 },
      { itemName: "Condensed Milk", amount: 0.04 },
      { itemName: "Cups", amount: 1 }
    ]
  },
  {
    id: 3, name: "Dark Mocha", category: "Coffee", price: 100, isDrink: true, img: "images/dark mocha.jpeg",
    recipe: [
      { itemName: "Coffee Beans", amount: 0.02 },
      { itemName: "Milk", amount: 0.2 },
      { itemName: "Chocolate Syrup", amount: 0.03 },
      { itemName: "Cups", amount: 1 }
    ]
  },
  {
    id: 4, name: "Americano", category: "Coffee", price: 100, isDrink: true, img: "images/americano.jpeg",
    recipe: [
      { itemName: "Coffee Beans", amount: 0.02 },
      { itemName: "Cups", amount: 1 }
    ]
  },
  {
    id: 5, name: "Matcha Latte", category: "Non-Coffee", price: 125, isDrink: true, img: "images/matcha latte.jpeg",
    recipe: [
      { itemName: "Matcha Powder", amount: 0.015 },
      { itemName: "Milk", amount: 0.25 },
      { itemName: "Cups", amount: 1 }
    ]
  },
  {
    id: 6, name: "Strawberry Milk", category: "Non-Coffee", price: 115, isDrink: true, img: "images/strawberry milk.jpeg",
    recipe: [
      { itemName: "Strawberry Puree", amount: 0.05 },
      { itemName: "Milk", amount: 0.22 },
      { itemName: "Cups", amount: 1 }
    ]
  },
  {
    id: 7, name: "Iced Belgian Chocolate", category: "Non-Coffee", price: 125, isDrink: true, img: "images/belgian chocolate.jpeg",
    recipe: [
      { itemName: "Chocolate Syrup", amount: 0.045 },
      { itemName: "Milk", amount: 0.25 },
      { itemName: "Cups", amount: 1 }
    ]
  },
  {
    id: 8, name: "Brown Sugar Milk", category: "Non-Coffee", price: 120, isDrink: true, img: "images/brown sugar milk .jpeg",
    recipe: [
      { itemName: "Brown Sugar Syrup", amount: 0.04 },
      { itemName: "Milk", amount: 0.25 },
      { itemName: "Cups", amount: 1 }
    ]
  },
  {
    id: 9, name: "Clubhouse Sandwich", category: "Food", price: 155, isDrink: false, img: "images/clubhouse sandwich.jpeg",
    recipe: [
      { itemName: "Bread Loaf", amount: 3 },
      { itemName: "Chicken Breast", amount: 0.1 },
      { itemName: "Eggs", amount: 1 },
      { itemName: "Cheese", amount: 0.03 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 2 }
    ]
  },
  {
    id: 10, name: "Chicken Alfredo Sandwich", category: "Food", price: 165, isDrink: false, img: "images/chicken alfredo sandwich.jpeg",
    recipe: [
      { itemName: "Bread Loaf", amount: 2 },
      { itemName: "Chicken Breast", amount: 0.12 },
      { itemName: "Milk", amount: 0.08 },
      { itemName: "Cheese", amount: 0.04 },
      { itemName: "Butter", amount: 0.02 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 2 }
    ]
  },
  {
    id: 11, name: "Crispy Chicken Katsu Rice Bowl", category: "Food", price: 175, isDrink: false, img: "images/crispy chicken katsu rice bowl.jpeg",
    recipe: [
      { itemName: "Chicken Breast", amount: 0.16 },
      { itemName: "Jasmine Rice", amount: 0.18 },
      { itemName: "Flour", amount: 0.05 },
      { itemName: "Eggs", amount: 1 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 2 }
    ]
  },
  {
    id: 12, name: "Spam & Egg Rice Bowl", category: "Food", price: 145, isDrink: false, img: "images/spam & egg rice bowl.jpeg",
    recipe: [
      { itemName: "Spam", amount: 0.5 },
      { itemName: "Eggs", amount: 1 },
      { itemName: "Jasmine Rice", amount: 0.18 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 2 }
    ]
  },
  {
    id: 13, name: "Cheesy Fries", category: "Snack", price: 95, isDrink: false, img: "images/cheesy fries.jpeg",
    recipe: [
      { itemName: "French Fries", amount: 0.18 },
      { itemName: "Cheese", amount: 0.05 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 2 }
    ]
  },
  {
    id: 14, name: "Nachos Supreme", category: "Snack", price: 135, isDrink: false, img: "images/nachos supreme.jpeg",
    recipe: [
      { itemName: "Tortilla Chips", amount: 0.15 },
      { itemName: "Cheese", amount: 0.06 },
      { itemName: "Onion", amount: 0.03 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 2 }
    ]
  },
  {
    id: 15, name: "Onion Rings", category: "Snack", price: 95, isDrink: false, img: "images/onion rings.jpeg",
    recipe: [
      { itemName: "Onion", amount: 0.15 },
      { itemName: "Flour", amount: 0.06 },
      { itemName: "Eggs", amount: 1 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 2 }
    ]
  },
  {
    id: 16, name: "Mozzarella Sticks", category: "Snack", price: 125, isDrink: false, img: "images/mozzarella sticks.jpeg",
    recipe: [
      { itemName: "Mozzarella Cheese", amount: 0.14 },
      { itemName: "Flour", amount: 0.05 },
      { itemName: "Eggs", amount: 1 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 2 }
    ]
  },
  {
    id: 17, name: "Butter Croissant", category: "Pastries", price: 85, isDrink: false, img: "images/butter croissant.jpeg",
    recipe: [
      { itemName: "Flour", amount: 0.08 },
      { itemName: "Butter", amount: 0.04 },
      { itemName: "Sugar", amount: 0.015 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 1 }
    ]
  },
  {
    id: 18, name: "Chocolate Muffin", category: "Pastries", price: 80, isDrink: false, img: "images/chocolate muffins.jpeg",
    recipe: [
      { itemName: "Flour", amount: 0.08 },
      { itemName: "Eggs", amount: 1 },
      { itemName: "Chocolate Syrup", amount: 0.025 },
      { itemName: "Baking Powder", amount: 0.005 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 1 }
    ]
  },
  {
    id: 19, name: "Cinnamon Roll", category: "Pastries", price: 90, isDrink: false, img: "images/cinnamon rolls.jpeg",
    recipe: [
      { itemName: "Flour", amount: 0.09 },
      { itemName: "Sugar", amount: 0.03 },
      { itemName: "Butter", amount: 0.025 },
      { itemName: "Milk", amount: 0.05 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 1 }
    ]
  },
  {
    id: 20, name: "Fudge Brownie", category: "Pastries", price: 80, isDrink: false, img: "images/fudge brownies.jpeg",
    recipe: [
      { itemName: "Flour", amount: 0.05 },
      { itemName: "Sugar", amount: 0.03 },
      { itemName: "Chocolate Syrup", amount: 0.03 },
      { itemName: "Butter", amount: 0.025 },
      { itemName: "Eggs", amount: 1 },
      { itemName: "Pastry Boxes", amount: 1 },
      { itemName: "Napkins", amount: 1 }
    ]
  }
];

// --- Helper Functions ---

function hashPassword(password) {
  return crypto.createHash("sha256").update(String(password)).digest("hex");
}

async function ensureDefaultAdmin() {
  const managerEmail = "grace.j@drcafe.ph";
  const defaultHash = hashPassword("drcafe123");

  // Migrate any legacy Sarah J. seed account to Grace Garcia
  const legacyAdmin = await Admin.findOne({
    $or: [{ email: "sarah.j@drcafe.ph" }, { name: /^sarah\s*j\.?$/i }]
  });

  if (legacyAdmin) {
    const existingGrace = await Admin.findOne({ email: managerEmail });
    if (existingGrace && String(existingGrace._id) !== String(legacyAdmin._id)) {
      await Admin.deleteOne({ _id: legacyAdmin._id });
    } else {
      legacyAdmin.name = "Grace Garcia";
      legacyAdmin.email = managerEmail;
      legacyAdmin.role = "Manager";
      if (!legacyAdmin.passwordHash) legacyAdmin.passwordHash = defaultHash;
      await legacyAdmin.save();
    }
  }

  await Admin.findOneAndUpdate(
    { email: managerEmail },
    {
      $setOnInsert: {
        name: "Grace Garcia",
        staffId: "STAFF-001",
        email: managerEmail,
        role: "Manager",
        passwordHash: defaultHash,
        createdAt: new Date()
      }
    },
    { upsert: true }
  );
}

function computeTotalsFromItems(items, provided = {}) {
  const computedTotal = (items || []).reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1),
    0
  );
  const total = typeof provided.total === "number" && !Number.isNaN(provided.total)
    ? Number(provided.total.toFixed(2))
    : Number(computedTotal.toFixed(2));
  const tax = typeof provided.tax === "number" && !Number.isNaN(provided.tax)
    ? Number(provided.tax.toFixed(2))
    : Number((total * TAX_RATE).toFixed(2));
  const subtotal = typeof provided.subtotal === "number" && !Number.isNaN(provided.subtotal)
    ? Number(provided.subtotal.toFixed(2))
    : Number((total - tax).toFixed(2));

  return { subtotal, tax, total };
}

function formatRecipeWithUnits(recipe = [], inventoryDocs = []) {
  const unitMap = new Map(
    inventoryDocs.map(inv => [String(inv.name || "").toLowerCase(), inv.unit || "Units"])
  );

  const normalized = (recipe || []).map(req => {
    const unit = req.unit || unitMap.get(String(req.itemName || "").toLowerCase()) || "Units";
    return {
      itemName: req.itemName,
      amount: Number(req.amount) || 0,
      unit
    };
  });

  const summary = normalized
    .map(r => `${r.amount} ${r.unit} ${r.itemName}`)
    .join(", ");

  return { normalized, summary };
}

async function recordSaleForOrder(orderDoc, menuDocs = []) {
  if (!orderDoc || !orderDoc.orderNumber) return;

  const catMap = new Map(
    menuDocs.map(m => [String(m.name || "").toLowerCase(), m.category || "Other"])
  );

  const saleItems = (orderDoc.items || []).map(it => {
    const qty = Number(it.qty) || 1;
    const unitPrice = Number(it.price) || 0;
    const category =
      it.category ||
      catMap.get(String(it.name || "").toLowerCase()) ||
      "Other";

    return {
      name: it.name,
      category,
      qty,
      unitPrice,
      lineTotal: Number((qty * unitPrice).toFixed(2))
    };
  });

  await Sale.findOneAndUpdate(
    { orderNumber: orderDoc.orderNumber },
    {
      $set: {
        orderNumber: orderDoc.orderNumber,
        customer: orderDoc.customer || "Guest",
        mode: orderDoc.mode || "Dine-in",
        paymentMethod: orderDoc.paymentMethod || "Cash",
        status: orderDoc.status || "Pending",
        items: saleItems,
        subtotal: Number(orderDoc.subtotal) || 0,
        tax: Number(orderDoc.tax) || 0,
        total: Number(orderDoc.total) || 0,
        createdAt: orderDoc.createdAt ? new Date(orderDoc.createdAt) : new Date()
      }
    },
    { upsert: true, returnDocument: "after" }
  );
}

async function ensureSeedData() {
  await ensureDefaultAdmin();

  for (const item of DEFAULT_INVENTORY) {
    const exists = await Inventory.findOne({ name: { $regex: new RegExp(`^${item.name}$`, "i") } });
    if (!exists) {
      const maxDoc = await Inventory.findOne().sort({ id: -1 }).lean();
      const nextId = maxDoc ? maxDoc.id + 1 : item.id;
      await Inventory.create({ ...item, id: nextId });
    }
  }

  const allInventory = await Inventory.find().lean();

  for (const menuItem of DEFAULT_MENU) {
    const { normalized, summary } = formatRecipeWithUnits(menuItem.recipe, allInventory);
    const { recipe: _ignoredRecipe, ingredients: _ignoredIngredients, ...insertOnlyFields } = menuItem;

    await Menu.findOneAndUpdate(
      { id: menuItem.id },
      {
        $setOnInsert: {
          ...insertOnlyFields,
          active: true
        },
        $set: {
          ingredients: normalized,
          recipe: normalized,
          ingredientsNeeded: summary
        }
      },
      { upsert: true }
    );
  }

  // Sync any existing orders into the `sales` collection so sales records are never missing
  const [existingOrders, allMenus] = await Promise.all([
    Order.find().lean(),
    Menu.find().lean()
  ]);
  for (const ord of existingOrders) {
    await recordSaleForOrder(ord, allMenus);
  }

  await Counter.findByIdAndUpdate(
    "orderNumber",
    { $setOnInsert: { seq: 1 } },
    { upsert: true, returnDocument: "after" }
  );
}

async function adjustStockForItems(items, direction = "deduct", actionLabel = "Order Deduction", reference = "") {
  const sign = direction === "restore" ? 1 : -1;

  for (const orderItem of items || []) {
    const menuDoc = await Menu.findOne({
      name: { $regex: new RegExp(`^${orderItem.name}$`, "i") }
    }).lean();

    const fallbackMenu = DEFAULT_MENU.find(
      m => m.name.toLowerCase() === String(orderItem.name || "").toLowerCase()
    );
    const ingredientList =
      (menuDoc && Array.isArray(menuDoc.ingredients) && menuDoc.ingredients.length > 0)
        ? menuDoc.ingredients
        : (menuDoc && Array.isArray(menuDoc.recipe) && menuDoc.recipe.length > 0)
          ? menuDoc.recipe
          : (fallbackMenu ? fallbackMenu.recipe : []);

    for (const req of ingredientList) {
      const stockDoc = await Inventory.findOne({
        name: { $regex: new RegExp(`^${req.itemName}$`, "i") }
      });
      if (!stockDoc) continue;

      const beforeQty = Number(stockDoc.qty) || 0;
      const amount = Number((req.amount * Number(orderItem.qty || 1)).toFixed(3));
      const afterQty = Math.max(0, Number((beforeQty + sign * amount).toFixed(3)));
      const actualDelta = Number((afterQty - beforeQty).toFixed(3));

      stockDoc.qty = afterQty;
      stockDoc.draftQty = afterQty;
      await stockDoc.save();

      if (actualDelta !== 0) {
        await StockLog.create({
          itemId: stockDoc.id,
          itemName: stockDoc.name,
          action: actionLabel,
          previousQty: beforeQty,
          newQty: afterQty,
          delta: actualDelta,
          unit: stockDoc.unit,
          reference
        });
      }
    }
  }
}

// --- API Routes ---

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    dbState: mongoose.connection.readyState,
    timestamp: new Date().toISOString()
  });
});

// Admin Sign Up -> Saves account to MongoDB `admins` collection
app.post("/api/admin/signup", async (req, res) => {
  try {
    const { name, staffId, email, role, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }

    await ensureDefaultAdmin();
    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedStaffId = staffId ? String(staffId).trim() : "";

    const conflictQuery = [{ email: normalizedEmail }];
    if (normalizedStaffId) conflictQuery.push({ staffId: normalizedStaffId });

    const existing = await Admin.findOne({ $or: conflictQuery }).lean();
    if (existing) {
      return res.status(409).json({ message: "An account with that email or Staff ID already exists." });
    }

    const created = await Admin.create({
      name: String(name).trim(),
      staffId: normalizedStaffId || `STAFF-${Date.now().toString().slice(-4)}`,
      email: normalizedEmail,
      role: role || "Staff",
      passwordHash: hashPassword(password)
    });

    res.status(201).json({
      id: created._id,
      name: created.name,
      staffId: created.staffId,
      email: created.email,
      role: created.role
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "An account with that email already exists." });
    }
    res.status(500).json({ message: "Failed to create admin account." });
  }
});

// Admin Login -> Authenticates against MongoDB `admins` collection
app.post("/api/admin/login", async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ message: "Email/Staff ID and password are required." });
    }

    await ensureDefaultAdmin();
    const lookup = String(identifier).trim();

    const account = await Admin.findOne({
      $or: [
        { email: lookup.toLowerCase() },
        { staffId: lookup }
      ]
    }).lean();

    if (!account || account.passwordHash !== hashPassword(password)) {
      return res.status(401).json({ message: "Invalid Email/Staff ID or password." });
    }

    res.json({
      id: account._id,
      name: account.name,
      staffId: account.staffId,
      email: account.email,
      role: account.role
    });
  } catch (err) {
    res.status(500).json({ message: "Login failed." });
  }
});

// Get all menu items from MongoDB (includes ingredients & ingredientsNeeded)
app.get("/api/menu", async (req, res) => {
  try {
    const filter = {};
    if (req.query.category && req.query.category !== "All") {
      filter.category = req.query.category;
    }
    if (req.query.includeInactive !== "true") {
      filter.active = { $ne: false };
    }
    const items = await Menu.find(filter).sort({ id: 1 }).lean();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new menu item in MongoDB with ingredients
app.post("/api/menu", async (req, res) => {
  try {
    const payload = req.body || {};
    const maxDoc = await Menu.findOne().sort({ id: -1 }).lean();
    const nextId = payload.id ? Number(payload.id) : (maxDoc ? maxDoc.id + 1 : 1);
    const allInventory = await Inventory.find().lean();
    const rawIngredients = Array.isArray(payload.ingredients)
      ? payload.ingredients
      : (Array.isArray(payload.recipe) ? payload.recipe : []);
    const { normalized, summary } = formatRecipeWithUnits(rawIngredients, allInventory);

    const created = await Menu.create({
      id: nextId,
      name: String(payload.name || "").trim(),
      category: payload.category,
      price: Number(payload.price) || 0,
      isDrink: Boolean(payload.isDrink),
      img: payload.img || "",
      ingredientsNeeded: payload.ingredientsNeeded || summary,
      ingredients: normalized,
      recipe: normalized,
      active: payload.active !== false
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update an existing menu item & its ingredients in MongoDB
app.patch("/api/menu/:id", async (req, res) => {
  try {
    const numericId = Number(req.params.id);
    const updates = {};
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.category !== undefined) updates.category = req.body.category;
    if (req.body.price !== undefined) updates.price = Math.max(0, Number(req.body.price) || 0);
    if (req.body.isDrink !== undefined) updates.isDrink = Boolean(req.body.isDrink);
    if (req.body.img !== undefined) updates.img = String(req.body.img);

    const incomingIngredients = Array.isArray(req.body.ingredients)
      ? req.body.ingredients
      : (Array.isArray(req.body.recipe) ? req.body.recipe : null);

    if (incomingIngredients) {
      const allInventory = await Inventory.find().lean();
      const { normalized, summary } = formatRecipeWithUnits(incomingIngredients, allInventory);
      updates.ingredients = normalized;
      updates.recipe = normalized;
      updates.ingredientsNeeded = req.body.ingredientsNeeded || summary;
    } else if (req.body.ingredientsNeeded !== undefined) {
      updates.ingredientsNeeded = String(req.body.ingredientsNeeded);
    }

    if (req.body.active !== undefined) updates.active = Boolean(req.body.active);

    const updated = await Menu.findOneAndUpdate(
      { id: numericId },
      { $set: updates },
      { returnDocument: "after" }
    );
    if (!updated) return res.status(404).json({ error: "Menu item not found" });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a menu item from MongoDB
app.delete("/api/menu/:id", async (req, res) => {
  try {
    const numericId = Number(req.params.id);
    const deleted = await Menu.findOneAndDelete({ id: numericId });
    if (!deleted) return res.status(404).json({ error: "Menu item not found" });
    res.json({ deleted: true, id: numericId });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Sales analytics aggregated from MongoDB `sales` collection
app.get("/api/sales", async (req, res) => {
  try {
    const range = String(req.query.range || "all").toLowerCase();
    const categoryFilter = req.query.category || "All";

    const now = new Date();
    let startDate = null;
    if (range === "today") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (range === "7d") {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === "30d") {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const saleQuery = startDate ? { createdAt: { $gte: startDate } } : {};
    const [salesDocs, menuDocs] = await Promise.all([
      Sale.find(saleQuery).sort({ createdAt: -1 }).lean(),
      Menu.find().lean()
    ]);

    const menuCategoryMap = new Map(
      menuDocs.map(m => [String(m.name || "").toLowerCase(), m.category || "Other"])
    );

    let totalRevenue = 0;
    let totalSubtotal = 0;
    let totalTax = 0;
    let servedRevenue = 0;
    let servedCount = 0;
    let activeCount = 0;

    const paymentBreakdown = {};
    const categorySales = {};
    const itemSalesMap = new Map();
    const dailyMap = new Map();

    for (const sale of salesDocs) {
      const saleTotal = Number(sale.total) || 0;
      const saleSubtotal = Number(sale.subtotal) || 0;
      const saleTax = Number(sale.tax) || 0;
      const items = Array.isArray(sale.items) ? sale.items : [];

      const matchingItems = categoryFilter === "All"
        ? items
        : items.filter(it => {
            const cat = it.category || menuCategoryMap.get(String(it.name || "").toLowerCase()) || "Other";
            return cat === categoryFilter;
          });

      if (categoryFilter !== "All" && matchingItems.length === 0) {
        continue;
      }

      const filteredAmount = categoryFilter === "All"
        ? saleTotal
        : matchingItems.reduce((s, it) => s + (Number(it.lineTotal) || (Number(it.unitPrice) || 0) * (Number(it.qty) || 1)), 0);

      totalRevenue += filteredAmount;
      totalSubtotal += categoryFilter === "All" ? saleSubtotal : filteredAmount;
      totalTax += categoryFilter === "All" ? saleTax : 0;

      if (sale.status === "Served") {
        servedRevenue += filteredAmount;
        servedCount += 1;
      } else {
        activeCount += 1;
      }

      const method = sale.paymentMethod || "Cash";
      if (!paymentBreakdown[method]) {
        paymentBreakdown[method] = { method, orders: 0, revenue: 0 };
      }
      paymentBreakdown[method].orders += 1;
      paymentBreakdown[method].revenue = Number((paymentBreakdown[method].revenue + filteredAmount).toFixed(2));

      const dayKey = sale.createdAt
        ? new Date(sale.createdAt).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      if (!dailyMap.has(dayKey)) {
        dailyMap.set(dayKey, { date: dayKey, orders: 0, revenue: 0 });
      }
      const dayEntry = dailyMap.get(dayKey);
      dayEntry.orders += 1;
      dayEntry.revenue = Number((dayEntry.revenue + filteredAmount).toFixed(2));

      for (const it of matchingItems) {
        const qty = Number(it.qty) || 1;
        const unitPrice = Number(it.unitPrice ?? it.price) || 0;
        const lineTotal = Number(it.lineTotal ?? qty * unitPrice);
        const cat = it.category || menuCategoryMap.get(String(it.name || "").toLowerCase()) || "Other";

        if (!categorySales[cat]) {
          categorySales[cat] = { category: cat, unitsSold: 0, revenue: 0 };
        }
        categorySales[cat].unitsSold += qty;
        categorySales[cat].revenue = Number((categorySales[cat].revenue + lineTotal).toFixed(2));

        const key = it.name;
        const prev = itemSalesMap.get(key) || {
          name: key,
          category: cat,
          unitsSold: 0,
          revenue: 0
        };
        prev.unitsSold += qty;
        prev.revenue = Number((prev.revenue + lineTotal).toFixed(2));
        itemSalesMap.set(key, prev);
      }
    }

    const totalOrders = categoryFilter === "All"
      ? salesDocs.length
      : salesDocs.filter(s =>
          (s.items || []).some(
            it => (it.category || menuCategoryMap.get(String(it.name || "").toLowerCase()) || "Other") === categoryFilter
          )
        ).length;

    const avgOrderValue = totalOrders > 0 ? Number((totalRevenue / totalOrders).toFixed(2)) : 0;

    const topItems = Array.from(itemSalesMap.values()).sort((a, b) => b.revenue - a.revenue);
    const dailySales = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    res.json({
      range,
      category: categoryFilter,
      summary: {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalSubtotal: Number(totalSubtotal.toFixed(2)),
        totalTax: Number(totalTax.toFixed(2)),
        servedRevenue: Number(servedRevenue.toFixed(2)),
        totalOrders,
        servedCount,
        activeCount,
        avgOrderValue
      },
      paymentBreakdown: Object.values(paymentBreakdown).sort((a, b) => b.revenue - a.revenue),
      categorySales: Object.values(categorySales).sort((a, b) => b.revenue - a.revenue),
      topItems,
      dailySales
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get next order number
app.get("/api/orders/next-number", async (req, res) => {
  try {
    const counter = await Counter.findByIdAndUpdate(
      "orderNumber",
      { $setOnInsert: { seq: 1 } },
      { upsert: true, returnDocument: "after" }
    );
    res.json({ nextOrderNumber: counter.seq });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all orders (newest first, optional ?status=...)
app.get("/api/orders", async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== "All") {
      filter.status = req.query.status;
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create order, record sale in MongoDB, increment counter, and deduct inventory
app.post("/api/orders", async (req, res) => {
  try {
    const payload = req.body || {};
    if (!Array.isArray(payload.items) || payload.items.length === 0) {
      return res.status(400).json({ error: "Order must contain at least one item" });
    }

    const counter = await Counter.findByIdAndUpdate(
      "orderNumber",
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" }
    );
    const assignedSeq = counter.seq - 1;
    const orderNumber = payload.orderNumber || `#${String(assignedSeq).padStart(5, "0")}`;
    const totals = computeTotalsFromItems(payload.items, payload);

    const created = await Order.create({
      orderNumber,
      customer: (payload.customer || "Guest").trim() || "Guest",
      mode: payload.mode || "Dine-in",
      table: payload.table || null,
      paymentMethod: payload.paymentMethod || "Cash",
      status: payload.status || "Pending",
      items: payload.items,
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
      createdAt: payload.createdAt ? new Date(payload.createdAt) : new Date()
    });

    const allMenus = await Menu.find().lean();
    await recordSaleForOrder(created, allMenus);
    await adjustStockForItems(payload.items, "deduct", "Order Deduction", orderNumber);

    res.status(201).json({
      order: created,
      nextOrderNumber: counter.seq
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update order status & sync sale status in MongoDB
app.patch("/api/orders/:orderNumber/status", async (req, res) => {
  try {
    const orderNumber = decodeURIComponent(req.params.orderNumber);
    const { status } = req.body || {};
    const validStatuses = ["Pending", "Preparing", "Ready", "Served"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: "Invalid order status" });
    }

    const updated = await Order.findOneAndUpdate(
      { orderNumber },
      { $set: { status } },
      { returnDocument: "after" }
    );
    if (!updated) return res.status(404).json({ error: "Order not found" });

    await Sale.findOneAndUpdate(
      { orderNumber },
      { $set: { status } }
    );

    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete single order, remove its sale record, & restore stock if not yet Served
app.delete("/api/orders/:orderNumber", async (req, res) => {
  try {
    const orderNumber = decodeURIComponent(req.params.orderNumber);
    const existing = await Order.findOne({ orderNumber }).lean();
    if (!existing) {
      return res.status(404).json({ error: "Order not found" });
    }

    await Promise.all([
      Order.deleteOne({ orderNumber }),
      Sale.deleteOne({ orderNumber })
    ]);

    if (existing.status !== "Served") {
      await adjustStockForItems(
        existing.items,
        "restore",
        "Order Cancelled Restock",
        orderNumber
      );
    }

    res.json({ deleted: true, orderNumber });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Clear all Served orders
app.delete("/api/orders", async (req, res) => {
  try {
    if (req.query.status === "Served") {
      const result = await Order.deleteMany({ status: "Served" });
      return res.json({ deletedCount: result.deletedCount });
    }
    res.status(400).json({ error: "Specify ?status=Served" });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get inventory
app.get("/api/inventory", async (req, res) => {
  try {
    const items = await Inventory.find().sort({ id: 1 }).lean();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update single inventory item & log change
app.patch("/api/inventory/:id", async (req, res) => {
  try {
    const numericId = Number(req.params.id);
    const existing = await Inventory.findOne({ id: numericId });
    if (!existing) {
      return res.status(404).json({ error: "Inventory item not found" });
    }

    const prevQty = Number(existing.qty) || 0;
    const nextQty = req.body.qty !== undefined ? Math.max(0, Number(req.body.qty) || 0) : prevQty;
    const nextDraft = req.body.draftQty !== undefined ? Math.max(0, Number(req.body.draftQty) || 0) : nextQty;

    existing.qty = nextQty;
    existing.draftQty = nextDraft;
    if (req.body.min !== undefined) existing.min = Math.max(0, Number(req.body.min) || 0);
    if (req.body.name) existing.name = String(req.body.name).trim();
    if (req.body.unit) existing.unit = String(req.body.unit).trim();

    await existing.save();

    const delta = Number((nextQty - prevQty).toFixed(3));
    if (delta !== 0) {
      await StockLog.create({
        itemId: existing.id,
        itemName: existing.name,
        action: req.body.action || (delta > 0 ? "Stock Restock" : "Manual Adjustment"),
        previousQty: prevQty,
        newQty: nextQty,
        delta,
        unit: existing.unit,
        reference: req.body.reference || "Admin"
      });
    }

    res.json(existing);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Bulk save / sync inventory
app.put("/api/inventory", async (req, res) => {
  try {
    const items = Array.isArray(req.body) ? req.body : req.body.items;
    if (!Array.isArray(items)) {
      return res.status(400).json({ error: "Expected an array of inventory items" });
    }

    const ops = items.map(item => {
      const cleanQty = Math.max(0, Number(item.qty) || 0);
      const cleanDraft = Math.max(0, Number(item.draftQty ?? item.qty) || 0);
      return {
        updateOne: {
          filter: { id: item.id },
          update: {
            $set: {
              id: item.id,
              name: item.name,
              sub: item.sub || "",
              category: item.category || "Supplies",
              qty: cleanQty,
              draftQty: cleanDraft,
              unit: item.unit || "Units",
              min: Math.max(0, Number(item.min) ?? 5)
            }
          },
          upsert: true
        }
      };
    });

    if (ops.length > 0) {
      await Inventory.bulkWrite(ops);
    }

    const updated = await Inventory.find().sort({ id: 1 }).lean();
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get stock logs (optionally filtered by ?itemName=...)
app.get("/api/inventory/logs", async (req, res) => {
  try {
    const filter = {};
    if (req.query.itemName) {
      filter.itemName = { $regex: new RegExp(`^${req.query.itemName}$`, "i") };
    }
    const logs = await StockLog.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create stock log entries (for manual updates / bulk saves)
app.post("/api/inventory/logs", async (req, res) => {
  try {
    const entries = Array.isArray(req.body) ? req.body : [req.body];
    const clean = entries
      .filter(e => e && e.itemName)
      .map(e => ({
        itemId: e.itemId,
        itemName: e.itemName,
        action: e.action || "Manual Update",
        previousQty: Number(e.previousQty) || 0,
        newQty: Number(e.newQty) || 0,
        delta: Number(e.delta) || 0,
        unit: e.unit || "Units",
        reference: e.reference || "",
        createdAt: e.createdAt ? new Date(e.createdAt) : new Date()
      }));

    if (clean.length === 0) {
      return res.status(400).json({ error: "No valid log entries provided" });
    }

    const created = await StockLog.insertMany(clean);
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Default landing page
app.get("/", (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "CustomerLogin.html"));
});

// --- Start Server ---
mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log("Connected to MongoDB:", MONGO_URI);
    await ensureSeedData();
    app.listen(PORT, () => {
      console.log(`Dr. Cafe server running at http://localhost:${PORT}`);
    });
  })
  .catch(err => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });