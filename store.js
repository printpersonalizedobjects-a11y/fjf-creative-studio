
const cart = [];
const money = value => new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
}).format(value);




const priceAdjustments = {
  shirt: {
    size: {
      "2XL": 2,
      "3XL": 3
    },
    placement: {
      "Front and back": 6
    }
  },

  canvas: {
    size: {
      "16x20": 50,
      "20x28": 85
    },
    color: {
      "Framed - black (+$10)": 10,
      "Framed - white (+$10)": 10
    }
  },

  photo: {
    size: {
      "5x7": 2,
      "8x10": 5
    }
  },

  banner: {
    size: {
      "3x6": 40,
      "4x8": 98
    }
  }
};

function adjustmentFor(productId, optionType, value, size = "") {
  if (
    productId === "banner" &&
    optionType === "color" &&
    value === "mesh"
  ) {
    const areas = {
      "2x4": 8,
      "3x6": 18,
      "4x8": 32
    };

    return (areas[size] || 0) * 4;
  }

  return priceAdjustments[productId]?.[optionType]?.[value] || 0;
}


function renderCart() {
  const cartItems = document.getElementById("cartItems");
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  document.getElementById("cartCount").textContent = count;
  document.getElementById("cartHeadingCount").textContent = `(${count})`;
  document.getElementById("subtotal").textContent = money(subtotal);

  const fulfillment = document.getElementById("fulfillment").value;
  document.getElementById("shippingCost").textContent =
    fulfillment === "pickup" ? "Free pickup" : "Quoted later";

  // Shipping has not been calculated, so do not pretend it is included.
  document.getElementById("estimatedTotal").textContent =
    fulfillment === "pickup" ? money(subtotal) : `${money(subtotal)} + shipping`;

  if (!cart.length) {
    cartItems.innerHTML =
      '<p class="empty-cart">Your cart is empty. Choose a product to get started.</p>';
    return;
  }

  cartItems.replaceChildren();

  cart.forEach((item, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "cart-item";

    const top = document.createElement("div");
    top.className = "cart-item-top";

    const description = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = item.name;

    const options = document.createElement("small");
    options.textContent = [
      item.options.join(" · "),
      `Qty: ${item.qty}`,
      item.fileName ? `Artwork selected: ${item.fileName}` : "Artwork not attached"
    ].filter(Boolean).join(" | ");

    description.append(name, options);

    const price = document.createElement("span");
    price.className = "cart-item-price";
    price.textContent = money(item.price * item.qty);

    top.append(description, price);

    const remove = document.createElement("button");
    remove.className = "remove-item";
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      cart.splice(index, 1);
      renderCart();
    });

    wrapper.append(top, remove);
    cartItems.append(wrapper);
  });
}

document.querySelectorAll(".shop-card").forEach(card => {
  const addButton = card.querySelector(".add-to-cart");
  
const basePrice = Number(card.dataset.price);

function updateProductPrice() {
  const productId = card.dataset.product;
  const size = card.querySelector(".option-size").value;
  const color = card.querySelector(".option-color").value;
  const placement = card.querySelector(".option-placement")?.value || "";

  let price = basePrice;
  price += adjustmentFor(productId, "color", color, size);
  price += adjustmentFor(productId, "color", color, size);
  price += adjustmentFor(productId, "placement", placement);

  const priceLabel = card.querySelector(".price");
  priceLabel.textContent = ` ${money(price)} each`;
}

card.querySelectorAll("select").forEach(select => {
  select.addEventListener("change", updateProductPrice);
});

updateProductPrice();

  addButton.addEventListener("click", () => {
    const qtyInput = card.querySelector(".option-qty");
    const qty = Number(qtyInput.value);

    if (!Number.isInteger(qty) || qty < 1 || qty > Number(qtyInput.max)) {
      alert(`Choose a quantity between 1 and ${qtyInput.max}.`);
      qtyInput.focus();
      return;
    }

    const productId = card.dataset.product;
    const size = card.querySelector(".option-size").value;
    const color = card.querySelector(".option-color").value;
    const placement = card.querySelector(".option-placement")?.value || "";
    const file = card.querySelector(".artwork").files[0] || null;

    if (file && file.size > 20 * 1024 * 1024) {
      alert("Please choose an artwork file smaller than 20 MB.");
      return;
    }

    const allowedExtensions = /\.(png|jpe?g|pdf|svg|webp)$/i;
    if (file && !allowedExtensions.test(file.name)) {
      alert("Please choose a PNG, JPG, PDF, SVG, or WebP file.");
      return;
    }

    let unitPrice = Number(card.dataset.price);
    unitPrice += adjustmentFor(productId, "color", color, size);
    unitPrice += adjustmentFor(productId, "color", color, size);
    unitPrice += adjustmentFor(productId, "placement", placement);

    const options = [size, color, placement].filter(Boolean);

    cart.push({
      name: card.dataset.name,
      price: unitPrice,
      qty,
      options,
      fileName: file?.name || "",
      // Keep the file selected in the browser only.
      file
    });

    renderCart();
    document.getElementById("cart").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });
});

const fulfillment = document.getElementById("fulfillment");
const shippingFields = document.getElementById("shippingFields");

function updateFulfillment() {
  const needsShipping = fulfillment.value === "shipping";
  shippingFields.hidden = !needsShipping;

  ["shippingAddress", "shippingCity", "shippingState", "shippingZip"].forEach(id => {
    document.getElementById(id).required = needsShipping;
  });

  renderCart();
}

fulfillment.addEventListener("change", updateFulfillment);
updateFulfillment();

document.getElementById("checkoutForm").addEventListener("submit", event => {
  event.preventDefault();

  const status = document.getElementById("checkoutStatus");

  if (!cart.length) {
    status.textContent = "Your cart is empty. Add at least one product before continuing.";
    return;
  }

  if (!event.currentTarget.reportValidity()) return;

  status.textContent =
    "Your cart and order details are ready for the next step. Online payment is not connected yet, so no order has been placed and no payment has been taken.";
});


document.getElementById("year").textContent = new Date().getFullYear();
renderCart();