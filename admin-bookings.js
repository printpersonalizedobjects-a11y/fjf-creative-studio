
import { supabase } from "./supabase.js";

const loginForm = document.getElementById("adminLoginForm");
const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");
const loginMessage = document.getElementById("loginMessage");
const dashboardMessage = document.getElementById("dashboardMessage");
const bookingList = document.getElementById("bookingList");

const ADMIN_USER_ID = "a1b66c1d-0f13-4fe9-be17-823f763d9788";

function showMessage(element, message) {
  if (element) element.textContent = message;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showSignedInDashboard() {
  loginSection.hidden = true;
  dashboardSection.hidden = false;
}

function showLogin() {
  loginSection.hidden = false;
  dashboardSection.hidden = true;
}

async function checkAdminSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    showMessage(loginMessage, "Unable to check your login. Please refresh.");
    return;
  }

  const session = data.session;

  if (!session) {
    showLogin();
    return;
  }

  if (session.user.id !== ADMIN_USER_ID) {
    await supabase.auth.signOut();
    showLogin();
    showMessage(loginMessage, "This account is not authorized.");
    return;
  }

  showSignedInDashboard();
  await loadBookings();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const submitButton = loginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  showMessage(loginMessage, "Signing in...");

  try {
    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    if (data.user.id !== ADMIN_USER_ID) {
      await supabase.auth.signOut();
      throw new Error("This account is not authorized.");
    }

    showMessage(loginMessage, "");
    showSignedInDashboard();
    await loadBookings();
  } catch (error) {
    showMessage(loginMessage, error.message || "Sign-in failed.");
  } finally {
    submitButton.disabled = false;
  }
});

async function loadBookings() {
  showMessage(dashboardMessage, "Loading booking requests...");

  const { data, error } = await supabase
    .from("photo_booking_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Unable to load bookings:", error);
    showMessage(
      dashboardMessage,
      "Could not load requests. Check your administrator access and database permissions."
    );
    return;
  }

  const bookings = data || [];

  document.getElementById("pendingCount").textContent =
    bookings.filter((b) => b.status === "pending").length;

  document.getElementById("confirmedCount").textContent =
    bookings.filter((b) => b.status === "confirmed").length;

  document.getElementById("completedCount").textContent =
    bookings.filter((b) => b.status === "completed").length;

  if (!bookings.length) {
    bookingList.innerHTML = "<p>No booking requests yet.</p>";
    showMessage(dashboardMessage, "");
    return;
  }

  bookingList.innerHTML = `
    <div class="booking-records">
      ${bookings.map((b) => `
        <article class="booking-record">
          <h3>${escapeHtml(b.customer_name)}</h3>
          <p><strong>Session:</strong> ${escapeHtml(b.session_type)}</p>
          <p><strong>Email:</strong> ${escapeHtml(b.customer_email)}</p>
          <p><strong>Phone:</strong> ${escapeHtml(b.customer_phone)}</p>
          <p><strong>Preferred date:</strong> ${escapeHtml(b.preferred_date)}</p>
          <p><strong>Preferred time:</strong> ${escapeHtml(b.preferred_time)}</p>
          <p><strong>People:</strong> ${escapeHtml(b.number_of_people ?? "Not specified")}</p>
          <p><strong>Requests:</strong> ${escapeHtml(b.special_requests || "None")}</p>
          <p><strong>Current status:</strong> ${escapeHtml(b.status)}</p>

          <label>
            Update status
            <select data-booking-status="${escapeHtml(b.id)}">
              <option value="pending" ${b.status === "pending" ? "selected" : ""}>Pending</option>
              <option value="confirmed" ${b.status === "confirmed" ? "selected" : ""}>Confirmed</option>
              <option value="declined" ${b.status === "declined" ? "selected" : ""}>Declined</option>
              <option value="completed" ${b.status === "completed" ? "selected" : ""}>Completed</option>
            </select>
          </label>

          <button class="admin-button" data-save-status="${escapeHtml(b.id)}">
            Save Status
          </button>
        </article>
      `).join("")}
    </div>
  `;

  bookingList.querySelectorAll("[data-save-status]").forEach((button) => {
    button.addEventListener("click", async () => {
      const bookingId = button.dataset.saveStatus;
      const select = bookingList.querySelector(
        `[data-booking-status="${CSS.escape(bookingId)}"]`
      );

      button.disabled = true;
      showMessage(dashboardMessage, "Saving status...");

      const { error: updateError } = await supabase
        .from("photo_booking_requests")
        .update({ status: select.value })
        .eq("id", bookingId);

      button.disabled = false;

      if (updateError) {
        console.error("Unable to update booking:", updateError);
        showMessage(dashboardMessage, "Unable to save status. Please try again.");
        return;
      }

      showMessage(dashboardMessage, "Booking status updated.");
      await loadBookings();
    });
  });

  showMessage(dashboardMessage, "");
}

document.getElementById("refreshBookings").addEventListener("click", loadBookings);

document.getElementById("adminLogout").addEventListener("click", async () => {
  await supabase.auth.signOut();
  showLogin();
  showMessage(loginMessage, "You have signed out.");
});

supabase.auth.onAuthStateChange((_event, session) => {
  if (!session) {
    showLogin();
  }
});


const testEmailButton = document.getElementById("testBookingEmail");

if (testEmailButton) {
  testEmailButton.addEventListener("click", async () => {
    testEmailButton.disabled = true;
    showMessage(dashboardMessage, "Sending test email...");

    try {
      const { data, error } = await supabase.functions.invoke(
        "swift-endpoint",
        { body: {} }
      );

      if (error) throw error;

      if (data?.success) {
        showMessage(
          dashboardMessage,
          "Test email sent! Check printpersonalizedobjects@gmail.com."
        );
      } else {
        throw new Error(data?.error || "Email test failed.");
      }
    } catch (error) {
      console.error("Test email error:", error);
      showMessage(
        dashboardMessage,
        "Test email failed. Check the browser console and Supabase function logs."
      );
    } finally {
      testEmailButton.disabled = false;
    }
  });
}

checkAdminSession();
