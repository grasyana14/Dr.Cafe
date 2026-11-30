const MENU_ITEMS = [
  { id: 1, name: "Cafe Latte", category: "Coffee", price: 100 },
  { id: 2, name: "Spanish Latte", category: "Coffee", price: 115 },
  { id: 3, name: "Dark Mocha", category: "Coffee", price: 100 },
  { id: 4, name: "White Mocha", category: "Coffee", price: 115 },
  { id: 5, name: "Salted Caramel Latte", category: "Coffee", price: 100 },
  { id: 6, name: "Americano", category: "Coffee", price: 100 },
  { id: 7, name: "Caramel Macchiato", category: "Coffee", price: 150 },
  { id: 8, name: "Hazelnut Latte", category: "Coffee", price: 140 },
  { id: 9, name: "Dirty Matcha", category: "Non-Coffee", price: 120 },
  { id: 10, name: "Biscoff Cream Latte", category: "Non-Coffee", price: 130 },
  { id: 11, name: "Chicken Alfredo Pasta", category: "Food", price: 165 },
  { id: 12, name: "Butter Croissant", category: "Snack", price: 85 }
];

const OVERVIEW_STOCK = [
  { name: "Espresso", qty: 10, category: "Coffee", status: "Low stock" },
  { name: "Cappuccino", qty: 22, category: "Coffee", status: "In stock" },
  { name: "Americano", qty: 25, category: "Coffee", status: "In stock" },
  { name: "Green Tea", qty: 8, category: "Tea", status: "Critical" },
  { name: "Matcha Powder", qty: 18, category: "Tea", status: "In stock" },
  { name: "Full-Cream Milk", qty: 12, category: "Milk", status: "Low stock" },
  { name: "Oat Milk", qty: 15, category: "Milk", status: "In stock" },
  { name: "Fresh Milk", qty: 35, category: "Milk", status: "Overstocked" },
  { name: "Brown Sugar Syrup", qty: 16, category: "Creamer", status: "In stock" },
  { name: "Creamer Powder", qty: 21, category: "Creamer", status: "In stock" },
  { name: "Condensed Milk", qty: 38, category: "Creamer", status: "Overstocked" },
  { name: "Vanilla Syrup", qty: 7, category: "Syrup", status: "Low stock" },
  { name: "Caramel Syrup", qty: 14, category: "Syrup", status: "In stock" },
  { name: "Seasalt Cream", qty: 16, category: "Toppings", status: "In stock" },
  { name: "Tapioca Pearls", qty: 20, category: "Toppings", status: "In stock" },
  { name: "Cold Cups", qty: 54, category: "Packaging", status: "In stock" },
  { name: "Hot Cups", qty: 35, category: "Packaging", status: "In stock" },
  { name: "Takeout Paper", qty: 85, category: "Packaging", status: "Overstocked" }
];

const DAILY_RECORDS = [
  { id: 1, name: "Coffee Beans", sub: "Medium Roast", category: "Beans", qty: 14.5, unit: "kg", min: 10 },
  { id: 2, name: "Milk", sub: "Whole", category: "Dairy", qty: 28, unit: "L", min: 30 },
  { id: 3, name: "Sugar", sub: "White", category: "Supplies", qty: 9.2, unit: "kg", min: 5 },
  { id: 4, name: "Chocolate Syrup", sub: "Dark", category: "Supplies", qty: 1.8, unit: "L", min: 3 },
  { id: 5, name: "Flour", sub: "All-Purpose", category: "Supplies", qty: 4, unit: "kg", min: 5 },
  { id: 6, name: "Eggs", sub: "Large", category: "Dairy", qty: 0, unit: "Units", min: 12 },
  { id: 7, name: "Napkins", sub: "Dispenser", category: "Supplies", qty: 2500, unit: "Units", min: 500 },
  { id: 8, name: "Cups", sub: "12oz", category: "Supplies", qty: 5000, unit: "Units", min: 1000 },
  { id: 9, name: "Pastry Boxes", sub: "Standard", category: "Supplies", qty: 15, unit: "Units", min: 10 }
];

function getCustomerSession() {
  return JSON.parse(localStorage.getItem("drcafe_customer")) || { name: "Dan", table: "Table 8" };
}

function requireAdminAuth() {
  const admin = localStorage.getItem("drcafe_admin");
  if (!admin) {
    window.location.href = "admin-login.html";
  }
  return JSON.parse(admin);
}

function logoutAdmin() {
  localStorage.removeItem("drcafe_admin");
  window.location.href = "admin-login.html";
}