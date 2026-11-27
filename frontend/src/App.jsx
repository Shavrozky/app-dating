import { useEffect, useRef, useState } from "react";
import {
  Card,
  CardFooter,
  Image,
  Button,
  Chip,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Avatar,
  Tabs,
  Tab,
  Input,
  ScrollShadow,
} from "@heroui/react";
import {
  Heart,
  X,
  MapPin,
  MessageCircle,
  Send,
  ArrowLeft,
  Flame,
} from "lucide-react";

const API_BASE = "http://localhost:8081/api";
const WS_URL = "ws://localhost:8081/ws?user_id=me";

export default function App() {
  const [activeTab, setActiveTab] = useState("discover");
  const [profiles, setProfiles] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // State untuk daftar matches & modal match
  const [matches, setMatches] = useState([]);
  const [matchedUser, setMatchedUser] = useState(null);

  // State untuk ruang obrolan & WebSocket
  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [messagesByUser, setMessagesByUser] = useState({});
  const [messageInput, setMessageInput] = useState("");
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef(null);

  const fetchProfiles = async () => {
    try {
      const res = await fetch(`${API_BASE}/profiles`);
      const data = await res.json();
      setProfiles(data || []);
    } catch (err) {
      console.error("Gagal mengambil profil:", err);
    }
  };

  const fetchMatches = async () => {
    try {
      const res = await fetch(`${API_BASE}/matches`);
      const data = await res.json();
      setMatches(data || []);
    } catch (err) {
      console.error("Gagal mengambil daftar matches:", err);
    }
  };

  // Inisialisasi data awal & koneksi WebSocket
  useEffect(() => {
    fetchProfiles();
    fetchMatches();

    const ws = new WebSocket(WS_URL);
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

    return () => {
      ws.close();
    };
  }, []);

  // Muat riwayat chat dari PostgreSQL saat membuka ruang obrolan
  useEffect(() => {
    if (!selectedChatUser) return;

    fetch(`${API_BASE}/messages?partner_id=${selectedChatUser.id}`)
      .then((res) => res.json())
      .then((data) => {
        const formatted = (data || []).map((m, idx) => ({
          id: `db-${idx}-${m.time}`,
          sender: m.sender_id === "me" ? "me" : "them",
          text: m.text,
          time: m.time,
        }));
        setMessagesByUser((prev) => ({
          ...prev,
          [selectedChatUser.id]: formatted,
        }));
      })
      .catch((err) => console.error("Gagal memuat riwayat pesan:", err));
  }, [selectedChatUser]);

  const currentProfile = profiles[currentIndex];

  const handleSwipe = async (action) => {
    if (!currentProfile) return;

    try {
      const res = await fetch(`${API_BASE}/swipe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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

    // 1. Tampilkan pesan langsung di layar pengirim
    setMessagesByUser((prev) => ({
      ...prev,
      [userId]: [
        ...(prev[userId] || []),
        {
          id: Date.now(),
          sender: "me",
          text,
          time: nowTime,
        },
      ],
    }));

    // 2. Kirim ke server Go lewat WebSocket
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          receiver_id: userId,
          text,
        })
      );
    }

    setMessageInput("");
  };

  const currentMessages = selectedChatUser
    ? messagesByUser[selectedChatUser.id] || []
    : [];

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center p-4">
      {/* Header & Navigasi Tabs */}
      <header className="w-full max-w-md flex flex-col items-center gap-4 mb-6 pt-2">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Flame className="text-pink-500" fill="currentColor" size={24} />
            SparkGo
          </h1>
          <span
            title={wsConnected ? "WebSocket Terhubung" : "WebSocket Terputus"}
            className={`w-2.5 h-2.5 rounded-full ${
              wsConnected ? "bg-emerald-500" : "bg-red-500"
            }`}
          />
        </div>

        <Tabs
          aria-label="Navigasi SparkGo"
          selectedKey={activeTab}
          onSelectionChange={(key) => {
            setActiveTab(String(key));
            if (key === "matches") {
              fetchMatches();
            }
          }}
          color="danger"
          variant="bordered"
          radius="full"
          classNames={{
            tabList: "border-zinc-800 bg-zinc-900/80",
            tabContent: "group-data-[selected=true]:text-white font-medium",
          }}
        >
          <Tab
            key="discover"
            title={
              <div className="flex items-center gap-2 px-2">
                <Flame size={16} />
                <span>Discover</span>
              </div>
            }
          />
          <Tab
            key="matches"
            title={
              <div className="flex items-center gap-2 px-2">
                <MessageCircle size={16} />
                <span>Matches</span>
                {matches.length > 0 && (
                  <Chip size="sm" color="danger" variant="flat" className="h-5 text-xs">
                    {matches.length}
                  </Chip>
                )}
              </div>
            }
          />
        </Tabs>
      </header>

      {/* Konten Utama */}
      <main className="w-full max-w-md flex-1 flex flex-col items-center justify-center">
        {activeTab === "discover" ? (
          currentProfile ? (
            <div className="w-full max-w-sm flex flex-col items-center gap-6">
              <Card isFooterBlurred className="w-full h-[460px] border-none shadow-2xl">
                <Image
                  removeWrapper
                  alt={currentProfile.name}
                  className="z-0 w-full h-full object-cover"
                  src={currentProfile.photos[0]}
                />
                <CardFooter className="absolute bg-black/55 bottom-0 z-10 border-t-1 border-white/20 flex-col items-start gap-1 p-4">
                  <div className="flex items-center justify-between w-full">
                    <h2 className="text-2xl font-bold text-white">
                      {currentProfile.name}, {currentProfile.age}
                    </h2>
                    <Chip
                      size="sm"
                      variant="flat"
                      className="bg-white/20 text-white"
                      startContent={<MapPin size={14} />}
                    >
                      {currentProfile.location}
                    </Chip>
                  </div>
                  <p className="text-sm text-zinc-200 line-clamp-2">
                    {currentProfile.bio}
                  </p>
                </CardFooter>
              </Card>

              <div className="flex items-center gap-6">
                <Button
                  isIconOnly
                  size="lg"
                  radius="full"
                  variant="flat"
                  color="danger"
                  onPress={() => handleSwipe("pass")}
                >
                  <X size={28} />
                </Button>
                <Button
                  isIconOnly
                  size="lg"
                  radius="full"
                  color="success"
                  onPress={() => handleSwipe("like")}
                >
                  <Heart size={28} fill="currentColor" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center text-zinc-400">
              <p className="mb-4">Semua profil sudah dilihat.</p>
              <Button
                color="danger"
                variant="flat"
                onPress={() => setCurrentIndex(0)}
              >
                Muat Ulang Profil
              </Button>
            </div>
          )
        ) : selectedChatUser ? (
          <div className="w-full h-[540px] bg-zinc-900 border border-zinc-800 rounded-2xl flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center gap-3 p-3.5 border-b border-zinc-800 bg-zinc-900/95">
              <Button
                isIconOnly
                size="sm"
                variant="light"
                onPress={() => setSelectedChatUser(null)}
              >
                <ArrowLeft size={20} className="text-zinc-300" />
              </Button>
              <Avatar
                src={selectedChatUser.photos[0]}
                size="sm"
                isBordered
                color="danger"
              />
              <div className="flex flex-col">
                <span className="font-semibold text-sm leading-tight">
                  {selectedChatUser.name}
                </span>
                <span className="text-xs text-emerald-400">
                  {wsConnected ? "Online" : "Menghubungkan..."}
                </span>
              </div>
            </div>

            <ScrollShadow className="flex-1 p-4 flex flex-col gap-3 overflow-y-auto">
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
            </ScrollShadow>

            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t border-zinc-800 bg-zinc-900 flex items-center gap-2"
            >
              <Input
                size="sm"
                radius="full"
                placeholder={`Kirim pesan ke ${selectedChatUser.name}...`}
                value={messageInput}
                onValueChange={setMessageInput}
                classNames={{
                  inputWrapper: "bg-zinc-800 border-zinc-700 text-white",
                }}
              />
              <Button
                isIconOnly
                type="submit"
                size="md"
                radius="full"
                color="danger"
                isDisabled={!messageInput.trim()}
              >
                <Send size={18} />
              </Button>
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
                      className="w-full flex items-center gap-3 p-3 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 transition-colors text-left"
                    >
                      <Avatar
                        src={user.photos[0]}
                        size="lg"
                        isBordered
                        color="danger"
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

      {/* Modal Popup Ketika Terjadi Match */}
      <Modal
        isOpen={Boolean(matchedUser)}
        onClose={() => setMatchedUser(null)}
        backdrop="blur"
        classNames={{
          base: "bg-zinc-900 border border-zinc-800 text-white",
        }}
      >
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col items-center text-center pt-6">
                <span className="text-pink-500 text-sm font-semibold uppercase tracking-widest">
                  It&apos;s a Match!
                </span>
                <h3 className="text-2xl font-bold mt-1">
                  Kamu &amp; {matchedUser?.name} saling suka
                </h3>
              </ModalHeader>
              <ModalBody className="flex flex-col items-center py-4">
                <Avatar
                  src={matchedUser?.photos[0]}
                  className="w-28 h-28 text-large border-4 border-pink-500"
                />
                <p className="text-zinc-400 text-sm text-center mt-2">
                  Mulai percakapan sekarang sebelum dia keburu offline.
                </p>
              </ModalBody>
              <ModalFooter className="justify-center pb-6">
                <Button variant="flat" onPress={onClose}>
                  Lanjut Swipe
                </Button>
                <Button
                  color="danger"
                  startContent={<MessageCircle size={18} />}
                  onPress={() => openChatWith(matchedUser)}
                >
                  Kirim Pesan
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}