import { useEffect, useRef, useState } from "react";
import {
  Heart,
  X,
  MapPin,
  MessageCircle,
  Send,
  ArrowLeft,
  Flame,
  LogOut,
} from "lucide-react";

const API_BASE = "http://localhost:8081/api";

export default function App() {
  // State Autentikasi
  const [token, setToken] = useState(() => localStorage.getItem("sparkgo_token") || "");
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
  const [activeTab, setActiveTab] = useState("discover");
  const [profiles, setProfiles] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [matches, setMatches] = useState([]);
  const [matchedUser, setMatchedUser] = useState(null);

  // State Chat & WebSocket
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
            photos: photoUrl.trim() ? [photoUrl.trim()] : [],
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
    try {
      const res = await fetch(`${API_BASE}/profiles`, { headers: authHeaders });
      if (res.status === 401) return handleLogout();
      const data = await res.json();
      setProfiles(data || []);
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

  // TAMPILAN HALAMAN LOGIN / REGISTER JIKA BELUM PUNYA TOKEN
  if (!token || !currentUser) {
    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-4">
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1 flex flex-col gap-1">
                    <label className="text-xs text-zinc-400">Umur *</label>
                    <input
                      required
                      type="number"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
                    />
                  </div>
                  <div className="flex-1 flex flex-col gap-1">
                    <label className="text-xs text-zinc-400">Kota *</label>
                    <input
                      required
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white focus:outline-none focus:border-pink-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-zinc-400">URL Foto Profil (Opsional)</label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
              />
            </div>

            {authError && (
              <p className="text-xs text-red-400 bg-red-950/50 border border-red-900 rounded-lg p-2.5">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 transition-colors font-semibold text-sm text-white mt-2 cursor-pointer"
            >
              {authMode === "login" ? "Masuk Sekarang" : "Buat Akun"}
            </button>
          </form>

          {authMode === "login" && (
            <p className="text-xs text-zinc-500 text-center">
              Akun demo tersedia: <span className="text-zinc-300">alya@sparkgo.id</span> /{" "}
              <span className="text-zinc-300">password123</span>
            </p>
          )}
        </div>
      </div>
    );
  }

  // TAMPILAN APLIKASI UTAMA SETELAH LOGIN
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
    setActiveTab("matches");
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
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center p-4">
      <header className="w-full max-w-md flex flex-col items-center gap-4 mb-6 pt-2">
        <div className="w-full flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src={currentUser.photos?.[0] || "https://placehold.co/100x100?text=U"}
              alt={currentUser.name}
              className="w-8 h-8 rounded-full object-cover border border-zinc-700"
            />
            <span className="text-sm font-medium text-zinc-300">
              {currentUser.name}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight flex items-center gap-1.5">
              <Flame className="text-pink-500" fill="currentColor" size={22} />
              SparkGo
            </h1>
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected ? "bg-emerald-500" : "bg-red-500"
              }`}
              title={wsConnected ? "WebSocket Terhubung" : "WebSocket Terputus"}
            />
          </div>

          <button
            type="button"
            title="Keluar (Logout)"
            onClick={handleLogout}
            className="p-2 rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
          >
            <LogOut size={16} />
          </button>
        </div>

        <div className="flex p-1 rounded-full border border-zinc-800 bg-zinc-900/80">
          <button
            type="button"
            onClick={() => setActiveTab("discover")}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              activeTab === "discover"
                ? "bg-pink-600 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Flame size={16} />
            <span>Discover</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("matches");
              fetchMatches();
            }}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              activeTab === "matches"
                ? "bg-pink-600 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <MessageCircle size={16} />
            <span>Matches</span>
            {matches.length > 0 && (
              <span className="px-1.5 py-0.5 text-xs rounded-full bg-pink-500/20 text-pink-300">
                {matches.length}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="w-full max-w-md flex-1 flex flex-col items-center justify-center">
        {activeTab === "discover" ? (
          currentProfile ? (
            <div className="w-full max-w-sm flex flex-col items-center gap-6">
              <div className="relative w-full h-[460px] rounded-2xl overflow-hidden shadow-2xl bg-zinc-900">
                <img
                  alt={currentProfile.name}
                  className="w-full h-full object-cover"
                  src={
                    currentProfile.photos?.[0] ||
                    "https://placehold.co/600x800?text=No+Photo"
                  }
                />
                <div className="absolute inset-x-0 bottom-0 bg-black/60 backdrop-blur-md border-t border-white/20 flex flex-col items-start gap-1 p-4">
                  <div className="flex items-center justify-between w-full">
                    <h2 className="text-2xl font-bold text-white">
                      {currentProfile.name}, {currentProfile.age}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/20 text-white text-xs font-medium">
                      <MapPin size={14} />
                      {currentProfile.location || "Unknown"}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-200 line-clamp-2">
                    {currentProfile.bio}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => handleSwipe("pass")}
                  className="w-14 h-14 rounded-full bg-red-500/20 hover:bg-red-500/30 text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X size={28} />
                </button>
                <button
                  type="button"
                  onClick={() => handleSwipe("like")}
                  className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Heart size={28} fill="currentColor" />
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center text-zinc-400">
              <p className="mb-4">Semua profil sudah dilihat.</p>
              <button
                type="button"
                onClick={() => {
                  setCurrentIndex(0);
                  fetchProfiles();
                }}
                className="px-4 py-2 rounded-xl bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 text-sm font-medium transition-colors cursor-pointer"
              >
                Muat Ulang Profil
              </button>
            </div>
          )
        ) : selectedChatUser ? (
          <div className="w-full h-[540px] bg-zinc-900 border border-zinc-800 rounded-2xl flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center gap-3 p-3.5 border-b border-zinc-800 bg-zinc-900/95">
              <button
                type="button"
                onClick={() => setSelectedChatUser(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <ArrowLeft size={20} className="text-zinc-300" />
              </button>
              <img
                src={
                  selectedChatUser.photos?.[0] ||
                  "https://placehold.co/100x100?text=U"
                }
                alt={selectedChatUser.name}
                className="w-9 h-9 rounded-full object-cover ring-2 ring-pink-500"
              />
              <div className="flex flex-col">
                <span className="font-semibold text-sm leading-tight">
                  {selectedChatUser.name}
                </span>
                <span className="text-xs text-emerald-400">
                  {wsConnected ? "Terhubung" : "Menghubungkan..."}
                </span>
              </div>
            </div>

            <div className="flex-1 p-4 flex flex-col gap-3 overflow-y-auto">
              {currentMessages.length === 0 ? (
                <div className="m-auto text-center text-zinc-500 text-sm px-6">
                  Kamu dan{" "}
                  <span className="text-zinc-300 font-medium">
                    {selectedChatUser.name}
                  </span>{" "}
                  sudah saling match. Sapa duluan sekarang!
                </div>
              ) : (
                currentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col max-w-[78%] ${
                      msg.sender === "me"
                        ? "self-end items-end"
                        : "self-start items-start"
                    }`}
                  >
                    <div
                      className={`px-3.5 py-2 rounded-2xl text-sm ${
                        msg.sender === "me"
                          ? "bg-pink-600 text-white rounded-br-sm"
                          : "bg-zinc-800 text-zinc-100 rounded-bl-sm"
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-1 px-1">
                      {msg.time}
                    </span>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t border-zinc-800 bg-zinc-900 flex items-center gap-2"
            >
              <input
                type="text"
                placeholder={`Kirim pesan ke ${selectedChatUser.name}...`}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                className="flex-1 px-4 py-2 rounded-full bg-zinc-800 border border-zinc-700 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
              />
              <button
                type="submit"
                disabled={!messageInput.trim()}
                className="w-10 h-10 rounded-full bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        ) : (
          <div className="w-full h-[540px] bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col">
            <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3">
              Daftar Matches ({matches.length})
            </h2>

            {matches.length === 0 ? (
              <div className="m-auto text-center text-zinc-500 text-sm">
                <p>Belum ada match.</p>
                <p className="mt-1">Geser dan sukai profil di tab Discover!</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2 overflow-y-auto">
                {matches.map((user) => {
                  const userMsgs = messagesByUser[user.id] || [];
                  const lastMsg = userMsgs[userMsgs.length - 1];

                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => setSelectedChatUser(user)}
                      className="w-full flex items-center gap-3 p-3 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 transition-colors text-left cursor-pointer"
                    >
                      <img
                        src={
                          user.photos?.[0] ||
                          "https://placehold.co/100x100?text=U"
                        }
                        alt={user.name}
                        className="w-12 h-12 rounded-full object-cover ring-2 ring-pink-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white truncate">
                            {user.name}, {user.age}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {user.location}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {lastMsg
                            ? `${lastMsg.sender === "me" ? "Kamu: " : ""}${lastMsg.text}`
                            : "Klik untuk mulai mengobrol..."}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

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
              src={
                matchedUser.photos?.[0] ||
                "https://placehold.co/200x200?text=U"
              }
              alt={matchedUser.name}
              className="w-28 h-28 rounded-full object-cover border-4 border-pink-500 my-5"
            />
            <p className="text-zinc-400 text-sm mb-6">
              Mulai percakapan sekarang sebelum dia keburu offline.
            </p>

            <div className="flex items-center gap-3 w-full justify-center">
              <button
                type="button"
                onClick={() => setMatchedUser(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium transition-colors cursor-pointer"
              >
                Lanjut Swipe
              </button>
              <button
                type="button"
                onClick={() => openChatWith(matchedUser)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-sm font-medium transition-colors cursor-pointer"
              >
                <MessageCircle size={18} />
                Kirim Pesan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
