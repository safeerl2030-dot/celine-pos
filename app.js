
// CELINE POS SYSTEM
// حوامض سيلين - نظام التشغيل الرئيسي

const $ = (id) => document.getElementById(id);

let currentUser = null;
let currentProfile = null;

const pages = {
  dashboard: "لوحة التحكم",
  pos: "الكاشير والمبيعات",
  products: "إدارة الأصناف",
  purchases: "استلام البضاعة",
  barcode: "إصدار الباركود",
  inventory: "إدارة المخزون",
  suppliers: "الموردون",
  representatives: "المناديب",
  invoices: "الفواتير",
  returns: "المرتجعات",
  payments: "دفعات الموردين",
  expenses: "المصروفات",
  profits: "الأرباح والخسائر",
  reports: "التقارير",
  alerts: "التنبيهات",
  users: "المستخدمون",
  settings: "الإعدادات"
};

const dashboardHTML = $("pageContent").innerHTML;

// التاريخ والوقت

function updateDate() {
  $("currentDate").textContent =
    new Date().toLocaleString("ar-SA", {
      timeZone: "Asia/Riyadh",
      calendar: "gregory",
      dateStyle: "full",
      timeStyle: "short"
    });
}

updateDate();
setInterval(updateDate, 30000);

// الإشعارات

function notify(message, error = false) {
  const box = $("notification");

  box.textContent = message;
  box.style.color = error ? "#dc2626" : "#16a34a";

  setTimeout(() => {
    if (box.textContent === message) {
      box.textContent = "";
    }
  }, 5000);
}

// تسجيل الدخول

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = $("email").value.trim();
  const password = $("password").value;

  $("loginButton").disabled = true;
  $("loginMessage").textContent = "جاري تسجيل الدخول...";

  try {
    const { data, error } =
      await db.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    await openApp(data.user);

    $("password").value = "";
    $("loginMessage").textContent = "";

  } catch (error) {
    $("loginMessage").textContent =
      "تعذر تسجيل الدخول: " + error.message;

  } finally {
    $("loginButton").disabled = false;
  }
});

// فتح المنصة والتحقق من المستخدم

async function openApp(user) {

  const { data, error } = await db
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", user.id)
    .single();

  if (error || !data) {
    await db.auth.signOut();
    throw new Error("تعذر التحقق من صلاحيات الحساب");
  }

  currentUser = user;
  currentProfile = data;

  $("loginPage").hidden = true;
  $("loginPage").style.display = "none";

  $("appPage").hidden = false;
  $("appPage").style.removeProperty("display");

  $("userInfo").textContent =
    data.full_name || user.email;

  document.querySelectorAll("#menu button")
    .forEach((button) => {

      const page = button.dataset.page;

      button.hidden =
        ["users", "settings"].includes(page) &&
        data.role !== "admin";

    });

  await openPage("dashboard");
}

// التنقل بين الأقسام

document.querySelectorAll("#menu button")
  .forEach((button) => {

    button.addEventListener("click", () => {
      openPage(button.dataset.page);
    });

  });

async function openPage(page) {

  if (!currentUser || !pages[page]) return;

  if (
    ["users", "settings"].includes(page) &&
    currentProfile.role !== "admin"
  ) {
    notify("ليس لديك صلاحية لهذا القسم", true);
    return;
  }

  $("pageTitle").textContent = pages[page];

  document.querySelectorAll("#menu button")
    .forEach((button) => {
      button.classList.toggle(
        "active",
        button.dataset.page === page
      );
    });

  if (page === "dashboard") {

    $("pageContent").innerHTML = dashboardHTML;

    await loadDashboard();

 } else if (page === "products") {

  await loadProducts();

} else if (page === "suppliers") {

  await loadSuppliers();

} else if (page === "representatives") {

  await loadRepresentatives();

} else if (page === "purchases") {

  await loadPurchases();

} else {

    const content = $("pageContent");
    content.replaceChildren();

    const heading = document.createElement("h2");
    heading.textContent = pages[page];

    const message = document.createElement("p");
    message.textContent =
      "تم إنشاء القسم، ولم يتم تركيب وظائفه بعد.";

    content.append(heading, message);
  }
}

// تحميل عدد الأصناف الناقصة

async function loadDashboard() {

  try {

    const { count, error } = await db
      .from("low_stock")
      .select("*", {
        count: "exact",
        head: true
      });

    if (error) throw error;

    if ($("lowStockCount")) {
      $("lowStockCount").textContent =
        count ?? 0;
    }

  } catch (error) {

    notify(
      "تعذر تحميل بيانات المخزون: " + error.message,
      true
    );

  }
}

// تسجيل الخروج

$("logoutButton").addEventListener("click", async () => {

  const { error } = await db.auth.signOut();

  if (error) {
    notify(error.message, true);
    return;
  }

  currentUser = null;
  currentProfile = null;

  $("appPage").hidden = true;
  $("appPage").style.display = "none";

  $("loginPage").hidden = false;
  $("loginPage").style.removeProperty("display");

  $("loginForm").reset();
  $("loginMessage").textContent = "";

});

// استعادة جلسة الدخول

async function initialize() {

  $("appPage").hidden = true;
  $("appPage").style.display = "none";

  try {

    const { data, error } =
      await db.auth.getSession();

    if (error) throw error;

    if (data.session) {
      await openApp(data.session.user);
    }

  } catch (error) {

    $("loginMessage").textContent =
      error.message;

  }
}

initialize();
// إدارة الأصناف

async function loadProducts() {

  $("pageContent").innerHTML = `
    <h2>إدارة الأصناف</h2>

    <form id="productForm">

      <label>اسم الصنف</label>
      <input id="productName" required>

      <label>التصنيف</label>
      <input id="productCategory">

      <label>الباركود</label>
      <input id="productBarcode">

      <label>نوع الباركود</label>
      <select id="productBarcodeType">
        <option value="standard">باركود قياسي</option>
        <option value="serial">باركود تسلسلي</option>
      </select>

      <label>سعر الشراء</label>
      <input id="productPurchasePrice"
        type="number" min="0" step="0.01" required>

      <label>سعر البيع</label>
      <input id="productSalePrice"
        type="number" min="0" step="0.01" required>

      <label>الحد الأدنى للمخزون</label>
      <input id="productMinStock"
        type="number" min="0" value="5" required>

      <button type="submit">
        حفظ الصنف
      </button>

    </form>

    <hr>

    <h3>قائمة الأصناف</h3>

    <input id="productSearch"
      placeholder="البحث بالاسم أو الباركود">

    <div style="overflow-x:auto">

      <table style="width:100%">
        <thead>
          <tr>
            <th>اسم الصنف</th>
            <th>التصنيف</th>
            <th>الباركود</th>
            <th>سعر الشراء</th>
            <th>سعر البيع</th>
            <th>الحد الأدنى</th>
            <th>الحالة</th>
          </tr>
        </thead>

        <tbody id="productsTable"></tbody>

      </table>

    </div>
  `;

  $("productForm").addEventListener(
    "submit", saveProduct
  );

  $("productSearch").addEventListener(
    "input", fetchProducts
  );

  await fetchProducts();
}


// حفظ الصنف

async function saveProduct(e) {

  e.preventDefault();

  const button = e.currentTarget
    .querySelector("button");

  button.disabled = true;

  const product = {

    name: $("productName").value.trim(),

    category:
      $("productCategory").value.trim() || null,

    barcode:
      $("productBarcode").value.trim() || null,

    barcode_type:
      $("productBarcodeType").value,

    purchase_price:
      Number($("productPurchasePrice").value),

    sale_price:
      Number($("productSalePrice").value),

    min_stock:
      Number($("productMinStock").value),

    is_active: true

  };

  try {

    if (!product.name) {
      throw new Error("أدخل اسم الصنف");
    }

    const { error } = await db
      .from("products")
      .insert(product);

    if (error) throw error;

    notify("تم حفظ الصنف بنجاح");

    if ($("productForm")) {
      $("productForm").reset();
      await fetchProducts();
    }

  } catch (error) {

    notify(
      "تعذر حفظ الصنف: " + error.message,
      true
    );

  } finally {

    button.disabled = false;

  }

}


// عرض الأصناف والبحث

async function fetchProducts() {

  const table = $("productsTable");

  if (!table) return;

  const search = $("productSearch")
    .value.trim().toLowerCase();

  try {

    const { data, error } = await db
      .from("products")
      .select("*")
      .order("id", { ascending: false });

    if (error) throw error;

    const products = (data || []).filter(p =>
      String(p.name || "")
        .toLowerCase().includes(search) ||
      String(p.barcode || "")
        .toLowerCase().includes(search)
    );

    table.replaceChildren();

    for (const p of products) {

      const row = document.createElement("tr");

      const values = [
        p.name,
        p.category || "—",
        p.barcode || "—",
        Number(p.purchase_price).toFixed(2),
        Number(p.sale_price).toFixed(2),
        p.min_stock,
        p.is_active ? "نشط" : "غير نشط"
      ];

      values.forEach(value => {

        const cell = document.createElement("td");

        cell.textContent = value;

        cell.style.padding = "12px";

        cell.style.borderBottom =
          "1px solid #ddd";

        row.appendChild(cell);

      });

      table.appendChild(row);

    }

  } catch (error) {

    notify(
      "تعذر تحميل الأصناف: " + error.message,
      true
    );

  }

}


// إدارة الموردين

async function loadSuppliers() {

  $("pageContent").innerHTML = `
    <h2>إدارة الموردين</h2>

    <form id="supplierForm">

      <label>اسم المورد أو الشركة</label>
      <input id="supplierName" required>

      <label>رقم الجوال</label>
      <input id="supplierPhone" type="tel">

      <label>العنوان</label>
      <input id="supplierAddress">

      <label>الملاحظات</label>
      <input id="supplierNotes">

      <button type="submit">حفظ المورد</button>

    </form>

    <hr>

    <h3>قائمة الموردين</h3>

    <table style="width:100%">
      <thead>
        <tr>
          <th>اسم المورد</th>
          <th>الجوال</th>
          <th>العنوان</th>
          <th>الملاحظات</th>
        </tr>
      </thead>
      <tbody id="suppliersTable"></tbody>
    </table>
  `;

  $("supplierForm").onsubmit = async (e) => {

    e.preventDefault();

    const form = e.currentTarget;
    const button = form.querySelector("button");
    button.disabled = true;

    try {

      const name = $("supplierName").value.trim();

      if (!name) throw new Error("أدخل اسم المورد");

      const { error } = await db
        .from("suppliers")
        .insert({
          name,
          phone: $("supplierPhone").value.trim(),
          address: $("supplierAddress").value.trim(),
          notes: $("supplierNotes").value.trim()
        });

      if (error) throw error;

      notify("تم حفظ المورد بنجاح");

      if (form.isConnected) await loadSuppliers();

    } catch (error) {

      notify(error.message, true);

    } finally {

      button.disabled = false;

    }
  };

  const table = $("suppliersTable");

  const { data, error } = await db
    .from("suppliers")
    .select("*")
    .order("id", { ascending: false });

  if (error) {
    notify(error.message, true);
    return;
  }

  for (const s of data || []) {

    const row = table.insertRow();

    [
      s.name,
      s.phone,
      s.address,
      s.notes
    ].forEach(value => {

      row.insertCell().textContent = value || "—";

    });
  }
}

// إدارة مناديب الموردين

async function loadRepresentatives() {

  $("pageContent").innerHTML = `
    <h2>إدارة مناديب الموردين</h2>

    <form id="repForm">

      <label>اسم المورد</label>
      <select id="repSupplier" required>
        <option value="">اختر المورد</option>
      </select>

      <label>اسم المندوب</label>
      <input id="repName" required>

      <label>رقم الجوال</label>
      <input id="repPhone" type="tel">

      <label>الملاحظات</label>
      <input id="repNotes">

      <button type="submit">حفظ المندوب</button>

    </form>

    <hr>

    <h3>قائمة المناديب</h3>

    <table style="width:100%">
      <thead>
        <tr>
          <th>اسم المندوب</th>
          <th>المورد</th>
          <th>الجوال</th>
          <th>الملاحظات</th>
        </tr>
      </thead>
      <tbody id="repsTable"></tbody>
    </table>
  `;

  const form = $("repForm");

  const { data: suppliers, error: supplierError } =
    await db.from("suppliers").select("id,name");

  if (!form.isConnected) return;

  if (supplierError) {
    notify(supplierError.message, true);
    return;
  }

  for (const s of suppliers || []) {

    $("repSupplier").add(
      new Option(s.name, s.id)
    );

  }

  form.onsubmit = async (e) => {

    e.preventDefault();

    const button = form.querySelector("button");
    button.disabled = true;

    try {

      const full_name = $("repName").value.trim();

      if (!full_name) {
        throw new Error("أدخل اسم المندوب");
      }

      const { error } = await db
        .from("representatives")
        .insert({
          supplier_id: $("repSupplier").value,
          full_name,
          phone: $("repPhone").value.trim(),
          notes: $("repNotes").value.trim()
        });

      if (error) throw error;

      notify("تم حفظ المندوب بنجاح");

      if (form.isConnected) {
        await loadRepresentatives();
      }

    } catch (error) {

      notify(error.message, true);

    } finally {

      button.disabled = false;

    }
  };

  const table = $("repsTable");

  const { data, error } = await db
    .from("representatives")
    .select("*")
    .order("id", { ascending: false });

  if (error) {
    notify(error.message, true);
    return;
  }

  for (const r of data || []) {

    const supplier = (suppliers || []).find(
      s => s.id === r.supplier_id
    );

    const row = table.insertRow();

    [
      r.full_name,
      supplier?.name,
      r.phone,
      r.notes
    ].forEach(value => {

      row.insertCell().textContent = value || "—";

    });
  }
}

// استلام البضاعة

async function loadPurchases() {

  if (currentProfile?.role !== "admin") {

    $("pageContent").textContent =
      "استلام البضاعة متاح لمدير المحل فقط";

    return;
  }

  $("pageContent").innerHTML = `
    <h2>استلام البضاعة</h2>

    <form id="purchaseForm">

      <label>اسم الصنف</label>
      <select id="purchaseProduct" required>
        <option value="">اختر الصنف</option>
      </select>

      <label>المورد</label>
      <select id="purchaseSupplier" required>
        <option value="">اختر المورد</option>
      </select>

      <label>المندوب</label>
      <select id="purchaseRep">
        <option value="">بدون مندوب</option>
      </select>

      <label>رقم فاتورة الشراء</label>
      <input id="purchaseInvoice">

      <label>الكمية المستلمة</label>
      <input id="purchaseQty"
        type="number" min="1" max="10000"
        step="1" required>

      <label>تكلفة شراء القطعة</label>
      <input id="purchaseCost"
        type="number" min="0"
        step="0.01" required>

      <label>تاريخ انتهاء الصلاحية</label>
      <input id="purchaseExpiry" type="date">

      <h3>
        إجمالي التكلفة:
        <span id="purchaseTotal">0.00</span>
        ريال
      </h3>

      <button type="submit">
        حفظ واستلام البضاعة
      </button>

    </form>

    <hr>

    <div id="receivedItems"></div>
  `;

  const form = $("purchaseForm");

  const results = await Promise.all([

    db.from("products")
      .select("id,name,purchase_price")
      .eq("is_active", true),

    db.from("suppliers")
      .select("id,name"),

    db.from("representatives")
      .select("id,full_name,supplier_id")

  ]);

  if (!form.isConnected) return;

  const failed = results.find(r => r.error);

  if (failed) {

    notify(failed.error.message, true);
    return;

  }

  const products = results[0].data || [];
  const suppliers = results[1].data || [];
  const reps = results[2].data || [];

  for (const p of products) {

    $("purchaseProduct").add(
      new Option(p.name, p.id)
    );

  }

  for (const s of suppliers) {

    $("purchaseSupplier").add(
      new Option(s.name, s.id)
    );

  }

  function calculateTotal() {

    const qty = Number($("purchaseQty").value);
    const cost = Number($("purchaseCost").value);

    $("purchaseTotal").textContent =
      (qty * cost).toFixed(2);

  }

  $("purchaseProduct").onchange = () => {

    const product = products.find(
      p => String(p.id) ===
        $("purchaseProduct").value
    );

    $("purchaseCost").value =
      product?.purchase_price ?? "";

    calculateTotal();

  };

  $("purchaseSupplier").onchange = () => {

    const select = $("purchaseRep");

    select.replaceChildren(
      new Option("بدون مندوب", "")
    );

    for (const r of reps) {

      if (
        String(r.supplier_id) ===
        $("purchaseSupplier").value
      ) {

        select.add(
          new Option(r.full_name, r.id)
        );

      }
    }
  };

  $("purchaseQty").oninput = calculateTotal;
  $("purchaseCost").oninput = calculateTotal;

  form.onsubmit = async (e) => {

    e.preventDefault();

    const button = form.querySelector("button");
    button.disabled = true;

    let saved = false;

    try {

      const quantity =
        Number($("purchaseQty").value);

      const cost =
        Number($("purchaseCost").value);

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 10000
      ) {

        throw new Error("الكمية غير صحيحة");

      }

      if (!Number.isFinite(cost) || cost < 0) {

        throw new Error("تكلفة الشراء غير صحيحة");

      }

      if (!confirm("هل تريد تأكيد استلام البضاعة؟")) {
        return;
      }

      const { data: purchaseId, error } =
        await db.rpc("receive_stock", {

          p_product_id:
            $("purchaseProduct").value,

          p_supplier_id:
            $("purchaseSupplier").value,

          p_representative_id:
            $("purchaseRep").value || null,

          p_quantity: quantity,

          p_purchase_price: cost,

          p_invoice_number:
            $("purchaseInvoice").value.trim() || null,

          p_expiry_date:
            $("purchaseExpiry").value || null

        });

      if (error) throw error;

      saved = true;

      notify(
        "تم استلام البضاعة بنجاح. رقم العملية: "
        + purchaseId
      );

      if (!form.isConnected) return;

      form.reset();

      $("purchaseRep").replaceChildren(
        new Option("بدون مندوب", "")
      );

      calculateTotal();

      const box = $("receivedItems");

      box.textContent =
        "تم تسجيل " + quantity +
        " قطعة في المخزون. رقم العملية: " +
        purchaseId;

      const { data: items, error: itemsError } =
        await db.from("inventory_items")
          .select("serial_number")
          .eq("purchase_id", purchaseId)
          .order("id")
          .limit(100);

      if (itemsError) throw itemsError;

      if (!box.isConnected) return;

      const heading = document.createElement("h3");

      heading.textContent =
        "الأرقام التسلسلية - أول 100 قطعة كحد أقصى";

      box.appendChild(heading);

      for (const item of items || []) {

        const line = document.createElement("p");

        line.textContent = item.serial_number;

        box.appendChild(line);

      }

    } catch (error) {

      notify(
        saved
          ? "تم الحفظ ولكن تعذر عرض الأرقام: " +
            error.message
          : "تعذر الاستلام: " + error.message,
        true
      );

    } finally {

      button.disabled = false;

    }
  };
}
