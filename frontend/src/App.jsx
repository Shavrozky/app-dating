import { useEffect, useRef, useState } from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
} from "framer-motion";
import {
  Heart,
  X,
  MapPin,
  MessageCircle,
  Send,
  Flame,
  LogOut,
  Compass,
  Camera,
  UserPen,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  RotateCcw,
} from "lucide-react";

const API_BASE = "http://localhost:8081/api";
const WS_BASE = "ws://localhost:8081/ws";
const FALLBACK_AVATAR =
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=600";

function SwipeCard({ profile, isTop, onSwipe, triggerDirection }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], [-18, 0, 18]);
  const likeOpacity = useTransform(x, [40, 140], [0, 1]);
  const nopeOpacity = useTransform(x, [-140, -40], [1, 0]);
  const cardScale = isTop ? 1 : 0.94;
  const cardY = isTop ? 0 : 18;

  const handleDragEnd = (_, info) => {
    const threshold = 110;
    if (info.offset.x > threshold) {
      onSwipe("like");
    } else if (info.offset.x < -threshold) {
      onSwipe("pass");
    }
  };

  return (
    <motion.div
      style={{
        x: isTop ? x : 0,
        rotate: isTop ? rotate : 0,
        zIndex: isTop ? 20 : 10,
      }}
      initial={{ scale: 0.9, opacity: 0, y: 25 }}
      animate={{
        scale: cardScale,
        opacity: 1,
        y: cardY,
        x:
          isTop && triggerDirection === "like"
            ? 500
            : isTop && triggerDirection === "pass"
            ? -500
            : 0,
        rotate:
          isTop && triggerDirection === "like"
            ? 22
            : isTop && triggerDirection === "pass"
            ? -22
            : 0,
      }}
      exit={{
        x: triggerDirection === "like" ? 500 : -500,
        rotate: triggerDirection === "like" ? 22 : -22,
        opacity: 0,
        transition: { duration: 0.28, ease: "easeOut" },
      }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={isTop ? handleDragEnd : undefined}
      whileTap={isTop ? { cursor: "grabbing" } : undefined}
      className={`absolute inset-0 rounded-3xl overflow-hidden border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.75)] bg-zinc-900 select-none ${
        isTop ? "cursor-grab" : "pointer-events-none brightness-75"
      }`}
    >
      <img
        alt={profile.name}
        draggable={false}
        className="w-full h-full object-cover pointer-events-none"
        src={profile.photos?.[0] || FALLBACK_AVATAR}
      />

      {isTop && (
        <motion.div
          style={{ opacity: likeOpacity }}
          className="absolute top-8 left-7 border-4 border-emerald-400 text-emerald-400 font-black text-3xl tracking-widest px-4 py-1 rounded-xl -rotate-12 bg-black/30 backdrop-blur-xs pointer-events-none"
        >
          LIKE
        </motion.div>
      )}

      {isTop && (
        <motion.div
          style={{ opacity: nopeOpacity }}
          className="absolute top-8 right-7 border-4 border-rose-500 text-rose-500 font-black text-3xl tracking-widest px-4 py-1 rounded-xl rotate-12 bg-black/30 backdrop-blur-xs pointer-events-none"
        >
          NOPE
        </motion.div>
      )}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent p-6 pt-24 flex flex-col gap-2.5 pointer-events-none">
        <div className="flex items-end justify-between gap-2">
          <h2 className="text-3xl font-extrabold text-white tracking-tight">
            {profile.name}{" "}
            <span className="font-normal text-zinc-300">{profile.age}</span>
          </h2>
          <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/10 text-xs font-medium text-white flex items-center gap-1 shrink-0">
            <MapPin size={13} className="text-pink-400" />
            {profile.location}
          </span>
        </div>
        <p className="text-sm text-zinc-300 leading-relaxed line-clamp-2">
          {profile.bio}
        </p>
      </div>
    </motion.div>
  );
}

export default function App() {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem("sparkgo_token") || "";
    } catch {
      return "";
    }
  });

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem("sparkgo_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // State Form Login / Register
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState("24");
  const [location, setLocation] = useState("Jakarta");
  const [bio, setBio] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [authError, setAuthError] = useState("");

  // State Aplikasi Utama
  const [profiles, setProfiles] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [swipeDir, setSwipeDir] = useState(null);
  const [matches, setMatches] = useState([]);
  const [matchedUser, setMatchedUser] = useState(null);

  // State Filter Query PostgreSQL
  const [showFilter, setShowFilter] = useState(false);
  const [filterCity, setFilterCity] = useState("");
  const [maxAge, setMaxAge] = useState(40);

  // State Modal Edit Profil & Upload Foto
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editAge, setEditAge] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editPhotoPreview, setEditPhotoPreview] = useState("");
  const [selectedPhotoFile, setSelectedPhotoFile] = useState(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");

  // State Chat, WebSocket & Typing Indicator
  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [messagesByUser, setMessagesByUser] = useState({});
  const [unreadByUser, setUnreadByUser] = useState({});
  const [typingByUser, setTypingByUser] = useState({});
  const [messageInput, setMessageInput] = useState("");
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const chatEndRef = useRef(null);
  const selectedChatUserRef = useRef(null);

  useEffect(() => {
    selectedChatUserRef.current = selectedChatUser;
    if (selectedChatUser) {
      setUnreadByUser((prev) => ({ ...prev, [selectedChatUser.id]: 0 }));
    }
  }, [selectedChatUser]);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const currentProfile = profiles[currentIndex];
  const nextProfile = profiles[currentIndex + 1];

  const handleLogout = () => {
    try {
      localStorage.removeItem("sparkgo_token");
      localStorage.removeItem("sparkgo_user");
    } catch {
      // Abaikan error storage
    }
    setToken("");
    setCurrentUser(null);
    setProfiles([]);
    setMatches([]);
    setSelectedChatUser(null);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");

    const endpoint = authMode === "login" ? "/login" : "/register";
    const payload =
      authMode === "login"
        ? { email, password }
        : {
            email,
            password,
            name,
            age: Number(age) || 22,
            location: location || "Indonesia",
            bio: bio || "Halo! Salam kenal di SparkGo.",
            photo_url: photoUrl,
          };

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const msg = await res.text();
        setAuthError(msg || "Autentikasi gagal");
        return;
      }

      const data = await res.json();
      try {
        localStorage.setItem("sparkgo_token", data.token);
        localStorage.setItem("sparkgo_user", JSON.stringify(data.user));
      } catch {
        // Abaikan error storage
      }
      setToken(data.token);
      setCurrentUser(data.user);
      setCurrentIndex(0);
    } catch {
      setAuthError("Tidak dapat terhubung ke server backend (port 8081)");
    }
  };

  // Fetch profil langsung dengan parameter query SQL (city & max_age)
  const fetchProfiles = async (cityParam = filterCity, ageParam = maxAge) => {
    if (!token) return;
    try {
      const params = new URLSearchParams();
      if (cityParam.trim()) params.set("city", cityParam.trim());
      if (ageParam) params.set("max_age", String(ageParam));

      const res = await fetch(`${API_BASE}/profiles?${params.toString()}`, {
        headers: authHeaders,
      });
      if (res.status === 401) return handleLogout();
      const data = await res.json();
      setProfiles(data || []);
      setCurrentIndex(0);
    } catch (err) {
      console.error("Gagal mengambil profil:", err);
    }
  };

  const fetchMatches = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/matches`, { headers: authHeaders });
      if (res.status === 401) return handleLogout();
      const data = await res.json();
      setMatches(data || []);
    } catch (err) {
      console.error("Gagal mengambil matches:", err);
    }
  };

  // Debounce pemanggilan query PostgreSQL setiap kali filterCity atau maxAge berubah
  useEffect(() => {
    if (!token || !currentUser) return;
    const timer = setTimeout(() => {
      fetchProfiles(filterCity, maxAge);
    }, 300);
    return () => clearTimeout(timer);
  }, [token, filterCity, maxAge]);

  useEffect(() => {
    if (!token || !currentUser) return;

    fetchMatches();

    const ws = new WebSocket(`${WS_BASE}?token=${token}`);
    wsRef.current = ws;

    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);

    ws.onmessage = (event) => {
      try {
        const incoming = JSON.parse(event.data);
        const partnerId = incoming.sender_id;

        if (incoming.type === "typing") {
          setTypingByUser((prev) => ({
            ...prev,
            [partnerId]: Boolean(incoming.is_typing),
          }));
          return;
        }

        // Saat pesan masuk, matikan status mengetik dan tambahkan ke daftar pesan
        setTypingByUser((prev) => ({ ...prev, [partnerId]: false }));
        if (selectedChatUserRef.current?.id !== partnerId) {
          setUnreadByUser((prev) => ({
            ...prev,
            [partnerId]: (prev[partnerId] || 0) + 1,
          }));
        }
        setMessagesByUser((prev) => ({
          ...prev,
          [partnerId]: [
            ...(prev[partnerId] || []),
            {
              id: Date.now() + Math.random(),
              sender: "them",
              text: incoming.text,
              time: incoming.time,
            },
          ],
        }));
      } catch (err) {
        console.error("Gagal parsing pesan WS:", err);
      }
    };

    return () => ws.close();
  }, [token]);

  useEffect(() => {
    if (!selectedChatUser || !token || !currentUser) return;

    fetch(`${API_BASE}/messages?partner_id=${selectedChatUser.id}`, {
      headers: authHeaders,
    })
      .then((res) => res.json())
      .then((data) => {
        const formatted = (data || []).map((m, idx) => ({
          id: `db-${idx}-${m.time}`,
          sender: m.sender_id === currentUser.id ? "me" : "them",
          text: m.text,
          time: m.time,
        }));
        setMessagesByUser((prev) => ({
          ...prev,
          [selectedChatUser.id]: formatted,
        }));
      })
      .catch((err) => console.error("Gagal memuat riwayat chat:", err));
  }, [selectedChatUser]);

  const currentMessages = selectedChatUser
    ? messagesByUser[selectedChatUser.id] || []
    : [];
  const isPartnerTyping = selectedChatUser
    ? Boolean(typingByUser[selectedChatUser.id])
    : false;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentMessages.length, isPartnerTyping]);

  // Kirim sinyal typing ke WebSocket saat input diketik
  const handleMessageInputChange = (val) => {
    setMessageInput(val);
    if (!selectedChatUser || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }

    const receiverId = selectedChatUser.id;
    wsRef.current.send(
      JSON.stringify({
        type: "typing",
        receiver_id: receiverId,
        is_typing: val.trim().length > 0,
      })
    );

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "typing",
            receiver_id: receiverId,
            is_typing: false,
          })
        );
      }
    }, 1500);
  };

  const handleSwipe = async (action) => {
    if (!currentProfile || swipeDir) return;
    setSwipeDir(action);

    const target = currentProfile;

    setTimeout(async () => {
      setCurrentIndex((prev) => prev + 1);
      setSwipeDir(null);

      try {
        const res = await fetch(`${API_BASE}/swipe`, {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            target_user_id: target.id,
            action,
          }),
        });

        const data = await res.json();
        if (data.matched && data.matched_user) {
          setMatchedUser(data.matched_user);
          fetchMatches();
        }
      } catch (err) {
        console.error("Gagal mengirim swipe:", err);
      }
    }, 220);
  };

  useEffect(() => {
    if (!token || selectedChatUser || isEditProfileOpen || matchedUser) return;

    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft") handleSwipe("pass");
      if (e.key === "ArrowRight") handleSwipe("like");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const openEditProfileModal = () => {
    if (!currentUser) return;
    setEditName(currentUser.name || "");
    setEditAge(String(currentUser.age || 22));
    setEditLocation(currentUser.location || "");
    setEditBio(currentUser.bio || "");
    setEditPhotoPreview(currentUser.photos?.[0] || FALLBACK_AVATAR);
    setSelectedPhotoFile(null);
    setProfileError("");
    setIsEditProfileOpen(true);
  };

  const handlePhotoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedPhotoFile(file);
    setEditPhotoPreview(URL.createObjectURL(file));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError("");
    setIsSavingProfile(true);

    try {
      let uploadedPhotoUrl = "";

      if (selectedPhotoFile) {
        const formData = new FormData();
        formData.append("photo", selectedPhotoFile);

        const uploadRes = await fetch(`${API_BASE}/profile/photo`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });

        if (!uploadRes.ok) {
          const errText = await uploadRes.text();
          throw new Error(errText || "Gagal mengunggah foto");
        }

        const uploadData = await uploadRes.json();
        uploadedPhotoUrl = uploadData.photo_url;
      }

      const updateRes = await fetch(`${API_BASE}/profile`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          name: editName.trim(),
          age: Number(editAge) || 22,
          location: editLocation.trim(),
          bio: editBio.trim(),
          photo_url: uploadedPhotoUrl,
        }),
      });

      if (!updateRes.ok) {
        const errText = await updateRes.text();
        throw new Error(errText || "Gagal menyimpan profil");
      }

      const updatedUser = await updateRes.json();
      setCurrentUser(updatedUser);
      try {
        localStorage.setItem("sparkgo_user", JSON.stringify(updatedUser));
      } catch {
        // Abaikan error storage
      }
      setIsEditProfileOpen(false);
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  // HALAMAN LOGIN / REGISTER
  if (!token || !currentUser) {
    return (
      <div className="min-h-screen w-screen bg-zinc-950 text-white flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-pink-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-rose-600/15 rounded-full blur-3xl pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-md bg-zinc-900/90 backdrop-blur-xl border border-white/10 rounded-3xl p-7 shadow-2xl flex flex-col gap-5 z-10"
        >
          <div className="flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-pink-600 to-rose-500 flex items-center justify-center shadow-lg shadow-pink-600/30 mb-3">
              <Flame className="text-white" fill="currentColor" size={26} />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">SparkGo</h1>
            <p className="text-zinc-400 text-sm mt-1">
              Temukan koneksi baru secara real-time
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 bg-zinc-950/90 border border-zinc-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
              }}
              className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                authMode === "login"
                  ? "bg-gradient-to-r from-pink-600 to-rose-600 text-white shadow-md"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Masuk (Login)
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("register");
                setAuthError("");
              }}
              className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                authMode === "register"
                  ? "bg-gradient-to-r from-pink-600 to-rose-600 text-white shadow-md"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Daftar Akun
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="flex flex-col gap-3.5">
            {authMode === "register" && (
              <>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Nama Panggilan *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="Contoh: Rizky"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Umur *</label>
                    <input
                      required
                      type="number"
                      min="18"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Kota *</label>
                    <input
                      required
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Bio Singkat
                  </label>
                  <input
                    type="text"
                    placeholder="Ceritakan sedikit tentang hobimu..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    URL Foto Profil (Opsional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Email *</label>
              <input
                required
                type="email"
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Password *</label>
              <input
                required
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800/80 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-400 bg-red-950/60 border border-red-900 rounded-xl p-3">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 mt-1 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 font-semibold text-sm shadow-lg shadow-pink-600/25 transition-all cursor-pointer"
            >
              {authMode === "login" ? "Masuk Sekarang" : "Buat Akun"}
            </button>
          </form>

          {authMode === "login" && (
            <p className="text-xs text-zinc-500 text-center">
              Akun demo: <span className="text-zinc-300">alya@sparkgo.id</span> /{" "}
              <span className="text-zinc-300">password123</span>
            </p>
          )}
        </motion.div>
      </div>
    );
  }

  // TAMPILAN UTAMA FULL DESKTOP SPLIT-SCREEN
  const userAvatar = currentUser.photos?.[0] || FALLBACK_AVATAR;

  const openChatWith = (user) => {
    setMatchedUser(null);
    setSelectedChatUser(user);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    const text = messageInput.trim();
    if (!text || !selectedChatUser) return;

    const userId = selectedChatUser.id;
    const nowTime = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    setMessagesByUser((prev) => ({
      ...prev,
      [userId]: [
        ...(prev[userId] || []),
        { id: Date.now(), sender: "me", text, time: nowTime },
      ],
    }));

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "chat",
          receiver_id: userId,
          text,
        })
      );
    }

    setMessageInput("");
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-zinc-950 text-white flex relative">
      <div className="absolute top-1/4 right-1/4 w-[420px] h-[420px] bg-pink-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* SIDEBAR KIRI */}
      <aside className="w-80 lg:w-96 h-full bg-zinc-900/90 backdrop-blur-xl border-r border-white/10 flex flex-col shrink-0 z-10">
        <div className="p-4 bg-gradient-to-r from-pink-600/20 via-rose-600/10 to-transparent border-b border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={openEditProfileModal}
            title="Edit Profil & Foto"
            className="flex items-center gap-3 min-w-0 text-left hover:bg-white/5 p-1.5 -ml-1.5 rounded-xl transition-colors cursor-pointer flex-1 group"
          >
            <div className="relative shrink-0">
              <img
                src={userAvatar}
                alt={currentUser.name}
                className="w-11 h-11 rounded-full object-cover border-2 border-pink-500 group-hover:scale-105 transition-transform"
              />
              <span
                className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-zinc-900 ${
                  wsConnected ? "bg-emerald-500" : "bg-red-500"
                }`}
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-sm truncate flex items-center gap-1.5">
                {currentUser.name}
                <UserPen size={13} className="text-zinc-400 group-hover:text-pink-400 transition-colors shrink-0" />
              </span>
              <span className="text-xs text-zinc-400 truncate">
                {currentUser.location} • {currentUser.age} thn
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Keluar (Logout)"
            className="p-2.5 rounded-xl bg-zinc-800/80 hover:bg-red-500/20 hover:text-red-400 text-zinc-300 transition-colors cursor-pointer"
          >
            <LogOut size={16} />
          </button>
        </div>

        <div className="p-3 border-b border-white/10">
          <button
            type="button"
            onClick={() => setSelectedChatUser(null)}
            className={`w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
              selectedChatUser === null
                ? "bg-gradient-to-r from-pink-600 to-rose-600 text-white shadow-lg shadow-pink-600/20"
                : "bg-zinc-800/70 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <Compass size={18} />
            <span>Discover Pasangan</span>
          </button>
        </div>

        <div className="flex-1 flex flex-col overflow-hidden p-3">
          <div className="flex items-center justify-between px-2 mb-3">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
              Matches &amp; Pesan
            </span>
            {matches.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-400 text-xs font-bold">
                {matches.length}
              </span>
            )}
          </div>

          {matches.length === 0 ? (
            <div className="m-auto text-center text-zinc-500 text-sm px-4">
              <MessageCircle className="mx-auto mb-2 opacity-40" size={28} />
              <p>Belum ada match.</p>
              <p className="text-xs mt-1">
                Geser kartu ke kanan untuk mulai terhubung.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-1.5 overflow-y-auto pr-1">
              {matches.map((user) => {
                const userMsgs = messagesByUser[user.id] || [];
                const lastMsg = userMsgs[userMsgs.length - 1];
                const isSelected = selectedChatUser?.id === user.id;
                const isTyping = Boolean(typingByUser[user.id]);
                const matchPhoto = user.photos?.[0] || FALLBACK_AVATAR;

                return (
                  <motion.button
                    layout
                    key={user.id}
                    type="button"
                    onClick={() => setSelectedChatUser(user)}
                    className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-colors text-left cursor-pointer ${
                      isSelected
                        ? "bg-pink-600/20 border border-pink-500/40"
                        : "hover:bg-white/5 border border-transparent"
                    }`}
                  >
                    <img
                      src={matchPhoto}
                      alt={user.name}
                      className={`w-12 h-12 rounded-full object-cover shrink-0 ${
                        isSelected ? "ring-2 ring-pink-500" : ""
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-white truncate">
                          {user.name}, {user.age}
                        </span>
                        {unreadByUser[user.id] > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-pink-600 text-white text-[10px] font-bold">
                            {unreadByUser[user.id]}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-500">
                            {user.location}
                          </span>
                        )}
                      </div>
                      {isTyping ? (
                        <p className="text-xs text-pink-400 font-medium truncate mt-0.5 animate-pulse">
                          sedang mengetik...
                        </p>
                      ) : (
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {lastMsg
                            ? `${lastMsg.sender === "me" ? "Kamu: " : ""}${lastMsg.text}`
                            : "Sapa sekarang..."}
                        </p>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* PANEL KANAN UTAMA */}
      <main className="flex-1 h-full flex flex-col relative z-10">
        <header className="h-16 border-b border-white/10 px-6 flex items-center justify-between shrink-0 bg-zinc-950/60 backdrop-blur-md">
          <div className="flex items-center gap-2.5 font-extrabold text-lg tracking-tight">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-600 to-rose-500 flex items-center justify-center">
              <Flame className="text-white" fill="currentColor" size={18} />
            </div>
            <span>SparkGo</span>
          </div>

          <div className="flex items-center gap-2.5">
            {!selectedChatUser && (
              <button
                type="button"
                onClick={() => setShowFilter((prev) => !prev)}
                className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showFilter || filterCity || maxAge < 40
                    ? "bg-pink-600/20 border-pink-500/40 text-pink-300"
                    : "bg-zinc-900 hover:bg-zinc-800 border-white/10 text-zinc-300"
                }`}
              >
                <SlidersHorizontal size={14} />
                <span>Filter SQL</span>
              </button>
            )}

            <button
              type="button"
              onClick={openEditProfileModal}
              className="px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-300 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <UserPen size={14} />
              <span>Edit Profil</span>
            </button>

            {selectedChatUser && (
              <button
                type="button"
                onClick={() => setSelectedChatUser(null)}
                className="px-3.5 py-1.5 rounded-xl bg-pink-600/20 hover:bg-pink-600/30 text-pink-400 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Compass size={14} />
                <span>Kembali ke Discover</span>
              </button>
            )}
          </div>
        </header>

        {/* Panel Filter Query PostgreSQL */}
        <AnimatePresence>
          {!selectedChatUser && showFilter && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-b border-white/10 bg-zinc-900/80 backdrop-blur-md"
            >
              <div className="px-6 py-3.5 flex flex-wrap items-center gap-6 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">Kota:</span>
                  <input
                    type="text"
                    placeholder="Semua kota..."
                    value={filterCity}
                    onChange={(e) => setFilterCity(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-zinc-400">
                    Maks. Umur: <strong className="text-white">{maxAge}</strong>
                  </span>
                  <input
                    type="range"
                    min="18"
                    max="50"
                    value={maxAge}
                    onChange={(e) => setMaxAge(Number(e.target.value))}
                    className="accent-pink-500 cursor-pointer"
                  />
                </div>

                {(filterCity || maxAge !== 40) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCity("");
                      setMaxAge(40);
                    }}
                    className="text-pink-400 hover:underline cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {selectedChatUser ? (
          /* RUANG CHAT FULL-HEIGHT */
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-6 py-3.5 border-b border-white/10 bg-zinc-900/40 flex items-center gap-3">
              <img
                src={selectedChatUser.photos?.[0] || FALLBACK_AVATAR}
                alt={selectedChatUser.name}
                className="w-11 h-11 rounded-full object-cover ring-2 ring-pink-500"
              />
              <div>
                <h2 className="font-bold text-base leading-tight">
                  {selectedChatUser.name}, {selectedChatUser.age}
                </h2>
                {isPartnerTyping ? (
                  <p className="text-xs text-pink-400 font-medium mt-0.5 animate-pulse">
                    {selectedChatUser.name} sedang mengetik...
                  </p>
                ) : (
                  <p className="text-xs text-zinc-400 flex items-center gap-1 mt-0.5">
                    <MapPin size={12} className="text-pink-400" />{" "}
                    {selectedChatUser.location} •{" "}
                    <span className="text-zinc-300">{selectedChatUser.bio}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex-1 p-6 flex flex-col gap-3 overflow-y-auto">
              {currentMessages.length === 0 && !isPartnerTyping ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="m-auto text-center max-w-sm"
                >
                  <img
                    src={selectedChatUser.photos?.[0] || FALLBACK_AVATAR}
                    alt={selectedChatUser.name}
                    className="w-24 h-24 rounded-full object-cover mx-auto mb-3 border-2 border-pink-500 shadow-lg shadow-pink-500/20"
                  />
                  <p className="text-zinc-200 font-semibold">
                    Kamu &amp; {selectedChatUser.name} sudah saling match!
                  </p>
                  <p className="text-zinc-500 text-sm mt-1">
                    Kirim pesan pertama untuk mencairkan suasana.
                  </p>
                </motion.div>
              ) : (
                <AnimatePresence initial={false}>
                  {currentMessages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 12, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.2 }}
                      className={`flex flex-col max-w-md ${
                        msg.sender === "me"
                          ? "self-end items-end"
                          : "self-start items-start"
                      }`}
                    >
                      <div
                        className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-md ${
                          msg.sender === "me"
                            ? "bg-gradient-to-r from-pink-600 to-rose-600 text-white rounded-br-sm"
                            : "bg-zinc-800/90 border border-white/5 text-zinc-100 rounded-bl-sm"
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="text-[11px] text-zinc-500 mt-1 px-1">
                        {msg.time}
                      </span>
                    </motion.div>
                  ))}

                  {/* Gelembung Animasi Sedang Mengetik */}
                  {isPartnerTyping && (
                    <motion.div
                      key="typing-bubble"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="self-start bg-zinc-800/90 border border-white/5 px-4 py-3 rounded-2xl rounded-bl-sm flex items-center gap-1.5"
                    >
                      <span className="w-2 h-2 rounded-full bg-pink-400 animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-2 h-2 rounded-full bg-pink-400 animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-2 h-2 rounded-full bg-pink-400 animate-bounce" />
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-4 border-t border-white/10 bg-zinc-900/60 backdrop-blur-md flex items-center gap-3"
            >
              <input
                type="text"
                placeholder={`Tulis pesan untuk ${selectedChatUser.name}...`}
                value={messageInput}
                onChange={(e) => handleMessageInputChange(e.target.value)}
                className="flex-1 px-4 py-3 rounded-full bg-zinc-800/90 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
              />
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                type="submit"
                disabled={!messageInput.trim()}
                className="p-3.5 rounded-full bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:opacity-40 text-white shadow-lg shadow-pink-600/25 cursor-pointer"
              >
                <Send size={18} />
              </motion.button>
            </form>
          </div>
        ) : (
          /* DISCOVER INTERACTIVE CARD STACK */
          <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-y-auto">
            {currentProfile ? (
              <div className="w-full max-w-md flex flex-col items-center gap-6">
                <div className="relative w-full h-[520px]">
                  {nextProfile && (
                    <SwipeCard
                      key={nextProfile.id}
                      profile={nextProfile}
                      isTop={false}
                    />
                  )}
                  <AnimatePresence mode="popLayout">
                    <SwipeCard
                      key={currentProfile.id}
                      profile={currentProfile}
                      isTop={true}
                      onSwipe={handleSwipe}
                      triggerDirection={swipeDir}
                    />
                  </AnimatePresence>
                </div>

                <div className="flex flex-col items-center gap-2.5">
                  <div className="flex items-center gap-8">
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      type="button"
                      onClick={() => handleSwipe("pass")}
                      title="Pass (Panah Kiri)"
                      className="w-16 h-16 rounded-full bg-zinc-900 hover:bg-rose-500/20 border border-rose-500/30 text-rose-500 shadow-lg flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X size={30} strokeWidth={2.5} />
                    </motion.button>

                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      type="button"
                      onClick={() => handleSwipe("like")}
                      title="Like (Panah Kanan)"
                      className="w-16 h-16 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-zinc-950 shadow-[0_0_25px_rgba(16,185,129,0.4)] flex items-center justify-center cursor-pointer"
                    >
                      <Heart size={30} fill="currentColor" />
                    </motion.button>
                  </div>
                  <span className="text-[11px] text-zinc-500">
                    Geser kartu ke kiri/kanan atau gunakan tombol panah keyboard
                  </span>
                </div>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center text-zinc-400 bg-zinc-900/70 backdrop-blur-md border border-white/10 rounded-3xl p-8 max-w-sm shadow-2xl"
              >
                <div className="w-14 h-14 rounded-2xl bg-pink-500/15 text-pink-500 flex items-center justify-center mx-auto mb-4">
                  <Flame size={30} />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Tidak ada profil tersisa
                </h3>
                <p className="text-sm text-zinc-400 mt-1 mb-6">
                  Coba ubah filter kota/umur atau muat ulang daftar profil dari database.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`${API_BASE}/swipes/reset`, {
                      method: "POST",
                      headers: authHeaders,
                    });
                    fetchProfiles(filterCity, maxAge);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-pink-600/20 cursor-pointer"
                >
                  <RotateCcw size={16} />
                  <span>Reset Profil yang Dilewati</span>
                </button>
              </motion.div>
            )}
          </div>
        )}
      </main>

      {/* MODAL POPUP IT'S A MATCH */}
      <AnimatePresence>
        {matchedUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.75, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 24 }}
              className="w-full max-w-sm bg-gradient-to-b from-zinc-900 to-zinc-950 border border-pink-500/30 rounded-3xl p-7 text-center shadow-[0_0_60px_rgba(236,72,153,0.3)] flex flex-col items-center relative overflow-hidden"
            >
              <div className="flex items-center gap-1.5 text-pink-400 text-xs font-extrabold uppercase tracking-widest mb-1">
                <Sparkles size={14} />
                <span>It&apos;s a Match!</span>
                <Sparkles size={14} />
              </div>
              <h3 className="text-2xl font-extrabold">
                Kamu &amp; {matchedUser.name} saling suka
              </h3>

              <div className="flex items-center justify-center -space-x-4 my-6">
                <motion.img
                  initial={{ x: -30, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.1 }}
                  src={userAvatar}
                  alt={currentUser.name}
                  className="w-24 h-24 rounded-full object-cover border-4 border-zinc-900 shadow-xl"
                />
                <motion.img
                  initial={{ x: 30, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.1 }}
                  src={matchedUser.photos?.[0] || FALLBACK_AVATAR}
                  alt={matchedUser.name}
                  className="w-24 h-24 rounded-full object-cover border-4 border-pink-500 shadow-xl"
                />
              </div>

              <p className="text-zinc-400 text-sm mb-6">
                Mulai percakapan sekarang sebelum dia keburu offline.
              </p>

              <div className="flex items-center gap-3 w-full">
                <button
                  type="button"
                  onClick={() => setMatchedUser(null)}
                  className="flex-1 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium transition-colors cursor-pointer"
                >
                  Lanjut Swipe
                </button>
                <button
                  type="button"
                  onClick={() => openChatWith(matchedUser)}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-sm font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-pink-600/25 cursor-pointer"
                >
                  <MessageCircle size={16} />
                  <span>Kirim Pesan</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL EDIT PROFIL & UPLOAD FOTO */}
      <AnimatePresence>
        {isEditProfileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="w-full max-w-md bg-zinc-900 border border-white/10 rounded-3xl p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-bold">Edit Profil</h3>
                <button
                  type="button"
                  onClick={() => setIsEditProfileOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
                <div className="flex flex-col items-center gap-2">
                  <label className="relative group cursor-pointer">
                    <img
                      src={editPhotoPreview || FALLBACK_AVATAR}
                      alt="Preview"
                      className="w-24 h-24 rounded-full object-cover border-2 border-pink-500"
                    />
                    <div className="absolute inset-0 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Camera size={22} className="text-white" />
                    </div>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoFileChange}
                      className="hidden"
                    />
                  </label>
                  <span className="text-xs text-zinc-400">
                    Klik foto untuk unggah gambar baru (JPG/PNG/WEBP, maks 5MB)
                  </span>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Nama Panggilan
                  </label>
                  <input
                    required
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Umur</label>
                    <input
                      required
                      type="number"
                      min="18"
                      value={editAge}
                      onChange={(e) => setEditAge(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Kota</label>
                    <input
                      required
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Bio</label>
                  <textarea
                    rows={3}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500 resize-none"
                  />
                </div>

                {profileError && (
                  <p className="text-xs text-red-400 bg-red-950/60 border border-red-900 rounded-xl p-3">
                    {profileError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditProfileOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 disabled:opacity-50 text-sm font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    {isSavingProfile && <Loader2 size={16} className="animate-spin" />}
                    <span>{isSavingProfile ? "Menyimpan..." : "Simpan Perubahan"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}