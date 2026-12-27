import { supabase } from "./supabase.js";
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const contactForm = document.getElementById("contactForm");
const serviceSelect = document.getElementById("service");
const formStatus = document.getElementById("formStatus");

// Mobile navigation
menuToggle.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute(
    "aria-label",
    isOpen ? "Close navigation" : "Open navigation"
  );
  menuToggle.textContent = isOpen ? "✕" : "☰";
});

// Close navigation after selecting a link
mainNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
    menuToggle.textContent = "☰";
  });
});

// Prefill the service when a customer clicks a service link
document.querySelectorAll("[data-service]").forEach((link) => {
  link.addEventListener("click", () => {
    const requestedService = link.dataset.service;
    const matchingOption = Array.from(serviceSelect.options).find(
      (option) => option.textContent === requestedService
    );

    if (matchingOption) {
      serviceSelect.value = matchingOption.value;
    } else if (requestedService) {
      serviceSelect.value = "Other";
    }
  });
});

// Current year in the footer
document.getElementById("year").textContent = new Date().getFullYear();

// Prepare a customer inquiry in the visitor's email application

if (contactForm && formStatus) {
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!contactForm.reportValidity()) return;

    const submitButton = contactForm.querySelector(
      'button[type="submit"], input[type="submit"]'
    );

    const formData = new FormData(contactForm);

    const customerName = String(formData.get("name") || "").trim();
    const customerEmail = String(formData.get("email") || "").trim();
    const serviceType = String(formData.get("service") || "").trim();
    const projectDetails = String(formData.get("details") || "").trim();

    if (!customerName || !customerEmail || !serviceType || !projectDetails) {
      formStatus.textContent = "Please complete all required fields.";
      return;
    }

    if (submitButton) submitButton.disabled = true;
    formStatus.textContent = "Sending your request...";

    try {
      const { error } = await supabase
        .from("quote_requests")
        .insert({
          customer_name: customerName,
          customer_email: customerEmail,
          service_type: serviceType,
          project_details: projectDetails,
          status: "new"
        });

      if (error) throw error;

      formStatus.textContent =
        "Thank you! Your quote request was submitted successfully.";

      contactForm.reset();
    } catch (error) {
      console.error("Quote submission failed:", error);

      formStatus.textContent =
        "We couldn't submit your request. Please try again later.";
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}