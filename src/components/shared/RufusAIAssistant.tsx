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
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(
    STORE_CONFIG.freeShippingThreshold
  );
  const [codFee, setCodFee] = useState<number>(0);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "init",
      sender: "rufus",
      text: `Salaam! I am **Sportify Assistant**, trained on our live Handwara inventory, Kashmir willow bat specs, sizing, care guides, delivery, and orders.\n\nAsk me anything — e.g. *"Best leather bat under ₹2500"*, *"Bat size for 5'8\" player"*, *"How to knock in a bat"*, or *"COD & delivery time"*.`,
      followUps: [
        "Best bat for leather ball",
        "Kashmir vs English Willow",
        "Bat size & weight guide",
        "Shipping, COD & returns",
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
        const [prodRes, settingRes, postRes] = await Promise.all([
          fetch(`${API_URL}/product/getAll?limit=200`).then((r) => r.json()).catch(() => null),
          fetch(`${API_URL}/admin/public/settings`).then((r) => r.json()).catch(() => null),
          fetch(`${API_URL}/posts/getAll`).then((r) => r.json()).catch(() => null),
        ]);
        if (!active) return;

        if (settingRes?.success && settingRes.data) {
          if (typeof settingRes.data.freeShippingThreshold === "number") {
            setFreeShippingThreshold(settingRes.data.freeShippingThreshold);
          }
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
        text: "Chat cleared. Ask me about Kashmir willow bats, sizes, care, delivery, or track your order!",
        followUps: [
          "Best bat under ₹2500",
          "Leather vs Tennis ball bat",
          "Track my order & returns",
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

  const handleSend = (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput("");
    setIsTyping(true);

    setTimeout(() => {
      const lower = query.toLowerCase();
      const budgetMax = extractBudgetMax(lower);
      let replyText = "";
      let products: RecommendedProduct[] | undefined;
      let actions: ActionLink[] | undefined;
      let followUps: string[] = [];
      let comparison: Message["comparison"] | undefined;

      // 1. Greeting / Capabilities
      if (/^(hi|hello|hey|salaam|assalam|salam|namaste|help|start)\b/i.test(lower)) {
        replyText =
          "Wa Alaikum Assalam! Here is how I can help you right away:\n• **Bat & Gear Finder** by ball type, height, weight, or budget (e.g. *'bat under ₹2000'*)\n• **Bat Care** (knocking-in, oiling, moisture storage)\n• **Delivery, COD & UPI** checks + live order tracking\n• **10% Combo Bundles** & **Academy Wholesale**";
        followUps = [
          "Best bat under ₹2500",
          "Kashmir vs English Willow",
          "How to knock in a bat",
          "Shipping & COD fee",
        ];
        actions = [
          { label: "Open Bat Finder Quiz", href: "/bat-finder" },
          { label: "Shop All Products", href: "/products" },
        ];
      }
      // 2. Kashmir vs English Willow
      else if (
        lower.includes("kashmir vs english") ||
        lower.includes("english willow") ||
        lower.includes("willow vs") ||
        (lower.includes("difference") && lower.includes("willow"))
      ) {
        replyText =
          "Side-by-side comparison for players choosing between **Kashmir Willow** and **English Willow**:";
        comparison = {
          itemA: {
            title: "Kashmir Willow (Sangam)",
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
        followUps = [
          "Leather ball vs heavy tennis bat",
          "Bat size & weight guide",
          "How to knock in & oil a bat",
        ];
      }
      // 3. Leather vs Tennis Ball Bats
      else if (
        (lower.includes("leather") && lower.includes("tennis")) ||
        lower.includes("heavy tennis") ||
        lower.includes("soft tennis")
      ) {
        replyText = "Choosing between a **Leather Ball** and **Tennis Ball** Kashmir Willow blade:";
        comparison = {
          itemA: {
            title: "Leather Ball Bat",
            pros: [
              "Double-pressed dense face to withstand 156g cork/leather balls",
              "Thick 38–42mm edges + pronounced spine",
              "Needs 4,000–6,000 mallet knocks before match play",
            ],
          },
          itemB: {
            title: "Heavy / Soft Tennis Bat",
            pros: [
              "Lighter blade scoop/profile for fast swing speed",
              "Wider sweet spot tuned for Nivia/Cosco heavy tennis",
              "Ready to play quickly with minimal knocking",
            ],
          },
        };
        const kw = lower.includes("tennis") ? ["tennis", "bat", "willow"] : ["leather", "bat", "willow"];
        products = matchDbProducts(kw, 3, budgetMax);
        actions = [{ label: "Take 60s Bat Finder Quiz", href: "/bat-finder" }];
        followUps = ["Bat size for my height", "Custom name on bat (+₹199)"];
      }
      // 4. Size, Age, Height & Weight / Handle Guide
      else if (
        lower.includes("size") ||
        lower.includes("height") ||
        lower.includes("age") ||
        lower.includes("weight") ||
        lower.includes("harrow") ||
        lower.includes("short handle") ||
        lower.includes("long handle") ||
        lower.includes("grains") ||
        lower.includes("grade") ||
        lower.includes("gram")
      ) {
        replyText =
          "**Cricket Bat Size, Height & Weight Guide:**\n• **Size 4–5 (Age 8–11 | 4'6\"–5'0\"):** ~850g–980g\n• **Size 6 (Age 11–13 | 5'0\"–5'3\"):** ~980g–1050g\n• **Harrow (Age 12–14 | 5'3\"–5'6\"):** ~1060g–1120g\n• **Short Handle / SH (5'6\"–6'1\"):** Standard adult — Light `1140g–1170g`, Balanced `1180g–1220g`, Power `1230g+`\n• **Long Handle / LH (6'1\"+):** Extra 1-inch cane reach.\n\n**Grades:** Grade 1 has straight clean 7–10+ grains & minimal blemish; Grade 2/3 offer the same durable willow punch at lower prices.";
        products = matchDbProducts(["bat", "willow", "cricket"], 2, budgetMax);
        actions = [
          { label: "Bat Finder Quiz", href: "/bat-finder" },
          { label: "View Size Guide", href: "/size-guide" },
        ];
        followUps = ["How to knock in & oil a bat?", "Show Kashmir Willow bats"];
      }
      // 5. Bat Care: Knocking, Oiling, Storing
      else if (
        lower.includes("knock") ||
        lower.includes("oil") ||
        lower.includes("linseed") ||
        lower.includes("care") ||
        lower.includes("maintain") ||
        lower.includes("crack") ||
        lower.includes("toe guard") ||
        lower.includes("store")
      ) {
        replyText =
          "**Kashmir Willow Bat Care Steps:**\n1. **Oiling:** Apply 1–2 teaspoons of *raw linseed oil* lightly on face, edges, and back (avoiding the splice & labels). Let dry horizontally for 24 hrs.\n2. **Knocking-In:** Gently tap edges, toe, and face with a wooden bat mallet for ~45–60 mins total over 2–3 days before hitting hard leather balls.\n3. **Protection:** Fit an anti-scuff sheet + rubber **toe guard** to block damp pitch moisture.\n4. **Storage:** Store flat or upright in a cool dry room — never inside a hot car trunk or damp shed.";
        const carePost = blogGuides.find((b) =>
          /knock|oil|care|bat|willow|maint/i.test(b.postTitle || "")
        );
        actions = [
          ...(carePost
            ? [{ label: `Read: ${carePost.postTitle.slice(0, 28)}...`, href: `/blog/${carePost._id}` }]
            : []),
          { label: "All Care & Maintenance Guides", href: "/blog" },
        ];
        followUps = ["Show Combo Kits (Bat + Toe Guard)", "Best leather ball bat"];
      }
      // 6. Customization (Name / Sticker +₹199)
      else if (
        lower.includes("custom") ||
        lower.includes("name") ||
        lower.includes("sticker") ||
        lower.includes("print")
      ) {
        replyText =
          "**Custom Bat Name / Sticker Add-On (+₹199):**\nOn eligible cricket bats, open any bat's product page and enter your **Custom Name (up to 24 characters)** before tapping *Add to Cart*. Our Handwara workshop applies it before dispatch.";
        products = matchDbProducts(["bat", "willow"], 2, budgetMax);
        followUps = ["Build 10% Combo Bundle", "Delivery time for custom bats"];
      }
      // 7. Combo Bundles & Kits
      else if (
        lower.includes("bundle") ||
        lower.includes("combo") ||
        lower.includes("kit")
      ) {
        replyText =
          "**Complete Match Kit Combo (Save 10%):**\nPick any in-stock Kashmir Willow bat and pair it with a Grip, Match Ball, and Toe Guard in our Bundle Builder for an automatic **10% combo savings**.";
        actions = [{ label: "Open Combo Bundle Builder", href: "/bundles" }];
        products = matchDbProducts(["bat", "ball", "grip", "kit"], 3, budgetMax);
        followUps = ["Show today's deals", "Shipping & COD policy"];
      }
      // 8. Wholesale / Academies / Bulk
      else if (
        lower.includes("wholesale") ||
        lower.includes("bulk") ||
        lower.includes("academy") ||
        lower.includes("school") ||
        lower.includes("club") ||
        lower.includes("team")
      ) {
        replyText =
          "**Academy, School & Club Wholesale:**\nWe supply bulk Kashmir Willow bats, match balls, stumps, and team jerseys across Kashmir & India with volume pricing.";
        actions = [
          { label: "Open Wholesale Enquiry", href: "/wholesale" },
          {
            label: "WhatsApp Bulk Desk",
            href: buildWhatsAppUrl("Assalamu Alaikum! I need academy/school bulk wholesale pricing."),
            external: true,
          },
        ];
        followUps = ["Show cricket bats", "Delivery times"];
      }
      // 9. Orders, Tracking, Returns, Invoice
      else if (
        lower.includes("track") ||
        lower.includes("order") ||
        lower.includes("return") ||
        lower.includes("replace") ||
        lower.includes("refund") ||
        lower.includes("cancel") ||
        lower.includes("invoice") ||
        lower.includes("bill")
      ) {
        replyText =
          "**Orders, Tracking & 7-Day Replacement Policy:**\n• **Live Tracking & Invoice:** Open **My Orders** to track dispatch status in real time and download your order invoice.\n• **Returns:** Covered by our **7-Day Replacement Guarantee** on unused items in original packaging.\n• **Cancellation:** Eligible pending orders can be cancelled straight from your order details page.";
        actions = [
          { label: "Track My Orders", href: "/orders" },
          { label: "7-Day Return Policy", href: "/return-policy" },
        ];
        followUps = ["Delivery times & COD fee", "Chat on WhatsApp"];
      }
      // 10. Delivery, Shipping, Pincode, COD & UPI Payments
      else if (
        lower.includes("srinagar") ||
        lower.includes("handwara") ||
        lower.includes("delivery") ||
        lower.includes("pincode") ||
        lower.includes("shipping") ||
        lower.includes("cod") ||
        lower.includes("cash") ||
        lower.includes("upi") ||
        lower.includes("razorpay") ||
        lower.includes("gpay") ||
        lower.includes("phonepe") ||
        lower.includes("paytm") ||
        lower.includes("payment")
      ) {
        const codLine =
          codFee > 0
            ? `Cash on Delivery (COD, ₹${codFee} handling fee)`
            : "Cash on Delivery (COD, no extra fee)";
        replyText = `**Shipping & Payment Info (${STORE_CONFIG.dispatchOrigin}):**\n• **Kashmir Valley:** 1–3 Business Days.\n• **Jammu Region:** 2–4 Business Days.\n• **Rest of India:** 4–7 Business Days.\n• **Free Shipping:** Orders above **₹${freeShippingThreshold.toLocaleString("en-IN")}**.\n• **Payments:** ${codLine}, UPI (Google Pay, PhonePe, Paytm), Cards & Wallet.`;
        actions = [
          { label: "View Shipping Policy", href: "/shipping-policy" },
          { label: "Go to Cart", href: "/cart" },
        ];
        followUps = ["Track my order", "Show deals under ₹2000"];
      }
      // 11. Deals, Coupons, Spin & Win
      else if (
        lower.includes("deal") ||
        lower.includes("discount") ||
        lower.includes("offer") ||
        lower.includes("sale") ||
        lower.includes("coupon") ||
        lower.includes("spin") ||
        lower.includes("cheap") ||
        lower.includes("sasta")
      ) {
        const discounted = dbProducts.filter((p) => {
          const matchesBudget = budgetMax ? getFinalPrice(p) <= budgetMax : true;
          return matchesBudget && (p.discount || 0) > 0;
        });
        replyText = budgetMax
          ? `Here are live discounted items under **₹${budgetMax.toLocaleString("en-IN")}**:`
          : "Here are live discounted products currently in stock (plus try our **Spin & Win** reward button or **10% Combo Bundles**!):";
        products = (discounted.length > 0 ? discounted : dbProducts)
          .slice(0, 3)
          .map((p) => {
            const pricing = calculateProductPricing(p.price, p.discount);
            return {
              id: p._id,
              name: p.name,
              price: pricing.finalPrice,
              originalPrice: pricing.isDiscounted ? pricing.originalPrice : undefined,
              tag: pricing.isDiscounted ? `-${pricing.discountPercent}%` : "Deal",
              image: resolveProductImage(p),
              specs: p.subcategory || "In Stock",
            };
          });
        actions = [
          { label: "Explore All Deals", href: "/sale" },
          { label: "Build Combo Bundle (10% Off)", href: "/bundles" },
        ];
        followUps = ["Show Kashmir Willow bats", "Free shipping threshold"];
      }
      // 12. Human Support / Contact / WhatsApp
      else if (
        lower.includes("whatsapp") ||
        lower.includes("phone") ||
        lower.includes("call") ||
        lower.includes("contact") ||
        lower.includes("human") ||
        lower.includes("agent") ||
        lower.includes("support")
      ) {
        replyText =
          "You can reach our Handwara team directly on **WhatsApp (+91 9682645127)** or via our Contact page for instant bat photos, custom sizing, or order assistance.";
        actions = [
          {
            label: "Chat on WhatsApp (+91 9682645127)",
            href: buildWhatsAppUrl("Assalamu Alaikum Sportify Kashmir! Need help from Sportify Assistant."),
            external: true,
          },
          { label: "Contact Page", href: "/contact" },
        ];
        followUps = ["Shipping & COD info", "Track my order"];
      }
      // 13. Budget or Category/Catalog Keyword Match (handles "bat under 2000", "gym", "football", "badminton", "shoes", etc.)
      else {
        const stopWords = new Set([
          "show",
          "me",
          "best",
          "for",
          "the",
          "and",
          "with",
          "under",
          "below",
          "above",
          "from",
          "want",
          "need",
          "buy",
          "price",
          "chahiye",
          "kaunsa",
          "hai",
          "in",
          "of",
          "to",
          "a",
        ]);
        const tokens = lower
          .replace(/[^\w\s]/g, " ")
          .split(/\s+/)
          .filter((w) => w.length >= 2 && !stopWords.has(w) && !/^\d+$/.test(w));

        products = matchDbProducts(tokens.length > 0 ? tokens : [lower], 3, budgetMax);

        if (budgetMax && products.length > 0) {
          replyText = `Here are the best in-stock matches under **₹${budgetMax.toLocaleString("en-IN")}** for *"${query}"*:`;
        } else if (products.length > 0) {
          replyText = `Here are matching in-stock items from our live catalog for **"${query}"**:`;
        } else {
          replyText = `I couldn't find an exact in-stock match for **"${query}"**${
            budgetMax ? ` under ₹${budgetMax.toLocaleString("en-IN")}` : ""
          }. Browse our full catalog or chat with our Handwara team on WhatsApp:`;
          actions = [
            { label: "Browse All Products", href: "/products" },
            {
              label: "Ask on WhatsApp",
              href: buildWhatsAppUrl(`Assalamu Alaikum! Looking for: ${query}`),
              external: true,
            },
          ];
        }

        followUps = [
          "Kashmir vs English Willow",
          "Bat size & weight guide",
          "Delivery & COD details",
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
    }, 450);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col justify-end sm:items-center sm:justify-center bg-[#0F172A]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Sportify Assistant Guide"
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
                  Guide
                </span>
              </div>
              <span className="text-[11px] text-slate-400 block truncate">
                {dbProducts.length > 0
                  ? `${dbProducts.length} in-stock products indexed • Handwara`
                  : "Handwara Sports Gear Helper"}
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
            <div className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#131C2E] text-xs w-32 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">Assistant</span>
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
            placeholder={isListening ? "Listening..." : "Ask about bats, budget, care, delivery..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            className="flex-1 min-w-0 px-4 py-2.5 text-base sm:text-xs bg-slate-100 dark:bg-slate-800 rounded-xl text-[#0F172A] dark:text-white placeholder-slate-400 outline-none border border-transparent focus:border-[#F97316] transition"
          />

          <button
            type="button"
            onClick={() => handleSend()}
            disabled={!input.trim() && !isListening}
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
