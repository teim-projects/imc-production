// src/components/Forms/SingerFormPage.jsx
import React, { useEffect, useState, lazy, Suspense } from "react";
import axios from "axios";
import { Download, Eye, Trash2, X } from "lucide-react";
import "./Forms.css";

// Lazy-loaded Annual Fee Page
const AnnualFeePage = lazy(() => import("../../userDashboard/pages/AnnualFeePage"));

const BASE = import.meta?.env?.VITE_BASE_API_URL || "http://localhost:8000/api";
const MEDIA_ORIGIN = BASE.replace(/\/api\/?$/, "");
const API_URL = `${BASE.replace(/\/$/, "")}/auth/singer/`;
const FEE_API = `${BASE.replace(/\/$/, "")}/auth/annual-fees/`;

// Payment API endpoint (adjust if your payments app URL is different)
const PAYMENT_API = `${BASE.replace(/\/$/, "")}/payments/create-payment/`;

// Axios instance with auth
const api = axios.create({ baseURL: API_URL });
api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("access");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err?.response?.status === 401) {
      alert("Session expired or not authenticated. Redirecting to login.");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// Helpers
const fmtCurrency = (x) => {
  if (x === null || x === undefined || x === "") return "—";
  const n = Number(x);
  if (Number.isNaN(n)) return "—";
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDateDDMMYYYY = (dateStr) => {
  if (!dateStr || dateStr === "0000-00-00" || dateStr.trim() === "") return "—";
  try {
    let parts = dateStr.split(/[-/]/);
    let day, month, year;
    if (parts[0].length === 4) [year, month, day] = parts;
    else if (parts[2]?.length === 4) [day, month, year] = parts;
    else return "—";

    day = String(day).padStart(2, "0");
    month = String(month).padStart(2, "0");
    year = year.trim();

    if (year.length !== 4 || !month || !day) return "—";

    const d = new Date(`${year}-${month}-${day}`);
    if (isNaN(d.getTime())) return "—";

    return `${day}-${month}-${year}`;
  } catch {
    return "—";
  }
};

const safeImageUrl = (url) => {
  if (!url) return null;
  if (url.startsWith("blob:") || url.startsWith("data:")) return url;
  try {
    return new URL(url).href;
  } catch {
    return MEDIA_ORIGIN + (url.startsWith("/") ? url : `/${url}`);
  }
};

const getMediaFilename = (singer, mediaType, rawUrl) => {
  const idPart = (singer?.id || "singer").replace(/[^a-zA-Z0-9_-]/g, "_");
  const namePart = (singer?.name || "profile")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  let ext = mediaType === "photo" ? ".jpg" : ".mp4";
  if (rawUrl && !rawUrl.startsWith("blob:") && !rawUrl.startsWith("data:")) {
    const cleanPath = rawUrl.split("?")[0].split("#")[0];
    const dotIdx = cleanPath.lastIndexOf(".");
    if (dotIdx !== -1 && cleanPath.length - dotIdx <= 6) {
      ext = cleanPath.slice(dotIdx);
    }
  }
  return `${idPart}_${namePart || "singer"}_${mediaType}${ext}`;
};

// Function to get payment status chip styles
const getPaymentStatusChipStyles = (status) => {
  const isPaid = status === "paid";
  return {
    padding: "4px 10px",
    borderRadius: "20px",
    fontSize: "12px",
    fontWeight: "600",
    display: "inline-block",
    backgroundColor: isPaid ? "#dcfce7" : "#fee2e2",
    color: isPaid ? "#166534" : "#991b1b",
  };
};

// MAIN COMPONENT
export default function SingerFormPage({ initialMode = "list" }) {
  const emptyInitial = {
    name: "",
    birth_date: "",
    mobile: "",
    email: "",
    profession: "",
    education: "",
    achievement: "",
    favourite_singer: "",
    reference_by: "",
    genre: "",
    experience: "",
    area: "",
    city: "",
    state: "",
    rate: "3000",
    gender: "",
    payment_method: "Cash",
    active: true,
    photo: null,
    video: null,
  };

  const [form, setForm] = useState(emptyInitial);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [removeVideo, setRemoveVideo] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState(null);
  const [mediaModal, setMediaModal] = useState(null);
  const [mode, setMode] = useState(initialMode === "form" ? "form" : "list");
  const [editingId, setEditingId] = useState(null);
  const [singers, setSingers] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [sortOption, setSortOption] = useState("id_desc");

  // Pagination - STRICTLY 10 per page
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const accessToken = localStorage.getItem("access");

  // Function to get payment method chip class
  const getPaymentChipClass = (method) => {
    switch (method?.trim()) {
      case "Cash":
        return "chip-success";
      case "UPI":
        return "chip-info";
      case "Card":
        return "chip-warning";
      default:
        return "chip-muted";
    }
  };

  // Reset page to 1 when search or sort changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, sortOption]);

  // Fetch singers
  useEffect(() => {
    if (!accessToken) {
      setError("You are not logged in. Please login to manage singers.");
      setMode("list");
      return;
    }
    if (mode === "list") {
      fetchSingers();
    }
  }, [accessToken, currentPage, searchText, sortOption, mode]);

  const fetchSingers = async () => {
    setLoadingList(true);
    setError(null);
    try {
      const params = {
        search: searchText.trim() || undefined,
        page: currentPage,
        page_size: pageSize,
        ordering: sortOption === "id_asc" ? "id" : "-id",
      };

      const res = await api.get("", { params });

      let results = res.data.results || res.data || [];
      let count = res.data.count || results.length;

      if (sortOption === "name") {
        results = [...results].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      }

      setSingers(results);
      setTotalCount(count);
      setTotalPages(Math.ceil(count / pageSize));
    } catch (err) {
      console.error("fetchSingers error:", err);
      setError(
        err?.response?.status === 401
          ? "Unauthorized. Please login."
          : "Failed to load singers."
      );
    } finally {
      setLoadingList(false);
    }
  };

  const exportToCSV = () => {
    if (!singers || singers.length === 0) {
      alert("No data to export");
      return;
    }
    if (loadingList) {
      alert("Please wait until loading finishes");
      return;
    }

    const headers = [
      "Sr No", "ID", "Name", "Birth Date", "Mobile", "Profession",
      "Education", "Achievement", "Favourite Singer", "Reference",
      "Genre", "City", "Annual Fee (₹)", "Payment Method", "Payment Status", "Status",
      "Profile Photo URL", "Video URL",
    ];

    const csvRows = [
      headers.join(","),
      ...singers.map((s, index) => {
        const row = [
          index + 1,
          s.id || "",
          `"${(s.name || "").replace(/"/g, '""')}"`,
          `"${formatDateDDMMYYYY(s.birth_date).replace(/"/g, '""')}"`,
          s.mobile || "",
          `"${(s.profession || "").replace(/"/g, '""')}"`,
          `"${(s.education || "").replace(/"/g, '""')}"`,
          `"${(s.achievement || "").replace(/"/g, '""')}"`,
          `"${(s.favourite_singer || "").replace(/"/g, '""')}"`,
          `"${(s.reference_by || "").replace(/"/g, '""')}"`,
          `"${(s.genre || "").replace(/"/g, '""')}"`,
          `"${(s.city || "").replace(/"/g, '""')}"`,
          s.rate || "",
          s.payment_method || "Cash",
          s.payment_status || "pending",
          s.active ? "Active" : "Inactive",
          `"${(s.photo ? safeImageUrl(s.photo) : "").replace(/"/g, '""')}"`,
          `"${(s.video ? safeImageUrl(s.video) : "").replace(/"/g, '""')}"`,
        ];
        return row.join(",");
      }),
    ];

    const csvContent = csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `singers_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const loadSinger = async (id) => {
    setError(null);
    try {
      const encodedId = encodeURIComponent(id);
      const res = await api.get(`${encodedId}/`);
      const d = res.data.data || res.data || {};

      const formattedBirth = formatDateDDMMYYYY(d.birth_date) === "—" ? "" : formatDateDDMMYYYY(d.birth_date);

      setForm({
        ...emptyInitial,
        name: d.name || "",
        birth_date: formattedBirth,
        mobile: d.mobile || "",
        email: d.email || "",
        profession: d.profession || "",
        education: d.education || "",
        achievement: d.achievement || "",
        favourite_singer: d.favourite_singer || "",
        reference_by: d.reference_by || "",
        genre: d.genre || "",
        experience: d.experience ?? "",
        area: d.area || "",
        city: d.city || "",
        state: d.state || "",
        rate: d.rate ?? "3000",
        gender: d.gender || "",
        payment_method: d.payment_method || "Cash",
        active: typeof d.active === "boolean" ? d.active : true,
        photo: null,
        video: null,
      });

      setPhotoPreview(d.photo ? safeImageUrl(d.photo) : null);
      setPreview(d.video ? safeImageUrl(d.video) : null);
      setRemovePhoto(false);
      setRemoveVideo(false);
      setEditingId(id);
      setMode("form");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error("loadSinger error:", err);
      setError("Failed to load singer details.");
    }
  };

  const startAdd = () => {
    setForm(emptyInitial);
    if (preview && preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    if (photoPreview && photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
    setPreview(null);
    setPhotoPreview(null);
    setRemovePhoto(false);
    setRemoveVideo(false);
    setEditingId(null);
    setMode("form");
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === "checkbox") {
      setForm((f) => ({ ...f, [name]: checked }));
    } else {
      if (name === "rate") return;
      setForm((f) => ({ ...f, [name]: value }));
    }
  };

  const handlePhotoFile = (e) => {
    const file = e.target.files?.[0] || null;
    if (file) {
      if (!file.type.startsWith("image/")) {
        alert("Please select an image file (JPG, PNG, WEBP).");
        e.target.value = "";
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        alert("Profile photo exceeds 5MB limit.");
        e.target.value = "";
        return;
      }
    }

    setRemovePhoto(false);
    setForm((f) => ({ ...f, photo: file }));

    if (photoPreview && photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);

    if (file) {
      setPhotoPreview(URL.createObjectURL(file));
    } else {
      setPhotoPreview(editingId && form.photo === null ? safeImageUrl(singers.find(s => s.id === editingId)?.photo) : null);
    }
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0] || null;
    if (file && !file.type.startsWith("video/")) {
      alert("Please select a valid video file (MP4, MOV, WebM, etc.).");
      e.target.value = "";
      return;
    }

    setRemoveVideo(false);
    setForm((f) => ({ ...f, video: file }));

    if (preview && preview.startsWith("blob:")) URL.revokeObjectURL(preview);

    if (file) {
      setPreview(URL.createObjectURL(file));
    } else {
      setPreview(editingId && form.video === null ? safeImageUrl(singers.find(s => s.id === editingId)?.video) : null);
    }
  };

  const handleRemovePhoto = () => {
    if (photoPreview && photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(null);
    setForm((f) => ({ ...f, photo: null }));
    if (editingId) setRemovePhoto(true);
  };

  const handleRemoveVideo = () => {
    if (preview && preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview(null);
    setForm((f) => ({ ...f, video: null }));
    if (editingId) setRemoveVideo(true);
  };

  const triggerBlobDownload = (blob, filename) => {
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  };

  const handleDownloadMedia = async (url, filename, key, singerId = null, mediaType = null) => {
    if (!url) return;
    setDownloadingKey(key);
    try {
      if (url.startsWith("blob:") || url.startsWith("data:")) {
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
      }

      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        triggerBlobDownload(blob, filename);
        return;
      } catch (fetchErr) {
        if (singerId && mediaType) {
          try {
            const apiRes = await api.get(`${encodeURIComponent(singerId)}/download/${mediaType}/`, {
              responseType: "blob",
            });
            triggerBlobDownload(apiRes.data, filename);
            return;
          } catch (apiErr) {
            console.warn("API download fallback failed:", apiErr);
          }
        }
        const fallbackLink = document.createElement("a");
        fallbackLink.href = url;
        fallbackLink.download = filename;
        fallbackLink.target = "_blank";
        fallbackLink.rel = "noopener noreferrer";
        document.body.appendChild(fallbackLink);
        fallbackLink.click();
        document.body.removeChild(fallbackLink);
      }
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!accessToken) {
      setError("You must be logged in to create or update singers.");
      return;
    }
    if (!form.name.trim()) {
      setError("Singer name is required.");
      return;
    }

    if (form.birth_date && !/^\d{2}-\d{2}-\d{4}$/.test(form.birth_date)) {
      setError("Birth date must be in DD-MM-YYYY format.");
      return;
    }

    setSaving(true);

    try {
      let response;

      if (editingId) {
        const encodedId = encodeURIComponent(editingId);
        const hasFile = (form.video instanceof File) || (form.photo instanceof File) || removePhoto || removeVideo;

        if (hasFile) {
          const formData = new FormData();
          formData.append("name", form.name);
          formData.append("email", form.email || "");
          formData.append("city", form.city || "");
          formData.append("state", form.state || "");
          formData.append("area", form.area || "");
          formData.append("mobile", form.mobile || "");
          formData.append("profession", form.profession || "");
          formData.append("education", form.education || "");
          formData.append("achievement", form.achievement || "");
          formData.append("favourite_singer", form.favourite_singer || "");
          formData.append("reference_by", form.reference_by || "");
          formData.append("genre", form.genre || "");
          formData.append("experience", form.experience === "" || form.experience === null ? "" : String(form.experience));
          formData.append("gender", form.gender || "");
          formData.append("payment_method", form.payment_method || "Cash");
          formData.append("active", form.active);

          if (form.birth_date) {
            const [dd, mm, yyyy] = form.birth_date.split("-");
            formData.append("birth_date", `${yyyy}-${mm}-${dd}`);
          } else {
            formData.append("birth_date", "");
          }

          formData.append("rate", "3000");
          if (form.video instanceof File) {
            formData.append("video", form.video);
          } else if (removeVideo) {
            formData.append("remove_video", "true");
          }
          if (form.photo instanceof File) {
            formData.append("photo", form.photo);
          } else if (removePhoto) {
            formData.append("remove_photo", "true");
          }

          response = await api.patch(`${encodedId}/`, formData);
        } else {
          const payload = {
            name: form.name,
            email: form.email || "",
            city: form.city || "",
            state: form.state || "",
            area: form.area || "",
            mobile: form.mobile || "",
            profession: form.profession || "",
            education: form.education || "",
            achievement: form.achievement || "",
            favourite_singer: form.favourite_singer || "",
            reference_by: form.reference_by || "",
            genre: form.genre || "",
            experience: form.experience === "" || form.experience === null ? null : form.experience,
            gender: form.gender || "",
            payment_method: form.payment_method || "Cash",
            active: form.active,
            rate: "3000",
          };

          if (form.birth_date) {
            const [dd, mm, yyyy] = form.birth_date.split("-");
            payload.birth_date = `${yyyy}-${mm}-${dd}`;
          } else {
            payload.birth_date = null;
          }

          response = await api.patch(`${encodedId}/`, payload);
        }
        alert("Singer updated successfully.");
      } else {
        const formData = new FormData();

        formData.append("name", form.name);
        formData.append("email", form.email || "");
        formData.append("rate", "3000");
        formData.append("active", form.active);
        formData.append("payment_method", form.payment_method || "Cash");

        if (form.birth_date) {
          const [dd, mm, yyyy] = form.birth_date.split("-");
          formData.append("birth_date", `${yyyy}-${mm}-${dd}`);
        }

        [
          "city",
          "state",
          "area",
          "mobile",
          "profession",
          "education",
          "achievement",
          "favourite_singer",
          "reference_by",
          "genre",
          "experience",
          "gender"
        ].forEach((key) => {
          if (form[key]) {
            formData.append(key, form[key]);
          }
        });

        if (form.video instanceof File) {
          formData.append("video", form.video);
        }
        if (form.photo instanceof File) {
          formData.append("photo", form.photo);
        }

        response = await api.post("", formData);

        alert("Singer created successfully.");

        // ────────────────────────────────────────────────
        //  PAYMENT INTEGRATION - only for NEW singers
        // ────────────────────────────────────────────────
        const singerId = response?.data?.id || response?.data?.data?.id;

        if (!singerId) {
          alert("Singer created but ID not returned from server.");
          // still allow to continue to list, but no payment
        } else {
          alert("Singer created successfully. Redirecting to payment...");

          try {
            const payRes = await axios.post(
              PAYMENT_API,
              {
                registration_id: singerId,
                service: "singer_registration"
              },
              {
                headers: {
                  "Content-Type": "application/json"
                }
              }
            );

            const paymentUrl =
              payRes.data?.payment_links?.web ||
              payRes.data?.payment_url ||
              payRes.data?.link;

            if (!paymentUrl) {
              alert("Payment link not received from server.");
            } else {
              window.location.href = paymentUrl;
              return; // prevent going back to list
            }
          } catch (payErr) {
            console.error("Payment initiation failed:", payErr);
            alert(
              payErr.response?.data?.error ||
              "Failed to start payment process. Singer is created but payment pending."
            );
          }
        }
        // ────────────────────────────────────────────────
      }

      setSortOption("id_desc");
      setCurrentPage(1);
      await fetchSingers();

      setForm(emptyInitial);
      if (preview && preview.startsWith("blob:")) URL.revokeObjectURL(preview);
      if (photoPreview && photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
      setPreview(null);
      setPhotoPreview(null);
      setRemovePhoto(false);
      setRemoveVideo(false);
      setEditingId(null);
      setMode("list");
    } catch (err) {
      console.error("handleSubmit error:", err);
      const { status, data } = err?.response || {};
      if (status === 401) setError("Unauthorized — please login.");
      else if (status === 400) {
        const errMsg = data?.birth_date
          ? data.birth_date.join(" ")
          : data?.photo
          ? data.photo.join(" ")
          : data?.video
          ? data.video.join(" ")
          : data?.non_field_errors?.join(" ") || JSON.stringify(data);
        setError(`Validation error: ${errMsg || "Check all fields"}`);
      } else if (status === 415) {
        setError("415 Unsupported Media Type — FormData issue");
      } else {
        setError(err.message || "Save failed. Check console.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!id) {
      alert("Invalid singer id");
      return;
    }

    if (!confirm("Are you sure you want to delete this singer?")) return;

    try {
      await api.delete(`${encodeURIComponent(id)}/`);
      await fetchSingers();
    } catch (err) {
      console.error("handleDelete:", err.response || err);
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        setError("Unauthorized — please login.");
      } else if (err?.response?.status === 404) {
        alert("Singer not found.");
      } else {
        alert("Delete failed.");
      }
    }
  };

  if (!accessToken) {
    return (
      <div className="pf-wrap">
        <div className="pf-card">
          <h2>Singer Master — Authentication Required</h2>
          <p className="pf-subtitle">Please login to manage singers.</p>
          <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
            <button className="btn" onClick={() => (window.location.href = "/login")}>
              Go to Login
            </button>
            <button className="btn ghost" onClick={fetchSingers}>
              Refresh
            </button>
          </div>
          {error && <div className="pf-banner pf-error" style={{ marginTop: 16 }}>{error}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="pf-wrap">
      {/* HEADER */}
      <div className="pf-header">
        <div>
          <h2>Singer Master</h2>
          <p className="pf-subtitle">
            Manage registered singers, membership fees, and performance details
          </p>
        </div>
        <div className="pf-tabs">
          <button
            className={`pill-btn light ${mode === "form" ? "active" : ""}`}
            type="button"
            onClick={startAdd}
          >
            Add Singer
          </button>
          <button
            className={`pill-btn dark ${mode === "annual-fee" ? "active" : ""}`}
            type="button"
            onClick={() => setMode("annual-fee")}
          >
            Annual Fee
          </button>
          <button
            className={`pill-btn dark ${mode === "list" ? "active" : ""}`}
            type="button"
            onClick={() => {
              setMode("list");
              fetchSingers();
            }}
          >
            View Singers
          </button>
        </div>
      </div>

      {error && (
        <div className="pf-banner pf-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {mode === "annual-fee" && (
        <Suspense fallback={<div className="text-center py-10">Loading Annual Fee page...</div>}>
          <AnnualFeePage />
        </Suspense>
      )}

      {/* FORM MODE */}
      {mode === "form" && (
        <form className="pf-form" onSubmit={handleSubmit}>
          {/* Profile & Contact */}
          <section className="pf-card">
            <h3>Profile & Contact</h3>
            <div className="pf-grid">
              <label>
                Singer Name*
                <input
                  className="input"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Shreya Ghoshal"
                  required
                />
              </label>
              <label>
                Birth Date (DD-MM-YYYY)
                <input
                  className="input"
                  name="birth_date"
                  type="text"
                  placeholder="16-02-2002"
                  maxLength={10}
                  pattern="\d{2}-\d{2}-\d{4}"
                  title="Format: DD-MM-YYYY"
                  value={form.birth_date}
                  onChange={(e) => {
                    let v = e.target.value.replace(/\D/g, "").slice(0, 8);
                    if (v.length >= 2) v = v.slice(0, 2) + "-" + v.slice(2);
                    if (v.length >= 5) v = v.slice(0, 5) + "-" + v.slice(5);
                    setForm((f) => ({ ...f, birth_date: v }));
                  }}
                />
              </label>
              <label>
                Mobile Number
                <input
                  className="input"
                  name="mobile"
                  value={form.mobile}
                  onChange={handleChange}
                  placeholder="8830066865"
                />
              </label>
              <label>
                Email Address
                <input
                  className="input"
                  name="email"
                  type="email"
                  value={form.email || ""}
                  onChange={handleChange}
                  placeholder="e.g. singer@imcpune.in"
                />
              </label>
              <label>
                Gender
                <select className="input" name="gender" value={form.gender} onChange={handleChange}>
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>
                Profession
                <input
                  className="input"
                  name="profession"
                  value={form.profession}
                  onChange={handleChange}
                  placeholder="e.g. Service, Singer"
                />
              </label>
              <label>
                Education in Music
                <input
                  className="input"
                  name="education"
                  value={form.education}
                  onChange={handleChange}
                  placeholder="e.g. Nil, Sangeet Prabhakar"
                />
              </label>
            </div>
          </section>

          {/* Music Details */}
          <section className="pf-card">
            <h3>Music Details</h3>
            <div className="pf-grid">
              <label>
                Special Achievement
                <input
                  className="input"
                  name="achievement"
                  value={form.achievement}
                  onChange={handleChange}
                  placeholder="e.g. Nil, Winner of Sa Re Ga Ma Pa"
                />
              </label>
              <label>
                Favourite Singer
                <input
                  className="input"
                  name="favourite_singer"
                  value={form.favourite_singer}
                  onChange={handleChange}
                  placeholder="e.g. Mohammad Rafi, Lata Mangeshkar"
                />
              </label>
              <label>
                Genre
                <input
                  className="input"
                  name="genre"
                  value={form.genre}
                  onChange={handleChange}
                  placeholder="e.g. Bollywood, Ghazal, Classical"
                />
              </label>
              <label>
                Experience (years)
                <input
                  className="input"
                  name="experience"
                  type="number"
                  min="0"
                  value={form.experience}
                  onChange={handleChange}
                  placeholder="0"
                />
              </label>
              <label>
                Reference By
                <input
                  className="input"
                  name="reference_by"
                  value={form.reference_by}
                  onChange={handleChange}
                  placeholder="e.g. Ms. Rashmi Kankaria"
                />
              </label>
            </div>
          </section>

          {/* Address & Membership */}
          <section className="pf-card">
            <h3>Address & Membership</h3>
            <div className="pf-grid">
              <label>
                City
                <input className="input" name="city" value={form.city} onChange={handleChange} />
              </label>
              <label>
                State
                <input className="input" name="state" value={form.state} onChange={handleChange} />
              </label>
              <label>
                Area / Locality
                <input className="input" name="area" value={form.area} onChange={handleChange} />
              </label>
              <label>
                Annual Membership Fee (₹)
                <input
                  className="input"
                  name="rate"
                  type="text"
                  value="3000"
                  readOnly
                  disabled
                  style={{
                    backgroundColor: "#f3f4f6",
                    cursor: "not-allowed",
                    color: "#4b5563",
                  }}
                />
                <small style={{ color: "#6b7280", display: "block", marginTop: "4px" }}>
                  Fixed annual membership fee: ₹3000
                </small>
              </label>
              <label>
                Payment Method
                <div className="pf-methods">
                  {["Cash", "Card", "UPI"].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`tag ${form.payment_method === opt ? "active" : ""}`}
                      onClick={() => setForm((f) => ({ ...f, payment_method: opt }))}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </label>
              <label>
                Status
                <div style={{ marginTop: 8 }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <input
                      type="checkbox"
                      name="active"
                      checked={form.active}
                      onChange={handleChange}
                    />
                    <span style={{ fontWeight: 600, color: form.active ? "#15803d" : "#6b7280" }}>
                      {form.active ? "Active" : "Inactive"}
                    </span>
                  </label>
                </div>
              </label>
            </div>
          </section>

          {/* Profile Photo & Media */}
          <section className="pf-card">
            <h3>Profile Photo & Media</h3>
            <div className="pf-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "24px" }}>
              {/* Photo Upload */}
              <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
                <label style={{ fontWeight: 600, display: "block", marginBottom: 10, color: "#0f172a" }}>
                  📷 Singer Profile Photo (Poster & Avatar)
                </label>
                <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Singer preview"
                      onClick={() =>
                        setMediaModal({
                          type: "photo",
                          url: photoPreview,
                          title: `${form.name || "Singer"} — Profile Photo`,
                          filename: getMediaFilename(
                            { id: editingId || "new", name: form.name },
                            "photo",
                            form.photo instanceof File ? form.photo.name : photoPreview
                          ),
                          singerId: editingId,
                        })
                      }
                      title="Click to preview full photo"
                      style={{
                        width: 84,
                        height: 84,
                        borderRadius: "50%",
                        objectFit: "cover",
                        border: "3px solid #f59e0b",
                        boxShadow: "0 4px 10px rgba(0,0,0,0.1)",
                        flexShrink: 0,
                        cursor: "pointer",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 84,
                        height: 84,
                        borderRadius: "50%",
                        background: "#e2e8f0",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#64748b",
                        fontSize: "24px",
                        flexShrink: 0,
                        border: "2px dashed #94a3b8",
                      }}
                    >
                      👤
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoFile}
                      style={{ marginBottom: 6, fontSize: "0.85rem", maxWidth: "100%" }}
                    />
                    <div style={{ fontSize: "0.82rem", color: removePhoto ? "#dc2626" : "#64748b", marginBottom: photoPreview ? 10 : 0 }}>
                      {form.photo instanceof File
                        ? `Selected: ${form.photo.name}`
                        : removePhoto
                        ? "Photo marked for removal (click Update Singer to save)"
                        : editingId && photoPreview
                        ? "Existing photo loaded — upload new to replace"
                        : "Upload JPG, PNG or WEBP (Max 5MB)"}
                    </div>

                    {photoPreview && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="mini"
                          onClick={() =>
                            setMediaModal({
                              type: "photo",
                              url: photoPreview,
                              title: `${form.name || "Singer"} — Profile Photo`,
                              filename: getMediaFilename(
                                { id: editingId || "new", name: form.name },
                                "photo",
                                form.photo instanceof File ? form.photo.name : photoPreview
                              ),
                              singerId: editingId,
                            })
                          }
                          style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          <Eye size={13} /> View
                        </button>
                        <button
                          type="button"
                          className="mini"
                          disabled={downloadingKey === "form-photo"}
                          onClick={() =>
                            handleDownloadMedia(
                              photoPreview,
                              getMediaFilename(
                                { id: editingId || "new", name: form.name },
                                "photo",
                                form.photo instanceof File ? form.photo.name : photoPreview
                              ),
                              "form-photo",
                              form.photo instanceof File ? null : editingId,
                              "photo"
                            )
                          }
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            backgroundColor: "#eff6ff",
                            color: "#1d4ed8",
                            borderColor: "#bfdbfe",
                          }}
                        >
                          <Download size={13} />
                          {downloadingKey === "form-photo" ? "Downloading..." : "Download"}
                        </button>
                        <button
                          type="button"
                          className="mini danger"
                          onClick={handleRemovePhoto}
                          style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Video Upload */}
              <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "12px", border: "1px solid #e2e8f0" }}>
                <label style={{ fontWeight: 600, display: "block", marginBottom: 10, color: "#0f172a" }}>
                  🎥 Performance / Audition Video
                </label>
                <div style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleFile}
                      style={{ marginBottom: 6, fontSize: "0.85rem", maxWidth: "100%" }}
                    />
                    <div style={{ fontSize: "0.82rem", color: removeVideo ? "#dc2626" : "#64748b", marginBottom: preview ? 10 : 0 }}>
                      {form.video instanceof File
                        ? `Selected: ${form.video.name}`
                        : removeVideo
                        ? "Video marked for removal (click Update Singer to save)"
                        : editingId && preview
                        ? "Existing video loaded — upload new to replace"
                        : "No video selected (MP4, MOV, WebM)"}
                    </div>

                    {preview && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                        <button
                          type="button"
                          className="mini"
                          onClick={() =>
                            setMediaModal({
                              type: "video",
                              url: preview,
                              title: `${form.name || "Singer"} — Performance Video`,
                              filename: getMediaFilename(
                                { id: editingId || "new", name: form.name },
                                "video",
                                form.video instanceof File ? form.video.name : preview
                              ),
                              singerId: editingId,
                            })
                          }
                          style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          <Eye size={13} /> View
                        </button>
                        <button
                          type="button"
                          className="mini"
                          disabled={downloadingKey === "form-video"}
                          onClick={() =>
                            handleDownloadMedia(
                              preview,
                              getMediaFilename(
                                { id: editingId || "new", name: form.name },
                                "video",
                                form.video instanceof File ? form.video.name : preview
                              ),
                              "form-video",
                              form.video instanceof File ? null : editingId,
                              "video"
                            )
                          }
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            backgroundColor: "#eff6ff",
                            color: "#1d4ed8",
                            borderColor: "#bfdbfe",
                          }}
                        >
                          <Download size={13} />
                          {downloadingKey === "form-video" ? "Downloading..." : "Download"}
                        </button>
                        <button
                          type="button"
                          className="mini danger"
                          onClick={handleRemoveVideo}
                          style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      </div>
                    )}
                  </div>
                  {preview && (
                    <video
                      src={preview}
                      controls
                      style={{
                        width: 180,
                        height: 110,
                        objectFit: "cover",
                        borderRadius: 8,
                        border: "1px solid #e5e7eb",
                        background: "#000",
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Actions */}
          <div className="pf-actions">
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setForm(emptyInitial);
                if (preview && preview.startsWith("blob:")) {
                  URL.revokeObjectURL(preview);
                }
                if (photoPreview && photoPreview.startsWith("blob:")) {
                  URL.revokeObjectURL(photoPreview);
                }
                setPreview(null);
                setPhotoPreview(null);
                setRemovePhoto(false);
                setRemoveVideo(false);
                setEditingId(null);
                setMode("list");
              }}
              disabled={saving}
            >
              Cancel
            </button>
            <button className="btn primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update Singer" : "Create Singer"}
            </button>
          </div>
        </form>
      )}

      {/* LIST MODE */}
      {mode === "list" && (
        <div className="pf-table-card">
          <div className="pf-table-top">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px",
                width: "100%",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <input
                  className="pf-search"
                  placeholder="Search by name, mobile, city, id, payment status..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchSingers()}
                  style={{ minWidth: "220px" }}
                />

                <button className="btn danger" onClick={fetchSingers}>
                  Search
                </button>

                <select
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                  className="sort-select"
                >
                  <option value="id_desc">Newest first</option>
                  <option value="id_asc">Oldest first</option>
                  <option value="name">Name A→Z</option>
                </select>
              </div>

              <button
                onClick={exportToCSV}
                className="btn ghost"
                title="Export to CSV"
                disabled={loadingList || singers.length === 0}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  padding: "8px 16px",
                }}
              >
                <Download size={18} />
                Export
              </button>
            </div>

            <div className="pf-table-meta" style={{ marginTop: "12px" }}>
              {loadingList
                ? "Loading singers..."
                : `${totalCount} singer${totalCount !== 1 ? "s" : ""} • Page ${currentPage} of ${totalPages}`}
            </div>
          </div>

          <div className="pf-table-wrap">
            <table className="pf-table responsive-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Profile Photo</th>
                  <th>Video</th>
                  <th>Birth Date</th>
                  <th>Mobile</th>
                  <th>Profession</th>
                  <th>Education</th>
                  <th>Achievement</th>
                  <th>Fav. Singer</th>
                  <th>Reference</th>
                  <th>Genre</th>
                  <th>City</th>
                  <th>Fee (₹)</th>
                  <th>Payment</th>
                  <th>Payment Status</th> {/* NEW COLUMN */}
                  <th>Status</th>
                  <th className="c">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingList ? (
                  <tr>
                    <td colSpan={18} className="text-center py-8">
                      Loading singers...
                    </td>
                  </tr>
                ) : singers.length === 0 ? (
                  <tr>
                    <td colSpan={18} className="text-center py-10 text-gray-500">
                      No singers found. Use "+ Add Singer" to register one.
                    </td>
                  </tr>
                ) : (
                  singers.map((s) => {
                    const photoUrl = safeImageUrl(s.photo);
                    const videoUrl = safeImageUrl(s.video);
                    const photoDownloadKey = `photo-${s.id}`;
                    const videoDownloadKey = `video-${s.id}`;

                    return (
                      <tr key={s.id}>
                        <td className="font-mono text-orange-700">{s.id || "—"}</td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            {photoUrl ? (
                              <img
                                src={photoUrl}
                                alt={s.name}
                                onClick={() =>
                                  setMediaModal({
                                    type: "photo",
                                    url: photoUrl,
                                    title: `${s.name || "Singer"} — Profile Photo`,
                                    filename: getMediaFilename(s, "photo", s.photo),
                                    singerId: s.id,
                                  })
                                }
                                title="Click to view profile photo"
                                style={{
                                  width: "38px",
                                  height: "38px",
                                  borderRadius: "50%",
                                  objectFit: "cover",
                                  flexShrink: 0,
                                  border: "2px solid #f59e0b",
                                  cursor: "pointer",
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: "38px",
                                  height: "38px",
                                  borderRadius: "50%",
                                  background: "#f1f5f9",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  color: "#64748b",
                                  flexShrink: 0,
                                  fontSize: "14px",
                                  fontWeight: "bold",
                                  border: "1px solid #e2e8f0",
                                }}
                              >
                                {(s.name || "S").charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-medium">{s.name || "—"}</div>
                              {s.email && <div className="text-xs text-gray-500">{s.email}</div>}
                              {s.area && <div className="text-xs text-gray-400">{s.area}</div>}
                            </div>
                          </div>
                        </td>
                        <td>
                          {photoUrl ? (
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
                              <img
                                src={photoUrl}
                                alt={`${s.name || "Singer"} profile`}
                                onClick={() =>
                                  setMediaModal({
                                    type: "photo",
                                    url: photoUrl,
                                    title: `${s.name || "Singer"} — Profile Photo`,
                                    filename: getMediaFilename(s, "photo", s.photo),
                                    singerId: s.id,
                                  })
                                }
                                title="Click to view full photo"
                                style={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 8,
                                  objectFit: "cover",
                                  border: "2px solid #f59e0b",
                                  cursor: "pointer",
                                }}
                              />
                              <div style={{ display: "flex", gap: 4 }}>
                                <button
                                  type="button"
                                  className="mini"
                                  onClick={() =>
                                    setMediaModal({
                                      type: "photo",
                                      url: photoUrl,
                                      title: `${s.name || "Singer"} — Profile Photo`,
                                      filename: getMediaFilename(s, "photo", s.photo),
                                      singerId: s.id,
                                    })
                                  }
                                  title="View Profile Photo"
                                  style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "3px 7px", fontSize: "11px" }}
                                >
                                  <Eye size={12} /> View
                                </button>
                                <button
                                  type="button"
                                  className="mini"
                                  disabled={downloadingKey === photoDownloadKey}
                                  onClick={() =>
                                    handleDownloadMedia(
                                      photoUrl,
                                      getMediaFilename(s, "photo", s.photo),
                                      photoDownloadKey,
                                      s.id,
                                      "photo"
                                    )
                                  }
                                  title="Download Profile Photo"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 3,
                                    padding: "3px 7px",
                                    fontSize: "11px",
                                    backgroundColor: "#eff6ff",
                                    color: "#1d4ed8",
                                    borderColor: "#bfdbfe",
                                  }}
                                >
                                  <Download size={12} />
                                  {downloadingKey === photoDownloadKey ? "..." : "Download"}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <span style={{ color: "#9ca3af", fontSize: "12px" }}>—</span>
                          )}
                        </td>
                        <td>
                          {videoUrl ? (
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
                              <video
                                src={videoUrl}
                                controls
                                muted
                                preload="metadata"
                                style={{
                                  width: 120,
                                  height: 72,
                                  objectFit: "cover",
                                  borderRadius: 6,
                                  background: "#000",
                                }}
                              />
                              <div style={{ display: "flex", gap: 4 }}>
                                <button
                                  type="button"
                                  className="mini"
                                  onClick={() =>
                                    setMediaModal({
                                      type: "video",
                                      url: videoUrl,
                                      title: `${s.name || "Singer"} — Performance Video`,
                                      filename: getMediaFilename(s, "video", s.video),
                                      singerId: s.id,
                                    })
                                  }
                                  title="View Large Video"
                                  style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "3px 7px", fontSize: "11px" }}
                                >
                                  <Eye size={12} /> View
                                </button>
                                <button
                                  type="button"
                                  className="mini"
                                  disabled={downloadingKey === videoDownloadKey}
                                  onClick={() =>
                                    handleDownloadMedia(
                                      videoUrl,
                                      getMediaFilename(s, "video", s.video),
                                      videoDownloadKey,
                                      s.id,
                                      "video"
                                    )
                                  }
                                  title="Download Video"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 3,
                                    padding: "3px 7px",
                                    fontSize: "11px",
                                    backgroundColor: "#eff6ff",
                                    color: "#1d4ed8",
                                    borderColor: "#bfdbfe",
                                  }}
                                >
                                  <Download size={12} />
                                  {downloadingKey === videoDownloadKey ? "..." : "Download"}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <span style={{ color: "#9ca3af" }}>—</span>
                          )}
                        </td>
                        <td>{formatDateDDMMYYYY(s.birth_date)}</td>
                        <td>{s.mobile || "—"}</td>
                        <td>{s.profession || "—"}</td>
                        <td>{s.education || "—"}</td>
                        <td>{s.achievement || "—"}</td>
                        <td>{s.favourite_singer || "—"}</td>
                        <td>{s.reference_by || "—"}</td>
                        <td>{s.genre || "—"}</td>
                        <td>{s.city || "—"}</td>
                        <td>₹ {fmtCurrency(s.rate || "3000")}</td>

                        <td>
                          <span className={`chip ${getPaymentChipClass(s.payment_method)}`}>
                            {s.payment_method || "Cash"}
                          </span>
                        </td>

                        {/* PAYMENT STATUS COLUMN */}
                        <td>
                          <span style={getPaymentStatusChipStyles(s.payment_status)}>
                            {s.payment_status === "paid" ? "Paid" : "Pending"}
                          </span>
                        </td>

                        <td>
                          <span className={`chip ${s.active ? "chip-success" : "chip-muted"}`}>
                            {s.active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="text-center">
                          <button className="mini" onClick={() => loadSinger(s.id)}>
                            Edit
                          </button>
                          <button className="mini danger" onClick={() => handleDelete(s.id)}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!loadingList && totalCount > 0 && (
            <div className="pagination" style={{ marginTop: "24px", display: "flex", justifyContent: "center", alignItems: "center", gap: "16px" }}>
              <button
                className="btn ghost"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1 || loadingList}
              >
                ← Previous
              </button>

              <span style={{ fontWeight: 600 }}>
                Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
                <small style={{ marginLeft: 12, color: "#6b7280" }}>
                  ({totalCount} total singers)
                </small>
              </span>

              <button
                className="btn ghost"
                onClick={() => setCurrentPage((p) => p + 1)}
                disabled={currentPage >= totalPages || loadingList}
              >
                Next →
              </button>
            </div>
          )}
        </div>
      )}

      {/* MEDIA PREVIEW & DOWNLOAD MODAL */}
      {mediaModal && (
        <div
          onClick={() => setMediaModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.78)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: 16,
              maxWidth: 720,
              width: "100%",
              overflow: "hidden",
              boxShadow: "0 25px 60px rgba(0, 0, 0, 0.35)",
            }}
          >
            <div
              style={{
                padding: "14px 18px",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <strong style={{ fontSize: 15, color: "#0f172a" }}>{mediaModal.title}</strong>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={downloadingKey === "modal-media"}
                  onClick={() =>
                    handleDownloadMedia(
                      mediaModal.url,
                      mediaModal.filename,
                      "modal-media",
                      mediaModal.singerId,
                      mediaModal.type
                    )
                  }
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "7px 14px",
                    fontSize: 13,
                  }}
                >
                  <Download size={15} />
                  {downloadingKey === "modal-media" ? "Downloading..." : "Download"}
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setMediaModal(null)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "7px 12px",
                    fontSize: 13,
                  }}
                >
                  <X size={15} /> Close
                </button>
              </div>
            </div>
            <div
              style={{
                padding: 20,
                background: "#0f172a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {mediaModal.type === "photo" ? (
                <img
                  src={mediaModal.url}
                  alt={mediaModal.title}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "70vh",
                    borderRadius: 10,
                    objectFit: "contain",
                  }}
                />
              ) : (
                <video
                  src={mediaModal.url}
                  controls
                  autoPlay
                  style={{
                    width: "100%",
                    maxHeight: "70vh",
                    borderRadius: 10,
                    background: "#000",
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}