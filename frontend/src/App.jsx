import { useEffect, useRef, useState } from "react";
import {
  Heart,
  X,
  MapPin,
  MessageCircle,
  Send,
  Flame,
  LogOut,
  Compass,
} from "lucide-react";

const API_BASE = "http://localhost:8081/api";
const FALLBACK_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop";

export default function App() {
  // State Autentikasi
  const [token, setToken] = useState(
    () => localStorage.getItem("sparkgo_token") || ""
  );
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
  const [matches, setMatches] = useState([]);
  const [matchedUser, setMatchedUser] = useState(null);

  // State Chat & WebSocket (null = tampilkan Discover di panel kanan)
  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [messagesByUser, setMessagesByUser] = useState({});
  const [messageInput, setMessageInput] = useState("");
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const handleLogout = () => {
    localStorage.removeItem("sparkgo_token");
    localStorage.removeItem("sparkgo_user");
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
      localStorage.setItem("sparkgo_token", data.token);
      localStorage.setItem("sparkgo_user", JSON.stringify(data.user));
      setToken(data.token);
      setCurrentUser(data.user);
      setCurrentIndex(0);
    } catch {
      setAuthError("Tidak dapat terhubung ke server backend");
    }
  };

  const fetchProfiles = async () => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/profiles`, { headers: authHeaders });
    if (res.status === 401) return handleLogout();
    const data = await res.json();
    setProfiles(data || []);
  };

  const fetchMatches = async () => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/matches`, { headers: authHeaders });
    if (res.status === 401) return handleLogout();
    const data = await res.json();
    setMatches(data || []);
  };

  useEffect(() => {
    if (!token || !currentUser) return;

    fetchProfiles();
    fetchMatches();

    const ws = new WebSocket(`ws://localhost:8081/ws?token=${token}`);
    wsRef.current = ws;

    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);

    ws.onmessage = (event) => {
      try {
        const incoming = JSON.parse(event.data);
        const partnerId = incoming.sender_id;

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

  // HALAMAN LOGIN / REGISTER
  if (!token || !currentUser) {
    return (
      <div className="min-h-screen w-screen bg-zinc-950 text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl text-white p-6 shadow-2xl flex flex-col gap-5">
          <div className="flex flex-col items-center text-center pt-1">
            <div className="flex items-center gap-2 text-2xl font-bold">
              <Flame className="text-pink-500" fill="currentColor" size={28} />
              <span>SparkGo</span>
            </div>
            <p className="text-zinc-400 text-sm mt-1">
              Masuk atau buat akun baru untuk mulai terhubung
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl border border-zinc-800 bg-zinc-950">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setAuthError("");
              }}
              className={`py-2 text-sm font-medium rounded-lg transition-colors ${
                authMode === "login"
                  ? "bg-pink-600 text-white"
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
              className={`py-2 text-sm font-medium rounded-lg transition-colors ${
                authMode === "register"
                  ? "bg-pink-600 text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Daftar Akun
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="flex flex-col gap-3">
            {authMode === "register" && (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-zinc-400">Nama Panggilan *</label>
                  <input
                    required
                    type="text"
                    placeholder="Contoh: Rizky"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-zinc-400">Umur *</label>
                    <input
                      required
                      type="number"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs text-zinc-400">Kota *</label>
                    <input
                      required
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-zinc-400">Bio Singkat</label>
                  <input
                    type="text"
                    placeholder="Ceritakan sedikit tentang hobimu..."
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-zinc-400">
                    URL Foto Profil (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                  />
                </div>
              </>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-xs text-zinc-400">Email *</label>
              <input
                required
                type="email"
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs text-zinc-400">Password *</label>
              <input
                required
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-400 bg-red-950/50 border border-red-900 rounded-lg p-2.5">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-semibold mt-2 transition-colors cursor-pointer"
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
        </div>
      </div>
    );
  }

  // TAMPILAN UTAMA FULL DESKTOP SPLIT-SCREEN
  const currentProfile = profiles[currentIndex];

  const handleSwipe = async (action) => {
    if (!currentProfile) return;

    try {
      const res = await fetch(`${API_BASE}/swipe`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          target_user_id: currentProfile.id,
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

    setCurrentIndex((prev) => prev + 1);
  };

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
      wsRef.current.send(JSON.stringify({ receiver_id: userId, text }));
    }

    setMessageInput("");
  };

  const currentMessages = selectedChatUser
    ? messagesByUser[selectedChatUser.id] || []
    : [];

  return (
    <div className="h-screen w-screen overflow-hidden bg-zinc-950 text-white flex">
      {/* SIDEBAR KIRI: PROFIL USER & DAFTAR MATCHES */}
      <aside className="w-80 lg:w-96 h-full bg-zinc-900/90 border-r border-zinc-800 flex flex-col shrink-0">
        {/* Header Sidebar */}
        <div className="p-4 bg-gradient-to-r from-pink-600/20 to-rose-600/10 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={currentUser.photos?.[0] || FALLBACK_AVATAR}
              alt={currentUser.name}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-pink-500 shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-sm truncate">
                {currentUser.name}
              </span>
              <span className="text-xs text-zinc-400 flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    wsConnected ? "bg-emerald-500" : "bg-red-500"
                  }`}
                />
                {wsConnected ? "Online" : "Offline"}
              </span>
            </div>
          </div>

          <button
            type="button"
            title="Keluar (Logout)"
            onClick={handleLogout}
            className="p-2 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
          >
            <LogOut size={16} />
          </button>
        </div>

        {/* Tombol Navigasi Cepat ke Discover */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => setSelectedChatUser(null)}
            className={`w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl font-medium text-sm transition-colors cursor-pointer ${
              selectedChatUser === null
                ? "bg-pink-600 text-white"
                : "bg-zinc-800/70 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            <Compass size={18} />
            <span>Discover Pasangan</span>
          </button>
        </div>

        <hr className="border-zinc-800" />

        {/* Daftar Matches & Pesan */}
        <div className="flex-1 flex flex-col overflow-hidden p-3">
          <div className="flex items-center justify-between px-2 mb-3">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
              Matches &amp; Pesan
            </span>
            {matches.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-400 text-xs font-medium">
                {matches.length}
              </span>
            )}
          </div>

          {matches.length === 0 ? (
            <div className="m-auto text-center text-zinc-500 text-sm px-4">
              <MessageCircle className="mx-auto mb-2 opacity-40" size={28} />
              <p>Belum ada match.</p>
              <p className="text-xs mt-1">
                Sukai profil di panel kanan untuk mulai mengobrol.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-1.5 overflow-y-auto pr-1">
              {matches.map((user) => {
                const userMsgs = messagesByUser[user.id] || [];
                const lastMsg = userMsgs[userMsgs.length - 1];
                const isSelected = selectedChatUser?.id === user.id;

                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => setSelectedChatUser(user)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors text-left cursor-pointer ${
                      isSelected
                        ? "bg-pink-600/20 border border-pink-500/40"
                        : "hover:bg-zinc-800/70 border border-transparent"
                    }`}
                  >
                    <img
                      src={user.photos?.[0] || FALLBACK_AVATAR}
                      alt={user.name}
                      className={`w-10 h-10 rounded-full object-cover shrink-0 ${
                        isSelected ? "ring-2 ring-pink-500" : ""
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-white truncate">
                          {user.name}, {user.age}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          {user.location}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {lastMsg
                          ? `${lastMsg.sender === "me" ? "Kamu: " : ""}${lastMsg.text}`
                          : "Sapa sekarang..."}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* PANEL KANAN UTAMA: DISCOVER ATAU RUANG CHAT FULL */}
      <main className="flex-1 h-full flex flex-col bg-zinc-950 relative">
        {/* Top Bar Panel Kanan */}
        <header className="h-16 border-b border-zinc-900 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <Flame className="text-pink-500" fill="currentColor" size={22} />
            <span>SparkGo</span>
          </div>

          {selectedChatUser && (
            <button
              type="button"
              onClick={() => setSelectedChatUser(null)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 text-pink-400 text-xs font-medium transition-colors cursor-pointer"
            >
              <Compass size={16} />
              <span>Kembali ke Discover</span>
            </button>
          )}
        </header>

        {/* Konten Panel Kanan */}
        {selectedChatUser ? (
          /* TAMPILAN CHAT FULL-HEIGHT */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Sub-header Lawan Bicara */}
            <div className="px-6 py-3.5 border-b border-zinc-800/80 bg-zinc-900/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={selectedChatUser.photos?.[0] || FALLBACK_AVATAR}
                  alt={selectedChatUser.name}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-pink-500"
                />
                <div>
                  <h2 className="font-bold text-base leading-tight">
                    {selectedChatUser.name}, {selectedChatUser.age}
                  </h2>
                  <p className="text-xs text-zinc-400 flex items-center gap-1 mt-0.5">
                    <MapPin size={12} /> {selectedChatUser.location} •{" "}
                    <span className="text-zinc-300">{selectedChatUser.bio}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Area Gelembung Pesan */}
            <div className="flex-1 p-6 flex flex-col gap-3 overflow-y-auto">
              {currentMessages.length === 0 ? (
                <div className="m-auto text-center max-w-sm">
                  <img
                    src={selectedChatUser.photos?.[0] || FALLBACK_AVATAR}
                    alt={selectedChatUser.name}
                    className="w-20 h-20 rounded-full object-cover mx-auto mb-3 border-2 border-pink-500"
                  />
                  <p className="text-zinc-300 font-medium">
                    Kamu &amp; {selectedChatUser.name} sudah saling match!
                  </p>
                  <p className="text-zinc-500 text-sm mt-1">
                    Kirim pesan pertama untuk memulai percakapan.
                  </p>
                </div>
              ) : (
                currentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col max-w-md ${
                      msg.sender === "me"
                        ? "self-end items-end"
                        : "self-start items-start"
                    }`}
                  >
                    <div
                      className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        msg.sender === "me"
                          ? "bg-pink-600 text-white rounded-br-sm"
                          : "bg-zinc-800 text-zinc-100 rounded-bl-sm"
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[11px] text-zinc-500 mt-1 px-1">
                      {msg.time}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Input Pesan Bawah */}
            <form
              onSubmit={handleSendMessage}
              className="p-4 border-t border-zinc-800 bg-zinc-900/60 flex items-center gap-3"
            >
              <input
                type="text"
                placeholder={`Tulis pesan untuk ${selectedChatUser.name}...`}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                className="flex-1 rounded-full bg-zinc-800 border border-zinc-700 text-white placeholder-zinc-500 px-4 py-2.5 text-sm focus:outline-none focus:border-pink-500"
              />
              <button
                type="submit"
                disabled={!messageInput.trim()}
                className="w-11 h-11 rounded-full bg-pink-600 hover:bg-pink-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
              >
                <Send size={20} />
              </button>
            </form>
          </div>
        ) : (
          /* TAMPILAN DISCOVER FULL-AREA */
          <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-y-auto">
            {currentProfile ? (
              <div className="w-full max-w-md flex flex-col items-center gap-6">
                <div className="relative w-full h-[520px] rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl bg-zinc-900">
                  <img
                    alt={currentProfile.name}
                    className="w-full h-full object-cover"
                    src={currentProfile.photos?.[0] || FALLBACK_AVATAR}
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex flex-col items-start gap-2 p-6 pt-12">
                    <div className="flex items-center justify-between w-full gap-2">
                      <h2 className="text-3xl font-bold text-white">
                        {currentProfile.name}, {currentProfile.age}
                      </h2>
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-white/20 text-white backdrop-blur-md shrink-0">
                        <MapPin size={14} />
                        {currentProfile.location}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-200 leading-relaxed">
                      {currentProfile.bio}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-8">
                  <button
                    type="button"
                    onClick={() => handleSwipe("pass")}
                    className="w-16 h-16 rounded-full bg-red-500/15 hover:bg-red-500/25 text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X size={32} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwipe("like")}
                    className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white flex items-center justify-center shadow-lg shadow-emerald-500/20 transition-colors cursor-pointer"
                  >
                    <Heart size={32} fill="currentColor" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center text-zinc-400 bg-zinc-900/60 border border-zinc-800 rounded-2xl p-8 max-w-sm">
                <Flame className="mx-auto text-pink-500 mb-3" size={36} />
                <h3 className="text-lg font-semibold text-white">
                  Semua profil sudah dilihat
                </h3>
                <p className="text-sm text-zinc-400 mt-1 mb-5">
                  Cek daftar match di sidebar kiri atau muat ulang kartu profil.
                </p>
                <button
                  type="button"
                  onClick={() => setCurrentIndex(0)}
                  className="px-4 py-2 rounded-xl bg-pink-500/20 hover:bg-pink-500/30 text-pink-400 text-sm font-medium transition-colors cursor-pointer"
                >
                  Muat Ulang Profil
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL POPUP MATCH */}
      {matchedUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl text-white p-6 shadow-2xl flex flex-col items-center text-center">
            <span className="text-pink-500 text-sm font-semibold uppercase tracking-widest">
              It&apos;s a Match!
            </span>
            <h3 className="text-2xl font-bold mt-1">
              Kamu &amp; {matchedUser.name} saling suka
            </h3>
            <img
              src={matchedUser.photos?.[0] || FALLBACK_AVATAR}
              alt={matchedUser.name}
              className="w-28 h-28 rounded-full object-cover border-4 border-pink-500 my-5"
            />
            <p className="text-zinc-400 text-sm mb-6">
              Mulai percakapan sekarang sebelum dia keburu offline.
            </p>
            <div className="flex items-center justify-center gap-3 w-full">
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
                className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <MessageCircle size={18} />
                <span>Kirim Pesan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
