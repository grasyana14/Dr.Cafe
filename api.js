const DrCafeAPI = (() => {
  const BASE_URL = window.location.origin.startsWith("http")
    ? window.location.origin
    : "http://localhost:3000";

  async function request(path, options = {}) {
    try {
      const response = await fetch(`${BASE_URL}${path}`, {
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {})
        },
        ...options
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${response.status})`);
      }

      return await response.json();
    } catch (err) {
      console.warn(`[DrCafeAPI] ${path}:`, err.message);
      return null;
    }
  }

  return {
    checkHealth() {
      return request("/api/health");
    },

    // --- Menu ---
    async fetchMenu(category = "All") {
      const query = category && category !== "All" ? `?category=${encodeURIComponent(category)}` : "";
      const data = await request(`/api/menu${query}`);
      return Array.isArray(data) ? data : null;
    },

    createMenuItem(payload) {
      return request("/api/menu", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    },

    updateMenuItem(id, updates) {
      return request(`/api/menu/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(updates)
      });
    },

    deleteMenuItem(id) {
      return request(`/api/menu/${encodeURIComponent(id)}`, {
        method: "DELETE"
      });
    },

    // --- Orders ---
    async fetchNextOrderNumber() {
      const data = await request("/api/orders/next-number");
      return data ? data.nextOrderNumber : null;
    },

    async fetchOrders(status = "All") {
      const query = status && status !== "All" ? `?status=${encodeURIComponent(status)}` : "";
      const data = await request(`/api/orders${query}`);
      return Array.isArray(data) ? data : null;
    },

    createOrder(orderRecord) {
      return request("/api/orders", {
        method: "POST",
        body: JSON.stringify(orderRecord)
      });
    },

    updateOrderStatus(orderNumber, status) {
      return request(`/api/orders/${encodeURIComponent(orderNumber)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
    },

    deleteOrder(orderNumber) {
      return request(`/api/orders/${encodeURIComponent(orderNumber)}`, {
        method: "DELETE"
      });
    },

    clearServedOrders() {
      return request("/api/orders?status=Served", {
        method: "DELETE"
      });
    },

    // --- Inventory ---
    async fetchInventory() {
      const data = await request("/api/inventory");
      return Array.isArray(data) ? data : null;
    },

    updateInventoryItem(id, updates) {
      return request(`/api/inventory/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(updates)
      });
    },

    saveInventory(items) {
      return request("/api/inventory", {
        method: "PUT",
        body: JSON.stringify(items)
      });
    },

    // --- Stock Logs ---
    async fetchStockLogs(itemName = "") {
      const query = itemName ? `?itemName=${encodeURIComponent(itemName)}` : "";
      const data = await request(`/api/inventory/logs${query}`);
      return Array.isArray(data) ? data : null;
    },

    createStockLogs(entries) {
      return request("/api/inventory/logs", {
        method: "POST",
        body: JSON.stringify(entries)
      });
    },

    // --- Sales ---
    fetchSales(range = "all", category = "All") {
      const params = new URLSearchParams();
      if (range) params.set("range", range);
      if (category && category !== "All") params.set("category", category);
      const qs = params.toString() ? `?${params.toString()}` : "";
      return request(`/api/sales${qs}`);
    }
  };
})();

window.DrCafeAPI = DrCafeAPI;