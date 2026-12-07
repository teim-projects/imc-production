import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const BASE =
  import.meta.env.VITE_BASE_API_URL ||
  "https://www.imcpune.in/api";

const STUDIO_URL = `${BASE}/auth/studio-master/`;
const BOOKING_URL = `${BASE}/auth/studios/`;

const api = axios.create();

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access");

  if (token) {
    config.headers = {
      ...(config.headers || {}),
      Authorization: `Bearer ${token}`,
    };
  }

  return config;
});

const slots = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
  "21:00",
  "22:00",
];

const format12 = (time24) => {
  const [hour, minute] = time24.split(":");

  const h = parseInt(hour);

  const ampm = h >= 12 ? "PM" : "AM";

  const hr = h % 12 || 12;

  return `${hr}:${minute} ${ampm}`;
};

const StudioCalendarManager = () => {
  const navigate = useNavigate();

  const [studios, setStudios] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [studio, setStudio] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    loadStudios();
  }, []);

  useEffect(() => {
    if (studio && date) {
      loadBookings();
    }
  }, [studio, date]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (studio && date) {
        loadBookings();
      }
    }, 5000);

    return () => clearInterval(timer);
  }, [studio, date]);

  const loadStudios = async () => {
    try {
      const res = await api.get(STUDIO_URL);

      setStudios(res.data.results || res.data);
    } catch (err) {
      console.log(err);
    }
  };

  // ========== UPDATED loadBookings ==========
  const loadBookings = async () => {
    if (!studio || !date) return;

    try {
      const res = await api.get(
        `${BOOKING_URL}by_date/?date=${date}&studio=${encodeURIComponent(studio)}`
      );

      const data = res.data.results || res.data;

      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.log(err);
    }
  };
  // =========================================

  const getBooking = (slot) => {
    return bookings.find(
      (b) =>
        b.studio_name === studio &&
        b.date === date &&
        b.time_slot?.substring(0, 5) === slot &&
        // Only treat as occupied if booked or blocked (pending_payment is NOT blocking)
        (b.status === "booked" || b.status === "blocked")
    );
  };

  // ========== UPDATED blockSlot ==========
  const blockSlot = async (slot) => {
    const booking = getBooking(slot);

    try {
      if (booking) {
        // If a record exists, just update its status to "blocked"
        await api.patch(`${BOOKING_URL}${booking.id}/`, {
          status: "blocked",
        });
      } else {
        // Otherwise create a new blocked record
        await api.post(BOOKING_URL, {
          customer: "ADMIN BLOCK",
          contact_number: "",
          email: "",
          address: "",
          studio_name: studio,
          date: date,
          time_slot: `${slot}:00`,
          duration: 1,
          payment_methods: [],
          payment_status: "pending",
          price_per_hour: 0,
          total_amount: 0,
          status: "blocked",
        });
      }

      await loadBookings();
    } catch (err) {
      console.log("Status:", err.response?.status);
      console.log("Response:", err.response?.data);
    }
  };
  // ======================================

  const openSlot = async (bookingId) => {
    try {
      // Delete the block record entirely — an absent record means available
      await api.delete(`${BOOKING_URL}${bookingId}/`);
      loadBookings();
    } catch (err) {
      console.log("openSlot error:", err.response?.status, err.response?.data);
    }
  };

  const bookNow = (slot) => {
    navigate("/studio-booking", {
      state: {
        studio_name: studio,
        date: date,
        time_slot: slot,
      },
    });
  };

  return (
    <div className="w-full p-6">
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden border border-slate-100">
        <div className="bg-white px-6 py-5 border-b border-slate-200">
          <div className="flex justify-between items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Studio Calendar Management</h1>
              <small className="text-slate-500">Manage Studio Slots</small>
            </div>
            <button
              type="button"
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition-colors cursor-pointer"
              onClick={() => navigate(-1)}
            >
              Close Window
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-8">
            <div className="md:col-span-8">
              <label htmlFor="studio-select" className="sr-only">Select Studio</label>
              <select
                id="studio-select"
                className="w-full px-4 py-3 text-base rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={studio}
                onChange={(e) => setStudio(e.target.value)}
              >
                <option value="">Select Studio</option>
                {studios.map((item) => (
                  <option key={item.id} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4">
              <label htmlFor="studio-date" className="sr-only">Select Date</label>
              <input
                id="studio-date"
                type="date"
                className="w-full px-4 py-3 text-base rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {slots.map((slot) => {
              const booking = getBooking(slot);
              const status = booking ? booking.status : "available";

              return (
                <div key={slot}>
                  <div className="bg-white border border-slate-200 shadow-sm text-center h-full rounded-2xl p-4 flex flex-col justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 mb-1">{format12(slot)}</h2>
                      <p
                        className={`text-sm font-semibold mb-3 ${
                          status === "available"
                            ? "text-emerald-700"
                            : status === "blocked"
                            ? "text-red-700"
                            : "text-blue-700"
                        }`}
                      >
                        {status.toUpperCase()}
                      </p>
                    </div>

                    {status === "available" && (
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
                          onClick={() => bookNow(slot)}
                        >
                          Book
                        </button>
                        <button
                          type="button"
                          className="w-full py-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium cursor-pointer"
                          onClick={() => blockSlot(slot)}
                        >
                          Block
                        </button>
                      </div>
                    )}

                    {status === "blocked" && (
                      <button
                        type="button"
                        className="w-full py-1.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-900 text-sm font-medium cursor-pointer"
                        onClick={() => openSlot(booking.id)}
                      >
                        Open Slot
                      </button>
                    )}

                    {status === "booked" && (
                      <button
                        type="button"
                        disabled
                        className="w-full py-1.5 px-3 rounded-lg bg-blue-600 text-white text-sm font-medium opacity-80"
                      >
                        Booked
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudioCalendarManager;