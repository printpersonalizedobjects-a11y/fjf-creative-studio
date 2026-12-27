
import { supabase } from "./supabase.js";

const form = document.getElementById("photoBookingForm");
const message = document.getElementById("bookingFormMessage");
const dateInput = form?.querySelector('[name="preferred_date"]');
const timeSelect = form?.querySelector('[name="preferred_time"]');

let settings = null;

const PAYMENT_FUNCTION_URL =
  "https://hdsgnbcizptkyrzicrzo.supabase.co/functions/v1/create-photo-deposit";

function getLocalDateString(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const part = (type) => parts.find((p) => p.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T12:00:00`);
  date.setDate(date.getDate() + days);
  return getLocalDateString(date);
}

function weekdayNumber(dateString) {
  return new Date(`${dateString}T12:00:00`).getDay();
}

function showTimePlaceholder(text) {
  if (!timeSelect) return;
  timeSelect.replaceChildren(new Option(text, ""));
}

async function loadSettings() {
  const { data, error } = await supabase.rpc(
    "get_photo_availability_settings"
  );

  if (error || !data?.length) {
    console.error("Availability settings error:", error);
    throw new Error("Could not load appointment availability.");
  }

  settings = data[0];

  if (dateInput) {
    dateInput.min = getLocalDateString(new Date());
    dateInput.max = addDays(
      dateInput.min,
      Number(settings.booking_window_days)
    );
  }
}

async function loadUnavailableSlots(date) {
  const { data, error } = await supabase.rpc(
    "get_available_photo_times",
    { p_date: date }
  );

  if (error) {
    console.error("Unable to load available times:", error);
    throw new Error("Could not load available appointment times.");
  }

  return new Set(
    (data || []).map((row) => String(row.slot_time).slice(0, 5))
  );
}

async function updateTimes() {
  if (!dateInput || !timeSelect || !settings) return;

  const date = dateInput.value;
  showTimePlaceholder("Loading available times...");

  if (!date) {
    showTimePlaceholder("Choose a date first");
    return;
  }

  if (
    date < dateInput.min ||
    date > dateInput.max ||
    !settings.available_days.includes(weekdayNumber(date))
  ) {
    showTimePlaceholder("No appointments available on this date");
    return;
  }

  try {
    const availableTimes = await loadUnavailableSlots(date);

    timeSelect.replaceChildren(
      new Option("Choose an available time", "")
    );

    const startHour = Number(String(settings.start_time).slice(0, 2));
    const endHour = Number(String(settings.end_time).slice(0, 2));
    const duration = Number(settings.appointment_minutes);

    for (
      let minutes = startHour * 60;
      minutes + duration <= endHour * 60;
      minutes += duration
    ) {
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;

      const value =
        `${String(hour).padStart(2, "0")}:` +
        `${String(minute).padStart(2, "0")}`;

      if (!availableTimes.has(value)) continue;

      const label = new Date(2000, 0, 1, hour, minute).toLocaleTimeString(
        "en-US",
        { hour: "numeric", minute: "2-digit" }
      );

      timeSelect.add(new Option(label, value));
    }

    if (timeSelect.options.length === 1) {
      showTimePlaceholder("No available times for this date");
    }
  } catch (error) {
    console.error(error);
    showTimePlaceholder("Unable to load times. Try again.");
  }
}

if (form && dateInput && timeSelect) {
  dateInput.addEventListener("change", updateTimes);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitButton = form.querySelector('button[type="submit"]');
    const data = new FormData(form);

    const booking = {
      customer_name: String(data.get("customer_name") || "").trim(),
      customer_email: String(data.get("customer_email") || "").trim(),
      customer_phone: String(data.get("customer_phone") || "").trim(),
      session_type: String(data.get("session_type") || ""),
      preferred_date: String(data.get("preferred_date") || ""),
      preferred_time: String(data.get("preferred_time") || ""),
      number_of_people: data.get("number_of_people")
        ? Number(data.get("number_of_people"))
        : null,
      special_requests: String(data.get("special_requests") || "").trim(),
    };

    if (message) message.textContent = "Checking availability...";

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Processing...";
    }

    try {
      if (!settings) {
        throw new Error("Availability settings are not loaded.");
      }

      const date = booking.preferred_date;
      const time = booking.preferred_time;

      if (
        !date ||
        date < dateInput.min ||
        date > dateInput.max ||
        !settings.available_days.includes(weekdayNumber(date))
      ) {
        throw new Error("Please choose an available booking date.");
      }

      if (!time) {
        throw new Error("Please choose an available appointment time.");
      }

      const { data: currentSlots, error: availabilityError } =
        await supabase.rpc("get_available_photo_times", {
          p_date: date,
        });

      if (availabilityError) throw availabilityError;

      const stillAvailable = (currentSlots || []).some(
        (row) => String(row.slot_time).slice(0, 5) === time
      );

      if (!stillAvailable) {
        await updateTimes();
        throw new Error(
          "That time is no longer available. Please choose another time."
        );
      }

      // Create the booking request.
      const { data: bookingId, error } = await supabase.rpc(
        "create_photo_booking",
        {
          p_customer_name: booking.customer_name,
          p_customer_email: booking.customer_email,
          p_customer_phone: booking.customer_phone,
          p_session_type: booking.session_type,
          p_preferred_date: booking.preferred_date,
          p_preferred_time: booking.preferred_time,
          p_number_of_people: booking.number_of_people,
          p_special_requests: booking.special_requests,
        }
      );

      if (error) throw error;

      if (!bookingId) {
        throw new Error("Booking was created without a booking ID.");
      }

      console.log("Booking request created:", bookingId);

      // Create the $50 Stripe Checkout session.
      if (message) {
        message.textContent = "Booking received. Opening secure payment...";
      }

      const paymentResponse = await fetch(PAYMENT_FUNCTION_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabase.supabaseKey,
        },
        body: JSON.stringify({
          booking_id: bookingId,
          customer_email: booking.customer_email,
        }),
      });

      const paymentResult = await paymentResponse.json();

      if (!paymentResponse.ok || !paymentResult.checkout_url) {
        console.error("Payment setup error:", paymentResult);
        throw new Error(
          "Your booking request was received, but payment could not start. Please contact us at printpersonalizedobjects@gmail.com."
        );
      }

      // Send the customer to Stripe's secure checkout page.
      window.location.assign(paymentResult.checkout_url);
    } catch (error) {
      console.error("Booking request error:", error);

      if (message) {
        message.textContent =
          error.message ||
          "We couldn't submit your request. Please try again or email printpersonalizedobjects@gmail.com.";
      }
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "Request a Booking";
      }
    }
  });

  loadSettings()
    .then(() => showTimePlaceholder("Choose a date first"))
    .catch((error) => {
      console.error(error);

      if (message) {
        message.textContent =
          "Booking availability is temporarily unavailable. Please try again later.";
      }

      showTimePlaceholder("Availability unavailable");
    });
}
