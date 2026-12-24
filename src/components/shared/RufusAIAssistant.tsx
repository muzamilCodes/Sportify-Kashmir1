"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  X,
  Send,
  RotateCcw,
  Mic,
  MicOff,
  ShoppingCart,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import toast from "react-hot-toast";
import { resolveProductImage } from "@/lib/imageHelper";
import {
  STORE_CONFIG,
  calculateProductPricing,
  isProductInStock,
  buildWhatsAppUrl,
} from "@/lib/storeConfig";

interface DbProduct {
  _id: string;
  name: string;
  price: number;
  discount?: number;
  stock?: number;
  isAvailable?: boolean;
  isArchived?: boolean;
  onSale?: boolean;
  category?: { _id: string; name: string } | string;
  subcategory?: string;
  brand?: { _id: string; name: string } | string;
  description?: string;
  productImgUrls: string[];
  batSpecs?: {
    weightRange?: string;
    willowGrade?: string;
    grains?: string;
    handleType?: string;
    batSize?: string;
    pressing?: string;
    ballType?: string;
  };
}

interface BlogSummary {
  _id: string;
  postTitle: string;
}

interface RecommendedProduct {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  tag: string;
  image: string;
  specs?: string;
}

interface ActionLink {
  label: string;
  href: string;
  external?: boolean;
}

interface Message {
  id: string;
  sender: "rufus" | "user";
  text: string;
  comparison?: {
    itemA: { title: string; pros: string[] };
    itemB: { title: string; pros: string[] };
  };
  products?: RecommendedProduct[];
  actions?: ActionLink[];
  followUps?: string[];
  timestamp?: string;
}

interface RufusAIAssistantProps {
  isOpen: boolean;
  onClose: () => void;
}

function getFinalPrice(p: DbProduct): number {
  return calculateProductPricing(p.price, p.discount).finalPrice;
}

function extractBudgetMax(lower: string): number | null {
  const match =
    lower.match(/(?:under|below|less than|within|max|upto|up to|budget|tak)\s*₹?\s*(\d{3,5})/) ||
    lower.match(/₹\s*(\d{3,5})\s*(?:se kam|under|tak|below|max)/);
  if (match && match[1]) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val >= 100) return val;
  }
  return null;
}

function renderFormattedLine(line: string, lineIdx: number) {
  const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <span key={lineIdx} className="block min-h-[1em]">
      {tokens.map((tok, i) => {
        if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
          return (
            <strong key={i} className="font-bold">
              {tok.slice(2, -2)}
            </strong>
          );
        }
        if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
          return (
            <em key={i} className="italic">
              {tok.slice(1, -1)}
            </em>
          );
        }
        return <span key={i}>{tok}</span>;
      })}
    </span>
  );
}

function renderFormattedText(text: string) {
  return text.split("\n").map((line, idx) => renderFormattedLine(line, idx));
}

export default function RufusAIAssistant({ isOpen, onClose }: RufusAIAssistantProps) {
  const router = useRouter();
  const [dbProducts, setDbProducts] = useState<DbProduct[]>([]);
  const [blogGuides, setBlogGuides] = useState<BlogSummary[]>([]);
  const [codFee, setCodFee] = useState<number>(0);
  const [aiBadgeLabel, setAiBadgeLabel] = useState<string>("AI");
  const [fullAiEnabled, setFullAiEnabled] = useState<boolean>(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "init",
      sender: "rufus",
      text: `Salaam! I am **Sportify AI**, your smart assistant for **Sportify Kashmir (Handwara)**.\n\nSay **hello**, ask **anything** in English or Hinglish — cricket & sports tips, live product recommendations, sizing, bat care, delivery, COD, returns, or your order status!`,
      followUps: [
        "Hello! How are you?",
        "Best bat under ₹2500",
        "Kashmir vs English Willow",
        "Mera order kahan hai?",
      ],
      actions: [
        { label: "Take Bat Finder Quiz", href: "/bat-finder" },
        { label: "10% Combo Bundles", href: "/bundles" },
      ],
    },
  ]);

  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [addedCartIds, setAddedCartIds] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    let active = true;
    const loadStoreKnowledge = async () => {
      try {
        const [prodRes, settingRes, postRes, aiStatusRes] = await Promise.all([
          fetch(`${API_URL}/product/getAll?limit=200`).then((r) => r.json()).catch(() => null),
          fetch(`${API_URL}/admin/public/settings`).then((r) => r.json()).catch(() => null),
          fetch(`${API_URL}/posts/getAll`).then((r) => r.json()).catch(() => null),
          fetch(`${API_URL}/assistant/status`).then((r) => r.json()).catch(() => null),
        ]);
        if (!active) return;

        if (aiStatusRes?.success && aiStatusRes.data) {
          setFullAiEnabled(Boolean(aiStatusRes.data.fullAiEnabled));
          setAiBadgeLabel(aiStatusRes.data.fullAiEnabled ? "AI" : "Smart AI");
        }

        if (settingRes?.success && settingRes.data) {
          if (typeof settingRes.data.codFee === "number") {
            setCodFee(settingRes.data.codFee);
          }
        }

        const rawPosts = Array.isArray(postRes?.posts)
          ? postRes.posts
          : Array.isArray(postRes?.data)
          ? postRes.data
          : [];
        setBlogGuides(rawPosts.slice(0, 6));

        const rawList = Array.isArray(prodRes?.data)
          ? prodRes.data
          : prodRes?.data?.items || [];
        if (prodRes?.success && Array.isArray(rawList)) {
          const inStockList = rawList.filter((p: DbProduct) => isProductInStock(p));
          setDbProducts(inStockList);

          const topBat =
            inStockList.find((p: DbProduct) =>
              /\b(willow|bat)\b/i.test(`${p.name} ${p.description || ""}`)
            ) || inStockList[0];

          if (topBat) {
            const pricing = calculateProductPricing(topBat.price, topBat.discount);
            setMessages((prev) =>
              prev.map((m, idx) =>
                idx === 0
                  ? {
                      ...m,
                      products: [
                        {
                          id: topBat._id,
                          name: topBat.name,
                          price: pricing.finalPrice,
                          originalPrice: pricing.isDiscounted ? pricing.originalPrice : undefined,
                          tag: pricing.isDiscounted ? `-${pricing.discountPercent}%` : "Featured",
                          image: resolveProductImage(topBat),
                          specs:
                            topBat.batSpecs?.willowGrade ||
                            topBat.subcategory ||
                            "In Stock • Handwara Dispatch",
                        },
                      ],
                    }
                  : m
              )
            );
          }
        }
      } catch {
        // Keep static store guidance working even if offline
      }
    };

    void loadStoreKnowledge();
    return () => {
      active = false;
    };
  }, [API_URL]);

  const quickTopicCategories = [
    { label: "Willow Bats", query: "Best Kashmir Willow cricket bats" },
    { label: "Size & Weight", query: "What bat size and weight should I choose?" },
    { label: "Bat Care", query: "How to knock in and oil a Kashmir willow bat?" },
    { label: "Combo Deals", query: "Tell me about 10% combo bundles and deals" },
    { label: "Delivery & COD", query: "Shipping time, free shipping and COD policy" },
    { label: "Wholesale", query: "Academy and school wholesale bulk orders" },
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error("Voice input is not supported in this browser.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-IN";
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (e: any) => {
      const transcript = e.results[0][0].transcript;
      setInput(transcript);
      setIsListening(false);
      handleSend(transcript);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleAddToCart = async (product: RecommendedProduct, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      const token = localStorage.getItem("token");
      const cartId = localStorage.getItem("cartId");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_URL}/cart/addtoCart/${product.id}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ quantity: 1, cartId }),
      });

      const data = await res.json();
      if (data.success) {
        if (!token && data.data?._id) {
          localStorage.setItem("cartId", data.data._id);
        }
        setAddedCartIds((prev) => [...prev, product.id]);
        window.dispatchEvent(new Event("cartUpdated"));
        toast.success(`Added "${product.name}" to cart`);
      } else {
        toast.error(data.message || "Could not add item to cart.");
      }
    } catch {
      toast.error("Unable to add item right now. Please try again.");
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: Date.now().toString(),
        sender: "rufus",
        text: "Chat cleared! Say **hello** or ask me anything — cricket bats, sizes, sports tips, delivery, COD, or your order status.",
        followUps: [
          "Hello! Kaise ho?",
          "Best bat under ₹2500",
          "Leather vs Tennis ball bat",
          "Mera order kahan hai?",
        ],
      },
    ]);
  };

  // Scored product search across name, category, brand, description & batSpecs + optional max budget
  const matchDbProducts = useCallback(
    (keywords: string[], limit = 3, maxBudget: number | null = null): RecommendedProduct[] => {
      const cleanKeys = keywords
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length >= 2);

      const pool = maxBudget
        ? dbProducts.filter((p) => getFinalPrice(p) <= maxBudget)
        : dbProducts;

      const scored = pool
        .map((p) => {
          const catName = typeof p.category === "object" ? p.category?.name : p.category;
          const brandName = typeof p.brand === "object" ? p.brand?.name : p.brand;
          const specStr = p.batSpecs
            ? Object.values(p.batSpecs).filter(Boolean).join(" ")
            : "";
          const haystack = `${p.name} ${catName || ""} ${brandName || ""} ${p.subcategory || ""} ${p.description || ""} ${specStr}`.toLowerCase();

          let score = 0;
          for (const kw of cleanKeys) {
            if (p.name.toLowerCase().includes(kw)) score += 4;
            else if (haystack.includes(kw)) score += 2;
          }
          if (p.discount && p.discount > 0) score += 0.5;
          return { p, score };
        })
        .filter((item) => item.score > 0 || cleanKeys.length === 0)
        .sort((a, b) => b.score - a.score || getFinalPrice(a.p) - getFinalPrice(b.p));

      const chosen = (scored.length > 0 ? scored.map((s) => s.p) : pool).slice(0, limit);

      return chosen.map((p) => {
        const pricing = calculateProductPricing(p.price, p.discount);
        const specHint = [p.batSpecs?.willowGrade, p.batSpecs?.batSize, p.batSpecs?.weightRange]
          .filter(Boolean)
          .join(" • ");
        return {
          id: p._id,
          name: p.name,
          price: pricing.finalPrice,
          originalPrice: pricing.isDiscounted ? pricing.originalPrice : undefined,
          tag: pricing.isDiscounted ? `-${pricing.discountPercent}%` : "In Stock",
          image: resolveProductImage(p),
          specs: specHint || p.subcategory || "Verified In-Stock Gear",
        };
      });
    },
    [dbProducts]
  );

  const navigateAction = (href: string, external?: boolean) => {
    if (external) {
      window.open(href, "_blank", "noopener,noreferrer");
      return;
    }
    onClose();
    router.push(href);
  };

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || isTyping) return;

    const historyPayload = messages
      .filter((m) => m.id !== "init")
      .slice(-10)
      .map((m) => ({
        role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
        content: m.text,
      }));

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setIsTyping(true);

    // 1. Primary path: call backend conversational AI (/assistant/chat)
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_URL}/assistant/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({ message: query, history: historyPayload }),
        signal: AbortSignal.timeout(15_000),
      });

      if (res.ok) {
        const json = await res.json();
        const ai = json?.data;
        if (json?.success && ai?.reply) {
          if (typeof ai.fullAiEnabled === "boolean") {
            setFullAiEnabled(ai.fullAiEnabled);
            setAiBadgeLabel(ai.fullAiEnabled ? "AI" : "Smart AI");
          }
          const products: RecommendedProduct[] | undefined = Array.isArray(ai.products) && ai.products.length > 0
            ? ai.products.map((p: RecommendedProduct) => ({
                ...p,
                image: resolveProductImage(p.image),
              }))
            : undefined;
          const botMsg: Message = {
            id: (Date.now() + 1).toString(),
            sender: "rufus",
            text: ai.reply,
            comparison: ai.comparison,
            products,
            actions: Array.isArray(ai.actions) && ai.actions.length > 0 ? ai.actions : undefined,
            followUps: Array.isArray(ai.followUps) ? ai.followUps : [],
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          };
          setMessages((prev) => [...prev, botMsg]);
          setIsTyping(false);
          return;
        }
      }
    } catch {
      // Fall through cleanly to local offline assistant when backend is unreachable
    }

    // 2. Offline fallback if backend is unreachable
    const lower = query.toLowerCase();
    const budgetMax = extractBudgetMax(lower);
    let replyText = "";
    let products: RecommendedProduct[] | undefined;
    let actions: ActionLink[] | undefined;
    let followUps: string[] = [];
    let comparison: Message["comparison"] | undefined;

    if (/^(hi+|hello+|helo+|hlo+|hey+|hy+|sala+m\w*|assalam\w*|aslam\w*|aoa|namaste|good\s*(morning|afternoon|evening|night))\b/i.test(lower)) {
      replyText = /\b(assalam\w*|aslam\w*|salam\w*|sala+m\w*|aoa)\b/i.test(lower)
        ? "**Wa Alaikum Assalam!** 😊 Welcome to **Sportify Kashmir (Handwara)**! Ask me about bats, sizes, care, delivery, COD, or any sports question."
        : "**Hello!** 👋 Welcome to **Sportify Kashmir (Handwara)**! Ask me about Kashmir willow bats, budget deals, bat care, delivery, COD, or your orders.";
      followUps = ["Best bat under ₹2500", "Kashmir vs English Willow", "Shipping & COD fee"];
      actions = [{ label: "Shop All Products", href: "/products" }];
    } else if (/\b(how are you|kaise ho|kya haal|what'?s up)\b/i.test(lower)) {
      replyText = "Main bilkul badhiya hoon! 😄 Bataiye aaj kis sports gear ya sawal mein madad karoon?";
      followUps = ["Best bat under ₹2500", "All products", "Shipping & COD info"];
    } else if (/\b(thank|thanks|shukriya|dhanyavad)\b/i.test(lower)) {
      replyText = "Aapka bahut shukriya! 😊 Koi bhi aur help chahiye ho to pooch lena.";
    } else if (
      lower.includes("kashmir vs english") ||
      lower.includes("english willow") ||
      lower.includes("willow vs") ||
      (lower.includes("difference") && lower.includes("willow"))
    ) {
      replyText = "Side-by-side comparison for players choosing between **Kashmir Willow** and **English Willow**:";
      comparison = {
        itemA: {
          title: "Kashmir Willow (Handwara)",
          pros: [
            "Denser, tougher timber built for heavy match & tennis impact",
            "Handles Kashmir cold & damp pitch conditions reliably",
            "Ideal for club players & all-rounders",
            "Great value across Grade 1 / 2 / 3 clefts",
          ],
        },
        itemB: {
          title: "English Willow (Pro)",
          pros: [
            "Lighter natural density with crisp ping & rebound",
            "Softer fibers tailored for season leather match balls",
            "Requires regular knocking-in & anti-scuff sheet care",
            "Higher tournament price bracket",
          ],
        },
      };
      products = matchDbProducts(["willow", "bat", "cricket"], 2, budgetMax);
      actions = [{ label: "Compare Saved Products", href: "/compare" }];
      followUps = ["Leather ball vs heavy tennis bat", "Bat size & weight guide"];
    } else if (
      lower.includes("size") ||
      lower.includes("height") ||
      lower.includes("weight") ||
      lower.includes("grade")
    ) {
      replyText =
        "**Cricket Bat Size Guide:** Size 4–5 (4'6\"–5'0\"), Size 6 (5'0\"–5'3\"), Harrow (5'3\"–5'6\"), Short Handle/SH (5'6\"–6'1\"), Long Handle/LH (6'1\"+).";
      products = matchDbProducts(["bat", "willow", "cricket"], 2, budgetMax);
      actions = [{ label: "Bat Finder Quiz", href: "/bat-finder" }];
    } else if (lower.includes("knock") || lower.includes("oil") || lower.includes("care")) {
      replyText =
        "**Bat Care:** Apply light raw linseed oil (dry 24h), knock in edges & face for 45–60 min, fit an anti-scuff sheet + toe guard, and store in a cool dry room.";
      const carePost = blogGuides.find((b) => /knock|oil|care|bat|willow|maint/i.test(b.postTitle || ""));
      actions = [
        ...(carePost ? [{ label: `Read: ${carePost.postTitle.slice(0, 28)}...`, href: `/blog/${carePost._id}` }] : []),
        { label: "All Care Guides", href: "/blog" },
      ];
    } else if (lower.includes("order") || lower.includes("return") || lower.includes("refund")) {
      replyText =
        "Track orders & download invoices in **My Orders**. Eligible products have a **7-day replacement guarantee**, and approved Razorpay refunds credit in **5–7 working days** (Wallet orders instantly).";
      actions = [
        { label: "My Orders", href: "/orders" },
        { label: "Return Policy", href: "/return-policy" },
      ];
    } else if (lower.includes("delivery") || lower.includes("shipping") || lower.includes("cod") || lower.includes("payment")) {
      const codLine = codFee > 0 ? `COD (₹${codFee} fee)` : "Free COD";
      replyText = `**Shipping (${STORE_CONFIG.dispatchOrigin}):** Kashmir 1–3 days, Jammu 2–4 days, Rest of India 4–7 days. Payments: ${codLine}, UPI & Cards via Razorpay.`;
      actions = [{ label: "Shipping Policy", href: "/shipping-policy" }];
    } else {
      const tokens = lower
        .replace(/[^\w\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 2);
      products = matchDbProducts(tokens.length > 0 ? tokens : [lower], 3, budgetMax);
      replyText = products.length > 0
        ? `Here are matching in-stock items for **"${query}"**:`
        : `I'm temporarily having trouble reaching the AI server for **"${query}"**. Please try again in a moment or message our Handwara team on WhatsApp:`;
      actions = [
        { label: "Browse All Products", href: "/products" },
        { label: "Ask on WhatsApp", href: buildWhatsAppUrl(`Assalamu Alaikum! Looking for: ${query}`), external: true },
      ];
    }

    const botMsg: Message = {
      id: (Date.now() + 1).toString(),
      sender: "rufus",
      text: replyText,
      comparison,
      products,
      actions,
      followUps,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, botMsg]);
    setIsTyping(false);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col justify-end sm:items-center sm:justify-center bg-[#0F172A]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Sportify AI Assistant"
    >
      <div className="bg-white dark:bg-[#0B1120] w-full sm:max-w-xl h-[100dvh] sm:h-[680px] sm:rounded-3xl flex flex-col shadow-2xl border-0 sm:border sm:border-slate-200 dark:sm:border-slate-800 overflow-hidden">
        {/* ─── Top Navy Header ─── */}
        <div className="bg-[#0F172A] text-white px-4 py-3.5 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F97316] flex items-center justify-center text-[#0F172A] shrink-0">
              <Sparkles size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold tracking-tight text-white truncate">
                  Sportify Assistant
                </span>
                <span className="text-[10px] bg-[#F97316]/20 border border-[#F97316]/40 text-[#F97316] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                  {aiBadgeLabel}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 block truncate">
                {dbProducts.length > 0
                  ? `${fullAiEnabled ? "Full AI" : "Smart AI"} • ${dbProducts.length} in-stock items • Handwara`
                  : `${fullAiEnabled ? "Full AI" : "Smart AI"} • Handwara Sports Assistant`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleResetChat}
              title="Reset Chat"
              aria-label="Reset chat"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <RotateCcw size={16} />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Close Sportify Assistant"
              aria-label="Close Sportify Assistant"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ─── Quick Topic Chips Strip ─── */}
        <div className="px-3 py-2.5 bg-[#FAFAFA] dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto scrollbar-none shrink-0">
          {quickTopicCategories.map((cat, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSend(cat.query)}
              className="whitespace-nowrap px-3 py-1.5 rounded-full bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 text-xs font-semibold hover:border-[#F97316] hover:text-[#F97316] transition shrink-0 cursor-pointer"
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* ─── Messages Area ─── */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FAFAFA] dark:bg-[#0B1120]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[86%] p-3.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed ${
                  msg.sender === "user"
                    ? "bg-[#F97316] text-[#0F172A] font-semibold rounded-tr-xs"
                    : "bg-white dark:bg-[#131C2E] text-[#0F172A] dark:text-slate-100 rounded-tl-xs border border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="space-y-1">{renderFormattedText(msg.text)}</div>

                {msg.comparison && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-700">
                    <div className="bg-[#FAFAFA] dark:bg-[#0F172A] p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                      <h5 className="font-bold text-xs text-[#F97316] mb-1.5">
                        {msg.comparison.itemA.title}
                      </h5>
                      <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                        {msg.comparison.itemA.pros.map((p, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 size={12} className="text-[#F97316] shrink-0 mt-0.5" />
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-[#FAFAFA] dark:bg-[#0F172A] p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                      <h5 className="font-bold text-xs text-[#0F172A] dark:text-white mb-1.5">
                        {msg.comparison.itemB.title}
                      </h5>
                      <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                        {msg.comparison.itemB.pros.map((p, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 size={12} className="text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {msg.timestamp && (
                  <span
                    className={`block text-[10px] mt-1.5 ${
                      msg.sender === "user" ? "text-[#0F172A]/70 text-right" : "text-slate-400"
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                )}
              </div>

              {/* Action Deep-Links */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2 max-w-[90%]">
                  {msg.actions.map((act, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => navigateAction(act.href, act.external)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F172A] dark:bg-[#F97316] text-white dark:text-[#0F172A] text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                    >
                      <span>{act.label}</span>
                      {act.external ? <ExternalLink size={12} /> : <ArrowRight size={12} />}
                    </button>
                  ))}
                </div>
              )}

              {/* Recommended Product Cards */}
              {msg.products && msg.products.length > 0 && (
                <div className="mt-2.5 space-y-2 w-full max-w-[90%] sm:max-w-[86%]">
                  {msg.products.map((p) => {
                    const isAdded = addedCartIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        className="bg-white dark:bg-[#131C2E] p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 hover:border-[#F97316] transition group"
                      >
                        <Link
                          href={`/product/${p.id}`}
                          onClick={onClose}
                          className="w-14 h-14 rounded-xl bg-[#F4F4F5] dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center"
                        >
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </Link>

                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-bold text-[#F97316] uppercase tracking-wide">
                            {p.tag}
                          </span>
                          <Link href={`/product/${p.id}`} onClick={onClose}>
                            <h4 className="text-xs font-semibold text-[#0F172A] dark:text-white truncate group-hover:text-[#F97316] transition-colors">
                              {p.name}
                            </h4>
                          </Link>
                          {p.specs && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {p.specs}
                            </p>
                          )}
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                              ₹{p.price.toLocaleString("en-IN")}
                            </span>
                            {p.originalPrice && (
                              <span className="text-[10px] text-slate-400 line-through">
                                ₹{p.originalPrice.toLocaleString("en-IN")}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleAddToCart(p, e)}
                          className={`min-w-[40px] min-h-[40px] rounded-xl transition cursor-pointer shrink-0 flex items-center justify-center ${
                            isAdded
                              ? "bg-[#F97316] text-[#0F172A]"
                              : "bg-[#0F172A] dark:bg-[#F97316] text-white dark:text-[#0F172A] hover:opacity-90"
                          }`}
                          title={isAdded ? "Added to Cart" : "Add to Cart"}
                          aria-label={isAdded ? "Added to cart" : `Add ${p.name} to cart`}
                        >
                          {isAdded ? <CheckCircle2 size={16} /> : <ShoppingCart size={16} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Dynamic Follow-up Prompt Pills */}
              {msg.followUps && msg.followUps.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5 max-w-[90%]">
                  {msg.followUps.map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="text-[11px] font-semibold px-3 py-1 rounded-full bg-white dark:bg-[#131C2E] text-[#0F172A] dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-[#F97316] hover:text-[#F97316] transition cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {isTyping && (
            <div className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#131C2E] text-xs w-fit border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">Thinking</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] animate-bounce [animation-delay:0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] animate-bounce [animation-delay:0.3s]" />
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ─── Bottom Input Bar (16px font prevents iOS zoom) ─── */}
        <div className="p-3 bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 safe-bottom shrink-0">
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition cursor-pointer shrink-0 ${
              isListening
                ? "bg-[#DC2626] text-white animate-pulse"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#F97316]"
            }`}
            title="Ask Sportify Assistant with Voice"
            aria-label="Voice input"
          >
            {isListening ? <MicOff size={17} /> : <Mic size={17} />}
          </button>

          <input
            type="text"
            placeholder={isListening ? "Listening..." : "Say hello or ask anything..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            className="flex-1 min-w-0 px-4 py-2.5 text-base sm:text-xs bg-slate-100 dark:bg-slate-800 rounded-xl text-[#0F172A] dark:text-white placeholder-slate-400 outline-none border border-transparent focus:border-[#F97316] transition"
          />

          <button
            type="button"
            onClick={() => handleSend()}
            disabled={isTyping || (!input.trim() && !isListening)}
            aria-label="Send message"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] disabled:opacity-40 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
