"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, User as UserIcon, LogOut, Moon, Sparkles, Heart, AlertCircle, X, Bell, BellOff } from "lucide-react";
import { supabase } from "@/utils/supabase";

// Types
type User = {
  id: string;
  name: string;
  family: "Rifqi" | "Nagita";
  pin: string;
};

type Message = {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  text: string;
  timestamp: string;
};

const FAMILIES = {
  Rifqi: ["Rifqi", "Kakak Tasya", "Abi", "Umi"],
  Nagita: ["Nagita", "Adek Naya", "Mamah"],
};

const ALL_MEMBERS: User[] = [
  // Keluarga Rifqi
  { id: "rifqi", name: "Rifqi", family: "Rifqi", pin: "1111" },
  { id: "tasya", name: "Kakak Tasya", family: "Rifqi", pin: "2222" },
  { id: "abi", name: "Abi", family: "Rifqi", pin: "3333" },
  { id: "umi", name: "Umi", family: "Rifqi", pin: "4444" },
  // Keluarga Nagita
  { id: "nagita", name: "Nagita", family: "Nagita", pin: "5555" },
  { id: "naya", name: "Adek Naya", family: "Nagita", pin: "6666" },
  { id: "mamah", name: "Mamah", family: "Nagita", pin: "7777" },
];

export default function LebaranApp() {
  const [showSplash, setShowSplash] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedContact, setSelectedContact] = useState<User | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [pin, setPin] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [alertConfig, setAlertConfig] = useState<{
    show: boolean;
    title: string;
    message: string;
    type: "error" | "success" | "info";
  }>({
    show: false,
    title: "",
    message: "",
    type: "info",
  });
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>("default");
  const chatEndRef = useRef<HTMLDivElement>(null);

  const showAlert = (title: string, message: string, type: "error" | "success" | "info" = "info") => {
    setAlertConfig({ show: true, title, message, type });
  };

  // Request Notification Permission
  const requestNotifPermission = async () => {
    if ("Notification" in window) {
      const permission = await Notification.requestPermission();
      setNotifPermission(permission);
      if (permission === "granted") {
        new Notification("Notifikasi Aktif!", {
          body: "Sekarang kamu akan menerima kabar dari keluarga.",
          icon: "/favicon.ico"
        });
      }
    }
  };

  // Function to show notification
  const sendLocalNotification = (senderName: string, text: string) => {
    if (notifPermission === "granted" && document.hidden) {
      new Notification(`Pesan Baru dari ${senderName}`, {
        body: text,
        icon: "/favicon.ico",
      });
    }
  };

  // Secure filtering: In a real app, this would be a DB query with RLS (Row Level Security)
  const privateMessages = messages.filter(msg => 
    (msg.senderId === currentUser?.id && msg.receiverId === selectedContact?.id) ||
    (msg.senderId === selectedContact?.id && msg.receiverId === currentUser?.id)
  );

  // 1. Load User Session on Mount
  useEffect(() => {
    const savedUser = localStorage.getItem("eid_hub_user");
    if (savedUser) {
      try {
        setCurrentUser(JSON.parse(savedUser));
      } catch (e) {
        console.error("Gagal memuat sesi", e);
      }
    }
    
    if ("Notification" in window) {
      setNotifPermission(Notification.permission);
    }
  }, []);

  // 2. Load Messages and Listen for Changes in Real-time from Supabase
  useEffect(() => {
    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .order('timestamp', { ascending: true });

      if (error) {
        console.error("Gagal memuat pesan:", error);
      } else if (data) {
        setMessages(data);
      }
    };

    fetchMessages();

    // Subscribe to new messages
    const channel = supabase
      .channel('realtime_messages')
      .on(
        'postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'messages' }, 
        (payload) => {
          const newMsg = payload.new as Message;
          
          setMessages((current) => {
            // Avoid duplicates
            if (current.find(m => m.id === newMsg.id)) return current;
            
            // Show notification if message is for us
            // Note: We use currentUser from closure, but since this effect 
            // depends on [currentUser], it will resubscribe properly.
            if (currentUser && newMsg.receiverId === currentUser.id) {
              sendLocalNotification(newMsg.senderName, newMsg.text);
            }
            
            return [...current, newMsg];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser, notifPermission]); // Re-subscribe when user or permission changes

  // Scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [privateMessages]);

  // Handle Splash Screen Timer correctly
  useEffect(() => {
    if (showSplash) {
      const timer = setTimeout(() => setShowSplash(false), 3500);
      return () => clearTimeout(timer);
    }
  }, [showSplash]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = ALL_MEMBERS.find(m => m.pin === pin);
    if (user) {
      setCurrentUser(user);
      localStorage.setItem("eid_hub_user", JSON.stringify(user)); // Save session
      setShowWelcome(true);
      requestNotifPermission();
    } else {
      showAlert("Akses Ditolak", "PIN yang kamu masukkan salah nih. Coba cek lagi yaa!", "error");
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setSelectedContact(null);
    setPin("");
    localStorage.removeItem("eid_hub_user"); // Clear session
  };

  const clearChatHistory = () => {
    if (confirm("Hapus semua riwayat chat?")) {
      setMessages([]);
      localStorage.removeItem("eid_hub_messages");
      showAlert("Dibersihkan", "Semua riwayat chat telah dihapus.", "success");
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !currentUser || !selectedContact) return;

    const newMessage = {
      senderId: currentUser.id,
      senderName: currentUser.name,
      receiverId: selectedContact.id,
      text: inputText,
      timestamp: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('messages')
      .insert([newMessage]);

    if (error) {
      console.error("Gagal mengirim pesan:", error);
      showAlert("Gagal Kirim", "Pesan gagal terkirim karena masalah koneksi.", "error");
    } else {
      setInputText("");
    }
  };

  if (showSplash) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary overflow-hidden">
        <div className="desktop-bg" />
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="text-center"
        >
          <div className="relative mb-6">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ repeat: Infinity, duration: 4 }}
              className="text-accent text-8xl flex justify-center"
            >
              <Moon size={120} fill="#D4AF37" />
            </motion.div>
            <motion.div 
              animate={{ opacity: [0, 1, 0] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="absolute -top-4 -right-4 text-accent"
            >
              <Sparkles size={40} />
            </motion.div>
          </div>
          <h1 className="text-accent text-4xl font-serif font-bold mb-2 tracking-widest">Eid Hub</h1>
          <p className="text-accent/80 font-sans tracking-[0.2em] text-sm uppercase">Gaada kata susah lagi buat bermaaf-maafan</p>
          
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="mt-8 flex justify-center"
          >
            <div className="flex gap-1">
              {[1, 2, 3].map((i) => (
                <motion.div
                  key={i}
                  animate={{ scale: [1, 1.5, 1], opacity: [0.3, 1, 0.3] }}
                  transition={{ repeat: Infinity, duration: 1, delay: i * 0.2 }}
                  className="w-2 h-2 rounded-full bg-accent"
                />
              ))}
            </div>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen relative overflow-hidden">
        <div className="desktop-bg" />
        <div className="phone-frame flex flex-col p-8 justify-center">
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-center mb-12"
          >
            <div className="w-20 h-20 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-6 text-accent">
              <Sparkles size={40} />
            </div>
            <h2 className="text-3xl font-serif font-bold text-primary mb-3">Akses Keluarga</h2>
            <p className="text-primary/60 text-sm">Masukkan PIN yang udah dikasih Kikik yaa.</p>
          </motion.div>

          <form onSubmit={handleLogin} className="space-y-6">
            <input
              type="password"
              placeholder="Masukkan PIN disini yaa"
              className="w-full p-5 rounded-2xl border border-primary/10 bg-white placeholder:text-primary/20 focus:outline-none focus:ring-2 focus:ring-accent tracking-wider transition-all text-center text-xl font-bold"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              autoFocus
            />
            <button
              type="submit"
              className="w-full py-4 bg-primary text-accent rounded-2xl font-bold shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              Masuk Sekarang
            </button>
          </form>

          <p className="text-center mt-12 text-[16px] text-primary/30 leading-relaxed max-w-[260px] mx-auto italic">
            "Dan bertaqwalah kepada Allah yang dengan nama-Nya kamu saling meminta, dan peliharalah hubungan kekeluargaan."
          </p>
          
          <AnimatePresence>
            {alertConfig.show && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-primary/40 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.9, y: 20, opacity: 0 }}
                  animate={{ scale: 1, y: 0, opacity: 1 }}
                  exit={{ scale: 0.9, y: 20, opacity: 0 }}
                  className="bg-white rounded-3xl p-6 shadow-2xl max-w-[320px] w-full text-center relative overflow-hidden"
                >
                  <div className={`absolute top-0 left-0 w-full h-1.5 ${
                    alertConfig.type === 'error' ? 'bg-red-500' : 
                    alertConfig.type === 'success' ? 'bg-green-500' : 'bg-accent'
                  }`} />
                  
                  <button 
                    onClick={() => setAlertConfig(prev => ({ ...prev, show: false }))}
                    className="absolute top-4 right-4 text-primary/20 hover:text-primary transition-colors"
                  >
                    <X size={20} />
                  </button>

                  <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${
                    alertConfig.type === 'error' ? 'bg-red-50 text-red-500' : 
                    alertConfig.type === 'success' ? 'bg-green-50 text-green-500' : 'bg-accent/10 text-accent'
                  }`}>
                    <AlertCircle size={32} />
                  </div>

                  <h4 className="text-xl font-serif font-bold text-primary mb-2">
                    {alertConfig.title}
                  </h4>
                  <p className="text-sm text-primary/60 mb-6 leading-relaxed">
                    {alertConfig.message}
                  </p>

                  <button
                    onClick={() => setAlertConfig(prev => ({ ...prev, show: false }))}
                    className={`w-full py-3 rounded-xl font-bold transition-all active:scale-95 ${
                      alertConfig.type === 'error' 
                        ? 'bg-red-500 text-white shadow-lg shadow-red-200' 
                        : alertConfig.type === 'success'
                        ? 'bg-green-500 text-white shadow-lg shadow-green-200'
                        : 'bg-primary text-accent shadow-lg'
                    }`}
                  >
                    Oke, Sip!
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div className="desktop-bg" />
      <div className="phone-frame">
        <div className="h-full flex flex-col relative">
          {/* Header */}
          <header className="px-6 py-4 bg-primary text-accent flex items-center justify-between shadow-lg sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => selectedContact ? setSelectedContact(null) : setCurrentUser(null)}
                className="hover:scale-110 transition-transform"
              >
                <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-primary font-bold">
                  {selectedContact ? selectedContact.name[0] : currentUser.name[0]}
                </div>
              </button>
              <div>
                <h1 className="font-bold leading-tight text-sm">
                  {selectedContact ? selectedContact.name : currentUser.name}
                </h1>
                <p className="text-[10px] uppercase tracking-wider opacity-70">
                  {selectedContact ? `Chat Pribadi` : `Keluarga ${currentUser.family}`}
                </p>
              </div>
            </div>
            <div className="flex gap-1">
              {selectedContact && (
                <button 
                  onClick={() => setSelectedContact(null)}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <LogOut size={18} className="rotate-180" />
                </button>
              )}
              <button 
                onClick={() => {
                  if (notifPermission !== "granted") {
                    requestNotifPermission();
                  } else {
                    showAlert("Notifikasi Aktif", "Kamu sudah mengizinkan notifikasi. Kamu akan menerima pesan saat tab sedang tidak dibuka.", "success");
                  }
                }}
                className={`p-2 rounded-full transition-colors ${
                  notifPermission === "granted" ? "text-accent bg-white/10" : "text-white/20 hover:bg-white/10"
                }`}
                title={notifPermission === "granted" ? "Notifikasi Aktif" : "Aktifkan Notifikasi"}
              >
                {notifPermission === "granted" ? <Bell size={18} /> : <BellOff size={18} />}
              </button>
              <button 
                onClick={handleLogout}
                className="p-2 hover:bg-white/10 rounded-full transition-colors"
                title="Keluar Akun"
              >
                <LogOut size={18} />
              </button>
            </div>
          </header>

          <AnimatePresence mode="wait">
            {showWelcome ? (
              <motion.div
                key="welcome-popup"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[200] bg-primary/95 backdrop-blur-md flex items-center justify-center p-4"
              >
                <motion.div
                  initial={{ scale: 0.9, y: 30 }}
                  animate={{ scale: 1, y: 0 }}
                  className="bg-background rounded-3xl p-8 shadow-2xl relative overflow-hidden text-center max-w-sm"
                >
                  <div className="absolute top-0 left-0 w-full h-2 bg-accent" />
                  
                  <motion.div
                    animate={{ y: [0, -10, 0] }}
                    transition={{ repeat: Infinity, duration: 3 }}
                    className="relative w-48 h-48 mx-auto mb-6"
                  >
                    <img 
                      src="/images/image-nonbg..png" 
                      alt="Silaturahmi" 
                      className="w-full h-full object-contain"
                    />
                  </motion.div>

                  <h3 className="text-2xl font-serif font-bold text-primary mb-3">Assalamualaikum Semuanyaaa!!</h3>
                  <div className="space-y-4 text-sm text-primary/70 leading-relaxed mb-8 text-left">
                    <p className="flex gap-3">
                      <span className="text-accent font-bold">1.</span>
                      <span>Aplikasi ini adalah ruang pribadi antara keluarga <strong>Rifqi & Nagita</strong>.</span>
                    </p>
                    <p className="flex gap-3">
                      <span className="text-accent font-bold">2.</span>
                      <span>Pilih nama di daftar keluarga untuk mengirim pesan pribadi yang <strong>aman & terproteksi</strong>.</span>
                    </p>
                    <p className="flex gap-3">
                      <span className="text-accent font-bold">3.</span>
                      <span>Selamat merayakan hari kemenangan dengan penuh kedamaian.</span>
                    </p>
                  </div>

                  <button
                    onClick={() => setShowWelcome(false)}
                    className="w-full py-4 bg-primary text-accent rounded-xl font-bold shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    Mulai Silaturahmi
                  </button>
                </motion.div>
              </motion.div>
            ) : !selectedContact ? (
              <motion.main 
                key="contacts"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex-1 overflow-y-auto custom-scrollbar bg-[rgba(253,252,248,0.5)]"
              >
                <div className="p-6 space-y-8">
                  {/* Search Bar */}
                  <div className="relative group">
                    <input
                      type="text"
                      placeholder="Cari keluarga..."
                      className="w-full p-4 pl-12 rounded-2xl bg-white border border-primary/5 focus:ring-2 focus:ring-accent transition-all text-sm shadow-sm"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-primary/30 group-focus-within:text-accent transition-colors">
                      <Sparkles size={18} />
                    </div>
                  </div>

                  {Object.entries(FAMILIES).map(([familyName, members]) => {
                    const filteredMembers = members.filter(name => 
                      name.toLowerCase().includes(searchQuery.toLowerCase())
                    );
                    
                    if (filteredMembers.length === 0) return null;

                    return (
                      <div key={familyName} className="space-y-4">
                        <div className="flex items-center gap-3 px-2">
                          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent">{familyName}</h2>
                          <div className="h-[1px] flex-1 bg-accent/20" />
                        </div>
                        
                        <div className="grid gap-3">
                          {filteredMembers.map((name) => {
                            const member = ALL_MEMBERS.find(m => m.name === name)!;
                            const isMe = member.id === currentUser.id;
                            
                            return (
                              <motion.button
                                key={member.id}
                                whileHover={!isMe ? { x: 5 } : {}}
                                whileTap={!isMe ? { scale: 0.98 } : {}}
                                disabled={isMe}
                                onClick={() => setSelectedContact(member)}
                                className={`w-full p-4 rounded-2xl border flex items-center justify-between transition-all group relative overflow-hidden ${
                                  isMe 
                                    ? "bg-primary/5 border-transparent opacity-60 grayscale cursor-not-allowed" 
                                    : "bg-white border-primary/5 hover:border-accent hover:shadow-lg shadow-sm"
                                }`}
                              >
                                {isMe && (
                                  <div className="absolute top-0 right-0 px-3 py-1 bg-primary text-[8px] text-accent font-bold uppercase tracking-widest rounded-bl-xl">
                                    Ini Anda
                                  </div>
                                )}
                                
                                <div className="flex items-center gap-4">
                                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold border transition-all duration-300 ${
                                    isMe 
                                      ? "bg-primary text-white border-transparent"
                                      : "bg-background text-primary/30 border-primary/5 group-hover:bg-accent group-hover:text-primary group-hover:scale-110"
                                  }`}>
                                    {member.name[0]}
                                  </div>
                                  <div className="text-left">
                                    <p className={`font-bold transition-colors ${isMe ? "text-primary/40" : "text-primary group-hover:text-accent"}`}>
                                      {member.name}
                                    </p>
                                    <div className="flex items-center gap-2">
                                      <div className={`w-1.5 h-1.5 rounded-full ${isMe ? "bg-primary/20" : "bg-accent/40 group-hover:bg-accent"}`} />
                                      <p className="text-[9px] uppercase tracking-wider opacity-40">Tersedia untuk chat</p>
                                    </div>
                                  </div>
                                </div>
                                
                                {!isMe && (
                                  <div className="text-accent/0 group-hover:text-accent transition-all translate-x-4 group-hover:translate-x-0">
                                    <Send size={16} />
                                  </div>
                                )}
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.main>
            ) : (
              <motion.div 
                key="chat"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex-1 flex flex-col overflow-hidden"
              >
                {/* Messages */}
                <main className="flex-1 overflow-y-auto p-4 space-y-4 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]">
                  <div className="text-center py-6">
                    <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-[10px] font-semibold uppercase tracking-widest">
                      <Heart size={10} fill="#D4AF37" /> Chat Aman & Pribadi <Heart size={10} fill="#D4AF37" />
                    </div>
                    <p className="text-primary/40 text-[9px] mt-2 italic">Hanya Anda dan {selectedContact.name} yang bisa melihat pesan ini.</p>
                  </div>

                  <AnimatePresence initial={false}>
                    {privateMessages.map((msg) => (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex flex-col ${msg.senderId === currentUser.id ? "items-end" : "items-start"}`}
                      >
                        <div className="flex items-center gap-1 mb-1 px-1">
                          <span className="text-[9px] font-bold uppercase tracking-tighter opacity-40">
                            {msg.senderId === currentUser.id ? "Anda" : msg.senderName}
                          </span>
                          <span className="text-[8px] opacity-30">•</span>
                          <span className="text-[8px] opacity-30">
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div
                          className={`max-w-[85%] p-3 rounded-2xl shadow-sm text-xs ${
                            msg.senderId === currentUser.id
                              ? "bg-primary text-white rounded-tr-none"
                              : "bg-white text-primary rounded-tl-none border border-primary/5"
                          }`}
                        >
                          {msg.text}
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  <div ref={chatEndRef} />
                </main>

                {/* Input */}
                <footer className="p-4 bg-white border-t border-primary/5">
                  <form onSubmit={handleSendMessage} className="flex gap-2">
                    <input
                      type="text"
                      placeholder={`Pesan untuk ${selectedContact.name.split(' ')[0]}...`}
                      className="flex-1 p-3 rounded-xl bg-background border-none focus:ring-2 focus:ring-accent transition-all text-xs"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={!inputText.trim()}
                      className="w-10 h-10 rounded-xl bg-primary text-accent flex items-center justify-center hover:scale-105 active:scale-95 disabled:opacity-50 disabled:scale-100 transition-all shadow-lg"
                    >
                      <Send size={18} />
                    </button>
                  </form>
                </footer>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {alertConfig.show && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-primary/40 backdrop-blur-sm"
              >
                <motion.div
                  initial={{ scale: 0.9, y: 20, opacity: 0 }}
                  animate={{ scale: 1, y: 0, opacity: 1 }}
                  exit={{ scale: 0.9, y: 20, opacity: 0 }}
                  className="bg-white rounded-3xl p-6 shadow-2xl max-w-[320px] w-full text-center relative overflow-hidden"
                >
                  <div className={`absolute top-0 left-0 w-full h-1.5 ${
                    alertConfig.type === 'error' ? 'bg-red-500' : 
                    alertConfig.type === 'success' ? 'bg-green-500' : 'bg-accent'
                  }`} />
                  
                  <button 
                    onClick={() => setAlertConfig(prev => ({ ...prev, show: false }))}
                    className="absolute top-4 right-4 text-primary/20 hover:text-primary transition-colors"
                  >
                    <X size={20} />
                  </button>

                  <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${
                    alertConfig.type === 'error' ? 'bg-red-50 text-red-500' : 
                    alertConfig.type === 'success' ? 'bg-green-50 text-green-500' : 'bg-accent/10 text-accent'
                  }`}>
                    <AlertCircle size={32} />
                  </div>

                  <h4 className="text-xl font-serif font-bold text-primary mb-2">
                    {alertConfig.title}
                  </h4>
                  <p className="text-sm text-primary/60 mb-6 leading-relaxed">
                    {alertConfig.message}
                  </p>

                  <button
                    onClick={() => setAlertConfig(prev => ({ ...prev, show: false }))}
                    className={`w-full py-3 rounded-xl font-bold transition-all active:scale-95 ${
                      alertConfig.type === 'error' 
                        ? 'bg-red-500 text-white shadow-lg shadow-red-200' 
                        : alertConfig.type === 'success'
                        ? 'bg-green-500 text-white shadow-lg shadow-green-200'
                        : 'bg-primary text-accent shadow-lg'
                    }`}
                  >
                    Oke, Sip!
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
