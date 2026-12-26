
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
