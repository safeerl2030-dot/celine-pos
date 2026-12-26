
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
   .select("id, full_name, role, is_active")
    .eq("id", user.id)
    .single();

 if (error || !data || data.is_active !== true) {
    await db.auth.signOut();
    throw new Error("الحساب معطل أو تعذر التحقق من صلاحياته");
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

} else if (page === "payments") {

  await loadSupplierPayments();

} else if (page === "pos") {

 await loadPOS();

} else if (page === "invoices") {

 await loadInvoices();

} else if (page === "returns") {

  await loadReturns();

} else if (page === "profits") {

    await loadProfits();

} else if (page === "expenses") {

    await loadExpenses();

} else if (page === "reports") {
    await loadReports();
 } else if (page === "alerts") {
    await loadAlerts();
} else if (page === "users") {
    await loadUsers();
} else if (page === "inventory") {
    await loadInventory();
} else if (page === "barcode") {
    await loadBarcodes();
} else if (page === "settings") {
    await loadStoreSettings();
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
    async function fetchAll(queryBuilder) {
    const rows = [];
    const pageSize = 500;
    let offset = 0;

    while (true) {
      const { data, error } = await queryBuilder()
        .range(offset, offset + pageSize - 1);

      if (error) throw error;

      if (!data || data.length === 0) break;

      rows.push(...data);
      offset += data.length;
    }

    return rows;
  }
  const set = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };

  const currency = value =>
    Number(value).toFixed(2) + " ريال";

  const sum = (rows, key) =>
    rows.reduce(
      (total, row) => total +
        Math.round(Number(row[key]) * 100),
      0
    ) / 100;

  const today = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }
  ).format(new Date());

  const tasks = [

    async () => {
      const { data, error } = await db
        .from("daily_sales")
        .select("revenue,invoice_count")
        .eq("sale_date", today);

      if (error) throw error;

      set("todaySales",
        currency(sum(data, "revenue")));
    },

    async () => {
      const items = await fetchAll(
        () => db.from("inventory_items")
          .select("id,purchase_price")
          .eq("status", "available")
          .order("id")
      );

      set("stockCount", items.length);
      set("stockValue",
        currency(sum(items, "purchase_price")));
    },

    async () => {
      const { data, error } = await db
        .from("financial_summary")
        .select("net_profit,total_expenses")
        .single();

      if (error) throw error;

      set("netProfit",
        currency(data.net_profit ?? 0));

      set("expensesTotal",
        currency(data.total_expenses ?? 0));
    },

    async () => {
      const purchases = await fetchAll(
        () => db.from("purchases")
          .select("id,total_amount")
          .order("id")
      );

      const payments = await fetchAll(
        () => db.from("supplier_payments")
          .select("id,amount")
          .order("id")
      );

      const balance =
        sum(purchases, "total_amount") -
        sum(payments, "amount");

      set("supplierBalance",
        currency(balance));
    },

    async () => {
      const { count, error } = await db
        .from("low_stock")
        .select("*", {
          count: "exact",
          head: true
        });

      if (error) throw error;

      set("lowStockCount", count ?? 0);
    },

    async () => {
      const { count, error } = await db
        .from("sales")
        .select("*", {
          count: "exact",
          head: true
        });

      if (error) throw error;

      set("invoiceCount", count ?? 0);
    }

  ];

  const results = await Promise.allSettled(
    tasks.map(task => task())
  );

  const errors = results.filter(
    result => result.status === "rejected"
  );

  if (errors.length) {
    console.error(errors);

    notify(
      "تعذر تحميل بعض بيانات لوحة التحكم: " +
      errors.map(e => e.reason.message).join(" | "),
      true
    );
  }
await loadDashboardCharts();
  await loadSmartAlerts();
  await loadDashboardSalesDetails();
}

async function loadDashboardCharts() {
  const grid = document.querySelector(
    "#pageContent .stats-grid"
  );

  if (!grid) return;

  document.getElementById("dashboardCharts")?.remove();

  const panel = document.createElement("div");
  panel.id = "dashboardCharts";
  panel.className = "panel";
  panel.innerHTML = `
    <h2>📊 تحليل المبيعات والأرباح</h2>
    <p>الأداء المالي خلال آخر 7 أيام</p>
    <div id="salesChartContent">جاري تحميل البيانات...</div>
  `;

  grid.after(panel);

  try {
    const days = Array.from({ length: 7 }, (_, i) =>
      new Date(Date.now() - (6 - i) * 86400000)
        .toLocaleDateString("en-CA", {
          timeZone: "Asia/Riyadh"
        })
    );

    const { data, error } = await db
      .from("daily_sales")
      .select("sale_date,revenue,gross_profit")
      .gte("sale_date", days[0])
      .lte("sale_date", days[6])
      .order("sale_date");

    if (error) throw error;

    const rows = days.map(day => {
      const row = (data || []).find(
        r => r.sale_date === day
      );

      return {
        day,
        sales: Number(row?.revenue || 0),
        profit: Number(row?.gross_profit || 0)
      };
    });

    const max = Math.max(
      1,
      ...rows.flatMap(r => [
        Math.abs(r.sales),
        Math.abs(r.profit)
      ])
    );

    const chart = panel.querySelector(
      "#salesChartContent"
    );

    chart.innerHTML = rows.map(r => `
      <div style="margin:20px 0">
        <strong>${r.day}</strong>

        <div style="margin:8px 0">
          المبيعات: ${r.sales.toFixed(2)} ريال
        </div>

        <div style="background:#edf2ef;border-radius:8px">
          <div style="
            width:${Math.abs(r.sales) / max * 100}%;
            height:16px;
            background:#218c60;
            border-radius:8px">
          </div>
        </div>

        <div style="margin:8px 0">
          إجمالي الربح: ${r.profit.toFixed(2)} ريال
        </div>

        <div style="background:#edf2ef;border-radius:8px">
          <div style="
            width:${Math.abs(r.profit) / max * 100}%;
            height:16px;
            background:${r.profit < 0 ? "#dc2626" : "#c5a059"};
            border-radius:8px">
          </div>
        </div>
      </div>
    `).join("");

  } catch (error) {
    panel.querySelector("#salesChartContent")
      .textContent = "تعذر تحميل الرسم البياني: " +
      error.message;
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
// إدارة الأصناف - النسخة المطورة
async function loadProducts() {
  const root = $("pageContent");
  const admin = currentProfile?.role === 'admin';
  root.innerHTML = `<section id="celProducts" dir="rtl">
  <style>
  #celProducts{color:#164536;font-family:Tahoma,Arial,sans-serif} #celProducts .panel{background:white;border:1px solid #dce7e1;border-radius:16px;padding:22px;margin:16px 0;box-shadow:0 4px 18px #123b2710} #celProducts .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px} #celProducts label{display:block;font-weight:bold;font-size:13px} #celProducts input,#celProducts select{width:100%;box-sizing:border-box;margin-top:8px;padding:11px;border:1px solid #ccdcd3;border-radius:8px;background:white;color:#163c30} #celProducts button{border:0;border-radius:8px;padding:10px 15px;background:#146047;color:white;cursor:pointer;margin:3px;font-weight:bold} #celProducts button:disabled{opacity:.5;cursor:wait} #celProducts .danger{background:#a52c32} #celProducts .gold{background:#a67b28} #celProducts .toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center} #celProducts .toolbar input{flex:1;min-width:180px} #celProducts table{width:100%;border-collapse:collapse;white-space:nowrap} #celProducts th{background:#164e3b;color:white;padding:12px} #celProducts td{padding:12px;border-bottom:1px solid #e1ebe5} #celProducts tr:nth-child(even){background:#f4f8f5}
  </style>
  <h2>إدارة الأصناف</h2><p>حوامض سيلين | إدارة المنتجات والمناديب</p>
  <div class="panel" ${admin?'':'hidden'}><h3 id="celFormTitle">إضافة صنف جديد</h3><form id="celForm"><div class="fields">
  <label>اسم الصنف<input name="name" required></label><label>التصنيف<input name="category"></label><label>الباركود<input name="barcode"></label><label>نوع الباركود<select name="barcode_type"><option value="standard">قياسي</option><option value="serial">تسلسلي</option></select></label><label>اسم المندوب<select name="representative_id"><option value="">بدون مندوب</option></select></label><label>سعر الشراء (ريال)<input name="purchase_price" type="number" min="0" step="0.01" required></label><label>سعر البيع (ريال)<input name="sale_price" type="number" min="0" step="0.01" required></label><label>الحد الأدنى للمخزون<input name="min_stock" type="number" min="0" step="1" value="5" required></label></div><div class="toolbar" style="margin-top:16px"><button type="submit" id="celSave">حفظ الصنف</button><button type="button" id="celCancel" class="gold">إلغاء التعديل</button></div></form></div>
  <div class="panel"><div class="toolbar"><input id="celSearch" placeholder="البحث بالاسم أو الباركود أو المندوب"><select id="celStatus" style="width:auto"><option value="active">الأصناف النشطة</option><option value="inactive">الأصناف المعطلة</option><option value="all">جميع الأصناف</option></select><button id="celPrint" class="gold">طباعة القائمة</button></div><p id="celCount"></p><div style="overflow:auto"><table><thead><tr>${['اسم الصنف','التصنيف','الباركود','المندوب','الشراء','البيع','الحد الأدنى','الحالة','الإجراءات'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody id="celRows"></tbody></table></div><div id="celInvoices"></div></div></section>`;
  const section = $('celProducts'), form = $('celForm'), fields = form.elements;
  const rows = $('celRows'), search = $('celSearch'), status = $('celStatus');
  let products = [], reps = [], editing = null, busy = false;
  const money = n => Number(n ?? 0).toFixed(2);
  const repName = id => reps.find(r=>String(r.id)===String(id))?.full_name || '—';
  const values = p => [p.name,p.category||'—',p.barcode||'—',repName(p.representative_id),money(p.purchase_price),money(p.sale_price),p.min_stock??'—',p.is_active?'نشط':'معطل'];
  function printTable(title, headers, data) {
    const w = window.open('', '_blank'); if(!w) return notify('اسمح بالنوافذ المنبثقة للطباعة',true);
    const d=w.document; d.title=title; d.documentElement.lang='ar'; d.documentElement.dir='rtl';
    const style=d.createElement('style');style.textContent='body{font-family:Tahoma,Arial;padding:28px;color:#164e3b} h1{border-bottom:3px solid #b38a3e;padding-bottom:12px} table{width:100%;border-collapse:collapse} th,td{border:1px solid #ccd8d0;padding:10px;text-align:right} th{background:#e5eee8} @page{size:A4 landscape;margin:12mm}';d.head.append(style);
    for(const [tag,t] of [['h1','حوامض سيلين'],['h2',title],['p',new Date().toLocaleString('ar-SA')]]){const el=d.createElement(tag);el.textContent=t;d.body.append(el);}
    const table=d.createElement('table');const h=table.insertRow();headers.forEach(t=>{const c=d.createElement('th');c.textContent=t;h.append(c);});data.forEach(v=>{const r=table.insertRow();v.forEach(t=>r.insertCell().textContent=t??'—');});d.body.append(table);w.focus();w.print();
  }
  const headers=['اسم الصنف','التصنيف','الباركود','المندوب','الشراء','البيع','الحد الأدنى','الحالة'];
  function filtered(){const q=search.value.trim().toLowerCase();return products.filter(p=>(status.value==='all'||(status.value==='active'?p.is_active:!p.is_active))&&[p.name,p.barcode,p.category,repName(p.representative_id)].some(v=>String(v??'').toLowerCase().includes(q)));}
  function reset(){editing=null;form.reset();$('celFormTitle').textContent='إضافة صنف جديد';$('celSave').textContent='حفظ الصنف';}
  function action(cell,label,fn,cls=''){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;cell.append(b);return b;}
  function render(){rows.replaceChildren();const list=filtered();$('celCount').textContent='عدد الأصناف المعروضة: '+list.length;for(const p of list){const row=rows.insertRow();values(p).forEach(v=>row.insertCell().textContent=v);const cell=row.insertCell();if(admin){action(cell,'تعديل',()=>{if(busy)return;editing=p.id;for(const k of ['name','category','barcode','barcode_type','representative_id','purchase_price','sale_price','min_stock'])fields.namedItem(k).value=p[k]??'';$('celFormTitle').textContent='تعديل الصنف';$('celSave').textContent='حفظ التعديل';form.scrollIntoView({behavior:'smooth'});});action(cell,p.is_active?'حذف / تعطيل':'استعادة',async()=>{if(busy||!confirm(p.is_active?'تعطيل الصنف مع الاحتفاظ بسجلاته؟':'إعادة تفعيل الصنف؟'))return;busy=true;try{const {error}=await db.from('products').update({is_active:!p.is_active}).eq('id',p.id).select('id').single();if(error)throw error;if(section.isConnected){if(editing===p.id)reset();await refresh();}notify('تم تحديث الحالة');}catch(e){notify(e.message,true);}finally{busy=false;}},'danger');}action(cell,'طباعة',()=>printTable('بيانات الصنف',headers,[values(p)]),'gold');if(p.representative_id)action(cell,'فواتير المندوب',()=>invoices(p.representative_id));}}
  async function allRows(query){const result=[];for(let start=0;;start+=500){const {data,error}=await query().range(start,start+499);if(error)throw error;result.push(...data);if(data.length<500)return result;}}
  async function refresh(){products=await allRows(()=>db.from('products').select('*').order('id',{ascending:false}));if(section.isConnected)render();}
  async function invoices(id){const box=$('celInvoices');box.textContent='جاري تحميل الفواتير...';try{const data=await allRows(()=>db.from('purchases').select('id,invoice_number,total_amount,created_at').eq('representative_id',id).order('id',{ascending:false}));if(!box.isConnected)return;box.replaceChildren();const h=document.createElement('h3');h.textContent='فواتير استلام البضاعة - '+repName(id);box.append(h);const cols=['رقم العملية','رقم فاتورة المورد','التاريخ','قيمة العملية (ريال)'];const vals=data.map(p=>[p.id,p.invoice_number||'—',p.created_at?new Date(p.created_at).toLocaleDateString('ar-SA'):'—',money(p.total_amount)]);const t=document.createElement('table');const r=t.insertRow();cols.forEach(x=>{const th=document.createElement('th');th.textContent=x;r.append(th);});vals.forEach(v=>{const row=t.insertRow();v.forEach(x=>row.insertCell().textContent=x);});box.append(t);action(box,'طباعة الفواتير',()=>printTable(h.textContent,cols,vals),'gold');if(!data.length)box.append('لا توجد فواتير مسجلة.');}catch(e){if(box.isConnected)box.textContent=e.message;}}
  search.oninput=render;status.onchange=render;$('celCancel').onclick=()=>{if(!busy)reset();};$('celPrint').onclick=()=>printTable('قائمة الأصناف',headers,filtered().map(values));
  form.onsubmit=async e=>{e.preventDefault();if(!admin||busy)return;busy=true;const button=$('celSave');button.disabled=true;try{const p=Object.fromEntries(new FormData(form));p.name=p.name.trim();if(!p.name)throw Error('أدخل اسم الصنف');for(const k of ['category','barcode'])p[k]=p[k].trim()||null;p.representative_id=p.representative_id||null;for(const k of ['purchase_price','sale_price','min_stock']){p[k]=Number(p[k]);if(!Number.isFinite(p[k])||p[k]<0)throw Error('القيمة غير صحيحة');}if(!Number.isInteger(p.min_stock))throw Error('الحد الأدنى يجب أن يكون عدداً صحيحاً');const q=editing===null?db.from('products').insert({...p,is_active:true}):db.from('products').update(p).eq('id',editing);const {error}=await q.select('id').single();if(error)throw error;notify('تم حفظ الصنف');if(section.isConnected){reset();await refresh();}}catch(e){notify(e.message,true);}finally{busy=false;button.disabled=false;}};
  try{reps=await allRows(()=>db.from('representatives').select('id,full_name').order('id'));if(!section.isConnected)return;for(const r of reps)fields.namedItem('representative_id').add(new Option(r.full_name,r.id));await refresh();}catch(e){notify(e.message,true);}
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

  const admin = currentProfile?.role === "admin";

  $("pageContent").innerHTML = `
  <section id="repPanel" dir="rtl">

  <style>
    #repPanel {
      color: #164e3b;
      font-family: Tahoma, Arial;
    }

    #repPanel .panel {
      background: white;
      padding: 24px;
      border-radius: 16px;
      border: 1px solid #dce7e1;
      margin: 18px 0;
      box-shadow: 0 4px 15px #00000008;
    }

    #repPanel .fields {
      display: grid;
      grid-template-columns: repeat(
        auto-fit, minmax(220px, 1fr)
      );
      gap: 18px;
    }

    #repPanel input,
    #repPanel select {
      width: 100%;
      padding: 12px;
      margin-top: 8px;
      border: 1px solid #ccdcd3;
      border-radius: 9px;
      box-sizing: border-box;
    }

    #repPanel button {
      background: #146047;
      color: white;
      border: none;
      border-radius: 8px;
      padding: 10px 16px;
      margin: 5px;
      cursor: pointer;
    }

    #repPanel button:hover {
      opacity: .85;
    }

    #repPanel button:disabled {
      opacity: .5;
      cursor: wait;
    }

    #repPanel .danger {
      background: #c62828;
    }

    #repPanel .gold {
      background: #a67b28;
    }

    #repPanel .blue {
      background: #2563eb;
    }

    #repPanel table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
    }

    #repPanel th {
      background: #164e3b;
      color: white;
    }

    #repPanel td,
    #repPanel th {
      padding: 13px;
      border-bottom: 1px solid #ddd;
      text-align: center;
    }

    #repPanel .stats {
      display: grid;
      grid-template-columns: repeat(
        auto-fit, minmax(150px, 1fr)
      );
      gap: 15px;
    }

    #repPanel .stat {
      background: #f0f7f3;
      border-radius: 12px;
      padding: 20px;
      text-align: center;
      border-right: 4px solid #146047;
    }
  </style>

  <h2>إدارة مناديب الموردين</h2>

  <div class="panel" ${admin ? "" : "hidden"}>

    <form id="repForm">

      <h3 id="repTitle">إضافة مندوب جديد</h3>

      <div class="fields">

        <label>
          اسم المورد
          <select name="supplier_id" required>
            <option value="">اختر المورد</option>
          </select>
        </label>

        <label>
          اسم المندوب
          <input name="full_name" required>
        </label>

        <label>
          رقم الجوال
          <input name="phone" type="tel">
        </label>

        <label>
          الملاحظات
          <input name="notes">
        </label>

      </div>

      <br>

      <button type="submit">
        حفظ المندوب
      </button>

      <button type="button" id="repCancel">
        إلغاء التعديل
      </button>

    </form>

  </div>

  <div class="panel">

    <h3>قائمة المناديب</h3>

    <input id="repSearch"
      placeholder="البحث باسم المندوب أو المورد أو الجوال">

    <div style="overflow:auto">

      <table>

        <thead>
          <tr>
            <th>اسم المندوب</th>
            <th>المورد</th>
            <th>الجوال</th>
            <th>الملاحظات</th>
            <th>الحالة</th>
            <th>الإجراءات</th>
          </tr>
        </thead>

        <tbody id="repsTable"></tbody>

      </table>

    </div>

  </div>

  <div class="panel" id="repInvoices" hidden></div>

  </section>
  `;

  const root = $("repPanel");
  const form = $("repForm");
  const rows = $("repsTable");
  const box = $("repInvoices");

  let editing = null;
  let busy = false;
  let reps = [];
  let suppliers = [];

  const money = n => Number(n || 0).toFixed(2);

  async function fetchAll(make) {

    let result = [];

    for (let i = 0; ; i += 500) {

      const { data, error } =
        await make().range(i, i + 499);

      if (error) throw error;

      result.push(...data);

      if (data.length < 500) return result;
    }
  }

  function supplierName(id) {

    return suppliers.find(
      s => String(s.id) === String(id)
    )?.name || "—";
  }

  function button(parent, label, fn, cls = "") {

    const b = document.createElement("button");

    b.type = "button";
    b.textContent = label;
    b.className = cls;
    b.onclick = fn;

    parent.append(b);

    return b;
  }

  function reset() {

    editing = null;

    form.reset();

    $("repTitle").textContent =
      "إضافة مندوب جديد";
  }

  function print(title, headers, data) {

    const w = window.open("", "_blank");

    if (!w) {
      return notify(
        "اسمح بالنوافذ المنبثقة للطباعة", true
      );
    }

    const d = w.document;

    d.documentElement.dir = "rtl";
    d.documentElement.lang = "ar";
    d.title = title;

    const style = d.createElement("style");

    style.textContent = `
      body {
        font-family: Tahoma, Arial;
        padding: 30px;
        color: #164e3b;
      }

      h1 {
        text-align: center;
        border-bottom: 3px solid #a67b28;
        padding: 15px;
      }

      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 25px;
      }

      td, th {
        border: 1px solid #aaa;
        padding: 12px;
        text-align: center;
      }

      th {
        background: #e5eee8;
      }
    `;

    d.head.append(style);

    const h = d.createElement("h1");
    h.textContent = "حوامض سيلين";
    d.body.append(h);

    const sub = d.createElement("h2");
    sub.textContent = title;
    d.body.append(sub);

    const date = d.createElement("p");
    date.textContent =
      new Date().toLocaleString("ar-SA");
    d.body.append(date);

    const table = d.createElement("table");

    const head = table.insertRow();

    headers.forEach(value => {

      const th = d.createElement("th");
      th.textContent = value;
      head.append(th);

    });

    data.forEach(values => {

      const row = table.insertRow();

      values.forEach(value => {

        row.insertCell().textContent =
          value ?? "—";

      });
    });

    d.body.append(table);

    const footer = d.createElement("p");

    footer.textContent =
      "توقيع المسؤول: ................";

    d.body.append(footer);

    w.focus();
    w.print();
  }

  async function invoices(rep) {

    box.hidden = false;
    box.textContent = "جاري تحميل الفواتير...";

    const token = Symbol();

    box.token = token;

    try {

      const purchases = await fetchAll(
        () => db.from("purchases")
          .select("*")
          .eq("representative_id", rep.id)
          .order("id")
      );

      const payments = [];

      for (const p of purchases) {

        const list = await fetchAll(
          () => db.from("supplier_payments")
            .select("*")
            .eq("purchase_id", p.id)
            .order("id")
        );

        payments.push(...list);
      }

      if (!box.isConnected ||
          box.token !== token) return;

      box.replaceChildren();

      const h = document.createElement("h3");

      h.textContent =
        "فواتير المندوب: " + rep.full_name;

      box.append(h);

      const total = purchases.reduce(
        (a, p) => a +
        Math.round(Number(p.total_amount) * 100), 0
      );

      const paid = payments.reduce(
        (a, p) => a +
        Math.round(Number(p.amount) * 100), 0
      );

      const stats = document.createElement("div");

      stats.className = "stats";

      [
        ["عدد الفواتير", purchases.length],
        ["إجمالي الفواتير", money(total / 100)],
        ["المدفوع المرتبط", money(paid / 100)],
        ["المتبقي", money((total - paid) / 100)]
      ].forEach(([label, value]) => {

        const card = document.createElement("div");

        card.className = "stat";

        const text = document.createElement("div");
        text.textContent = label;

        const amount = document.createElement("h2");
        amount.textContent = value;

        card.append(text, amount);
        stats.append(card);

      });

      box.append(stats);

      const headers = [
        "رقم العملية",
        "رقم فاتورة المورد",
        "التاريخ",
        "الإجمالي",
        "المدفوع",
        "المتبقي"
      ];

      const vals = purchases.map(p => {

        const amount = payments.filter(
          x => String(x.purchase_id) === String(p.id)
        ).reduce(
          (a, x) => a +
          Math.round(Number(x.amount) * 100), 0
        );

        return [
          p.id,
          p.invoice_number || "—",
          p.created_at
            ? new Date(p.created_at)
                .toLocaleDateString("ar-SA")
            : "—",
          money(p.total_amount),
          money(amount / 100),
          money(
            (Math.round(Number(p.total_amount) * 100)
              - amount) / 100
          )
        ];
      });

      const table = document.createElement("table");

      const head = table.insertRow();

      [...headers, "الإجراءات"].forEach(x => {

        const th = document.createElement("th");
        th.textContent = x;
        head.append(th);

      });

      vals.forEach((v, i) => {

        const row = table.insertRow();

        v.forEach(x => {
          row.insertCell().textContent = x;
        });

        const cell = row.insertCell();

        button(cell, "طباعة الفاتورة", () => {

          print(h.textContent, headers, [v]);

        }, "gold");

        if (admin && Number(v[5]) > 0) {

          const payButton = button(
            cell,
            "تسجيل دفعة",
            async () => {

              if (busy) return;

              const input = prompt(
                "أدخل مبلغ الدفعة بالريال"
              );

              if (input === null) return;

              const amount = Number(input);

              if (!Number.isFinite(amount) ||
                  amount <= 0 ||
                  amount > Number(v[5]) ||
                  Math.abs(
                    amount * 100 -
                    Math.round(amount * 100)
                  ) > 0.000001) {

                return notify(
                  "مبلغ الدفعة غير صحيح", true
                );
              }

              busy = true;
              payButton.disabled = true;

              try {

                const { error } = await db.rpc(
                  "record_rep_payment",
                  {
                    p_purchase_id: purchases[i].id,
                    p_amount: amount
                  }
                );

                if (error) throw error;

                notify("تم تسجيل الدفعة بنجاح");

                if (box.isConnected &&
                    box.token === token) {

                  await invoices(rep);
                }

              } catch (e) {

                notify(e.message, true);

              } finally {

                busy = false;
                payButton.disabled = false;
              }
            },
            "blue"
          );
        }
      });

      const wrap = document.createElement("div");

      wrap.style.overflow = "auto";
      wrap.append(table);
      box.append(wrap);

      button(box, "طباعة كشف الفواتير", () => {

        print(h.textContent, headers, vals);

      }, "gold");

      button(box, "إغلاق", () => {

        box.token = Symbol();
        box.hidden = true;

      });

      if (!vals.length) {

        box.append("لا توجد فواتير مسجلة.");

      }

      box.scrollIntoView({ behavior: "smooth" });

    } catch (e) {

      if (box.isConnected &&
          box.token === token) {

        box.textContent = e.message;
      }
    }
  }

  function render() {

    rows.replaceChildren();

    const q = $("repSearch")
      .value.trim().toLowerCase();

    const list = reps.filter(r => [

      r.full_name,
      r.phone,
      supplierName(r.supplier_id)

    ].some(x =>
      String(x || "").toLowerCase().includes(q)
    ));

    for (const r of list) {

      const row = rows.insertRow();

      [
        r.full_name,
        supplierName(r.supplier_id),
        r.phone,
        r.notes,
        r.is_active ? "نشط" : "معطل"

      ].forEach(x => {

        row.insertCell().textContent = x || "—";

      });

      const cell = row.insertCell();

      if (admin) {

        button(cell, "تعديل", () => {

          if (busy) return;

          editing = r.id;

          for (const k of [
            "supplier_id",
            "full_name",
            "phone",
            "notes"
          ]) {

            form.elements.namedItem(k).value =
              r[k] ?? "";
          }

          $("repTitle").textContent =
            "تعديل بيانات المندوب";

          form.scrollIntoView({
            behavior: "smooth"
          });

        }, "blue");

        button(
          cell,
          r.is_active ? "تعطيل" : "استعادة",
          async () => {

            if (busy || !confirm(
              "هل تريد تغيير حالة المندوب؟"
            )) return;

            busy = true;

            try {

              const { error } = await db
                .from("representatives")
                .update({
                  is_active: !r.is_active
                })
                .eq("id", r.id)
                .select("id")
                .single();

              if (error) throw error;

              notify("تم تحديث حالة المندوب");

              if (root.isConnected) {
                await refresh();
              }

            } catch (e) {

              notify(e.message, true);

            } finally {

              busy = false;
            }

          }, "danger"
        );

        if (r.is_active) {

          button(cell, "استلام بضاعة", async () => {

            await openPage("purchases");

            if ($("purchaseSupplier") &&
                $("purchaseRep")) {

              $("purchaseSupplier").value =
                r.supplier_id ?? "";

              $("purchaseSupplier").onchange?.();

              $("purchaseRep").value = r.id;
            }

          });
        }
      }

      button(cell, "الفواتير والدفعات", () => {

        invoices(r);

      }, "gold");

      button(cell, "طباعة", () => {

        print(
          "بيانات المندوب",
          ["الاسم", "المورد", "الجوال", "الحالة"],
          [[
            r.full_name,
            supplierName(r.supplier_id),
            r.phone,
            r.is_active ? "نشط" : "معطل"
          ]]
        );

      });
    }
  }

  async function refresh() {

    reps = await fetchAll(
      () => db.from("representatives")
        .select("*")
        .order("id", { ascending: false })
    );

    if (root.isConnected) render();
  }

  $("repSearch").oninput = render;
  $("repCancel").onclick = reset;

  form.onsubmit = async e => {

    e.preventDefault();

    if (!admin || busy) return;

    busy = true;

    try {

      const p = Object.fromEntries(
        new FormData(form)
      );

      p.full_name = p.full_name.trim();

      if (!p.full_name) {
        throw Error("أدخل اسم المندوب");
      }

      if (!p.supplier_id) {
        throw Error("اختر المورد");
      }

      const query = editing === null

        ? db.from("representatives").insert(p)

        : db.from("representatives")
            .update(p)
            .eq("id", editing);

      const { error } = await query
        .select("id")
        .single();

      if (error) throw error;

      notify("تم حفظ بيانات المندوب بنجاح");

      if (root.isConnected) {

        reset();
        await refresh();
      }

    } catch (e) {

      notify(e.message, true);

    } finally {

      busy = false;
    }
  };

  try {

    suppliers = await fetchAll(
      () => db.from("suppliers")
        .select("id,name")
        .order("id")
    );

    if (!root.isConnected) return;

    suppliers.forEach(s => {

      form.elements.namedItem("supplier_id")
        .add(new Option(s.name, s.id));

    });

    await refresh();

  } catch (e) {

    notify(e.message, true);
  }
}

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
.eq("is_active", true)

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
// =====================================
// إدارة دفعات الموردين - حوامض سيلين
// =====================================

async function loadSupplierPayments() {

  const content = $("pageContent");

  if (currentProfile?.role !== "admin") {
    content.textContent =
      "دفعات الموردين متاحة لمدير المحل فقط";
    return;
  }

  content.innerHTML = `
    <h2>إدارة دفعات الموردين</h2>

    <div class="stats" id="spStats"></div>

    <div class="card" style="padding:20px;margin-top:15px">

      <h3>البحث وتصفية الفواتير</h3>

      <input id="spSearch"
        placeholder="البحث باسم المورد أو المندوب أو رقم الفاتورة">

      <select id="spStatus" style="margin-top:10px">
        <option value="all">جميع الفواتير</option>
        <option value="unpaid">غير مسددة</option>
        <option value="partial">مسددة جزئياً</option>
        <option value="paid">مسددة بالكامل</option>
      </select>

      <button id="spPrint" type="button"
        style="background:#a67c25;color:white;padding:10px;margin-top:10px;border:0;border-radius:6px">
        طباعة كشف الحساب
      </button>

      <button id="spRefresh" type="button"
        style="background:#155d45;color:white;padding:10px;border:0;border-radius:6px">
        تحديث البيانات
      </button>

    </div>

    <div class="card" style="padding:20px;margin-top:15px;overflow:auto">

      <h3>فواتير الموردين والمبالغ المستحقة</h3>

      <table>
        <thead>
          <tr>
            <th>رقم العملية</th>
            <th>المورد</th>
            <th>المندوب</th>
            <th>رقم الفاتورة</th>
            <th>التاريخ</th>
            <th>الإجمالي</th>
            <th>المدفوع</th>
            <th>المتبقي</th>
            <th>الحالة</th>
            <th>الإجراءات</th>
          </tr>
        </thead>
        <tbody id="spRows"></tbody>
      </table>

      <div id="spDetails"></div>

    </div>
  `;

  const rows = $("spRows");
  const stats = $("spStats");
  const search = $("spSearch");
  const status = $("spStatus");
  const details = $("spDetails");

  let busy = false;
  let records = [];
  let payments = [];

  const cents = n =>
    Math.round(Number(n || 0) * 100);

  const fmt = n =>
    (n / 100).toFixed(2);

  const date = n =>
    n ? new Date(n).toLocaleDateString("ar-SA") : "—";

  async function getAll(table) {

    const result = [];

    for (let start = 0; ; start += 500) {

      const { data, error } = await db
        .from(table)
        .select("*")
        .order("id")
        .range(start, start + 499);

      if (error) throw error;

      result.push(...(data || []));

      if (!data || data.length < 500) break;
    }

    return result;
  }

  function button(label, color, action) {

    const b = document.createElement("button");

    b.type = "button";
    b.textContent = label;
    b.style.cssText =
      "background:" + color +
      ";color:white;border:0;border-radius:6px;" +
      "padding:8px;margin:3px;cursor:pointer";

    b.onclick = action;

    return b;
  }

  function addStat(label, value) {

    const card = document.createElement("div");
    card.className = "stat";

    const text = document.createElement("div");
    text.textContent = label;

    const amount = document.createElement("h2");
    amount.textContent = value;

    card.append(text, amount);
    stats.append(card);
  }

  function filtered() {

    const q = search.value.trim().toLowerCase();

    return records.filter(r => {

      const match = [
        r.supplier,
        r.rep,
        r.invoice,
        r.id
      ].join(" ").toLowerCase().includes(q);

      const state = status.value;

      return match && (
        state === "all" ||
        (state === "paid" && r.remaining <= 0) ||
        (state === "partial" &&
          r.paid > 0 && r.remaining > 0) ||
        (state === "unpaid" &&
          r.paid === 0 && r.remaining > 0)
      );

    });
  }

  function values(r) {

    return [
      r.id,
      r.supplier,
      r.rep,
      r.invoice,
      r.date,
      fmt(r.total),
      fmt(r.paid),
      fmt(r.remaining),
      r.remaining <= 0
        ? "مسددة"
        : r.paid > 0
          ? "مسددة جزئياً"
          : "غير مسددة"
    ];
  }

  function showDetails(r) {

    details.replaceChildren();

    const h = document.createElement("h3");

    h.textContent =
      "سجل دفعات الفاتورة رقم: " + r.invoice;

    details.append(h);

    const list = payments.filter(p =>
      String(p.purchase_id) === String(r.id)
    );

    if (!list.length) {

      const msg = document.createElement("p");
      msg.textContent = "لا توجد دفعات مسجلة";
      details.append(msg);
    }

    for (const p of list) {

      const line = document.createElement("p");

      line.textContent =
        "رقم الدفعة: " + p.id +
        " | المبلغ: " + fmt(cents(p.amount)) +
        " ريال | التاريخ: " + date(p.created_at);

      details.append(line);
    }

    details.append(
      button("إغلاق", "#155d45", () => {
        details.replaceChildren();
      })
    );

    details.scrollIntoView({
      behavior: "smooth"
    });
  }

  async function pay(r, b) {

    if (busy || r.remaining <= 0) return;

    const input = prompt(
      "المبلغ المتبقي: " +
      fmt(r.remaining) +
      " ريال\nأدخل مبلغ الدفعة:"
    );

    if (input === null) return;

    const amount = Number(input);

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      cents(amount) > r.remaining ||
      Math.abs(amount * 100 - cents(amount)) > 0.000001
    ) {

      notify("مبلغ الدفعة غير صحيح", true);
      return;
    }

    if (!confirm(
      "تأكيد تسجيل دفعة بقيمة " +
      amount.toFixed(2) + " ريال؟"
    )) return;

    busy = true;
    b.disabled = true;

    let saved = false;

    try {

      const { error } = await db.rpc(
        "record_rep_payment",
        {
          p_purchase_id: r.id,
          p_amount: amount
        }
      );

      if (error) throw error;

      saved = true;

      await refresh();

      notify("تم تسجيل الدفعة بنجاح");

    } catch (e) {

      notify(
        saved
          ? "تم حفظ الدفعة ولكن تعذر تحديث العرض"
          : e.message,
        true
      );

    } finally {

      busy = false;
      b.disabled = false;
    }
  }

  function render() {

    if (!rows.isConnected) return;

    rows.replaceChildren();
    stats.replaceChildren();
    details.replaceChildren();

    const list = filtered();

    const total = list.reduce(
      (a, r) => a + r.total, 0
    );

    const paid = list.reduce(
      (a, r) => a + r.paid, 0
    );

    addStat("عدد الفواتير", list.length);
    addStat("إجمالي الفواتير", fmt(total) + " ريال");
    addStat("إجمالي المدفوع", fmt(paid) + " ريال");
    addStat("إجمالي المتبقي", fmt(total - paid) + " ريال");

    for (const r of list) {

      const row = rows.insertRow();

      values(r).forEach((v, i) => {

        const cell = row.insertCell();

        cell.textContent = v;

        if (i === 7) {
          cell.style.color =
            r.remaining > 0 ? "#c62828" : "#16805d";
        }
      });

      const actions = row.insertCell();

      const b = button(
        "تسجيل دفعة",
        "#155d45",
        () => pay(r, b)
      );

      b.disabled = r.remaining <= 0;

      actions.append(
        b,
        button(
          "سجل الدفعات",
          "#a67c25",
          () => showDetails(r)
        )
      );
    }

    if (!list.length) {

      const cell = rows.insertRow().insertCell();

      cell.colSpan = 10;
      cell.textContent = "لا توجد فواتير مطابقة";
    }
  }

  async function refresh() {

    const [purchases, suppliers, reps, allPayments] =
      await Promise.all([
        getAll("purchases"),
        getAll("suppliers"),
        getAll("representatives"),
        getAll("supplier_payments")
      ]);

    if (!rows.isConnected) return;

    payments = allPayments;

    records = purchases.map(p => {

      const rep = reps.find(x =>
        String(x.id) === String(p.representative_id)
      );

      const supplier = suppliers.find(x =>
        String(x.id) ===
        String(p.supplier_id ?? rep?.supplier_id)
      );

      const total = cents(p.total_amount);

      const paid = payments.filter(x =>
        String(x.purchase_id) === String(p.id)
      ).reduce(
        (a, x) => a + cents(x.amount), 0
      );

      return {
        id: p.id,
        supplier: supplier?.name ||
          supplier?.company_name || "—",
        rep: rep?.full_name || "—",
        invoice: p.invoice_number || "—",
        date: date(p.created_at),
        total,
        paid,
        remaining: total - paid
      };
    });

    render();
  }

  search.oninput = render;
  status.onchange = render;

  $("spRefresh").onclick = async () => {

    if (busy) return;

    busy = true;

    try {
      await refresh();
      notify("تم تحديث البيانات");
    } catch (e) {
      notify(e.message, true);
    } finally {
      busy = false;
    }
  };

  $("spPrint").onclick = () => {

    const headers = [
      "رقم العملية",
      "المورد",
      "المندوب",
      "رقم الفاتورة",
      "التاريخ",
      "الإجمالي",
      "المدفوع",
      "المتبقي",
      "الحالة"
    ];

    printTable(
      "كشف حساب دفعات الموردين",
      headers,
      filtered().map(values)
    );
  };

  try {

    await refresh();

  } catch (e) {

    notify(e.message, true);
  }
}
// CELINE SMART ALERTS

async function loadSmartAlerts() {
  const grid = document.querySelector(
    "#pageContent .stats-grid"
  );

  if (!grid) return;

  document.getElementById("smartAlerts")?.remove();

  const panel = document.createElement("div");

  panel.id = "smartAlerts";
  panel.className = "panel";
  panel.style.marginTop = "20px";

  panel.innerHTML = `
    <h2>🔔 مركز التنبيهات الذكية</h2>

    <div class="stats-grid">

      <div class="stat-card red">
        <h3>منتهية الصلاحية</h3>
        <strong id="expiredCount">—</strong>
      </div>

      <div class="stat-card orange">
        <h3>تنتهي خلال 30 يوم</h3>
        <strong id="expiringCount">—</strong>
      </div>

      <div class="stat-card orange">
        <h3>الأصناف الناقصة</h3>
        <strong id="alertLowStock">—</strong>
      </div>

      <div class="stat-card blue">
        <h3>مستحقات الموردين</h3>
        <strong id="alertSupplierBalance">—</strong>
      </div>

    </div>

    <p id="smartAlertMessage"></p>
  `;

  grid.after(panel);

  const today = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }
  ).format(new Date());

  const future = new Date(today + "T00:00:00Z");

  future.setUTCDate(future.getUTCDate() + 30);

  const limit = future.toISOString().slice(0, 10);

  const tasks = [

    {
      id: "expiredCount",
      query: () => db
        .from("inventory_items")
        .select("*", { count: "exact", head: true })
        .eq("status", "available")
        .lt("expiry_date", today)
    },

    {
      id: "expiringCount",
      query: () => db
        .from("inventory_items")
        .select("*", { count: "exact", head: true })
        .eq("status", "available")
        .gte("expiry_date", today)
        .lte("expiry_date", limit)
    },

    {
      id: "alertLowStock",
      query: () => db
        .from("low_stock")
        .select("*", { count: "exact", head: true })
    }

  ];

  const errors = [];

  await Promise.all(tasks.map(async task => {
    try {
      const { count, error } = await task.query();

      if (error) throw error;

      panel.querySelector("#" + task.id)
        .textContent = count ?? 0;

    } catch (error) {
      errors.push(error.message);
    }
  }));

  panel.querySelector("#alertSupplierBalance")
    .textContent =
      document.getElementById("supplierBalance")
        ?.textContent || "—";

  panel.querySelector("#smartAlertMessage")
    .textContent = errors.length
      ? "تعذر تحميل بعض التنبيهات: " + errors.join(" | ")
      : "تم تحديث التنبيهات حسب بيانات المخزون.";

}

// END CELINE SMART ALERTS


async function loadDashboardSalesDetails() {
  const grid = document.querySelector(
    "#pageContent .stats-grid"
  );

  if (!grid) return;

  document.getElementById("dashboardSalesDetails")?.remove();

  const panel = document.createElement("div");
  panel.id = "dashboardSalesDetails";
  panel.className = "panel";

  panel.innerHTML = `
    <h2>🏆 أكثر 5 منتجات مبيعاً</h2>
    <div id="topProductsContent">جاري التحميل...</div>

    <br>

    <h2>🧾 آخر 10 عمليات بيع</h2>
    <div id="recentSalesContent">جاري التحميل...</div>
  `;

  grid.after(panel);

  const money = value =>
    Number(value ?? 0).toFixed(2) + " ريال";

  function renderTable(target, headers, rows) {
    const container = panel.querySelector("#" + target);
    container.replaceChildren();

    if (!rows.length) {
      container.textContent = "لا توجد مبيعات حتى الآن";
      return;
    }

    const table = document.createElement("table");
    const head = table.createTHead();
    const headerRow = head.insertRow();

    headers.forEach(value => {
      const th = document.createElement("th");
      th.textContent = value;
      headerRow.appendChild(th);
    });

    const body = table.createTBody();

    rows.forEach(values => {
      const tr = body.insertRow();

      values.forEach(value => {
        const td = tr.insertCell();
        td.textContent = value ?? "—";
      });
    });

    container.appendChild(table);
  }

  try {
    const { data, error } = await db
      .from("top_selling_products")
      .select("*")
      .order("sold_quantity", { ascending: false })
      .order("product_id", { ascending: true })
      .limit(5);

    if (error) throw error;

    renderTable(
      "topProductsContent",
      ["المنتج", "الكمية المباعة", "المبيعات", "إجمالي الربح"],
      (data || []).map(p => [
        p.product_name,
        p.sold_quantity,
        money(p.total_sales),
        money(p.gross_profit)
      ])
    );
  } catch (error) {
    panel.querySelector("#topProductsContent").textContent =
      "تعذر تحميل المنتجات: " + error.message;
  }

  try {
    const { data, error } = await db
      .from("sales")
      .select("invoice_number,total_amount,payment_method,created_at")
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) throw error;

    renderTable(
      "recentSalesContent",
      ["رقم الفاتورة", "التاريخ", "طريقة الدفع", "المبلغ"],
      (data || []).map(s => [
        s.invoice_number,
        new Date(s.created_at).toLocaleString("ar-SA", {
          timeZone: "Asia/Riyadh"
        }),
        s.payment_method,
        money(s.total_amount)
      ])
    );
  } catch (error) {
    panel.querySelector("#recentSalesContent").textContent =
      "تعذر تحميل المبيعات: " + error.message;
  }
}
async function loadPOS() {
  const content = $("pageContent");
  const cart = [];
  const {data: taxSettings,error: taxError} = await db.from("store_settings").select("tax_enabled,tax_rate").eq("id",1).single();
  if(taxError) { content.textContent = taxError.message; return; }
  const taxRate = taxSettings.tax_enabled ? Number(taxSettings.tax_rate) : 0;

  content.innerHTML = `
    <div class="panel">
      <h2>🛒 الكاشير والمبيعات</h2>
      <p>امسح الباركود أو أدخل الرقم التسلسلي</p>

      <input id="posBarcode"
        placeholder="أدخل الباركود هنا"
        autocomplete="off">

      <button id="posAdd">إضافة للسلة</button>
      <p id="posMessage"></p>
    </div>

    <div class="panel">
      <h2>سلة المشتريات</h2>
      <div id="posCart"></div>
      <p>قبل الضريبة: <span id="posSubtotal">0.00</span> ريال</p><p>الضريبة: <span id="posTax">0.00</span> ريال</p><h2>الإجمالي: <span id="posTotal">0.00</span> ريال</h2>

      <label>طريقة الدفع</label>
      <select id="posPayment">
        <option value="cash">نقدي</option>
        <option value="card">شبكة</option>
        <option value="transfer">تحويل بنكي</option>
      </select>

      <button id="posCheckout" disabled>
        إتمام البيع
      </button>

      <button id="posClear">إلغاء السلة</button>
      <p>حفظ الفواتير قيد التجهيز</p>
    </div>
  `;

  function renderCart() {
    const container = $("posCart");
    container.replaceChildren();

    const table = document.createElement("table");
    const header = table.insertRow();

    ["الصنف", "الرقم التسلسلي", "السعر", "حذف"]
      .forEach(label => {
        const th = document.createElement("th");
        th.textContent = label;
        header.appendChild(th);
      });

    cart.forEach((item, index) => {
      const row = table.insertRow();

      row.insertCell().textContent = item.name;
      row.insertCell().textContent = item.serial;
      row.insertCell().textContent =
        item.price.toFixed(2);

      const button = document.createElement("button");
      button.textContent = "حذف";
      button.onclick = () => {
        cart.splice(index, 1);
        renderCart();
      };

      row.insertCell().appendChild(button);
    });

    container.appendChild(table);

    const subtotal = cart.reduce((sum,item)=>sum+Math.round(item.price*100),0);
    const tax = cart.reduce((sum,item)=>sum+Math.round(item.price*taxRate+1e-9),0);
    $("posSubtotal").textContent=(subtotal/100).toFixed(2);
    $("posTax").textContent=(tax/100).toFixed(2);
    $("posTotal").textContent=((subtotal+tax)/100).toFixed(2);
    $("posCheckout").disabled = cart.length === 0;
  }

  async function addItem() {
    const input = $("posBarcode");
    const code = input.value.trim();

    if (!code) return;

    $("posAdd").disabled = true;

    try {
      const { data: items, error } = await db
        .from("inventory_items")
        .select("id,product_id,serial_number,expiry_date")
        .eq("status", "available")
        .eq("serial_number", code)
        .limit(1);

      if (error) throw error;

      let item = items?.[0];

      if (!item) {
        const { data: product, error: pe } = await db
          .from("products")
          .select("id")
          .eq("barcode", code)
          .eq("is_active", true)
          .maybeSingle();

        if (pe) throw pe;

        if (product) {
          const { data: stock, error: se } = await db
            .from("inventory_items")
            .select("id,product_id,serial_number,expiry_date")
            .eq("product_id", product.id)
            .eq("status", "available")
            .order("expiry_date", { ascending: true });

          if (se) throw se;

          const today = new Date().toLocaleDateString(
            "en-CA", { timeZone: "Asia/Riyadh" }
          );

          item = stock.find(s =>
            !cart.some(c => c.id === s.id) &&
            (!s.expiry_date || s.expiry_date >= today)
          );
        }
      }

      if (!item) {
        throw new Error("الصنف غير متوفر");
      }

      if (cart.some(c => c.id === item.id)) {
        throw new Error("القطعة موجودة في السلة");
      }

      const today = new Date().toLocaleDateString(
        "en-CA", { timeZone: "Asia/Riyadh" }
      );

      if (item.expiry_date && item.expiry_date < today) {
        throw new Error("المنتج منتهي الصلاحية");
      }

      const { data: product, error: pe } = await db
        .from("products")
        .select("name,sale_price,is_active")
        .eq("id", item.product_id)
        .single();

      if (pe) throw pe;

      if (!product.is_active) {
        throw new Error("الصنف غير نشط");
      }

      const price = Number(product.sale_price);

      if (product.sale_price == null ||
          !Number.isFinite(price) || price < 0) {
        throw new Error("سعر البيع غير صحيح");
      }

      cart.push({
        id: item.id,
        name: product.name,
        serial: item.serial_number,
        price
      });

      renderCart();

      $("posMessage").textContent =
        "تمت إضافة الصنف بنجاح";

      input.value = "";

    } catch (error) {
      $("posMessage").textContent = error.message;
    } finally {
      $("posAdd").disabled = false;
      input.focus();
    }
  }
const checkoutButton = $("posCheckout");

checkoutButton.onclick = async () => {
    if (!cart.length || checkoutButton.disabled) return;

    const paymentMethod = $("posPayment").value;

    if (!["cash", "card"].includes(paymentMethod)) {
        alert("اختر الدفع نقدي أو شبكة");
        return;
    }

    if ($("posAdd").disabled) return;

    if (!confirm("هل تريد إتمام عملية البيع؟")) return;

    checkoutButton.disabled = true;
    $("posAdd").disabled = true;
    $("posClear").disabled = true;
    $("posPayment").disabled = true;

    const cartBox = $("posCart");
    cartBox.inert = true;

    checkoutButton.textContent = "جاري حفظ الفاتورة...";

    try {
        const { data, error } = await db.rpc(
            "complete_pos_sale",
            {
                p_item_ids: cart.map(item => item.id),
                p_payment_method: paymentMethod
            }
        );

        if (error) throw error;

        if (!data?.success) {
            throw new Error("تعذر تأكيد عملية البيع");
        }

        cart.length = 0;
        renderCart();

        $("posMessage").textContent =
            "تم البيع بنجاح - رقم الفاتورة: " +
            data.invoice_number;

        alert(
            "تم حفظ الفاتورة بنجاح\n" +
            "الإجمالي: " +
            Number(data.total_amount).toFixed(2) +
            " ريال"
        );

    } catch (error) {
        $("posMessage").textContent = error.message;
        alert("تعذر تأكيد البيع: " + error.message);
    } finally {
        checkoutButton.textContent = "إتمام البيع";
        checkoutButton.disabled = cart.length === 0;
        $("posAdd").disabled = false;
        $("posClear").disabled = false;
        $("posPayment").disabled = false;
        cartBox.inert = false;
        $("posBarcode").focus();
    }
};
  $("posAdd").onclick = addItem;

  $("posBarcode").onkeydown = event => {
    if (event.key === "Enter" &&
        !$("posAdd").disabled) {
      event.preventDefault();
      addItem();
    }
  };

  $("posClear").onclick = () => {
    cart.length = 0;
    renderCart();
  };

  renderCart();
  $("posBarcode").focus();
}


async function loadInvoices() {
  const content = $("pageContent");

  content.innerHTML = `
    <div class="card" dir="rtl">
      <h2>🧾 إدارة الفواتير</h2>

      <input id="invoiceSearch"
        placeholder="البحث برقم الفاتورة">

      <button id="invoiceRefresh">
        تحديث الفواتير
      </button>

      <h3 id="invoiceSummary"></h3>
      <p id="invoiceMessage"></p>
      <div id="invoiceTable"></div>
    </div>
  `;

  const search = $("invoiceSearch");
  const message = $("invoiceMessage");
  let invoices = [];

  const paymentNames = {
    cash: "نقدي",
    card: "شبكة",
    transfer: "تحويل بنكي"
  };

  function renderInvoices() {
    const keyword = search.value.trim().toLowerCase();

    const filtered = invoices.filter(invoice =>
      String(invoice.invoice_number)
        .toLowerCase().includes(keyword)
    );

  const totalSales = filtered.reduce(
  (sum, invoice) =>
    sum + Math.round(Number(invoice.total_amount ?? 0) * 100),
  0
) / 100;

const totalRefunds = filtered.reduce(
  (sum, invoice) =>
    sum + Math.round(Number(invoice.refund_amount ?? 0) * 100),
  0
) / 100;

const netSales = totalSales - totalRefunds;

$("invoiceSummary").innerHTML = `
  <div style="
    display:grid;
    grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
    gap:15px;
    margin:20px 0;
  ">

    <div class="card" style="border:1px solid #16a34a">
      <p>إجمالي المبيعات</p>
      <h2 style="color:#16a34a">
        ${totalSales.toFixed(2)} ريال
      </h2>
    </div>

    <div class="card" style="border:1px solid #dc2626">
      <p>إجمالي المرتجعات</p>
      <h2 style="color:#dc2626">
        ${totalRefunds.toFixed(2)} ريال
      </h2>
    </div>

    <div class="card" style="border:1px solid #2563eb">
      <p>صافي المبيعات</p>
      <h2 style="color:#2563eb">
        ${netSales.toFixed(2)} ريال
      </h2>
    </div>

    <div class="card" style="border:1px solid #9333ea">
      <p>عدد الفواتير</p>
      <h2 style="color:#9333ea">
        ${filtered.length}
      </h2>
    </div>

  </div>
`;

    const table = document.createElement("table");
    const header = table.insertRow();

   [
  "رقم الفاتورة",
  "التاريخ",
  "طريقة الدفع",
  "الإجمالي",
  "المرتجعات",
  "صافي المبيعات",
  "حالة الفاتورة",
  "الطباعة"
    ].forEach(label => {
      const th = document.createElement("th");
      th.textContent = label;
      header.appendChild(th);
    });

    filtered.forEach(invoice => {
      const row = table.insertRow();

      row.insertCell().textContent =
        invoice.invoice_number;

      row.insertCell().textContent =
        new Date(invoice.created_at)
          .toLocaleString("ar-SA", {
            timeZone: "Asia/Riyadh",
            calendar: "gregory"
          });

      row.insertCell().textContent =
        paymentNames[invoice.payment_method] ||
        invoice.payment_method;

      row.insertCell().textContent =
        Number(invoice.total_amount)
          .toFixed(2) + " ريال";
row.insertCell().textContent =
  Number(invoice.refund_amount ?? 0)
    .toFixed(2) + " ريال";

row.insertCell().textContent =
  Number(invoice.net_amount ?? 0)
    .toFixed(2) + " ريال";

const statusCell = row.insertCell();

const statusNames = {
  completed: "مكتملة",
  fully_returned: "مرتجعة بالكامل",
  partially_returned: "مرتجعة جزئياً"
};

statusCell.textContent =
  statusNames[invoice.invoice_status] ||
  "غير محددة";

statusCell.style.fontWeight = "bold";

statusCell.style.color =
  invoice.invoice_status === "completed"
    ? "#16a34a"
    : invoice.invoice_status === "fully_returned"
    ? "#dc2626"
    : "#d97706";
      const button = document.createElement("button");
      button.textContent = "🖨️ طباعة";

      button.onclick = () => printInvoice(invoice);

      row.insertCell().appendChild(button);
    });

    $("invoiceTable").replaceChildren(table);
  }

  async function fetchInvoices() {
    message.textContent = "جاري تحميل الفواتير...";

    try {
      const rows = [];
      const size = 500;

      for (let offset = 0; ; offset += size) {
        const { data, error } = await db
         .from("invoice_summary")
.select("*")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + size - 1);

        if (error) throw error;

        rows.push(...data);

        if (data.length < size) break;
      }

      invoices = rows;
      renderInvoices();
      message.textContent = "";

    } catch (error) {
      message.textContent = error.message;
    }
  }

  async function printInvoice(invoice) {
    const win = window.open("", "_blank");

    if (!win) {
      alert("يرجى السماح بالنوافذ المنبثقة");
      return;
    }

    win.document.body.textContent =
      "جاري تحميل الفاتورة...";

    try {
      const { data: items, error } = await db
        .from("sale_items")
        .select("*")
        .eq("sale_id", invoice.id);

      if (error) throw error;

      win.document.title = "فاتورة حوامض سيلين";
      win.document.body.replaceChildren();
      win.document.body.dir = "rtl";

      win.document.body.style.cssText =
        "font-family:Arial;padding:20px;";

      function line(tag, value) {
        const element = win.document.createElement(tag);
        element.textContent = value;
        win.document.body.appendChild(element);
      }

      line("h1", "حوامض سيلين");
      line("h2", "فاتورة مبيعات");
      line("p", "رقم الفاتورة: " + invoice.invoice_number);

      line("p", "التاريخ: " +
        new Date(invoice.created_at)
          .toLocaleString("ar-SA", {
            timeZone: "Asia/Riyadh",
            calendar: "gregory"
          }));

      line("p", "طريقة الدفع: " +
        (paymentNames[invoice.payment_method] ||
          invoice.payment_method));

      win.document.body.appendChild(
        win.document.createElement("hr")
      );

      for (const item of items) {
        const { data: stock, error: stockError } =
          await db.from("inventory_items")
            .select("serial_number,product_id")
            .eq("id", item.inventory_item_id)
            .single();

        if (stockError) throw stockError;

        const { data: product, error: productError } =
          await db.from("products")
            .select("name")
            .eq("id", stock.product_id)
            .single();

        if (productError) throw productError;

        line("h3", product.name);
        line("p", "الباركود: " + stock.serial_number);
        line("p", "السعر: " +
          Number(item.sale_price).toFixed(2) + " ريال");
      }

      win.document.body.appendChild(
        win.document.createElement("hr")
      );

     const subtotal = items.reduce((sum,item)=>sum+Number(item.sale_price),0);
     const tax = items.reduce((sum,item)=>sum+Number(item.tax_amount||0),0);
     line("p", "قبل الضريبة: " + subtotal.toFixed(2) + " ريال");
     line("p", "الضريبة: " + tax.toFixed(2) + " ريال");
     line("h3", "إجمالي الفاتورة: " +
  Number(invoice.total_amount).toFixed(2) + " ريال");

line("p", "قيمة المرتجعات: " +
  Number(invoice.refund_amount ?? 0).toFixed(2) + " ريال");

line("h2", "صافي الفاتورة: " +
  Number(invoice.net_amount).toFixed(2) + " ريال");

const invoiceStatusNames = {
  completed: "مكتملة",
  fully_returned: "مرتجعة بالكامل",
  partially_returned: "مرتجعة جزئياً"
};

line("p", "حالة الفاتورة: " +
  (invoiceStatusNames[invoice.invoice_status] || "غير محددة"));

      line("p", "شكراً لتسوقكم من حوامض سيلين");

      win.focus();
      win.print();

    } catch (error) {
      win.document.body.textContent =
        "تعذر تحميل الفاتورة: " + error.message;
    }
  }

  search.oninput = renderInvoices;
  $("invoiceRefresh").onclick = fetchInvoices;

  await fetchInvoices();
}
// ========================================
// إدارة المرتجعات - حوامض سيلين
// ========================================

async function loadReturns() {

  const content = $("pageContent");

  content.innerHTML = `
    <div class="card">
      <h2>🔄 إدارة المرتجعات</h2>

      <label>رقم الفاتورة</label>
      <input id="returnInvoice"
        placeholder="أدخل رقم الفاتورة">

      <button id="returnSearch">
        🔍 البحث عن الفاتورة
      </button>

      <p id="returnMessage"></p>
      <div id="returnItems"></div>

      <label>سبب الإرجاع</label>
      <input id="returnReason"
        placeholder="أدخل سبب الإرجاع">

      <label>حالة المنتج</label>
      <select id="returnCondition">
        <option value="resellable">
          صالح لإعادة البيع
        </option>
        <option value="damaged">تالف</option>
        <option value="expired">
          منتهي الصلاحية
        </option>
      </select>

      <label>طريقة استرداد المبلغ</label>
      <select id="returnMethod">
        <option value="cash">نقدي</option>
        <option value="card">شبكة</option>
        <option value="transfer">
          تحويل بنكي
        </option>
      </select>
    </div>

    <div class="card">
      <h2>📋 سجل المرتجعات</h2>
      <button id="returnRefresh">
        تحديث السجل
      </button>
      <div id="returnHistory"></div>
    </div>
  `;

  const message = $("returnMessage");
  const itemsBox = $("returnItems");
  const historyBox = $("returnHistory");

  let busy = false;

  const money = value =>
    Number(value).toFixed(2) + " ريال";

  function makeTable(box, headers) {

    box.replaceChildren();

    const table = document.createElement("table");
    const header = table.insertRow();

    headers.forEach(label => {
      const th = document.createElement("th");
      th.textContent = label;
      header.appendChild(th);
    });

    box.appendChild(table);

    return table;
  }

  async function fetchHistory() {

    try {

      const { data, error } = await db
        .from("sales_returns")
        .select("*")
        .order("created_at", {
          ascending: false
        })
        .limit(200);

      if (error) throw error;

      const table = makeTable(historyBox, [
        "رقم المرتجع",
        "التاريخ",
        "المبلغ",
        "السبب",
        "الحالة",
        "طريقة الاسترداد"
      ]);

      const conditions = {
        resellable: "صالح للبيع",
        damaged: "تالف",
        expired: "منتهي الصلاحية"
      };

      const methods = {
        cash: "نقدي",
        card: "شبكة",
        transfer: "تحويل بنكي"
      };

      for (const item of data || []) {

        const row = table.insertRow();

        [
          item.return_number,
          new Date(item.created_at)
            .toLocaleString("ar-SA"),
          money(item.refund_amount),
          item.reason,
          conditions[item.item_condition],
          methods[item.refund_method]
        ].forEach(value => {
          row.insertCell().textContent =
            value ?? "-";
        });
      }

    } catch (error) {
      historyBox.textContent = error.message;
    }
  }

  async function searchInvoice() {

    if (busy) return;

    busy = true;

    $("returnSearch").disabled = true;
    itemsBox.replaceChildren();

    try {

      const number =
        $("returnInvoice").value.trim();

      if (!number) {
        throw new Error("أدخل رقم الفاتورة");
      }

      message.textContent = "جاري البحث...";

      const { data: invoice, error } = await db
        .from("sales")
        .select("id,invoice_number,total_amount")
        .eq("invoice_number", number)
        .maybeSingle();

      if (error) throw error;

      if (!invoice) {
        throw new Error("الفاتورة غير موجودة");
      }

      const {
        data: items,
        error: itemsError
      } = await db
        .from("sale_items")
        .select("*")
        .eq("sale_id", invoice.id);

      if (itemsError) throw itemsError;

      const {
        data: returned,
        error: returnedError
      } = await db
        .from("sales_returns")
        .select("sale_item_id")
        .eq("sale_id", invoice.id);

      if (returnedError) throw returnedError;

      const returnedIds = new Set(
        (returned || []).map(
          item => String(item.sale_item_id)
        )
      );

      const table = makeTable(itemsBox, [
        "الصنف",
        "الباركود",
        "مبلغ الإرجاع",
        "الإجراء"
      ]);

      for (const item of items || []) {

        const {
          data: stock,
          error: stockError
        } = await db
          .from("inventory_items")
          .select("product_id,serial_number,status")
          .eq("id", item.inventory_item_id)
          .single();

        if (stockError) throw stockError;

        const {
          data: product,
          error: productError
        } = await db
          .from("products")
          .select("name")
          .eq("id", stock.product_id)
          .single();

        if (productError) throw productError;

        const row = table.insertRow();

        row.insertCell().textContent =
          product.name;

        row.insertCell().textContent =
          stock.serial_number;

        row.insertCell().textContent =
          money(Number(item.sale_price)+Number(item.tax_amount||0));

        const button =
          document.createElement("button");

        const alreadyReturned =
          returnedIds.has(String(item.id));

        button.textContent = alreadyReturned
          ? "تم الإرجاع"
          : "إرجاع الصنف";

        button.disabled =
          alreadyReturned ||
          stock.status !== "sold";

        button.onclick = async () => {

          if (busy) return;

          const reason =
            $("returnReason").value.trim();

          if (!reason) {
            alert("يرجى كتابة سبب الإرجاع");
            return;
          }

          if (!confirm(
            "تأكيد إرجاع الصنف بمبلغ " +
            money(Number(item.sale_price)+Number(item.tax_amount||0))
          )) return;

          busy = true;
          button.disabled = true;
          $("returnSearch").disabled = true;

          let completed = false;

          try {

            const { data, error } = await db.rpc(
              "complete_pos_return",
              {
                p_sale_item_id: item.id,
                p_reason: reason,
                p_item_condition:
                  $("returnCondition").value,
                p_refund_method:
                  $("returnMethod").value
              }
            );

            if (error) throw error;

            if (!data?.success) {
              throw new Error(
                "تعذر تأكيد المرتجع"
              );
            }

            completed = true;

            alert(
              "تم تسجيل المرتجع بنجاح\n" +
              "رقم المرتجع: " +
              data.return_number +
              "\nالمبلغ: " +
              money(data.refund_amount)
            );

            $("returnReason").value = "";

          } catch (error) {

            message.textContent = error.message;
            alert(error.message);

          } finally {

            busy = false;
            button.disabled = completed;
            $("returnSearch").disabled = false;
          }

          if (completed) {
            await searchInvoice();
            await fetchHistory();
          }
        };

        row.insertCell().appendChild(button);
      }

      message.textContent =
        "تم العثور على الفاتورة - الإجمالي: " +
        money(invoice.total_amount);

    } catch (error) {

      itemsBox.replaceChildren();
      message.textContent = error.message;

    } finally {

      busy = false;
      $("returnSearch").disabled = false;
    }
  }

  $("returnSearch").onclick = searchInvoice;

  $("returnRefresh").onclick = fetchHistory;

  $("returnInvoice").onkeydown = event => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchInvoice();
    }
  };

  await fetchHistory();
}
async function loadProfits() {
  const content = $("pageContent");

  content.innerHTML = `
    <div class="card">
      <h2>📈 الأرباح والخسائر</h2>
      <p>الملخص المالي لجميع الفترات</p>

      <button id="refreshProfits">
        تحديث البيانات
      </button>

      <p id="profitMessage"></p>

      <div id="profitCards" style="
        display:grid;
        grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
        gap:15px;
        margin-top:20px;
      "></div>
    </div>
  `;

  const message = $("profitMessage");
  const cards = $("profitCards");

  function money(value) {
    return Number(value).toFixed(2) + " ريال";
  }

  async function refresh() {
    message.textContent = "جاري تحميل البيانات...";
    cards.replaceChildren();

    try {
      const { data, error } = await db
        .from("financial_summary")
        .select("*")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error(
          "لا توجد بيانات مالية متاحة أو لا تملك صلاحية العرض"
        );
      }

      const items = [
        ["إجمالي المبيعات", data.total_sales, "#16a34a"],
        ["إجمالي المرتجعات", data.total_refunds, "#dc2626"],
        ["صافي المبيعات", data.net_sales, "#2563eb"],
        ["تكلفة البضاعة المباعة", data.sold_cost, "#9333ea"],
        ["تكلفة المرتجعات المستردة", data.returned_cost, "#0891b2"],
        ["صافي تكلفة البضاعة", data.net_cost, "#9333ea"],
        ["إجمالي الأرباح", data.gross_profit, "#16a34a"],
        ["إجمالي المصروفات", data.total_expenses, "#dc2626"],
        ["صافي الأرباح والخسائر", data.net_profit,
          Number(data.net_profit) >= 0
            ? "#16a34a"
            : "#dc2626"]
      ];

      for (const [name, value, color] of items) {
        if (value == null || !Number.isFinite(Number(value))) {
          throw new Error("بيانات مالية غير مكتملة: " + name);
        }

        const card = document.createElement("div");
        card.className = "card";
        card.style.cssText = `
          border:1px solid ${color};
          border-radius:12px;
          padding:20px;
          text-align:center;
        `;

        const label = document.createElement("p");
        label.textContent = name;

        const amount = document.createElement("h2");
        amount.textContent = money(value);
        amount.style.color = color;

        card.append(label, amount);
        cards.appendChild(card);
      }

      message.textContent = "";

    } catch (error) {
      cards.replaceChildren();
      message.textContent = error.message;
      message.style.color = "#dc2626";
    }
  }

  $("refreshProfits").onclick = refresh;

  await refresh();
}


// ========================================
// إدارة المصروفات - حوامض سيلين
// ========================================

async function loadExpenses() {

    const content = $("pageContent");

    content.innerHTML = `
    <div class="card" id="expensesPage">

        <h2>💰 إدارة المصروفات</h2>
        <p>تسجيل ومتابعة مصروفات المحل</p>

        <div style="
            display:grid;
            grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
            gap:15px;
            margin:20px 0;
        ">
            <div style="
                border:1px solid #dc2626;
                padding:20px;
                border-radius:12px;
                text-align:center;
            ">
                إجمالي المصروفات المعروضة
                <h2 id="expenseTotal" style="color:#dc2626">
                    0.00 ريال
                </h2>
            </div>

            <div style="
                border:1px solid #2563eb;
                padding:20px;
                border-radius:12px;
                text-align:center;
            ">
                عدد المصروفات المعروضة
                <h2 id="expenseCount" style="color:#2563eb">
                    0
                </h2>
            </div>
        </div>

        <h3 id="expenseFormTitle">إضافة مصروف جديد</h3>

        <form id="expenseForm">

            <div style="
                display:grid;
                grid-template-columns:repeat(auto-fit,minmax(200px,1fr));
                gap:12px;
            ">

                <input id="expenseName"
                    placeholder="اسم المصروف"
                    required>

                <input id="expenseAmount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="المبلغ بالريال"
                    required>

                <input id="expenseNotes"
                    placeholder="الملاحظات">

            </div>

            <br>

            <button type="submit" id="saveExpense">
                تسجيل المصروف
            </button>

            <button type="button" id="cancelExpenseEdit"
                hidden>
                إلغاء التعديل
            </button>

        </form>

        <p id="expenseMessage"></p>

        <hr>

        <h3>سجل المصروفات</h3>

        <div style="
            display:flex;
            flex-wrap:wrap;
            gap:10px;
            margin-bottom:15px;
        ">

            <input id="expenseSearch"
                placeholder="البحث عن مصروف">

            <label>من تاريخ
                <input type="date" id="expenseFrom">
            </label>

            <label>إلى تاريخ
                <input type="date" id="expenseTo">
            </label>

            <button id="refreshExpenses">
                تحديث البيانات
            </button>

            <button id="printExpenses">
                طباعة الكشف
            </button>

        </div>

        <div style="overflow-x:auto">

            <table style="width:100%">

                <thead>
                    <tr>
                        <th>الرقم</th>
                        <th>التاريخ</th>
                        <th>اسم المصروف</th>
                        <th>المبلغ</th>
                        <th>الملاحظات</th>
                        <th>الإجراءات</th>
                    </tr>
                </thead>

                <tbody id="expenseRows"></tbody>

            </table>

        </div>

    </div>
    `;

    let expenses = [];
    let filtered = [];
    let editingId = null;
    let busy = false;

    const root = $("expensesPage");

    const el = id => root.querySelector("#" + id);

    const money = value =>
        Number(value || 0).toFixed(2) + " ريال";

    const dateKey = value =>
        value
        ? new Date(value).toLocaleDateString("en-CA", {
            timeZone: "Asia/Riyadh",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        })
        : "";

    function message(text, error = false) {

        el("expenseMessage").textContent = text;

        el("expenseMessage").style.color =
            error ? "#dc2626" : "#16a34a";
    }

    function resetForm() {

        editingId = null;

        el("expenseForm").reset();

        el("expenseFormTitle").textContent =
            "إضافة مصروف جديد";

        el("saveExpense").textContent =
            "تسجيل المصروف";

        el("cancelExpenseEdit").hidden = true;
    }

    function renderExpenses() {

        const search = el("expenseSearch")
            .value.trim().toLowerCase();

        const from = el("expenseFrom").value;
        const to = el("expenseTo").value;

        filtered = expenses.filter(item => {

            const name = String(item.expense_name || "")
                .toLowerCase();

            const notes = String(item.notes || "")
                .toLowerCase();

            const date = dateKey(item.created_at);

            return (
                (name.includes(search) ||
                 notes.includes(search)) &&
                (!from || date >= from) &&
                (!to || date <= to)
            );
        });

        const total = filtered.reduce(
            (sum, item) => sum + Number(item.amount || 0),
            0
        );

        el("expenseTotal").textContent = money(total);

        el("expenseCount").textContent = filtered.length;

        const tbody = el("expenseRows");

        tbody.replaceChildren();

        if (!filtered.length) {

            const row = tbody.insertRow();
            const cell = row.insertCell();

            cell.colSpan = 6;
            cell.textContent = "لا توجد مصروفات";

            return;
        }

        filtered.forEach(item => {

            const row = tbody.insertRow();

            const values = [
                item.id,
                item.created_at
                    ? new Date(item.created_at)
                        .toLocaleString("ar-SA", {
                            timeZone: "Asia/Riyadh",
                            calendar: "gregory"
                        })
                    : "-",
                item.expense_name,
                money(item.amount),
                item.notes || "-"
            ];

            values.forEach(value => {
                row.insertCell().textContent = value;
            });

            const actions = row.insertCell();

            const edit = document.createElement("button");

            edit.textContent = "تعديل";

            edit.onclick = () => {

                if (busy) return;

                editingId = item.id;

                el("expenseName").value =
                    item.expense_name;

                el("expenseAmount").value =
                    item.amount;

                el("expenseNotes").value =
                    item.notes || "";

                el("expenseFormTitle").textContent =
                    "تعديل المصروف";

                el("saveExpense").textContent =
                    "حفظ التعديل";

                el("cancelExpenseEdit").hidden = false;

                el("expenseName").focus();
            };

            const remove = document.createElement("button");

            remove.textContent = "حذف";
            remove.style.background = "#dc2626";
            remove.style.margin = "4px";

            remove.onclick = async () => {

                if (busy) return;

                if (!confirm("هل أنت متأكد من حذف المصروف؟"))
                    return;

                busy = true;

                try {

                    const { data, error } = await db
                        .from("expenses")
                        .delete()
                        .eq("id", item.id)
                        .select("id");

                    if (error) throw error;

                    if (!data?.length)
                        throw new Error("لا توجد صلاحية للحذف");

                    if (editingId === item.id)
                        resetForm();

                    await refresh();

                    message("تم حذف المصروف بنجاح");

                } catch (error) {

                    message(error.message, true);

                } finally {

                    busy = false;
                }
            };

            actions.append(edit, remove);
        });
    }

    async function refresh() {

        const rows = [];
        let offset = 0;
        const pageSize = 500;

        while (true) {

            const { data, error } = await db
                .from("expenses")
                .select("*")
                .order("id", { ascending: false })
                .range(offset, offset + pageSize - 1);

            if (error) throw error;

            if (!data?.length) break;

            rows.push(...data);

            offset += data.length;
        }

        expenses = rows;

        renderExpenses();
    }

    el("expenseForm").onsubmit = async event => {

        event.preventDefault();

        if (busy) return;

        const name = el("expenseName").value.trim();

        const amount = Number(
            el("expenseAmount").value
        );

        const notes = el("expenseNotes").value.trim();

        if (!name || !Number.isFinite(amount) || amount <= 0) {

            message("أدخل اسم المصروف ومبلغًا صحيحًا", true);

            return;
        }

        busy = true;

        el("saveExpense").disabled = true;

        try {

            const payload = {
                expense_name: name,
                amount: amount,
                notes: notes || null
            };

            const query = editingId !== null

                ? db.from("expenses")
                    .update(payload)
                    .eq("id", editingId)

                : db.from("expenses")
                    .insert(payload);

            const { data, error } = await query.select("id");

            if (error) throw error;

            if (!data?.length)
                throw new Error("لم يتم حفظ المصروف");

            resetForm();

            await refresh();

            message("تم حفظ المصروف بنجاح");

        } catch (error) {

            message(error.message, true);

        } finally {

            busy = false;

            el("saveExpense").disabled = false;
        }
    };

    el("cancelExpenseEdit").onclick = resetForm;

    el("expenseSearch").oninput = renderExpenses;

    el("expenseFrom").onchange = renderExpenses;

    el("expenseTo").onchange = renderExpenses;

    el("refreshExpenses").onclick = async () => {

        if (busy) return;

        busy = true;

        try {

            await refresh();

            message("تم تحديث البيانات");

        } catch (error) {

            message(error.message, true);

        } finally {

            busy = false;
        }
    };

    el("printExpenses").onclick = () => {

        const win = window.open("", "_blank");

        if (!win) {

            message("يرجى السماح بالنوافذ المنبثقة", true);

            return;
        }

        win.document.write(`
            <!DOCTYPE html>
            <html lang="ar" dir="rtl">
            <head>
                <meta charset="UTF-8">
                <title>كشف المصروفات</title>
                <style>
                    body{
                        font-family:Arial;
                        padding:25px;
                    }
                    h1,h2,p{text-align:center}
                    table{
                        width:100%;
                        border-collapse:collapse;
                    }
                    th,td{
                        border:1px solid #aaa;
                        padding:10px;
                        text-align:center;
                    }
                    th{background:#eee}
                </style>
            </head>
            <body>
                <h1>حوامض سيلين</h1>
                <h2>كشف المصروفات</h2>
                <p id="printTotal"></p>
                <div id="printTable"></div>
            </body>
            </html>
        `);

        win.document.close();

        const table = root.querySelector("table")
            .cloneNode(true);

        table.querySelectorAll("tr").forEach(row => {

            if (row.cells.length === 6)
                row.deleteCell(5);
            else if (row.cells.length === 1)
                row.cells[0].colSpan = 5;
        });

        win.document.getElementById("printTotal")
            .textContent =
            "إجمالي المصروفات: " +
            el("expenseTotal").textContent;

        win.document.getElementById("printTable")
            .appendChild(table);

        win.focus();
        win.print();
    };

    try {

        await refresh();

    } catch (error) {

        message(error.message, true);
    }
}


// التقارير الشاملة — قراءة فقط
async function loadReports() {
  const root = $('pageContent');
  if (currentProfile?.role !== 'admin') { root.textContent = 'التقارير المالية متاحة لمدير المحل فقط'; return; }
  const money = n => Number(n).toFixed(2);
  const sum = (rows,k) => rows.reduce((a,r)=>a+Math.round(Number(r[k]??0)*100),0)/100;
  const date = v => v ? new Date(v).toLocaleDateString('en-CA',{timeZone:'Asia/Riyadh'}) : '—';
  const today = date(new Date());
  const configs = {
    daily:['المبيعات اليومية','daily_sales','sale_date',[['sale_date','اليوم'],['invoice_count','الفواتير'],['sold_quantity','القطع'],['revenue','المبيعات',1],['cost','التكلفة',1],['gross_profit','الربح قبل المرتجعات والمصروفات',1]]],
    monthly:['المبيعات الشهرية','daily_sales','sale_date',[['sale_date','الشهر'],['invoice_count','الفواتير'],['sold_quantity','القطع'],['revenue','المبيعات',1],['cost','التكلفة',1],['gross_profit','الربح قبل المرتجعات والمصروفات',1]]],
    purchases:['المشتريات','purchases','created_at',[['id','العملية'],['invoice_number','الفاتورة'],['supplier_name','المورد'],['created_at','التاريخ',2],['total_amount','المبلغ',1]]],
    expenses:['المصروفات','expenses','created_at',[['id','الرقم'],['expense_name','المصروف'],['created_at','التاريخ',2],['amount','المبلغ',1],['notes','الملاحظات']]],
    returns:['المرتجعات','sales_returns','created_at',[['return_number','رقم المرتجع'],['sale_id','رقم البيع'],['created_at','التاريخ',2],['refund_amount','المبلغ المسترد',1],['item_condition','حالة القطعة'],['reason','السبب']]],
    profits:['الأرباح والخسائر',null,'created_at',[]],
    stock:['المخزون الحالي','stock_summary',null,[['product_name','الصنف'],['barcode','الباركود'],['available_quantity','المتاح'],['sold_quantity','المباع'],['damaged_quantity','التالف'],['expired_quantity','المنتهي'],['stock_cost','قيمة المخزون',1]]],
    top:['الأصناف الأكثر مبيعاً (إجمالي الفترات)','top_selling_products',null,[['product_name','الصنف'],['sold_quantity','الكمية'],['total_sales','المبيعات',1],['gross_profit','الربح',1]]],
    low:['الأصناف منخفضة المخزون','low_stock',null,[['product_name','الصنف'],['available_quantity','المتاح'],['min_stock','الحد الأدنى']]],
    balances:['أرصدة الموردين الحالية','supplier_balances',null,[['supplier_name','المورد'],['total_purchases','المشتريات',1],['total_paid','المدفوع',1],['remaining_balance','المتبقي',1]]],
    payments:['دفعات الموردين','supplier_payments','created_at',[['id','الرقم'],['supplier_name','المورد'],['purchase_id','عملية الشراء'],['created_at','التاريخ',2],['amount','الدفعة',1],['notes','الملاحظات']]],
    invoices:['الفواتير','invoice_summary','created_at',[['invoice_number','الفاتورة'],['created_at','التاريخ',2],['payment_method','الدفع'],['total_amount','الإجمالي',1],['refund_amount','المرتجعات لجميع التواريخ',1],['net_amount','الصافي',1],['invoice_status','الحالة']]]
  };
  root.innerHTML = `<section id="reportPanel" dir="rtl"><style>#reportPanel .rpbox{background:white;border:1px solid #dce7e1;border-radius:14px;padding:20px;margin:12px 0}#reportPanel .rpgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}#reportPanel button{background:#164e3b;color:white;border:0;border-radius:8px;padding:12px;margin:5px;cursor:pointer}#reportPanel button:disabled{opacity:.5}#reportPanel input,#reportPanel select{width:100%;padding:10px;box-sizing:border-box}#reportPanel table{width:100%;border-collapse:collapse}#reportPanel th{background:#164e3b;color:white}#reportPanel td,#reportPanel th{padding:10px;border:1px solid #dce7e1;text-align:center}#reportPanel .rpstat{padding:15px;border:1px solid #a9c9b8;border-radius:10px;text-align:center}</style><div class="rpbox"><h2>التقارير الشاملة | حوامض سيلين</h2><div class="rpgrid"><label>نوع التقرير<select id="rpType">${Object.entries(configs).map(([k,c])=>`<option value="${k}">${c[0]}</option>`).join('')}</select></label><label>من تاريخ<input id="rpFrom" type="date" value="${today.slice(0,7)}-01"></label><label>إلى تاريخ<input id="rpTo" type="date" value="${today}"></label></div><button id="rpRun">عرض / تحديث التقرير</button><button id="rpPrint" disabled>طباعة / PDF</button><button id="rpExport" disabled>تصدير CSV (Excel)</button><p id="rpMessage"></p></div><div class="rpbox"><h3 id="rpTitle"></h3><div class="rpgrid" id="rpStats"></div><div style="overflow:auto;margin-top:15px"><table id="rpTable"></table></div></div></section>`;
  const panel=$('reportPanel'), el=id=>panel.querySelector('#'+id);
  let snapshot=null, token=0;
  const invalidate=()=>{token++;snapshot=null;el('rpPrint').disabled=el('rpExport').disabled=true;el('rpTable').replaceChildren();el('rpStats').replaceChildren();el('rpTitle').textContent='';};
  function sync(){invalidate();const dated=!!configs[el('rpType').value][2];el('rpFrom').disabled=el('rpTo').disabled=!dated;el('rpMessage').textContent=dated?'حدد الفترة ثم اضغط عرض التقرير':'هذا التقرير يعرض الحالة الحالية أو جميع الفترات';}
  el('rpType').onchange=sync;el('rpFrom').onchange=el('rpTo').onchange=sync;
  async function fetchRows(table,field,from,to,order){const out=[];for(let offset=0;;){let q=db.from(table).select('*').order(order);if(field==='sale_date')q=q.gte(field,from).lte(field,to);else if(field){const end=new Date(to+'T00:00:00+03:00');end.setUTCDate(end.getUTCDate()+1);q=q.gte(field,from+'T00:00:00+03:00').lt(field,end.toISOString());}const {data,error}=await q.range(offset,offset+499);if(error)throw error;if(!data?.length)return out;out.push(...data);offset+=data.length;}}
  function tableInto(table,headers,rows){table.replaceChildren();const h=table.createTHead().insertRow();headers.forEach(v=>{const th=table.ownerDocument.createElement('th');th.textContent=v;h.append(th);});const b=table.createTBody();rows.forEach(v=>{const r=b.insertRow();v.forEach(x=>r.insertCell().textContent=x??'—');});}
  el('rpRun').onclick=async()=>{invalidate();const run=token;const key=el('rpType').value,[title,source,field,cols]=configs[key],from=el('rpFrom').value,to=el('rpTo').value;const active=()=>panel.isConnected&&run===token&&currentProfile?.role==='admin';el('rpMessage').textContent='جاري تحميل البيانات...';try{if(field&&(!from||!to||from>to))throw Error('حدد فترة صحيحة');let headers,rows,stats=[];
    if(key==='profits'){
      const [sales,returns,expenses]=await Promise.all([fetchRows('daily_sales','sale_date',from,to,'sale_date'),fetchRows('sales_returns','created_at',from,to,'id'),fetchRows('expenses','created_at',from,to,'id')]);
      const revenue=sum(sales,'revenue'),cost=sum(sales,'cost'),refund=sum(returns,'refund_amount'),restored=sum(returns.filter(r=>r.item_condition==='resellable'),'purchase_price'),expense=sum(expenses,'amount');
      // تكلفة المرتجعات القابلة لإعادة البيع فقط؛ تطابق حالة resellable في دالة الإرجاع.
      const net=revenue-refund-cost+restored-expense;
      rows=[['إجمالي المبيعات',money(revenue)],['المرتجعات',money(refund)],['صافي المبيعات',money(revenue-refund)],['تكلفة المبيعات',money(cost)],['تكلفة المرتجعات المستردة',money(restored)],['إجمالي الربح',money(revenue-refund-cost+restored)],['المصروفات',money(expense)],['صافي الربح',money(net)]];headers=['البند','المبلغ (ريال)'];stats=[['صافي الربح',money(net)+' ريال']];
    }else{
      let data=await fetchRows(source,field,from,to,field==='sale_date'?'sale_date':(['stock','top','low'].includes(key)?'product_id':key==='balances'?'supplier_id':'id'));
      if(['purchases','payments'].includes(key)){const suppliers=await fetchRows('suppliers',null,null,null,'id');const names=new Map(suppliers.map(r=>[String(r.id),r.name]));data=data.map(r=>({...r,supplier_name:names.get(String(r.supplier_id))||'—'}));}
      if(key==='monthly'){const groups=new Map();for(const r of data){const m=r.sale_date.slice(0,7);if(!groups.has(m))groups.set(m,{sale_date:m});const g=groups.get(m);for(const k of ['invoice_count','sold_quantity','revenue','cost','gross_profit'])g[k]=(g[k]||0)+Number(r[k]||0);}data=[...groups.values()];}
      if(key==='top')data.sort((a,b)=>Number(b.sold_quantity)-Number(a.sold_quantity));
      headers=cols.map(c=>c[1]);rows=data.map(r=>cols.map(([k,l,t])=>r[k]==null?'—':t===1?money(r[k]):t===2?date(r[k]):r[k]));stats=[['عدد السجلات',data.length]];for(const [k,l,t] of cols)if(t===1)stats.push([l,money(sum(data,k))+' ريال']);
    }
    if(!active())return;const period=field?`${from} — ${to}`:'الحالة الحالية / جميع الفترات';snapshot={title,period,headers,rows,stats};el('rpTitle').textContent=title+' | '+period;tableInto(el('rpTable'),headers,rows);for(const [label,value] of stats){const box=document.createElement('div');box.className='rpstat';const a=document.createElement('div'),b=document.createElement('h3');a.textContent=label;b.textContent=value;box.append(a,b);el('rpStats').append(box);}el('rpMessage').textContent=rows.length?'تم تحميل التقرير':'لا توجد سجلات في الفترة';el('rpPrint').disabled=el('rpExport').disabled=false;
  }catch(e){if(active())el('rpMessage').textContent='تعذر تحميل التقرير: '+e.message;}};
  el('rpPrint').onclick=()=>{if(!snapshot)return;const w=window.open('','_blank');if(!w)return notify('اسمح بالنوافذ المنبثقة',true);const d=w.document;d.documentElement.dir='rtl';d.title=snapshot.title;const style=d.createElement('style');style.textContent='body{font-family:Tahoma,Arial;padding:15px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #aaa;padding:8px;text-align:center}th{background:#e5eee8}@page{size:A4 landscape;margin:12mm}';d.head.append(style);for(const v of ['حوامض سيلين',snapshot.title,snapshot.period,...snapshot.stats.map(s=>s.join(': '))]){const p=d.createElement('p');p.textContent=v;d.body.append(p);}const t=d.createElement('table');tableInto(t,snapshot.headers,snapshot.rows);d.body.append(t);w.focus();w.print();};
  el('rpExport').onclick=()=>{if(!snapshot)return;const quote=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s)&&!/^[-+]?\d+(\.\d+)?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const csv=[snapshot.headers,...snapshot.rows].map(r=>r.map(quote).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=snapshot.title+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  sync();await el('rpRun').onclick();
}

async function loadAlerts() {
  const root = $('pageContent');
  if(currentProfile?.role !== 'admin'){root.textContent='التنبيهات متاحة لمدير المحل فقط';return;}
  root.innerHTML=`<section id="celAlerts" dir="rtl"><div class="card"><h2>🔔 مركز التنبيهات | حوامض سيلين</h2><p>تحديث كل دقيقة أثناء فتح القسم — الصلاحية خلال 30 يومًا</p><button id="caRefresh">تحديث التنبيهات</button><p id="caMessage"></p><div id="caStats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px"></div></div><div class="card"><label>نوع التنبيه <select id="caFilter"><option value="all">الجميع</option><option value="critical">حرجة</option><option value="warning">تحذيرات</option><option value="info">مالية</option><option value="new">غير مقروءة</option></select></label><div style="overflow:auto"><table style="width:100%"><thead><tr><th>الأهمية</th><th>التنبيه</th><th>التفاصيل</th><th>الإجراء</th></tr></thead><tbody id="caRows"></tbody></table></div></div></section>`;
  const panel=$('celAlerts'), el=id=>panel.querySelector('#'+id);
  const active=()=>panel.isConnected&&currentProfile?.role==='admin'&&!!currentUser;
  const storageKey='celine-alerts-v1-'+currentUser.id;
  let seen={};try{seen=JSON.parse(localStorage.getItem(storageKey)||'{}')||{};}catch{}
  let alerts=[],busy=false;
  const money=n=>Number(n).toFixed(2)+' ريال';
  async function all(query){const rows=[];for(let i=0;;){const {data,error}=await query().range(i,i+499);if(error)throw error;if(!data?.length)return rows;rows.push(...data);i+=data.length;}}
  function render(){if(!active())return;const stats=el('caStats');stats.replaceChildren();for(const [label,n,color] of [['غير مقروءة',alerts.filter(a=>!seen[a.key]).length,'#164e3b'],['حرجة',alerts.filter(a=>a.level==='critical').length,'#dc2626'],['تحذيرات',alerts.filter(a=>a.level==='warning').length,'#d97706'],['مالية',alerts.filter(a=>a.level==='info').length,'#2563eb']]){const b=document.createElement('div');b.style.cssText=`border:1px solid ${color};border-radius:10px;padding:15px;text-align:center;color:${color}`;b.textContent=label+' : '+n;stats.append(b);}const body=el('caRows');body.replaceChildren();const f=el('caFilter').value;for(const a of alerts.filter(a=>f==='all'||f===a.level||(f==='new'&&!seen[a.key]))){const r=body.insertRow();for(const v of [{critical:'حرج',warning:'تحذير',info:'مالي'}[a.level],a.title,a.detail])r.insertCell().textContent=v;const b=document.createElement('button');b.textContent=seen[a.key]?'تم الاطلاع':'تأكيد الاطلاع';b.disabled=!!seen[a.key];b.onclick=()=>{seen[a.key]=true;try{localStorage.setItem(storageKey,JSON.stringify(seen));}catch{}render();};r.insertCell().append(b);}if(!body.rows.length){const c=body.insertRow().insertCell();c.colSpan=4;c.textContent='لا توجد تنبيهات مطابقة في البيانات المحملة';}}
  async function refresh(){if(!active()||busy)return;busy=true;el('caRefresh').disabled=true;el('caMessage').textContent='جاري تحميل التنبيهات...';const next=[],errors=[];const add=(level,title,detail,key)=>next.push({level,title,detail,key:JSON.stringify([key,detail])});const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Riyadh'});const end=new Date(today+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+30);const limit=end.toISOString().slice(0,10);
  const tasks=[['الصلاحية',async()=>{const rows=await all(()=>db.from('inventory_items').select('id,product_id,serial_number,expiry_date').eq('status','available').lte('expiry_date',limit).order('id'));for(const r of rows){const expired=r.expiry_date<today;add(expired?'critical':'warning',expired?'انتهاء الصلاحية':'قرب انتهاء الصلاحية',`باركود: ${r.serial_number||r.id} | الصنف: ${r.product_id} | التاريخ: ${r.expiry_date}`,'expiry-'+r.id);}}],['المخزون',async()=>{const rows=await all(()=>db.from('low_stock').select('*').order('product_name'));for(const r of rows){if(r.available_quantity==null)throw Error('حقل الكمية غير متاح');const n=Number(r.available_quantity);add(n<=0?'critical':'warning',n<=0?'نفاد المخزون':'انخفاض المخزون',`${r.product_name} | المتاح: ${n} | الحد الأدنى: ${r.min_stock}`, 'stock-'+(r.product_id||r.product_name));}}],['الموردون',async()=>{const rows=await all(()=>db.from('supplier_balances').select('*').order('supplier_name'));for(const r of rows)if(Number(r.remaining_balance)>0)add('info','رصيد مستحق للمورد',`${r.supplier_name} | ${money(r.remaining_balance)}`,'supplier-'+(r.supplier_id||r.supplier_name));}],['الأرباح',async()=>{const {data,error}=await db.from('financial_summary').select('net_profit').maybeSingle();if(error)throw error;if(!data||data.net_profit==null)throw Error('الملخص غير متاح');if(Number(data.net_profit)<0)add('critical','خسارة مالية إجمالية',money(Math.abs(Number(data.net_profit))),'loss');}]];
  try{await Promise.all(tasks.map(async([name,fn])=>{try{await fn();}catch(e){errors.push(name+': '+e.message);}}));if(!active())return;alerts=next.sort((a,b)=>['critical','warning','info'].indexOf(a.level)-['critical','warning','info'].indexOf(b.level));render();el('caMessage').textContent=errors.length?'تحميل جزئي — '+errors.join(' | '):'تم تحديث التنبيهات بنجاح';}finally{busy=false;if(active())el('caRefresh').disabled=false;}}
  el('caFilter').onchange=render;el('caRefresh').onclick=refresh;const timer=setInterval(()=>{if(!active()){clearInterval(timer);return;}refresh();},60000);await refresh();
}
// إدارة المستخدمين - حوامض سيلين
async function loadUsers() {
  const root = $("pageContent");

  if (currentProfile?.role !== "admin") {
    root.textContent = "هذا القسم للمدير فقط";
    return;
  }

  root.innerHTML = `
    <section id="celUsers" dir="rtl">

      <style>
        #celUsers .card {
          background: white;
          padding: 20px;
          border-radius: 14px;
          margin: 12px 0;
        }

        #celUsers input,
        #celUsers select {
          padding: 10px;
          border: 1px solid #ccdcd3;
          border-radius: 8px;
          margin: 5px;
        }

        #celUsers button {
          background: #164e3b;
          color: white;
          padding: 9px 14px;
          border: 0;
          border-radius: 7px;
          margin: 4px;
          cursor: pointer;
        }

        #celUsers button:disabled {
          opacity: .5;
        }

        #celUsers td,
        #celUsers th {
          padding: 12px;
          text-align: right;
        }

        #celUsers th {
          background: #164e3b;
          color: white;
        }
      </style>

      <div class="card">

        <h2>إدارة المستخدمين | حوامض سيلين</h2>

        <p>
          إدارة الحسابات المسجلة.
          إنشاء حساب جديد يتم من Supabase Authentication.
        </p>

        <div id="cuStats"></div>

        <input
          id="cuSearch"
          placeholder="البحث بالاسم أو الصلاحية"
        >

        <select id="cuFilter">
          <option value="all">جميع الحسابات</option>
          <option value="active">نشطة</option>
          <option value="inactive">معطلة</option>
        </select>

        <button id="cuRefresh">
          تحديث البيانات
        </button>

        <p id="cuMessage" role="status"></p>

      </div>

      <div class="card" style="overflow:auto">

        <table style="width:100%;border-collapse:collapse">

          <thead>
            <tr>
              <th>الاسم</th>
              <th>الصلاحية</th>
              <th>الحالة</th>
              <th>تاريخ الإنشاء</th>
              <th>الإجراءات</th>
            </tr>
          </thead>

          <tbody id="cuRows"></tbody>

        </table>

      </div>

      <div class="card" id="cuEdit" hidden>

        <h3>تعديل المستخدم</h3>

        <form id="cuForm">

          <label>
            الاسم
            <input
              name="full_name"
              required
              maxlength="150"
            >
          </label>

          <label>
            الصلاحية
            <select name="role"></select>
          </label>

          <button type="submit">
            حفظ التعديل
          </button>

          <button type="button" id="cuCancel">
            إلغاء
          </button>

        </form>

      </div>

    </section>
  `;

  const panel = $("celUsers");
  const el = id => panel.querySelector("#" + id);
  const form = el("cuForm");
  const owner = currentUser.id;

  const active = () =>
    panel.isConnected &&
    currentUser?.id === owner &&
    currentProfile?.role === "admin";

  const roleName = role => ({
    admin: "مدير المحل",
    cashier: "كاشير"
  })[role] || role;

  let users = [];
  let editing = null;
  let busy = false;

  function message(text) {
    if (active()) {
      el("cuMessage").textContent = text;
    }
  }

  function reset() {
    editing = null;
    el("cuEdit").hidden = true;
    form.reset();
  }

  function render() {

    if (!active()) return;

    el("cuStats").textContent =
      `الإجمالي: ${users.length} | ` +
      `نشطة: ${users.filter(u => u.is_active).length} | ` +
      `معطلة: ${users.filter(u => !u.is_active).length}`;

    const q = el("cuSearch").value.trim().toLowerCase();
    const f = el("cuFilter").value;
    const body = el("cuRows");

    body.replaceChildren();

    const filtered = users.filter(u =>
      (
        f === "all" ||
        (f === "active" ? u.is_active : !u.is_active)
      ) &&
      [
        u.full_name,
        u.role,
        roleName(u.role)
      ].some(v =>
        String(v).toLowerCase().includes(q)
      )
    );

    for (const u of filtered) {

      const row = body.insertRow();

      const values = [
        u.full_name,
        roleName(u.role),
        u.is_active ? "نشط" : "معطل",
        u.created_at
          ? new Date(u.created_at).toLocaleDateString(
              "ar-SA",
              {
                calendar: "gregory",
                timeZone: "Asia/Riyadh"
              }
            )
          : "—"
      ];

      for (const value of values) {
        row.insertCell().textContent = value;
      }

      const cell = row.insertCell();

      const editButton = document.createElement("button");

      editButton.textContent = "تعديل";
      editButton.disabled = busy;

      editButton.onclick = () => {

        if (busy) return;

        editing = u;

        form.elements.full_name.value = u.full_name;

        const select = form.elements.role;

        select.replaceChildren();

        for (const role of new Set([
          "admin",
          "cashier",
          u.role
        ])) {
          select.add(new Option(roleName(role), role));
        }

        select.value = u.role;
        select.disabled = u.id === owner;

        el("cuEdit").hidden = false;
      };

      cell.append(editButton);

      const toggleButton = document.createElement("button");

      toggleButton.textContent =
        u.is_active ? "تعطيل" : "تفعيل";

      toggleButton.disabled =
        busy || u.id === owner;

      toggleButton.onclick = () => {

        if (
          !busy &&
          u.id !== owner &&
          confirm("تأكيد تغيير حالة الحساب؟")
        ) {
          save(u.id, {
            is_active: !u.is_active
          });
        }
      };

      cell.append(toggleButton);
    }

    if (!body.rows.length) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = 5;
      cell.textContent = "لا توجد حسابات مطابقة";
    }
  }

  async function refresh() {

    const result = [];

    for (let i = 0; ; i += 500) {

      const { data, error } = await db
        .from("profiles")
        .select(
          "id,full_name,role,is_active,created_at,updated_at"
        )
        .order("id")
        .range(i, i + 499);

      if (error) throw error;

      result.push(...data);

      if (data.length < 500) break;
    }

    users = result;
    render();
  }

  async function run(fn) {

    if (busy || !active()) return;

    busy = true;

    el("cuRefresh").disabled = true;

    form.querySelector(
      '[type="submit"]'
    ).disabled = true;

    render();

    try {

      await fn();

    } catch (error) {

      message("تعذر التنفيذ: " + error.message);

    } finally {

      busy = false;

      if (active()) {

        el("cuRefresh").disabled = false;

        form.querySelector(
          '[type="submit"]'
        ).disabled = false;

        render();
      }
    }
  }

  function save(id, patch) {

    return run(async () => {

      if (
        id === owner &&
        (
          patch.is_active === false ||
          ("role" in patch && patch.role !== "admin")
        )
      ) {
        throw new Error(
          "لا يمكن تعطيل حسابك أو تغيير صلاحيته"
        );
      }

      const { data, error } = await db
        .from("profiles")
        .update({
          ...patch,
          updated_at: new Date().toISOString()
        })
        .eq("id", id)
        .select("id,full_name")
        .single();

      if (error) throw error;

      if (id === owner && active()) {

        currentProfile.full_name = data.full_name;

        $("userInfo").textContent = data.full_name;
      }

      if (active()) {

        reset();

        message("تم حفظ التعديل بنجاح");

        await refresh();
      }
    });
  }

  form.onsubmit = event => {

    event.preventDefault();

    if (!editing || busy) return;

    const name =
      form.elements.full_name.value.trim();

    if (!name) {
      return message("أدخل اسم المستخدم");
    }

    save(editing.id, {
      full_name: name,
      ...(
        editing.id === owner
          ? {}
          : { role: form.elements.role.value }
      )
    });
  };

  el("cuCancel").onclick = reset;

  el("cuSearch").oninput = render;

  el("cuFilter").onchange = render;

  el("cuRefresh").onclick = () =>
    run(async () => {

      await refresh();

      message("تم تحديث القائمة بنجاح");
    });

  await run(async () => {

    await refresh();

    message("تم تحميل المستخدمين بنجاح");
  });
}


// ======================================
// إعدادات حوامض سيلين
// ======================================

async function loadStoreSettings() {

  if (!currentUser || currentProfile?.role !== "admin") {
    notify("ليس لديك صلاحية للإعدادات", true);
    return;
  }

  $("pageContent").innerHTML = `
    <div style="background:white;padding:24px;border-radius:14px;direction:rtl">

      <h2 style="color:#104c39">
        ⚙️ إعدادات حوامض سيلين
      </h2>

      <p>إدارة بيانات المحل وإعدادات النظام</p>

      <form id="storeSettingsForm">

        <style>
          #storeSettingsForm .settings-grid {
            display:grid;
            grid-template-columns:repeat(auto-fit,minmax(240px,1fr));
            gap:16px;
          }

          #storeSettingsForm label {
            display:block;
            margin-bottom:6px;
            font-weight:bold;
          }

          #storeSettingsForm input:not([type="checkbox"]),
          #storeSettingsForm select,
          #storeSettingsForm textarea {
            width:100%;
            padding:12px;
            border:1px solid #d1d5db;
            border-radius:8px;
            box-sizing:border-box;
          }

          #storeSettingsForm h3 {
            background:#104c39;
            color:white;
            padding:12px;
            border-radius:8px;
            margin-top:24px;
          }

          #storeSettingsForm button {
            background:#104c39;
            color:white;
            padding:12px 24px;
            border:0;
            border-radius:8px;
            cursor:pointer;
          }

          #storeSettingsForm button:disabled {
            opacity:.5;
            cursor:not-allowed;
          }
        </style>

        <h3>🏪 بيانات المحل</h3>

        <div class="settings-grid">

          <div>
            <label>اسم المحل</label>
            <input id="stName" required>
          </div>

          <div>
            <label>السجل التجاري</label>
            <input id="stCR">
          </div>

          <div>
            <label>الرقم الضريبي</label>
            <input id="stTaxNumber">
          </div>

          <div>
            <label>رقم الجوال</label>
            <input id="stPhone" type="tel">
          </div>

          <div>
            <label>عنوان المحل</label>
            <input id="stAddress">
          </div>

          <div>
            <label>رابط شعار المحل</label>
            <input id="stLogo" type="url">
          </div>

        </div>

        <h3>🧾 إعدادات الفواتير والضريبة</h3>

        <div class="settings-grid">

          <div>
            <label>العملة</label>
            <select id="stCurrency">
              <option value="SAR">الريال السعودي</option>
            </select>
          </div>

          <div>
            <label>نسبة الضريبة %</label>
            <input id="stTaxRate" type="number"
              min="0" max="100" step="0.01" required>
          </div>

          <div>
            <label>مقاس ورق الفاتورة</label>
            <select id="stPaper">
              <option value="80mm">80mm</option>
              <option value="58mm">58mm</option>
              <option value="A4">A4</option>
            </select>
          </div>

          <div>
            <label>ضريبة القيمة المضافة</label>
            <label>
              <input id="stTaxEnabled" type="checkbox">
              تفعيل الضريبة
            </label>
          </div>

        </div>

        <div style="margin-top:16px">
          <label>عبارة أسفل الفاتورة</label>
          <textarea id="stFooter" rows="3"></textarea>
        </div>

        <h3>🏷️ إعدادات الباركود</h3>

        <div class="settings-grid">
          <div>
            <label>بادئة الباركود التسلسلي</label>
            <input id="stBarcode" required
              pattern="[A-Za-z0-9]+">
          </div>
        </div>

        <h3>📦 إعدادات المخزون والتنبيهات</h3>

        <div class="settings-grid">

          <div>
            <label>الحد الأدنى للمخزون</label>
            <input id="stStock" type="number"
              min="0" step="1" required>
          </div>

          <div>
            <label>التنبيه قبل انتهاء الصلاحية بالأيام</label>
            <input id="stExpiry" type="number"
              min="0" step="1" required>
          </div>

        </div>

        <div style="margin-top:25px">

          <button type="submit" id="stSave" disabled>
            💾 حفظ جميع الإعدادات
          </button>

          <button type="button" id="stReload">
            🔄 تحديث البيانات
          </button>

        </div>

        <p id="stMessage"></p>
        <p id="stUpdated" style="color:#777"></p>

      </form>

    </div>
  `;

  const form = $("storeSettingsForm");
  const message = $("stMessage");
  const saveButton = $("stSave");

  $("stReload").onclick = loadStoreSettings;

  try {

    message.textContent = "جاري تحميل الإعدادات...";

    const { data, error } = await db
      .from("store_settings")
      .select("*")
      .eq("id", 1)
      .single();

    if (error) throw error;

    if (!form.isConnected) return;

    $("stName").value = data.store_name ?? "";
    $("stCR").value = data.commercial_registration ?? "";
    $("stTaxNumber").value = data.tax_number ?? "";
    $("stPhone").value = data.phone ?? "";
    $("stAddress").value = data.address ?? "";
    $("stLogo").value = data.logo_url ?? "";
    $("stCurrency").value = data.currency ?? "SAR";
    $("stTaxEnabled").checked = data.tax_enabled === true;
    $("stTaxRate").value = data.tax_rate ?? 15;
    $("stFooter").value = data.invoice_footer ?? "";
    $("stPaper").value = data.paper_size ?? "80mm";
    $("stBarcode").value = data.barcode_prefix ?? "CEL";
    $("stStock").value = data.low_stock_limit ?? 5;
    $("stExpiry").value = data.expiry_alert_days ?? 30;

    $("stUpdated").textContent = data.updated_at
      ? "آخر تحديث: " + new Date(data.updated_at)
          .toLocaleString("ar-SA", {
            timeZone: "Asia/Riyadh",
            calendar: "gregory"
          })
      : "";

    message.style.color = "green";
    message.textContent = "تم تحميل الإعدادات بنجاح";

    saveButton.disabled = false;

  } catch (error) {

    message.style.color = "red";
    message.textContent = error.message;
    return;

  }

  form.onsubmit = async function(e) {

    e.preventDefault();

    if (!currentUser || currentProfile?.role !== "admin") {
      message.textContent = "ليس لديك صلاحية";
      return;
    }

    saveButton.disabled = true;

    try {

      const settings = {

        store_name: $("stName").value.trim(),
        commercial_registration: $("stCR").value.trim(),
        tax_number: $("stTaxNumber").value.trim(),
        phone: $("stPhone").value.trim(),
        address: $("stAddress").value.trim(),
        logo_url: $("stLogo").value.trim(),
        currency: $("stCurrency").value,
        tax_enabled: $("stTaxEnabled").checked,
        tax_rate: Number($("stTaxRate").value),
        invoice_footer: $("stFooter").value.trim(),
        paper_size: $("stPaper").value,
        barcode_prefix: $("stBarcode").value.trim(),
        low_stock_limit: Number($("stStock").value),
        expiry_alert_days: Number($("stExpiry").value),
        updated_at: new Date().toISOString()

      };

      if (!settings.store_name) {
        throw new Error("يرجى إدخال اسم المحل");
      }

      message.textContent = "جاري حفظ الإعدادات...";

      const { data, error } = await db
        .from("store_settings")
        .update(settings)
        .eq("id", 1)
        .select("id, updated_at")
        .single();

      if (error) throw error;

      if (!data) {
        throw new Error("لم يتم تحديث الإعدادات");
      }

      message.style.color = "green";
      message.textContent = "تم حفظ جميع الإعدادات بنجاح ✓";

      if (form.isConnected) {
        $("stUpdated").textContent =
          "آخر تحديث: " + new Date(data.updated_at)
            .toLocaleString("ar-SA", {
              timeZone: "Asia/Riyadh",
              calendar: "gregory"
            });
      }

    } catch (error) {

      message.style.color = "red";
      message.textContent = "تعذر الحفظ: " + error.message;

    } finally {

      saveButton.disabled = false;

    }

  };

}

async function loadBarcodes() {
  const host = $('pageContent');
  host.innerHTML = `<section class="card" id="celBarcodePanel"><h2>إصدار الباركود | حوامض سيلين</h2><p>طباعة الأرقام الموجودة في المخزون دون إضافة قطع جديدة.</p><div class="toolbar"><input id="bcSearch" placeholder="البحث باسم الصنف أو الباركود"><select id="bcProduct"></select><select id="bcMode"><option value="serial">تسلسلي</option><option value="standard">باركود المنتج الأصلي</option></select><label>عدد الملصقات <input id="bcCount" type="number" min="1" max="100" value="1"></label><button id="bcMake">تجهيز الملصقات</button><button id="bcPrint" disabled>طباعة الملصقات</button></div><p id="bcMessage"></p><div id="bcPreview" style="display:flex;flex-wrap:wrap;gap:8px"></div></section>`;
  const panel = $('celBarcodePanel');
  const el = id => panel.querySelector('#'+id);
  const msg = t => el('bcMessage').textContent=t;
  try {
    const products=[];
    for(let offset=0;;offset+=500){
      const {data,error}=await db.from('products').select('id,name,barcode,sale_price').eq('is_active',true).order('id').range(offset,offset+499);
      if(error)throw error; products.push(...data); if(data.length<500)break;
    }
    const {data:settings,error}=await db.from('store_settings').select('store_name,tax_enabled,tax_rate').eq('id',1).single();
    if(error)throw error;
    if(!panel.isConnected)return;
    const select=el('bcProduct'), preview=el('bcPreview');
    function clear(){preview.replaceChildren();el('bcPrint').disabled=true;}
    function filter(){clear();const q=el('bcSearch').value.trim().toLowerCase();select.replaceChildren();for(const p of products.filter(p=>[p.name,p.barcode].some(v=>String(v??'').toLowerCase().includes(q))))select.add(new Option(p.name+' — '+(p.barcode||'بدون باركود أصلي'),String(p.id)));}
    filter();el('bcSearch').oninput=filter;select.onchange=clear;el('bcMode').onchange=clear;el('bcCount').oninput=clear;
    el('bcMake').onclick=async()=>{
      clear();const button=el('bcMake');button.disabled=true;
      try{
        const p=products.find(p=>String(p.id)===select.value), count=Number(el('bcCount').value), mode=el('bcMode').value;
        if(!p||!Number.isInteger(count)||count<1||count>100)throw Error('اختر صنفاً وعدداً من 1 إلى 100');
        let codes;
        if(mode==='serial'){
          const {data,error}=await db.from('inventory_items').select('id,serial_number').eq('product_id',p.id).eq('status','available').not('serial_number','is',null).order('id').limit(count);
          if(error)throw error;codes=data.map(x=>x.serial_number);if(codes.length!==count)throw Error('عدد القطع المتوفرة أقل من المطلوب');if(new Set(codes).size!==codes.length)throw Error('توجد أرقام مكررة');
        }else{if(!p.barcode)throw Error('لا يوجد باركود أصلي لهذا الصنف');codes=Array(count).fill(p.barcode);}
        if(!window.JsBarcode)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js';s.onload=resolve;s.onerror=()=>reject(Error('تعذر تحميل مكتبة الباركود'));document.head.append(s);});
        if(!panel.isConnected)return;
        if(select.value!==String(p.id)||el('bcMode').value!==mode||Number(el('bcCount').value)!==count)throw Error('تغير الاختيار، أعد تجهيز الملصقات');
        const price=Number(p.sale_price)*(1+(settings.tax_enabled?Number(settings.tax_rate)/100:0));
        for(const code of codes){const label=document.createElement('div');label.className='cel-print-label';label.style.cssText='width:50mm;height:30mm;box-sizing:border-box;border:1px solid #ddd;background:white;color:black;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;font:11px Arial';
          for(const value of [settings.store_name,p.name]){const line=document.createElement('div');line.textContent=value;label.append(line);}
          const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');label.append(svg);window.JsBarcode(svg,String(code),{format:'CODE128',width:1.5,height:34,fontSize:10,margin:10});svg.style.maxWidth='48mm';svg.style.height='15mm';
          const amount=document.createElement('b');amount.textContent=price.toFixed(2)+' ريال';label.append(amount);preview.append(label);
        }el('bcPrint').disabled=false;msg('تم تجهيز '+codes.length+' ملصق');
      }catch(e){clear();msg(e.message);}finally{button.disabled=false;}
    };
    el('bcPrint').onclick=()=>{const w=window.open('','_blank');if(!w){msg('اسمح بالنوافذ المنبثقة للطباعة');return;}w.document.write('<!doctype html><html dir="rtl"><meta charset="utf-8"><title>ملصقات الباركود</title><style>@page{size:50mm 30mm;margin:0}body{margin:0}.cel-print-label{break-after:page;page-break-after:always;border:0!important}.cel-print-label:last-child{break-after:auto;page-break-after:auto}</style><body></body></html>');w.document.close();for(const label of preview.children)w.document.body.append(w.document.importNode(label,true));w.focus();w.print();};
    msg('تم تحميل الأصناف');
  }catch(e){if(panel.isConnected)msg(e.message);}
}

async function loadInventory() {
  $('pageContent').innerHTML = `<section class="card" id="ciPanel"><h2>إدارة المخزون | حوامض سيلين</h2><p id="ciMsg">جاري التحميل...</p><div id="ciStats" style="display:flex;flex-wrap:wrap;gap:12px"></div><h3>ملخص الأصناف</h3><div style="overflow:auto"><table><thead><tr><th>الصنف</th><th>المتاح</th><th>المباع</th><th>أخرى</th><th>الحد الأدنى</th><th>التنبيه</th></tr></thead><tbody id="ciSummary"></tbody></table></div><h3>تفاصيل القطع</h3><div class="toolbar"><input id="ciSearch" placeholder="اسم الصنف أو الباركود"><select id="ciStatus"><option value="">جميع الحالات</option></select><button id="ciReload">تحديث البيانات</button><button id="ciExport" disabled>تصدير CSV</button><button id="ciPrint" disabled>طباعة</button></div><p id="ciCount"></p><div style="overflow:auto"><table><thead id="ciHead"></thead><tbody id="ciRows"></tbody></table></div><button id="ciPrev">السابق</button><button id="ciNext">التالي</button></section>`;
  const panel=$('ciPanel'), el=id=>panel.querySelector('#'+id);
  el('ciReload').onclick=loadInventory;
  const headers=['الصنف','الباركود الأصلي','الرقم التسلسلي','الحالة','الصلاحية','سعر الشراء','سعر البيع قبل الضريبة','تنبيه'];
  const row=(body,values,head=false)=>{const r=body.insertRow();for(const v of values){const c=document.createElement(head?'th':'td');c.textContent=v;r.append(c);}return r;};
  row(el('ciHead'),headers,true);
  async function all(table,cols){const out=[];for(let i=0;;){const {data,error}=await db.from(table).select(cols).order('id').range(i,i+499);if(error)throw error;if(!data.length)return out;out.push(...data);i+=data.length;}}
  try{
    const [products,items,settingsResult]=await Promise.all([all('products','id,name,barcode,sale_price,min_stock,is_active'),all('inventory_items','id,product_id,serial_number,status,purchase_price,expiry_date'),db.from('store_settings').select('expiry_alert_days,low_stock_limit').eq('id',1).maybeSingle()]);
    if(!panel.isConnected)return;
    const settings=settingsResult.data||{}, days=settings.expiry_alert_days??30;
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const limit=new Date(today+'T00:00:00Z');limit.setUTCDate(limit.getUTCDate()+Number(days));const end=limit.toISOString().slice(0,10);
    const map=new Map(products.map(p=>[String(p.id),p]));const groups=new Map(products.map(p=>[String(p.id),{p,a:0,s:0,o:0}]));
    const available=items.filter(i=>i.status==='available');
    const money=n=>Number(n??0).toFixed(2);
    const label=s=>({available:'متوفر',sold:'مباع',damaged:'تالف',expired:'منتهي',returned:'مرتجع'})[s]||s||'غير محدد';
    const warning=i=>i.status==='available'&&i.expiry_date?(i.expiry_date<today?'منتهي الصلاحية':i.expiry_date<=end?'قرب انتهاء الصلاحية':'') : '';
    for(const i of items){const g=groups.get(String(i.product_id));if(g)g[i.status==='available'?'a':i.status==='sold'?'s':'o']++;}
    for(const g of groups.values()){const min=g.p.min_stock??settings.low_stock_limit??5;row(el('ciSummary'),[g.p.name,g.a,g.s,g.o,min,g.p.is_active&&g.a<=min?'مخزون منخفض':'—']);}
    for(const [k,v] of [['الأصناف',products.length],['المتوفر حسب الحالة',available.length],['المباع',items.filter(i=>i.status==='sold').length],['تنبيهات الصلاحية',items.filter(warning).length],['قيمة شراء المتاح (ر.س)',money(available.reduce((a,i)=>a+Number(i.purchase_price||0),0))],['قيمة بيع المتاح قبل الضريبة (ر.س)',money(available.reduce((a,i)=>a+Number(map.get(String(i.product_id))?.sale_price||0),0))]]){const b=document.createElement('div');b.style.cssText='padding:15px;border:1px solid #cbd5d1;border-radius:10px;flex:1;min-width:130px';b.textContent=k+' : '+v;el('ciStats').append(b);}
    for(const s of new Set(items.map(i=>i.status).filter(Boolean)))el('ciStatus').add(new Option(label(s),s));
    const values=i=>{const p=map.get(String(i.product_id));return [p?.name??'صنف '+i.product_id,p?.barcode??'',i.serial_number??'',label(i.status),i.expiry_date??'',i.purchase_price==null?'—':money(i.purchase_price),p?.sale_price==null?'—':money(p.sale_price),warning(i)];};
    let page=0, filtered=[];function render(reset=false){if(reset)page=0;const q=el('ciSearch').value.trim().toLowerCase(),s=el('ciStatus').value;filtered=items.filter(i=>(!s||i.status===s)&&values(i).slice(0,3).some(v=>String(v).toLowerCase().includes(q)));const body=el('ciRows');body.replaceChildren();for(const i of filtered.slice(page*100,page*100+100))row(body,values(i));el('ciCount').textContent=`النتائج: ${filtered.length} | الصفحة ${page+1} من ${Math.max(1,Math.ceil(filtered.length/100))}`;el('ciPrev').disabled=page===0;el('ciNext').disabled=(page+1)*100>=filtered.length;}
    el('ciSearch').oninput=()=>render(true);el('ciStatus').onchange=()=>render(true);el('ciPrev').onclick=()=>{page--;render();};el('ciNext').onclick=()=>{page++;render();};
    el('ciExport').onclick=()=>{const quote=v=>'"'+String(v).replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const csv=[headers,...filtered.map(values)].map(r=>r.map(quote).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='celine-inventory.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    el('ciPrint').onclick=()=>{const w=window.open('','_blank');if(!w){notify('اسمح بالنوافذ المنبثقة',true);return;}const d=w.document;d.title='كشف المخزون';d.documentElement.dir='rtl';const h=d.createElement('h2');h.textContent='حوامض سيلين | كشف المخزون';d.body.append(h);const t=d.createElement('table');t.style.cssText='border-collapse:collapse;width:100%;font-size:11px';for(const vals of [headers,...filtered.map(values)]){const r=t.insertRow();for(const v of vals){const c=r.insertCell();c.textContent=v;c.style.cssText='border:1px solid #999;padding:5px';}}d.body.append(t);w.focus();w.print();};
    render();el('ciExport').disabled=false;el('ciPrint').disabled=false;el('ciMsg').textContent=settingsResult.error||!settingsResult.data?'تم تحميل المخزون؛ تعذر قراءة الإعدادات، تم استخدام القيم الافتراضية للتنبيهات.':'تم تحميل المخزون بنجاح ✓';
  }catch(e){if(panel.isConnected)el('ciMsg').textContent='تعذر تحميل المخزون: '+e.message;}
}
