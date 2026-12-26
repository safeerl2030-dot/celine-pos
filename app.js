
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
