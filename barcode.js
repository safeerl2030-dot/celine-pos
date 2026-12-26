window.CelineBarcode = (() => {

  function render(svg, code, format = "CODE128") {
    const value = String(code ?? "").trim();

    if (!value) {
      throw new Error("رقم الباركود مطلوب");
    }

    JsBarcode(svg, value, {
      format: format,
      width: 1.5,
      height: 45,
      displayValue: true,
      fontSize: 12,
      margin: 8,
      background: "#ffffff",
      lineColor: "#000000"
    });
  }

  function createLabel(item) {

    const label = document.createElement("div");
    label.className = "barcode-label";

    const shop = document.createElement("strong");
    shop.textContent = "حوامض سيلين";

    const name = document.createElement("div");
    name.textContent = item.name || "منتج";

    const svg = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg"
    );

    const price = document.createElement("div");
    price.textContent =
      Number(item.price || 0).toFixed(2) + " ريال";

    label.append(shop, name, svg, price);

    render(
      svg,
      item.barcode,
      item.format || "CODE128"
    );

    return label;
  }

  function printLabels(items) {

    if (!Array.isArray(items) || !items.length) {
      alert("لا توجد باركودات للطباعة");
      return;
    }

    const labels = items.map(createLabel);

    const win = window.open(
      "",
      "_blank",
      "width=800,height=600"
    );

    if (!win) {
      alert("يرجى السماح بالنوافذ المنبثقة");
      return;
    }

    win.document.title = "طباعة باركود حوامض سيلين";
    win.document.documentElement.lang = "ar";
    win.document.documentElement.dir = "rtl";

    const style = win.document.createElement("style");

    style.textContent = `
      body {
        font-family: Arial, sans-serif;
        margin: 5mm;
        background: white;
        color: black;
      }

      .barcode-label {
        width: 50mm;
        min-height: 30mm;
        padding: 2mm;
        margin: 2mm;
        text-align: center;
        display: inline-block;
        box-sizing: border-box;
        break-inside: avoid;
        border: 1px solid #ddd;
        vertical-align: top;
        font-size: 12px;
      }

      .barcode-label svg {
        max-width: 100%;
        height: auto;
      }

      @media print {
        .barcode-label {
          border: none;
        }
      }
    `;

    win.document.head.appendChild(style);

    labels.forEach(label => {
      win.document.body.appendChild(
        win.document.importNode(label, true)
      );
    });

    win.focus();

    setTimeout(() => {
      win.print();
    }, 400);
  }

  return {
    render,
    createLabel,
    printLabels
  };

})();
