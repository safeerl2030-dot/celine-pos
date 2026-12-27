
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
  <label>اسم الصنف<input name="name" required></label><label>التصنيف<input name="category"></label><label>الباركود<input name="barcode" placeholder="اتركه فارغاً للإصدار التلقائي" dir="ltr"><small>يصدر الرقم عند الحفظ؛ أو أدخل باركود المنتج الأصلي.</small></label><label>نوع الباركود<select name="barcode_type"><option value="standard">باركود الصنف (تلقائي أو يدوي)</option><option value="serial">تسلسلي لكل قطعة</option></select></label><label>اسم المندوب<select name="representative_id"><option value="">بدون مندوب</option></select></label><label>سعر الشراء (ريال)<input name="purchase_price" type="number" min="0" step="0.01" required></label><label>سعر البيع (ريال)<input name="sale_price" type="number" min="0" step="0.01" required></label><label>الحد الأدنى للمخزون<input name="min_stock" type="number" min="0" step="1" value="5" required></label></div><div class="toolbar" style="margin-top:16px"><button type="submit" id="celSave">حفظ الصنف</button><button type="button" id="celCancel" class="gold">إلغاء التعديل</button></div></form></div>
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
  async function printProductBarcode(p) {
    const w=window.open('', '_blank'); if(!w)return notify('اسمح بالنوافذ المنبثقة للطباعة',true);
    try {
      const d=w.document; d.title='باركود الصنف';
      const style=d.createElement('style');style.textContent='@page{size:60mm 35mm;margin:0}body{margin:0;background:white;color:black;text-align:center;font:12px Arial}svg{display:block;margin:auto;max-width:56mm;height:19mm}';d.head.append(style);
      for(const value of ['حوامض سيلين',p.name]){const line=d.createElement('div');line.textContent=value;d.body.append(line);}
      const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');d.body.append(svg);
      if(!window.JsBarcode)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js';script.onload=resolve;script.onerror=()=>reject(Error('تعذر تحميل مكتبة الباركود'));document.head.append(script);});
      window.JsBarcode(svg,String(p.barcode),{format:'CODE128',width:2,height:48,fontSize:12,margin:20});
      w.focus();w.print();
    }catch(e){w.close();notify(e.message,true);}
  }
  const headers=['اسم الصنف','التصنيف','الباركود','المندوب','الشراء','البيع','الحد الأدنى','الحالة'];
  function filtered(){const q=search.value.trim().toLowerCase();return products.filter(p=>(status.value==='all'||(status.value==='active'?p.is_active:!p.is_active))&&[p.name,p.barcode,p.category,repName(p.representative_id)].some(v=>String(v??'').toLowerCase().includes(q)));}
  function reset(){editing=null;form.reset();$('celFormTitle').textContent='إضافة صنف جديد';$('celSave').textContent='حفظ الصنف';}
  function action(cell,label,fn,cls=''){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;cell.append(b);return b;}
  function render(){rows.replaceChildren();const list=filtered();$('celCount').textContent='عدد الأصناف المعروضة: '+list.length;for(const p of list){const row=rows.insertRow();values(p).forEach(v=>row.insertCell().textContent=v);const cell=row.insertCell();if(admin){action(cell,'تعديل',()=>{if(busy)return;editing=p.id;for(const k of ['name','category','barcode','barcode_type','representative_id','purchase_price','sale_price','min_stock'])fields.namedItem(k).value=p[k]??'';$('celFormTitle').textContent='تعديل الصنف';$('celSave').textContent='حفظ التعديل';form.scrollIntoView({behavior:'smooth'});});action(cell,p.is_active?'حذف / تعطيل':'استعادة',async()=>{if(busy||!confirm(p.is_active?'تعطيل الصنف مع الاحتفاظ بسجلاته؟':'إعادة تفعيل الصنف؟'))return;busy=true;try{const {error}=await db.from('products').update({is_active:!p.is_active}).eq('id',p.id).select('id').single();if(error)throw error;if(section.isConnected){if(editing===p.id)reset();await refresh();}notify('تم تحديث الحالة');}catch(e){notify(e.message,true);}finally{busy=false;}},'danger');}action(cell,'طباعة',()=>printTable('بيانات الصنف',headers,[values(p)]),'gold');if(p.barcode)action(cell,'طباعة الباركود',()=>printProductBarcode(p),'gold');if(p.representative_id)action(cell,'فواتير المندوب',()=>invoices(p.representative_id));}}
  async function allRows(query){const result=[];for(let start=0;;start+=500){const {data,error}=await query().range(start,start+499);if(error)throw error;result.push(...data);if(data.length<500)return result;}}
  async function refresh(){products=await allRows(()=>db.from('products').select('*').order('id',{ascending:false}));if(section.isConnected)render();}
  async function invoices(id){const box=$('celInvoices');box.textContent='جاري تحميل الفواتير...';try{const data=await allRows(()=>db.from('purchases').select('id,invoice_number,total_amount,created_at').eq('representative_id',id).order('id',{ascending:false}));if(!box.isConnected)return;box.replaceChildren();const h=document.createElement('h3');h.textContent='فواتير استلام البضاعة - '+repName(id);box.append(h);const cols=['رقم العملية','رقم فاتورة المورد','التاريخ','قيمة العملية (ريال)'];const vals=data.map(p=>[p.id,p.invoice_number||'—',p.created_at?new Date(p.created_at).toLocaleDateString('ar-SA'):'—',money(p.total_amount)]);const t=document.createElement('table');const r=t.insertRow();cols.forEach(x=>{const th=document.createElement('th');th.textContent=x;r.append(th);});vals.forEach(v=>{const row=t.insertRow();v.forEach(x=>row.insertCell().textContent=x);});box.append(t);action(box,'طباعة الفواتير',()=>printTable(h.textContent,cols,vals),'gold');if(!data.length)box.append('لا توجد فواتير مسجلة.');}catch(e){if(box.isConnected)box.textContent=e.message;}}
  search.oninput=render;status.onchange=render;$('celCancel').onclick=()=>{if(!busy)reset();};$('celPrint').onclick=()=>printTable('قائمة الأصناف',headers,filtered().map(values));
  form.onsubmit=async e=>{e.preventDefault();if(!admin||busy)return;busy=true;const button=$('celSave');button.disabled=true;try{const p=Object.fromEntries(new FormData(form));p.name=p.name.trim();if(!p.name)throw Error('أدخل اسم الصنف');for(const k of ['category','barcode'])p[k]=p[k].trim()||null;p.representative_id=p.representative_id||null;for(const k of ['purchase_price','sale_price','min_stock']){p[k]=Number(p[k]);if(!Number.isFinite(p[k])||p[k]<0)throw Error('القيمة غير صحيحة');}if(!Number.isInteger(p.min_stock))throw Error('الحد الأدنى يجب أن يكون عدداً صحيحاً');const q=editing===null?db.from('products').insert({...p,is_active:true}):db.from('products').update(p).eq('id',editing);const {data,error}=await q.select('id,barcode').single();if(error)throw error;notify('تم حفظ الصنف — الباركود: '+(data.barcode||'غير متوفر'));if(section.isConnected){reset();await refresh();}}catch(e){notify(e.message,true);}finally{busy=false;button.disabled=false;}};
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
  let discount = null, validating = false;
  const subtotalCents = () => cart.reduce((n,i)=>n+Math.round(i.price*100),0);
  const {data: taxSettings,error: taxError} = await db.rpc("get_cashier_tax_settings").single();
  if(taxError) { content.textContent = taxError.message; return; }
  const taxRate = taxSettings.tax_enabled ? Number(taxSettings.tax_rate) : 0;

  content.innerHTML = `
    <div class="panel">
      <h2>🛒 الكاشير والمبيعات</h2>
      <label>طريقة إدخال الصنف</label>
      <select id="posMode"><option value="manual">إدخال يدوي</option><option value="select">اختيار من القائمة</option><option value="scanner">قارئ الباركود</option></select>
      <div id="posPicker" hidden><input id="posSearch" placeholder="بحث باسم الصنف أو الباركود"><select id="posProduct"><option value="">اختر الصنف</option></select><button id="posRefresh" type="button">تحديث الأصناف</button></div>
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
      <label>كود الخصم</label><input id="posDiscountCode" autocomplete="off" dir="ltr" placeholder="CELINE10">
      <button id="posApplyDiscount">تطبيق الخصم</button><button id="posRemoveDiscount">إلغاء الخصم</button><p id="posDiscountMessage"></p>
      <p>قيمة الخصم: <span id="posDiscountAmount">0.00</span> ريال</p><p>قبل الضريبة بعد الخصم: <span id="posSubtotal">0.00</span> ريال</p><p>الضريبة: <span id="posTax">0.00</span> ريال</p><h2>الإجمالي: <span id="posTotal">0.00</span> ريال</h2>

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
      <p>يتم حفظ الفاتورة عند إتمام البيع</p>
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
        resetDiscount();
        renderCart();
      };

      row.insertCell().appendChild(button);
    });

    container.appendChild(table);

    const subtotal = subtotalCents();
    const off = discount ? Math.round(Number(discount.discount_amount)*100) : 0;
    let running=0, allocated=0, tax=0;
    for(const item of [...cart].sort((a,b)=>BigInt(a.id)<BigInt(b.id)?-1:1)) {
      const price=Math.round(item.price*100); running+=price;
      const next=subtotal ? Math.round(off*running/subtotal+1e-9):0;
      tax+=Math.round((price-(next-allocated))*taxRate/100+1e-9); allocated=next;
    }
    $("posDiscountAmount").textContent=(off/100).toFixed(2);
    $("posSubtotal").textContent=((subtotal-off)/100).toFixed(2);
    $("posTax").textContent=(tax/100).toFixed(2);
    $("posTotal").textContent=((subtotal-off+tax)/100).toFixed(2);
    $("posCheckout").disabled = !cart.length || validating || (!!$("posDiscountCode").value.trim() && !discount);
  }
  function resetDiscount(){
    discount=null;
    $("posDiscountMessage").textContent=$("posDiscountCode").value.trim()?"أعد تطبيق الخصم بعد تغيير السلة":"";
  }
  const discountInput=$("posDiscountCode");
  discountInput.oninput=()=>{resetDiscount();renderCart();};
  $("posRemoveDiscount").onclick=()=>{discountInput.value="";resetDiscount();renderCart();};
  $("posApplyDiscount").onclick=async()=>{
    if(validating || $("posAdd").disabled)return;
    const code=discountInput.value.trim().toUpperCase();
    if(!code || !cart.length){$("posDiscountMessage").textContent="أضف أصنافاً وأدخل كود الخصم";return;}
    validating=true;discount=null;
    const controls=[discountInput,$("posApplyDiscount"),$("posRemoveDiscount"),$("posAdd"),$("posClear"),$("posMode")];
    controls.forEach(e=>e.disabled=true);$("posCart").inert=true;renderCart();
    try{
      const {data,error}=await db.rpc("validate_discount_code",{p_code:code,p_subtotal:subtotalCents()/100});
      if(error)throw error;
      if(!data?.success || !Number.isFinite(Number(data.discount_amount)) || Number(data.discount_amount)<0 || Number(data.discount_amount)>subtotalCents()/100)throw Error("تعذر التحقق من الخصم");
      if(!discountInput.isConnected)return;
      discount=data;discountInput.value=code;$("posDiscountMessage").textContent="تم تطبيق الخصم: "+code;
    }catch(e){if(discountInput.isConnected)$("posDiscountMessage").textContent=e.message;}
    finally{validating=false;controls.forEach(e=>e.disabled=false);if(discountInput.isConnected){$("posCart").inert=false;renderCart();}}
  };
  discountInput.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();$("posApplyDiscount").click();}};

  async function addItem() {
    const input = $("posBarcode");
    const selected = $("posMode").value === "select" ? $("posProduct").value : "";
    const code = input.value.trim();

    if (!code && !selected) return;
    if ($("posAdd").disabled) return;

    $("posAdd").disabled = true;
    $("posMode").disabled = true;

    try {
      const { data: items, error } = selected ? {data: [], error: null} : await db
        .from("pos_inventory")
        .select("id,product_id,serial_number,expiry_date")
        .eq("status", "available")
        .eq("serial_number", code)
        .limit(1);

      if (error) throw error;

      let item = items?.[0];

      if (!item) {
        const { data: product, error: pe } = selected ? {data: {id: selected}, error: null} : await db
          .from("pos_products")
          .select("id")
          .eq("barcode", code)
          .eq("is_active", true)
          .maybeSingle();

        if (pe) throw pe;

        if (product) {
          const { data: stock, error: se } = await db
            .from("pos_inventory")
            .select("id,product_id,serial_number,expiry_date")
            .eq("product_id", product.id)
            .eq("status", "available")
            .order("expiry_date", { ascending: true }).order("id");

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
        .from("pos_products")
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

      resetDiscount();
      renderCart();

      $("posMessage").textContent =
        "تمت إضافة الصنف بنجاح";

      input.value = "";

    } catch (error) {
      $("posMessage").textContent = error.message;
    } finally {
      $("posAdd").disabled = false;
      $("posMode").disabled = false;
      if (!input.hidden) input.focus();
    }
  }
const checkoutButton = $("posCheckout");

checkoutButton.onclick = async () => {
    if (!cart.length || checkoutButton.disabled) return;

    const paymentMethod = $("posPayment").value;

    if (!["cash", "card", "transfer"].includes(paymentMethod)) {
        alert("اختر طريقة دفع صحيحة");
        return;
    }

    if ($("posAdd").disabled) return;

    if (!confirm("هل تريد إتمام عملية البيع؟")) return;

    checkoutButton.disabled = true;
    $("posAdd").disabled = true;
    $("posMode").disabled = true;
    $("posClear").disabled = true;
    $("posPayment").disabled = true;

    const cartBox = $("posCart");
    cartBox.inert = true;
    const discountControls=[discountInput,$("posApplyDiscount"),$("posRemoveDiscount")];
    discountControls.forEach(e=>e.disabled=true);

    checkoutButton.textContent = "جاري حفظ الفاتورة...";

    try {
        const { data, error } = await db.rpc(
            "complete_pos_sale",
            {
                p_item_ids: cart.map(item => item.id),
                p_payment_method: paymentMethod,
                p_discount_code: discount ? discount.code : null
            }
        );

        if (error) throw error;

        if (!data?.success) {
            throw new Error("تعذر تأكيد عملية البيع");
        }

        cart.length = 0;
        discountInput.value="";resetDiscount();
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
        if(!discountInput.isConnected)return;
        discountControls.forEach(e=>e.disabled=false);
        renderCart();
        $("posAdd").disabled = false;
      $("posMode").disabled = false;
        $("posClear").disabled = false;
        $("posPayment").disabled = false;
        cartBox.inert = false;
        if ($("posMode").value === "select") refreshChoices();
        else $("posBarcode").focus();
    }
};
  const mode = $("posMode"), picker = $("posPicker"), search = $("posSearch"), select = $("posProduct"), barcode = $("posBarcode");
  let choices = [];
  function renderChoices() {
    const previous = select.value;
    const q = search.value.trim().toLowerCase();
    select.replaceChildren(new Option("اختر الصنف", ""));
    for (const p of choices) {
      if (![p.name,p.barcode].some(v => String(v ?? "").toLowerCase().includes(q))) continue;
      select.add(new Option(`${p.name} — ${Number(p.sale_price).toFixed(2)} ريال — ${p.barcode || "بدون باركود"}`, p.id));
    }
    select.value = previous;
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }
  async function refreshChoices() {
    try {
      const products = [], ids = new Set();
      const today = new Date().toLocaleDateString("en-CA", {timeZone:"Asia/Riyadh"});
      for(let offset=0;;offset+=500) {
        const {data,error}=await db.from("pos_inventory").select("id,product_id,expiry_date").eq("status","available").order("id").range(offset,offset+499);
        if(error) throw error;
        for(const item of data) if(!item.expiry_date || item.expiry_date>=today) ids.add(String(item.product_id));
        if(data.length<500) break;
      }
      for(let offset=0;;offset+=500) {
        const {data,error}=await db.from("pos_products").select("id,name,barcode,sale_price").eq("is_active",true).order("id").range(offset,offset+499);
        if(error) throw error;
        products.push(...data.filter(p=>ids.has(String(p.id))));
        if(data.length<500) break;
      }
      choices=products.sort((a,b)=>a.name.localeCompare(b.name,"ar"));
      if(select.isConnected) renderChoices();
    } catch(e) { if(select.isConnected) $("posMessage").textContent=e.message; }
  }
  mode.onchange = () => {
    picker.hidden = mode.value !== "select";
    barcode.hidden = mode.value === "select";
    barcode.value = "";
    if(mode.value === "select") { refreshChoices(); search.focus(); }
    else { barcode.placeholder = mode.value === "scanner" ? "امسح الباركود بالجهاز (Enter)" : "أدخل الباركود هنا"; barcode.focus(); }
  };
  search.oninput = renderChoices;
  $("posRefresh").onclick = refreshChoices;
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
    discountInput.value="";resetDiscount();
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
     const off = items.reduce((sum,item)=>sum+Number(item.discount_amount||0),0);
     line("p", "قبل الخصم: " + subtotal.toFixed(2) + " ريال");
     line("p", "الخصم: " + off.toFixed(2) + " ريال");
     line("p", "قبل الضريبة بعد الخصم: " + (subtotal-off).toFixed(2) + " ريال");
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
          money(Number(item.sale_price)-Number(item.discount_amount||0)+Number(item.tax_amount||0));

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
            money(Number(item.sale_price)-Number(item.discount_amount||0)+Number(item.tax_amount||0))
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
  const root = $('pageContent');
  if (currentProfile?.role !== 'admin') { root.textContent='هذا القسم للمدير فقط'; return; }
  const owner=currentUser.id;
  const roles={admin:'مدير المحل',cashier:'الكاشير',accountant:'المحاسب',warehouse:'مسؤول المخزون'};
  const options=Object.entries(roles).filter(([k])=>k!=='admin').map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  root.innerHTML=`<section id="celUsers" dir="rtl"><style>#celUsers .panel{background:white;border-radius:14px;padding:20px;margin:14px 0} #celUsers input,#celUsers select{padding:10px;border:1px solid #ccdcd3;border-radius:8px;margin:5px;box-sizing:border-box} #celUsers button{background:#164e3b;color:white;border:0;border-radius:7px;padding:10px;margin:4px;cursor:pointer} #celUsers button:disabled{opacity:.5} #celUsers th{background:#164e3b;color:white} #celUsers td,#celUsers th{padding:12px;text-align:right} #celUsers .danger{background:#a52c32}</style>
  <div class="panel"><h2>إدارة المستخدمين | حوامض سيلين</h2><p>إدارة حسابات الموظفين وصلاحياتهم</p><form id="cuCreate"><h3>إضافة مستخدم جديد</h3><label>الاسم<input name="full_name" required maxlength="150"></label><label>البريد الإلكتروني<input name="email" type="email" required autocomplete="off"></label><label>كلمة المرور<input name="password" type="password" minlength="12" required autocomplete="new-password"></label><label>الصلاحية<select name="role">${options}</select></label><button type="submit">إضافة مستخدم</button></form><p id="cuMessage" role="status"></p></div>
  <div class="panel" id="cuEdit" hidden><h3 id="cuEditTitle"></h3><form id="cuForm"><label>الاسم<input name="full_name" required maxlength="150"></label><label>الصلاحية<select name="role">${options}</select></label><button type="submit">حفظ التعديل</button><button type="button" id="cuCancel">إلغاء</button></form></div>
  <div class="panel" id="cuPassword" hidden><h3 id="cuPasswordTitle"></h3><form id="cuPassForm"><label>كلمة المرور الجديدة<input name="password" type="password" minlength="12" required autocomplete="new-password"></label><button type="submit">تغيير كلمة المرور</button><button type="button" id="cuPassCancel">إلغاء</button></form></div>
  <div class="panel"><p id="cuStats"></p><input id="cuSearch" placeholder="البحث بالاسم أو الصلاحية"><select id="cuFilter"><option value="all">جميع الحسابات</option><option value="active">نشطة</option><option value="inactive">معطلة</option></select><button id="cuRefresh">تحديث البيانات</button><div style="overflow:auto"><table style="width:100%;border-collapse:collapse"><thead><tr><th>الاسم</th><th>الصلاحية</th><th>الحالة</th><th>تاريخ الإنشاء</th><th>الإجراءات</th></tr></thead><tbody id="cuRows"></tbody></table></div></div></section>`;
  const panel=$('celUsers'), el=id=>panel.querySelector('#'+id);
  const active=()=>panel.isConnected&&currentUser?.id===owner&&currentProfile?.role==='admin';
  let users=[],busy=false,editing=null,resetting=null;
  
let permissionDialog = null;

async function editPermissions(u) {
  if (busy || !active()) return;

  await run(async () => {
    const { data, error } = await db
      .from("user_permissions")
      .select(
        "section,can_view,can_add,can_edit,can_delete,can_print"
      )
      .eq("user_id", u.id);

    if (error) throw error;
    if (!active()) return;

    permissionDialog?.remove();

    const d = document.createElement("dialog");

    permissionDialog = d;
    d.dir = "rtl";

    d.style.cssText = `
      width:min(850px,90vw);
      max-height:85vh;
      border:1px solid #ccdcd3;
      border-radius:14px;
      padding:20px;
      overflow:auto;
    `;

    const h = document.createElement("h3");

    h.textContent =
      "إدارة الصلاحيات: " + u.full_name;

    d.append(h);

    const form = document.createElement("form");
    const table = document.createElement("table");

    table.style.width = "100%";

    const head = table.insertRow();

    const fields = [
      "can_view",
      "can_add",
      "can_edit",
      "can_delete",
      "can_print"
    ];

    [
      "القسم",
      "عرض",
      "إضافة",
      "تعديل",
      "حذف",
      "طباعة"
    ].forEach(t => {
      const th = document.createElement("th");
      th.textContent = t;
      head.append(th);
    });

    const entries = [];

    for (const [section, label] of Object.entries(pages)) {

      if (["users", "settings"].includes(section)) {
        continue;
      }

      const row = table.insertRow();

      row.insertCell().textContent = label;

      const saved = data.find(
        x => x.section === section
      );

      const inputs = fields.map(f => {

        const c = document.createElement("input");

        c.type = "checkbox";
        c.checked = saved?.[f] === true;

        c.setAttribute(
          "aria-label",
          label + " " + f
        );

        row.insertCell().append(c);

        return c;
      });

      const sync = () => {
        inputs.slice(1).forEach(c => {

          if (!inputs[0].checked) {
            c.checked = false;
          }

          c.disabled = !inputs[0].checked;
        });
      };

      inputs[0].onchange = sync;

      sync();

      entries.push({
        section,
        inputs
      });
    }

    form.append(table);

    const save = document.createElement("button");

    save.type = "submit";
    save.textContent = "حفظ الصلاحيات";

    const cancel = document.createElement("button");

    cancel.type = "button";
    cancel.textContent = "إلغاء";

    cancel.onclick = () => d.close();

    form.append(save, cancel);

    d.append(form);

    panel.append(d);

    d.onclose = () => d.remove();

    form.onsubmit = async e => {

      e.preventDefault();

      if (busy || !active()) return;

      const permissions = entries.map(
        ({ section, inputs }) => ({
          section,
          ...Object.fromEntries(
            fields.map(
              (f, i) => [f, inputs[i].checked]
            )
          )
        })
      );

      d.close();

      await execute({
        action: "save_permissions",
        id: u.id,
        permissions
      });
    };

    d.showModal();
  });
}

  const msg=t=>{if(active())el('cuMessage').textContent=t;};
  function closeForms(){editing=null;resetting=null;el('cuEdit').hidden=true;el('cuPassword').hidden=true;el('cuForm').reset();el('cuPassForm').reset();}
  function render(){if(!active())return;el('cuStats').textContent=`الإجمالي: ${users.length} | نشطة: ${users.filter(u=>u.is_active).length} | معطلة: ${users.filter(u=>!u.is_active).length}`;const q=el('cuSearch').value.trim().toLowerCase(), f=el('cuFilter').value, rows=el('cuRows');rows.replaceChildren();
    for(const u of users.filter(u=>(f==='all'||(f==='active'?u.is_active:!u.is_active))&&[u.full_name,u.role,roles[u.role]].some(v=>String(v??'').toLowerCase().includes(q)))){
      const row=rows.insertRow();[u.full_name,roles[u.role]||u.role,u.is_active?'نشط':'معطل',u.created_at?new Date(u.created_at).toLocaleDateString('ar-SA',{calendar:'gregory',timeZone:'Asia/Riyadh'}):'—'].forEach(v=>row.insertCell().textContent=v);const cell=row.insertCell();
      if(u.id===owner||u.role==='admin'){cell.textContent='حساب مدير محمي';continue;}
      function btn(label,fn,danger=false){const b=document.createElement('button');b.textContent=label;b.disabled=busy;b.onclick=fn;if(danger)b.className='danger';cell.append(b);}
      btn('إدارة الصلاحيات',()=>editPermissions(u));
      btn('تعديل',()=>{closeForms();editing=u.id;el('cuForm').elements.full_name.value=u.full_name;el('cuForm').elements.role.value=u.role;el('cuEditTitle').textContent='تعديل: '+u.full_name;el('cuEdit').hidden=false;el('cuEdit').scrollIntoView();});
      btn('تغيير كلمة المرور',()=>{closeForms();resetting=u.id;el('cuPasswordTitle').textContent='تغيير كلمة المرور: '+u.full_name;el('cuPassword').hidden=false;el('cuPassword').scrollIntoView();});
      btn(u.is_active?'تعطيل':'تفعيل',()=>{if(confirm('تأكيد تغيير حالة الحساب؟'))execute({action:u.is_active?'deactivate':'activate',id:u.id});});
      btn('حذف حساب الدخول',()=>{if(confirm('حذف حساب الدخول نهائياً؟ قد يبقى الملف الشخصي معطلاً.'))execute({action:'delete',id:u.id});},true);
    }if(!rows.rows.length){const c=rows.insertRow().insertCell();c.colSpan=5;c.textContent='لا توجد حسابات مطابقة';}}
  async function refresh(){const list=[];for(let i=0;;i+=500){const {data,error}=await db.from('profiles').select('id,full_name,role,is_active,created_at').order('id').range(i,i+499);if(error)throw error;list.push(...data);if(data.length<500)break;}users=list;render();}
  async function run(fn){if(busy||!active())return;busy=true;render();panel.querySelectorAll('button').forEach(b=>b.disabled=true);try{await fn();}catch(e){msg('تعذر التنفيذ: '+e.message);}finally{busy=false;if(active()){panel.querySelectorAll('button').forEach(b=>b.disabled=false);render();}}}
  function execute(body){return run(async()=>{const {data:sessionData,error:sessionError}=await db.auth.getSession();if(sessionError||!sessionData.session||sessionData.session.user.id!==owner)throw Error('أعد تسجيل الدخول');const {data,error}=await db.functions.invoke('manage-users',{body,headers:{Authorization:'Bearer '+sessionData.session.access_token}});if(error){let detail;try{detail=await error.context?.json();}catch{}throw Error(detail?.error||error.message);}if(!data?.success)throw Error(data?.error||'لم تؤكد الخدمة نجاح العملية');if(!active())return;closeForms();el('cuCreate').reset();msg(data.message||'تم التنفيذ');try{await refresh();}catch(e){msg('تم التنفيذ ولكن تعذر تحديث القائمة: '+e.message);}});}
  el('cuCreate').onsubmit=e=>{e.preventDefault();const p=Object.fromEntries(new FormData(e.currentTarget));execute({action:'create',...p});};
  el('cuForm').onsubmit=e=>{e.preventDefault();if(editing)execute({action:'update',id:editing,...Object.fromEntries(new FormData(e.currentTarget))});};
  el('cuPassForm').onsubmit=e=>{e.preventDefault();if(resetting)execute({action:'reset_password',id:resetting,password:e.currentTarget.elements.password.value});};
  el('cuCancel').onclick=closeForms;el('cuPassCancel').onclick=closeForms;el('cuSearch').oninput=render;el('cuFilter').onchange=render;el('cuRefresh').onclick=()=>run(async()=>{await refresh();msg('تم تحديث القائمة');});await run(async()=>{await refresh();msg('تم تحميل المستخدمين');});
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
  mountDiscountAdmin(form);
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
  $('pageContent').innerHTML = `<section class="card" id="ciPanel"><style>#ciPanel .toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}#ciPanel .toolbar input,#ciPanel .toolbar select{flex:1;min-width:160px}#ciPanel button{padding:10px 15px;margin:3px;border:0;background:#164e3b;color:white}#ciPanel .gold{background:#a67b28}#ciPanel .danger{background:#a52c32}#ciPanel td,#ciPanel th{padding:10px;white-space:nowrap}#ciPanel input[type=checkbox]{min-height:0;width:18px}#ciPanel h3{border-bottom:2px solid #c9a34e;padding-bottom:10px}</style><h2>إدارة المخزون | حوامض سيلين</h2><div class="toolbar"><button id="ciAdd" ${currentProfile?.role==='admin'?'':'hidden'}>＋ إضافة بضاعة</button><button id="ciLabels" class="gold" disabled>طباعة الباركود المحدد</button><button id="ciExcel" disabled>Excel XLSX</button><button id="ciPdf" class="gold" disabled>PDF</button></div><p id="ciMsg">جاري التحميل...</p><div id="ciStats" style="display:flex;flex-wrap:wrap;gap:12px"></div><h3>ملخص الأصناف</h3><div style="overflow:auto"><table><thead><tr><th>الصنف</th><th>المتاح</th><th>المباع</th><th>أخرى</th><th>الحد الأدنى</th><th>التنبيه</th></tr></thead><tbody id="ciSummary"></tbody></table></div><h3>تفاصيل القطع</h3><div class="toolbar"><input id="ciSearch" placeholder="اسم الصنف أو الباركود"><select id="ciStatus"><option value="">جميع الحالات</option></select><button id="ciReload">تحديث البيانات</button><button id="ciExport" disabled>تصدير CSV</button><button id="ciPrint" disabled>طباعة</button></div><p id="ciCount"></p><div style="overflow:auto"><table><thead id="ciHead"></thead><tbody id="ciRows"></tbody></table></div><button id="ciPrev">السابق</button><button id="ciNext">التالي</button></section>`;
  const panel=$('ciPanel'), el=id=>panel.querySelector('#'+id);
  el('ciReload').onclick=loadInventory; el('ciAdd').onclick=()=>openPage('purchases'); const admin=currentProfile?.role==='admin'; const selected=new Set();
  const headers=['الصنف','الباركود الأصلي','الرقم التسلسلي','الحالة','الصلاحية','سعر الشراء','سعر البيع قبل الضريبة','تنبيه'];
  const row=(body,values,head=false)=>{const r=body.insertRow();for(const v of values){const c=document.createElement(head?'th':'td');c.textContent=v;r.append(c);}return r;};
  row(el('ciHead'),['تحديد',...headers,'الإجراءات'],true);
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
    let page=0, filtered=[];function render(reset=false){if(reset)page=0;const q=el('ciSearch').value.trim().toLowerCase(),s=el('ciStatus').value;filtered=items.filter(i=>(!s||i.status===s)&&values(i).slice(0,3).some(v=>String(v).toLowerCase().includes(q)));const body=el('ciRows');body.replaceChildren();for(const i of filtered.slice(page*100,page*100+100)){const r=row(body,['',...values(i),'']);const c=document.createElement('input');c.type='checkbox';c.checked=selected.has(i.id);c.onchange=()=>{if(c.checked)selected.add(i.id);else selected.delete(i.id);};r.cells[0].append(c);const actions=r.cells[r.cells.length-1];const btn=(name,fn,cls='')=>{const b=document.createElement('button');b.textContent=name;b.className=cls;b.onclick=fn;actions.append(b);};btn('باركود',()=>labels([i]),'gold');if(admin&&i.status==='available'){btn('تعديل الصلاحية',async()=>{const date=prompt('تاريخ الصلاحية YYYY-MM-DD (فارغ لإزالة التاريخ)',i.expiry_date||'');if(date===null)return;if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))return notify('تاريخ غير صالح',true);await change(i,{expiry_date:date||null});});btn('استبعاد تالف',async()=>{if(confirm('استبعاد القطعة التالفة من المتاح مع حفظ سجلها؟'))await change(i,{status:'damaged'});},'danger');}}el('ciCount').textContent=`النتائج: ${filtered.length} | الصفحة ${page+1} من ${Math.max(1,Math.ceil(filtered.length/100))}`;el('ciPrev').disabled=page===0;el('ciNext').disabled=(page+1)*100>=filtered.length;}
    el('ciSearch').oninput=()=>render(true);el('ciStatus').onchange=()=>render(true);el('ciPrev').onclick=()=>{page--;render();};el('ciNext').onclick=()=>{page++;render();};
    el('ciExport').onclick=()=>{const quote=v=>'"'+String(v).replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const csv=[headers,...filtered.map(values)].map(r=>r.map(quote).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='celine-inventory.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    const change=async(i,patch)=>{try{const {error}=await db.from('inventory_items').update(patch).eq('id',i.id).eq('status','available').select('id').single();if(error)throw error;notify('تم تحديث القطعة');if(panel.isConnected)await loadInventory();}catch(e){notify(e.message,true);}};
    const scope=()=>selected.size?filtered.filter(i=>selected.has(i.id)):filtered;
    const logo=()=>document.querySelector('.celine-royal-logo')?.src;
    function report(pdf=false){const w=window.open('','_blank');if(!w)return notify('اسمح بالنوافذ المنبثقة',true);const d=w.document;d.title='حوامض سيلين - كشف المخزون';d.documentElement.dir='rtl';const style=d.createElement('style');style.textContent='body{font:12px Tahoma,Arial;color:#173b2e;padding:18px}header{display:flex;align-items:center;gap:20px;border-bottom:3px solid #c9a34e;margin-bottom:20px}img{width:80px}table{width:100%;border-collapse:collapse}th,td{padding:8px;border:1px solid #d8ded9;text-align:right}th{background:#173b2e;color:white}tr:nth-child(even){background:#f5f1e6}thead{display:table-header-group}tr{break-inside:avoid}@page{size:A4 landscape;margin:12mm}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}';d.head.append(style);const h=d.createElement('header');if(logo()){const img=d.createElement('img');img.src=logo();h.append(img);}const title=d.createElement('h1');title.textContent='حوامض سيلين | كشف المخزون';h.append(title);d.body.append(h);const list=scope();const meta=d.createElement('p');meta.textContent=new Date().toLocaleString('ar-SA')+' | عدد القطع: '+list.length;d.body.append(meta);const table=d.createElement('table');row(table.createTHead(),headers,true);const body=table.createTBody();list.forEach(i=>row(body,values(i)));d.body.append(table);if(pdf){const p=d.createElement('p');p.textContent='اختر حفظ بتنسيق PDF من نافذة الطباعة';d.body.prepend(p);p.style.display='none';}Promise.all(Array.from(d.images).map(i=>i.decode().catch(()=>{}))).then(()=>{w.focus();w.print();});}
    el('ciPrint').onclick=()=>report();el('ciPdf').onclick=()=>report(true);
    async function library(global,url){if(window[global])return;await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>reject(Error('تعذر تحميل المكتبة'));document.head.append(s);});}
    el('ciExcel').onclick=async()=>{try{await library('XLSX','https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');if(!panel.isConnected)return;const X=window.XLSX;const ws=X.utils.aoa_to_sheet([['حوامض سيلين | كشف المخزون'],[new Date().toLocaleString('ar-SA')],headers,...scope().map(i=>values(i))]);ws['!cols']=headers.map((_,i)=>({wch:i===0?30:22}));ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:7}}];const wb=X.utils.book_new();wb.Workbook={Views:[{RTL:true}]};X.utils.book_append_sheet(wb,ws,'المخزون');X.writeFile(wb,'celine-inventory.xlsx');}catch(e){notify(e.message,true);}};
    async function labels(list){if(!list.length)return notify('حدد القطع أولاً',true);if(list.some(i=>!i.serial_number))return notify('بعض القطع لا تحمل رقماً تسلسلياً',true);const w=window.open('','_blank');if(!w)return notify('اسمح بالنوافذ المنبثقة',true);try{await library('JsBarcode','https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js');const d=w.document;d.title='ملصقات حوامض سيلين';const style=d.createElement('style');style.textContent='@page{size:60mm 35mm;margin:0}body{margin:0}.label{width:60mm;height:35mm;box-sizing:border-box;text-align:center;font:11px Arial;break-after:page;padding:2mm}.label:last-child{break-after:auto}svg{max-width:56mm;height:18mm}';d.head.append(style);for(const i of list){const box=d.createElement('div');box.className='label';const name=d.createElement('div');name.textContent='حوامض سيلين | '+values(i)[0];box.append(name);const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');box.append(svg);window.JsBarcode(svg,String(i.serial_number),{format:'CODE128',width:2,height:45,margin:20,fontSize:12});d.body.append(box);}w.focus();w.print();}catch(e){w.close();notify(e.message,true);}}
    el('ciLabels').onclick=()=>labels(filtered.filter(i=>selected.has(i.id)));
    render();for(const id of ['ciLabels','ciExcel','ciPdf'])el(id).disabled=false;el('ciExport').disabled=false;el('ciPrint').disabled=false;el('ciMsg').textContent=settingsResult.error||!settingsResult.data?'تم تحميل المخزون؛ تعذر قراءة الإعدادات، تم استخدام القيم الافتراضية للتنبيهات.':'تم تحميل المخزون بنجاح ✓';
  }catch(e){if(panel.isConnected)el('ciMsg').textContent='تعذر تحميل المخزون: '+e.message;}
}

;(()=>{
 const install=()=>{
 if(document.getElementById('celineRoyalTheme'))return;
 const style=document.createElement('style');style.id='celineRoyalTheme';style.textContent="@media screen {\n:root{--royal:#102d24;--gold:#c9a34e;--ivory:#f8f5ed}\nbody{background:radial-gradient(ellipse at top left,#fffdf7,#eeeae0)!important;color:#20372e;font-family:Tahoma,Arial,sans-serif!important}\n#menu{padding:8px!important} #menu button{border-radius:9px!important;margin:2px 0!important;color:#f8f5ed!important;transition:background .15s;min-height:38px;text-align:right}\n#menu button:hover,#menu button.active{background:linear-gradient(110deg,#b58b38,#e8cf88)!important;color:#17271e!important;box-shadow:0 3px 12px #0002!important}\n.celine-royal-sidebar{background:linear-gradient(155deg,#102d24,#101412)!important;border-inline-end:1px solid #c9a34e!important}\n.celine-royal-logo{display:block;width:112px;height:auto;margin:12px auto 16px;border:2px solid #c9a34e;border-radius:14px;background:white;box-shadow:0 6px 22px #0003}\n#loginPage .celine-royal-logo{width:155px} #loginPage{background:radial-gradient(ellipse at top,#254b39,#101412)!important}\n#pageTitle{color:#102d24!important;font-weight:800!important} #userInfo{background:#f5ead0!important;color:#604b1e!important;border:1px solid #d9c28b!important;border-radius:20px!important;padding:8px 14px!important}\n#pageContent .card,#pageContent .panel,#pageContent .stat-card{border-radius:16px!important;box-shadow:0 5px 20px #102d2410!important;background-color:#fffefa!important}\n#pageContent .stat-card{border-top:3px solid #c9a34e!important;padding:18px!important}\n#pageContent th{background:#173b2e!important;color:#fff8e5!important} #pageContent tbody tr:nth-child(even){background:#f8f5ed!important}\n#pageContent input,#pageContent select,#pageContent textarea,#loginForm input{border-radius:9px!important;border-color:#d8d1bf!important;min-height:38px}\n#pageContent input:focus,#pageContent select:focus,#pageContent textarea:focus,#loginForm input:focus{outline:2px solid #c9a34e!important;outline-offset:1px}\n#pageContent button,#loginButton{border-radius:9px!important;box-shadow:0 2px 6px #102d2418} #loginButton{background:linear-gradient(110deg,#b58b38,#e8cf88)!important;color:#17271e!important;font-weight:bold}\n#logoutButton{border-radius:10px!important} button:disabled{opacity:.55;cursor:not-allowed}\n}\n@media print{.celine-royal-logo{display:none!important}}\n";document.head.append(style);
 const add=(host)=>{if(!host||host.querySelector('.celine-royal-logo'))return;const img=document.createElement('img');img.className='celine-royal-logo';img.alt='شعار حوامض سيلين';img.src="data:image/webp;base64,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";host.prepend(img);};
 const menu=document.getElementById('menu');if(menu){const side=menu.closest('aside,.sidebar')||menu.parentElement;side.classList.add('celine-royal-sidebar');add(side);}
 const form=document.getElementById('loginForm');if(form)add(form);
 };if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();

function mountDiscountAdmin(form){
  if(currentProfile?.role!=="admin")return;
  const panel=document.createElement("section");panel.className="panel";
  panel.innerHTML=`<h2>إدارة أكواد الخصم</h2><form id="dcForm"><label>الكود<input name="code" required maxlength="50"></label><label>نوع الخصم<select name="discount_type"><option value="percentage">نسبة مئوية (%)</option><option value="fixed">مبلغ ثابت (ريال)</option></select></label><label><span id="dcValueLabel">نسبة الخصم (%)</span><input name="discount_value" type="number" min="0.01" step="0.01" required></label><div id="dcPresets" style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${[5,10,15,20,25,30,50,75,100].map(n=>`<button type="button" data-percent="${n}">${n}%</button>`).join("")}</div><label>الحد الأدنى للمشتريات (اختياري، صفر = بدون حد)<input name="min_purchase" type="number" min="0" step="0.01" value="0"></label><label>الحد الأقصى للاستخدام (اختياري)<input name="max_uses" type="number" min="1" step="1"></label><label>بداية العرض (اختياري)<input name="starts_at" type="datetime-local"></label><label>نهاية العرض (اختياري)<input name="expires_at" type="datetime-local"></label><button type="submit">إنشاء الكود</button><button type="button" id="dcCancel" hidden>إلغاء التعديل</button></form><p id="dcMessage"></p><div style="overflow:auto" id="dcRows"></div>`;
  form.after(panel);const f=panel.querySelector("form"),msg=panel.querySelector("#dcMessage"),box=panel.querySelector("#dcRows");let busy=false, editing=null;
  const save=f.querySelector('[type="submit"]'), cancel=panel.querySelector('#dcCancel');
  const kind=f.elements.discount_type, val=f.elements.discount_value, presets=panel.querySelector("#dcPresets");
  function syncType(){const percent=kind.value==="percentage";panel.querySelector("#dcValueLabel").textContent=percent?"نسبة الخصم (%)":"قيمة الخصم (ريال)";val.placeholder=percent?"مثال: 15 = 15%":"مثال: 10 ريال";if(percent)val.max="100";else val.removeAttribute("max");presets.style.display=percent?"flex":"none";}
  kind.onchange=()=>{val.value="";syncType();};
  presets.querySelectorAll("button").forEach(b=>b.onclick=()=>{if(!busy&&kind.value==="percentage")val.value=b.dataset.percent;});
  syncType();
  function reset(){editing=null;f.reset();syncType();f.elements.code.readOnly=false;save.textContent='إنشاء الكود';cancel.hidden=true;}
  cancel.onclick=()=>{if(!busy)reset();};
  function localDate(v){if(!v)return '';const d=new Date(v);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
  function edit(d){if(busy)return;editing=d;for(const k of ['code','discount_type','discount_value','min_purchase','max_uses'])f.elements[k].value=d[k]??'';for(const k of ['starts_at','expires_at'])f.elements[k].value=localDate(d[k]);f.elements.code.readOnly=Number(d.used_count)>0;syncType();save.textContent='حفظ التعديل';cancel.hidden=false;f.scrollIntoView({behavior:'smooth'});}
  async function remove(d){if(busy)return;if(Number(d.used_count)!==0){msg.textContent='لا يمكن حذف كود مستخدم؛ يمكنك تعطيله.';return;}if(!confirm('حذف الكود '+d.code+' نهائياً؟'))return;busy=true;try{const {error}=await db.from('discount_codes').delete().eq('id',d.id).eq('used_count',0).select('id').single();if(error)throw error;if(editing?.id===d.id)reset();msg.textContent='تم حذف الكود';await refresh();}catch(e){msg.textContent=e.message;}finally{busy=false;}}

  async function refresh(){const {data,error}=await db.from("discount_codes").select("*").order("id",{ascending:false});if(error)throw error;if(!panel.isConnected)return;const t=document.createElement("table"),h=t.insertRow();for(const name of ["الكود","النوع","القيمة","الحد الأدنى","الاستخدام","الانتهاء","الحالة","الإجراءات"]){const th=document.createElement("th");th.textContent=name;h.append(th);}for(const d of data){const r=t.insertRow();for(const v of [d.code,d.discount_type==="percentage"?"نسبة":"مبلغ",`${d.discount_value}${d.discount_type==="percentage"?"%":" ريال"}`,d.min_purchase,`${d.used_count} / ${d.max_uses??"∞"}`,d.expires_at?new Date(d.expires_at).toLocaleString("ar-SA"):"بدون انتهاء"]){r.insertCell().textContent=v;}const b=document.createElement("button");b.textContent=d.is_active?"تعطيل":"تفعيل";b.onclick=async()=>{if(busy)return;busy=true;b.disabled=true;try{const {error}=await db.from("discount_codes").update({is_active:!d.is_active}).eq("id",d.id).select("id").single();if(error)throw error;await refresh();}catch(e){msg.textContent=e.message;}finally{busy=false;b.disabled=false;}};r.insertCell().append(b);const cell=r.insertCell();for(const [label,fn,color] of [['تعديل',()=>edit(d),'#2563eb'],['حذف',()=>remove(d),'#b91c1c']]){const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.style.background=color;btn.style.margin='3px';btn.onclick=fn;cell.append(btn);}}box.replaceChildren(t);}
  f.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const b=f.querySelector("button");b.disabled=true;try{const v=Object.fromEntries(new FormData(f));v.code=v.code.trim().toUpperCase();if(!v.code)throw Error("أدخل الكود");v.discount_value=Number(v.discount_value);v.min_purchase=Number(v.min_purchase);if(!Number.isFinite(v.discount_value)||v.discount_value<=0)throw Error("أدخل قيمة خصم أكبر من صفر");if(v.discount_type==="percentage"&&v.discount_value>100)throw Error("النسبة لا تتجاوز 100");v.max_uses=v.max_uses?Number(v.max_uses):null;v.starts_at=v.starts_at?new Date(v.starts_at).toISOString():new Date().toISOString();v.expires_at=v.expires_at?new Date(v.expires_at).toISOString():null;if(v.expires_at&&v.expires_at<=v.starts_at)throw Error("تاريخ الانتهاء يجب أن يلي البداية");if(editing&&v.max_uses!==null&&v.max_uses<Number(editing.used_count))throw Error('الحد الأقصى أقل من عدد الاستخدامات');const wasEditing=!!editing;let q;if(editing){if(Number(editing.used_count)>0)delete v.code;q=db.from('discount_codes').update(v).eq('id',editing.id).eq('used_count',editing.used_count);}else{q=db.from('discount_codes').insert(v);}const {error}=await q.select('id').single();if(error)throw error;reset();msg.textContent=wasEditing?'تم حفظ التعديل':'تم إنشاء الكود';await refresh();}catch(e){msg.textContent=e.message;}finally{busy=false;b.disabled=false;}};
  refresh().catch(e=>msg.textContent=e.message);
}
