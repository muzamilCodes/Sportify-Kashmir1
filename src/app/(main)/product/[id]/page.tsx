"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ShoppingCart,
  Heart,
  Share2,
  Truck,
  Shield,
  RotateCcw,
  Star,
  ChevronLeft,
  ChevronRight,
  Check,
  Minus,
  Plus,
  Facebook,
  Twitter,
  Linkedin,
  AlertCircle,
  Package,
  Tag,
  Zap,
  ThumbsUp,
  Award,
  Bell,
  MapPin,
  MessageCircle,
  Sparkles,
  X,
  Loader2,
  ZoomIn,
  GitCompare,
} from "lucide-react";
import toast from "react-hot-toast";
import { resolveProductImage } from "@/lib/imageHelper";
import ProductImage from "@/components/ProductImage";
import RecentlyViewed from "@/components/RecentlyViewed";
import { cachedJson, getCachedJson } from "@/lib/clientCache";
import { ProductDetailSkeleton } from "@/components/shared/SkeletonLoaders";
import PriceDisplay from "@/components/shared/PriceDisplay";
import {
  STORE_CONFIG,
  calculateProductPricing,
  formatInr,
  isProductInStock,
  buildWhatsAppUrl,
  getSavedLocation,
  saveLocationSelection,
} from "@/lib/storeConfig";

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

const ProductCard = dynamic(() => import("@/components/ProductCard"), {
  loading: () => <div className="h-80 rounded-xl bg-gray-100 animate-pulse" />,
});

const PrimeMembershipModal = dynamic(() => import("@/components/shared/PrimeMembershipModal"), {
  ssr: false,
});

const Product3DViewer = dynamic(() => import("@/components/shared/Product3DViewer"), {
  ssr: false,
});

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  discount?: number;
  productImgUrls: string[];
  colors: string[];
  sizes: string[];
  isAvailable: boolean;
  stock: number;
  category?: { _id: string; name: string } | string;
  brand?: { _id: string; name: string } | string;
  tags: string[];
  onSale?: boolean;
  returnPolicy?: "return_policy" | "not_returnable";
  batSpecs?: {
    weightRange?: string;
    willowGrade?: string;
    grains?: string;
    handleType?: string;
    batSize?: string;
    pressing?: string;
    ballType?: string;
  };
  createdAt: string;
}

interface RelatedProduct {
  _id: string;
  name: string;
  price: number;
  discount?: number;
  productImgUrls: string[];
  stock: number;
  isAvailable: boolean;
  isArchived?: boolean;
  category?: { _id: string; name: string } | string | null;
  subcategory?: string;
  tags?: string[];
}

interface Review { _id: string; rating: number; title?: string; comment: string; images?: string[]; isVerifiedPurchase?: boolean; createdAt: string; user?: { username?: string } }

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = (params?.id as string) || "";

  const [product, setProduct] = useState<Product | null>(() => {
    if (typeof window !== "undefined" && productId) {
      const cached =
        getCachedJson<any>(`${API_URL}/product/get/${productId}`) ||
        getCachedJson<any>(`preview:${API_URL}/product/get/${productId}`);
      if (cached?.success && cached.data) {
        return {
          ...cached.data,
          stock: Number(cached.data.stock ?? 0),
        };
      }
    }
    return null;
  });
  const [relatedProducts, setRelatedProducts] = useState<RelatedProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window !== "undefined" && productId) {
      const cached =
        getCachedJson<any>(`${API_URL}/product/get/${productId}`) ||
        getCachedJson<any>(`preview:${API_URL}/product/get/${productId}`);
      if (cached?.success && cached.data) return false;
    }
    return true;
  });
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [includeBatCustom, setIncludeBatCustom] = useState(false);
  const [batCustomName, setBatCustomName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [galleryTouchStartX, setGalleryTouchStartX] = useState<number | null>(null);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const pauseGalleryUntilRef = useRef<number>(0);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"description" | "details" | "reviews">("description");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewSummary, setReviewSummary] = useState({ average: 0, count: 0 });
  const [reviewForm, setReviewForm] = useState<{ rating: number; title: string; comment: string; images: string[] }>({ rating: 5, title: "", comment: "", images: [] });
  const [uploadingReviewPhotos, setUploadingReviewPhotos] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [isVerifiedBuyer, setIsVerifiedBuyer] = useState(false);
  const [existingReviewId, setExistingReviewId] = useState<string | null>(null);
  const [isBuyerSignedIn, setIsBuyerSignedIn] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const reviewsSectionRef = useRef<HTMLDivElement>(null);
  const [pincode, setPincode] = useState("");
  const [selectedArea, setSelectedArea] = useState("");
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [deliveryResult, setDeliveryResult] = useState<{
    pincode: string;
    location: string;
    district?: string;
    areas: string[];
    speed: string;
    express: boolean;
    valid: boolean;
  } | null>(null);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [sizeGuideTab, setSizeGuideTab] = useState<"bats" | "shoes" | "apparel">("bats");
  const [showPrimeModal, setShowPrimeModal] = useState(false);
  const [show3DView, setShow3DView] = useState(false);
  const [showZoomModal, setShowZoomModal] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [inCompare, setInCompare] = useState(false);
  const [allCatalogPool, setAllCatalogPool] = useState<RelatedProduct[]>([]);

  useEffect(() => {
    const syncCompare = () => {
      try {
        const list = JSON.parse(localStorage.getItem("compareProducts") || "[]") as string[];
        setInCompare(list.includes(productId));
      } catch {
        setInCompare(false);
      }
    };
    syncCompare();
    window.addEventListener("compareUpdated", syncCompare);
    return () => window.removeEventListener("compareUpdated", syncCompare);
  }, [productId]);

  const toggleCompareProduct = () => {
    if (!product?._id) return;
    try {
      const current = JSON.parse(localStorage.getItem("compareProducts") || "[]") as string[];
      let updated: string[];
      if (current.includes(product._id)) {
        updated = current.filter((id) => id !== product._id);
        toast.success("Removed from comparison");
      } else {
        if (current.length >= 4) {
          toast.error("You can compare up to 4 products");
          return;
        }
        updated = [...current, product._id];
        toast.success("Added to comparison");
      }
      localStorage.setItem("compareProducts", JSON.stringify(updated));
      setInCompare(updated.includes(product._id));
      window.dispatchEvent(new Event("compareUpdated"));
    } catch {
      toast.error("Could not update comparison");
    }
  };
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifying, setNotifying] = useState(false);
  const relatedSectionRef = useRef<HTMLDivElement>(null);
  const relatedRequestedRef = useRef(false);

  useEffect(() => {
    relatedRequestedRef.current = false;
    setSelectedImage(0);
    if (productId) {
      fetchProduct();
      fetchReviews();
      const recent = JSON.parse(localStorage.getItem("recentlyViewed") || "[]") as string[];
      localStorage.setItem("recentlyViewed", JSON.stringify([productId, ...recent.filter((id) => id !== productId)].slice(0, 10)));
    }
    const savedWishlist = localStorage.getItem("wishlist");
    if (savedWishlist) {
      setWishlist(JSON.parse(savedWishlist));
    }
    const syncSavedPin = () => {
      const saved = getSavedLocation();
      if (saved?.pincode) {
        setPincode(saved.pincode);
        if (saved.area) setSelectedArea(saved.area);
      }
    };
    syncSavedPin();
    window.addEventListener("pincodeUpdated", syncSavedPin);
    return () => window.removeEventListener("pincodeUpdated", syncSavedPin);
  }, [productId]);

  useEffect(() => {
    if (productId && activeTab === "reviews") fetchReviews();
  }, [activeTab, productId]);

  useEffect(() => {
    const imgs = product?.productImgUrls;
    if (!Array.isArray(imgs) || imgs.length <= 1 || galleryPaused || show3DView || showZoomModal) {
      return;
    }
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = setInterval(() => {
      if (Date.now() < pauseGalleryUntilRef.current) return;
      setSelectedImage((prev) => (prev + 1) % imgs.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [product?.productImgUrls, galleryPaused, show3DView, showZoomModal]);

  useEffect(() => {
    const section = relatedSectionRef.current;
    if (!section || relatedRequestedRef.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || relatedRequestedRef.current) return;
      relatedRequestedRef.current = true;
      fetchRelatedProducts();
      observer.disconnect();
    }, { rootMargin: "500px 0px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, [productId]);

  const scrollToReviews = () => {
    setActiveTab("reviews");
    if (typeof window !== "undefined") {
      setTimeout(() => {
        reviewsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#product-reviews") {
      scrollToReviews();
    }
  }, [productId]);

  const fetchReviews = async () => {
    try {
      const result = await (await fetch(`${API_URL}/reviews/${productId}`)).json();
      if (result.success) { setReviews(result.data || []); setReviewSummary(result.summary || { average: 0, count: 0 }); }
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      setIsBuyerSignedIn(Boolean(token));
      if (token) {
        setCanReview(true);
        const eligRes = await fetch(`${API_URL}/reviews/${productId}/eligibility`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null);
        if (eligRes && eligRes.ok) {
          const elig = await eligRes.json().catch(() => null);
          setCanReview(elig?.canReview !== false);
          setIsVerifiedBuyer(Boolean(elig?.isVerifiedPurchase));
          if (elig?.existingReview?._id) {
            setExistingReviewId(elig.existingReview._id);
            setReviewForm({
              rating: Number(elig.existingReview.rating || 5),
              title: elig.existingReview.title || "",
              comment: elig.existingReview.comment || "",
              images: Array.isArray(elig.existingReview.images) ? elig.existingReview.images : [],
            });
          } else {
            setExistingReviewId(null);
          }
        }
      } else {
        setCanReview(false);
        setIsVerifiedBuyer(false);
        setExistingReviewId(null);
      }
    } catch (error) { console.error("Error fetching reviews:", error); }
  };

  const handleReviewPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - reviewForm.images.length);
    if (files.length === 0) return;
    const token = localStorage.getItem("token");
    if (!token) return;
    setUploadingReviewPhotos(true);
    try {
      const formData = new FormData();
      files.forEach((f) => formData.append("images", f));
      const res = await fetch(`${API_URL}/reviews/upload-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!data?.success || !Array.isArray(data.urls)) {
        throw new Error(data?.message || "Photo upload failed");
      }
      setReviewForm((prev) => ({
        ...prev,
        images: [...prev.images, ...data.urls].slice(0, 3),
      }));
      toast.success("Photos uploaded!");
    } catch (err: any) {
      toast.error(err.message || "Unable to upload review photos");
    } finally {
      setUploadingReviewPhotos(false);
      e.target.value = "";
    }
  };

  const checkDeliveryPin = async (pinValue?: string) => {
    const pin = (pinValue || pincode).trim();
    if (!/^\d{6}$/.test(pin)) {
      setDeliveryResult({
        pincode: pin,
        location: "Invalid Pincode",
        areas: [],
        speed: "Please enter a valid 6-digit Indian postal code (e.g. 190001, 192121, 193302)",
        express: false,
        valid: false,
      });
      setSelectedArea("");
      return;
    }

    setPincodeLoading(true);
    const { KASHMIR_PINCODES, JK_POSTAL_REGIONS } = await import("@/lib/pincodeDirectory");

    // 1. Fast local Kashmir & J&K instant match
    if (KASHMIR_PINCODES[pin]) {
      const info = KASHMIR_PINCODES[pin];
      const parsedAreas = info.areas && info.areas.length > 0
        ? info.areas
        : info.location
            .split("/")
            .map((s) => s.replace(/\(.*?\)/g, "").replace(/,.*$/, "").trim())
            .filter((s) => s.length > 1);

      const defaultArea = parsedAreas[0] || info.location;
      setSelectedArea(defaultArea);
      saveLocationSelection({
        pincode: pin,
        area: defaultArea,
        label: `${defaultArea.split("/")[0].trim()} ${pin}`,
        speed: info.speed,
        express: info.express,
      });

      setDeliveryResult({
        pincode: pin,
        location: `${info.location} (${pin})`,
        district: info.district,
        areas: parsedAreas,
        speed: info.speed,
        express: info.express,
        valid: true,
      });
      setPincodeLoading(false);
      return;
    }

    try {
      // 2. Fetch live exact post offices from India Post API
      const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      const data = await res.json();

      if (data && data[0]?.Status === "Success" && data[0]?.PostOffice?.length > 0) {
        const postOffices = data[0].PostOffice;
        const mainPO = postOffices[0];
        const areasList = Array.from(new Set(postOffices.map((p: any) => p.Name).filter(Boolean))) as string[];
        
        const defaultArea = areasList[0] || mainPO.Name;
        setSelectedArea(defaultArea);

        const officeNames = postOffices
          .slice(0, 2)
          .map((p: any) => p.Name)
          .join(" / ");

        const locationName = `${officeNames}, ${mainPO.District} (${pin})`;
        const isJK =
          mainPO.State?.toLowerCase().includes("jammu") ||
          mainPO.State?.toLowerCase().includes("kashmir") ||
          pin.startsWith("19") ||
          pin.startsWith("18");

        const isValley = pin.startsWith("19");
        const speed = isValley
          ? "1–3 Business Days • Kashmir Express (Free Shipping on ₹999+ • COD Available)"
          : isJK
          ? "2–4 Business Days • J&K Courier (Free Shipping on ₹999+ • COD Available)"
          : "4–7 Business Days • Pan-India Courier (Free Shipping on ₹999+)";

        saveLocationSelection({
          pincode: pin,
          area: defaultArea,
          label: `${defaultArea}, ${mainPO.District || mainPO.State || ""}`.replace(/,\s*$/, ""),
          speed,
          express: isJK,
        });

        setDeliveryResult({
          pincode: pin,
          location: locationName,
          district: `${mainPO.District}, ${mainPO.State}`,
          areas: areasList,
          speed,
          express: isJK,
          valid: true,
        });
      } else {
        // Fallback using official postal region prefixes
        const prefix3 = pin.slice(0, 3);
        const regionInfo = JK_POSTAL_REGIONS[prefix3];
        const isJK = pin.startsWith("19") || pin.startsWith("18");
        const fallbackDistrict = regionInfo ? regionInfo.district : isJK ? "Jammu & Kashmir" : "Pan-India";

        setSelectedArea(fallbackDistrict);
        setDeliveryResult({
          pincode: pin,
          location: regionInfo ? `${regionInfo.district} (${pin})` : isJK ? `Jammu & Kashmir Delivery Circle (${pin})` : `Pan-India Delivery Hub (${pin})`,
          district: fallbackDistrict,
          areas: [fallbackDistrict],
          speed: regionInfo ? regionInfo.speed : isJK ? "24–48 Hours Valley Express Delivery" : "3–5 Days Priority Delivery",
          express: isJK,
          valid: true,
        });
      }
    } catch {
      const prefix3 = pin.slice(0, 3);
      const regionInfo = JK_POSTAL_REGIONS[prefix3];
      const isJK = pin.startsWith("19") || pin.startsWith("18");
      const fallbackDistrict = regionInfo ? regionInfo.district : isJK ? "Jammu & Kashmir" : "Pan-India";

      setSelectedArea(fallbackDistrict);
      setDeliveryResult({
        pincode: pin,
        location: regionInfo ? `${regionInfo.district} (${pin})` : isJK ? `J&K Priority Delivery (${pin})` : `Pan-India Delivery (${pin})`,
        district: fallbackDistrict,
        areas: [fallbackDistrict],
        speed: regionInfo ? regionInfo.speed : isJK ? "24–48 Hours Express Delivery" : "3–5 Days Delivery",
        express: isJK,
        valid: true,
      });
    } finally {
      setPincodeLoading(false);
    }
  };

  const isCricketProduct = Boolean(
    product && (
      product.name?.toLowerCase().includes("bat") ||
      product.name?.toLowerCase().includes("cricket") ||
      product.name?.toLowerCase().includes("willow") ||
      (typeof product.category === "object" && product.category?.name?.toLowerCase().includes("cricket")) ||
      (typeof product.category === "string" && product.category.toLowerCase().includes("cricket"))
    )
  );

  const handleWhatsAppOrder = () => {
    if (!product) return;
    const { finalPrice } = calculateProductPricing(product.price, product.discount);

    const currentUrl = typeof window !== "undefined" ? window.location.href : "";
    const sizeText = selectedSize ? `, Size: ${selectedSize}` : "";
    const colorText = selectedColor ? `, Color: ${selectedColor}` : "";
    const knockingNote = isCricketProduct ? " (Include Free Machine Knocking & Oiling)" : "";
    const locationText = selectedArea
      ? `\n📍 Delivery Location: ${selectedArea}${deliveryResult?.district ? `, ${deliveryResult.district}` : ""} (${deliveryResult?.pincode || pincode})`
      : deliveryResult?.location
      ? `\n📍 Delivery Location: ${deliveryResult.location}`
      : "";

    const message = `Assalamu Alaikum Sportify Kashmir! I want to order this product:\n\n*${product.name}*\nPrice: ₹${finalPrice.toLocaleString()} (Qty: ${quantity}${sizeText}${colorText})${locationText}${knockingNote}\n\nLink: ${currentUrl}\n\nPlease confirm availability & delivery details!`;

    const whatsappUrl = `https://wa.me/919682645127?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank");
  };

  const submitReview = async () => {
    const token = localStorage.getItem("token");
    if (!token) { toast.error("Please login to write a review"); router.push("/login"); return; }
    if (!reviewForm.comment.trim()) { toast.error("Please write a review"); return; }
    setReviewing(true);
    try {
      const response = await fetch(`${API_URL}/reviews/${productId}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(reviewForm) });
      const result = await response.json();
      if (!result.success) throw new Error(result.message);
      toast.success(result.message || "Product review saved!");
      await fetchReviews();
    } catch (error: any) { toast.error(error.message || "Unable to save review"); } finally { setReviewing(false); }
  };

  const deleteMyProductReview = async () => {
    if (!existingReviewId) return;
    const token = localStorage.getItem("token");
    if (!token) return;
    if (!confirm("Delete your review for this product?")) return;
    setReviewing(true);
    try {
      const response = await fetch(`${API_URL}/reviews/my/${existingReviewId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.message);
      toast.success("Your review was deleted");
      setExistingReviewId(null);
      setReviewForm({ rating: 5, title: "", comment: "", images: [] });
      await fetchReviews();
    } catch (error: any) {
      toast.error(error.message || "Unable to delete review");
    } finally {
      setReviewing(false);
    }
  };

  const subscribeBackInStock = async () => {
    if (!notifyEmail) { toast.error("Enter your email address"); return; }
    setNotifying(true);
    try {
      const response = await fetch(`${API_URL}/stock-notifications/${productId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: notifyEmail }) });
      const result = await response.json();
      if (!result.success) throw new Error(result.message);
      toast.success(result.message); setNotifyEmail("");
    } catch (error: any) { toast.error(error.message || "Unable to subscribe"); } finally { setNotifying(false); }
  };

  const getImageUrl = (url: string) => {
    if (!url) return "/placeholder.svg";
    if (url.startsWith("http")) return url;
    return `${API_URL}/uploads/${url}`;
  };

  const getCategoryId = (category: Product["category"] | null | undefined): string => {
    if (!category) return "";
    if (typeof category === "object" && category !== null) {
      return String(category._id || "");
    }
    return /^[0-9a-fA-F]{24}$/.test(String(category)) ? String(category) : "";
  };

  const getCategoryName = (category: Product["category"] | null | undefined): string => {
    if (!category) return "";
    if (typeof category === "object" && category !== null) {
      return category.name || "";
    }
    if (typeof category === "string") return category;
    return "";
  };

  const inferSportFamily = (item: any): string => {
    const cat = getCategoryName(item?.category).toLowerCase();
    const sub = String(item?.subcategory || "").toLowerCase();
    const name = String(item?.name || "").toLowerCase();
    const tags = Array.isArray(item?.tags) ? item.tags.join(" ").toLowerCase() : "";
    const text = `${cat} ${sub} ${name} ${tags}`;
    if ((!cat || cat === "cricket") && /\b(cricket|willow|stump|wickets?|leather ball|tennis ball|bat)\b/.test(text)) {
      return "cricket";
    }
    if (cat) return cat;
    if (sub) return sub;
    return "";
  };

  const fetchProduct = async () => {
    try {
      if (!product) {
        const cached =
          getCachedJson<any>(`${API_URL}/product/get/${productId}`) ||
          getCachedJson<any>(`preview:${API_URL}/product/get/${productId}`);
        if (!cached?.data) setLoading(true);
      }
      const result = await cachedJson<any>(`${API_URL}/product/get/${productId}`, 120_000);

      if (result && result.success && result.data) {
        const productData = {
          ...result.data,
          stock: Number(result.data.stock ?? 0),
        };
        setProduct(productData);
        if (productData.colors && productData.colors.length > 0) {
          setSelectedColor((prev) => prev || productData.colors[0]);
        }
        if (productData.sizes && productData.sizes.length > 0) {
          setSelectedSize((prev) => prev || productData.sizes[0]);
        }
      }
    } catch (error) {
      console.error("Error fetching product:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRelatedProducts = async (categoryId?: string) => {
    try {
      const requests: Promise<any>[] = [
        cachedJson<any>(`${API_URL}/product/getAll?limit=50&available=true&inStock=true&includeTotal=false`, 120_000),
      ];
      if (categoryId) {
        requests.unshift(
          cachedJson<any>(
            `${API_URL}/product/getAll?category=${encodeURIComponent(categoryId)}&limit=12&available=true&inStock=true&includeTotal=false`,
            120_000
          )
        );
      }
      const responses = await Promise.all(requests);
      const mergedMap = new Map<string, any>();
      for (const result of responses) {
        const products = Array.isArray(result?.data) ? result.data : result?.data?.items || [];
        if (result?.success && Array.isArray(products)) {
          for (const item of products) {
            if (item?._id && !mergedMap.has(String(item._id))) {
              mergedMap.set(String(item._id), item);
            }
          }
        }
      }
      const merged = Array.from(mergedMap.values());
      if (merged.length) {
        setAllCatalogPool(merged);
      }
    } catch (error) {
      console.error("Error fetching related products:", error);
    }
  };

  useEffect(() => {
    const catId = product ? getCategoryId(product.category) : "";
    if (catId) {
      fetchRelatedProducts(catId);
    }
  }, [product?.category, productId]);

  useEffect(() => {
    if (!allCatalogPool.length || !product) {
      setRelatedProducts([]);
      return;
    }
    const currentCatId = getCategoryId(product.category);
    const currentCat = getCategoryName(product.category).toLowerCase().trim();
    const currentSub = String((product as any).subcategory || "").toLowerCase().trim();
    const currentFamily = inferSportFamily(product);

    const candidates = allCatalogPool.filter(
      (p: any) => p._id !== productId && p.isAvailable !== false && !p.isArchived
    );

    const strictRelated = candidates.filter((p: any) => {
      const pCatId = getCategoryId(p.category);
      const pCat = getCategoryName(p.category).toLowerCase().trim();
      const pSub = String(p.subcategory || "").toLowerCase().trim();

      if (currentCatId && pCatId && currentCatId === pCatId) return true;
      if (currentCat && pCat && currentCat === pCat) return true;
      if (currentSub && pSub && currentSub === pSub) return true;

      // Connect legacy cricket products missing a populated category doc to Cricket items only
      if (currentFamily && (!pCat || currentFamily === "cricket") && inferSportFamily(p) === currentFamily) {
        return true;
      }
      return false;
    });

    setRelatedProducts(strictRelated.slice(0, 5));
  }, [allCatalogPool, product, productId]);

  const handleAddToCart = async () => {
    try {
      const token = localStorage.getItem("token");
      const cartId = localStorage.getItem("cartId");
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const body: any = {
        quantity,
        color: selectedColor,
        size: selectedSize,
        ...(includeBatCustom
          ? {
              includeCustomization: true,
              customName: batCustomName.trim() || "Custom Sticker",
            }
          : {}),
      };
      if (!token && cartId) body.cartId = cartId;

      const response = await fetch(`${apiUrl}/cart/addtoCart/${product?._id}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });

      const result = await response.json();
      if (result.success) {
        if (!token && result.data && result.data._id) {
          localStorage.setItem("cartId", result.data._id);
        }
        toast.success("Added to cart!");
        window.dispatchEvent(new Event("cartUpdated"));
      } else {
        toast.error(result.message || "Failed to add to cart");
      }
    } catch (error) {
      console.error("Add to cart error:", error);
      toast.error("Failed to add to cart");
    }
  };

  const handleBuyNow = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please login first");
        router.push("/login");
        return;
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

      const response = await fetch(`${apiUrl}/cart/addtoCart/${product?._id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          quantity,
          color: selectedColor,
          size: selectedSize,
          ...(includeBatCustom
            ? {
                includeCustomization: true,
                customName: batCustomName.trim() || "Custom Sticker",
              }
            : {}),
        }),
      });

      const result = await response.json();

      if (result.success) {
        window.dispatchEvent(new Event("cartUpdated"));
        toast.success("Proceeding to checkout...");
        router.push("/checkout");
      } else if (
        typeof result.message === "string" &&
        result.message.includes("available in stock") &&
        (product?.stock ?? 0) > 0
      ) {
        const cartRes = await fetch(`${apiUrl}/cart/getCart`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const cartData = await cartRes.json();
        const inCart = (cartData?.data?.products || []).some(
          (item: any) => String(item?.productId?._id || item?.productId) === String(product?._id)
        );
        if (inCart) {
          toast.success("Item is already in your cart — proceeding to checkout");
          router.push("/checkout");
        } else {
          toast.error(result.message);
        }
      } else {
        toast.error(result.message || "Failed to proceed to checkout");
      }
    } catch (error) {
      console.error("Buy now error:", error);
      toast.error("Failed to process");
    }
  };

  const toggleWishlist = () => {
    if (!product) return;
    let newWishlist: string[];
    if (wishlist.includes(product._id)) {
      newWishlist = wishlist.filter((id) => id !== product._id);
      toast.success("Removed from wishlist");
    } else {
      newWishlist = [...wishlist, product._id];
      toast.success("Added to wishlist");
    }
    setWishlist(newWishlist);
    localStorage.setItem("wishlist", JSON.stringify(newWishlist));
  };

  const shareProduct = () => {
    if (navigator.share) {
      navigator.share({
        title: product?.name,
        text: `Check out ${product?.name} on Sportify Kashmir!`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied to clipboard!");
    }
  };

  const pricing = calculateProductPricing(product?.price, product?.discount);
  const discountPrice = pricing.finalPrice;
  const hasDiscount = pricing.isDiscounted;
  const saving = pricing.savings;
  const productInStock = isProductInStock(product);

  if (loading && !product) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <div className="sk-page-shell flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Product Not Found</h2>
          <p className="text-gray-600 mb-6">The product you're looking for doesn't exist or has been removed.</p>
          <Link href="/products" className="bg-orange-500 text-white px-6 py-3 rounded-lg font-semibold hover:bg-orange-600">
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sk-page-shell pb-24 md:pb-0">
      {/* Breadcrumb */}
      <div className="bg-white/90 dark:bg-zinc-900/90 border-b border-zinc-200 dark:border-zinc-800 backdrop-blur-md">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 overflow-x-auto whitespace-nowrap scrollbar-none">
            <Link href="/" className="hover:text-orange-500">Home</Link>
            <ChevronRight className="w-4 h-4" />
            <Link href="/products" className="hover:text-orange-500">Products</Link>
            <ChevronRight className="w-4 h-4" />
            <span className="text-gray-900 font-medium truncate">{product.name}</span>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-8 pb-28 md:pb-8">
        {/* Product Main Section */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800 p-4 sm:p-6 mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
            {/* Product Images / 3D Viewer */}
            <div>
              {show3DView ? (
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black text-orange-500 flex items-center gap-1.5 uppercase">
                      <Sparkles size={14} />
                      <span>3D 360° Interactive Inspection</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShow3DView(false)}
                      className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-full border border-zinc-700 cursor-pointer"
                    >
                      ← Back to Photos
                    </button>
                  </div>
                  <Product3DViewer
                    product={{
                      _id: product._id,
                      name: product.name,
                      productImgUrls: product.productImgUrls,
                      price: product.price,
                    }}
                  />
                </div>
              ) : (
                <div
                  onMouseEnter={() => setGalleryPaused(true)}
                  onMouseLeave={() => setGalleryPaused(false)}
                  onTouchStart={(e) => {
                    pauseGalleryUntilRef.current = Date.now() + 8000;
                    setGalleryTouchStartX(e.targetTouches[0]?.clientX ?? null);
                  }}
                  onTouchEnd={(e) => {
                    if (galleryTouchStartX === null || !product?.productImgUrls?.length) return;
                    const endX = e.changedTouches[0]?.clientX ?? galleryTouchStartX;
                    const diff = galleryTouchStartX - endX;
                    if (diff > 40) {
                      pauseGalleryUntilRef.current = Date.now() + 8000;
                      setSelectedImage((prev) => (prev < product.productImgUrls.length - 1 ? prev + 1 : 0));
                    } else if (diff < -40) {
                      pauseGalleryUntilRef.current = Date.now() + 8000;
                      setSelectedImage((prev) => (prev > 0 ? prev - 1 : product.productImgUrls.length - 1));
                    }
                    setGalleryTouchStartX(null);
                  }}
                  className="relative bg-gray-100 dark:bg-gray-850 rounded-2xl overflow-hidden aspect-square mb-3 sm:mb-4 group touch-pan-y"
                >
                  {/* 3D View & Photo Zoom Controls */}
                  <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShow3DView(true)}
                      className="px-3 py-1.5 rounded-full bg-black/80 hover:bg-black text-white text-xs font-black backdrop-blur-md border border-orange-500/50 flex items-center gap-1.5 shadow-xl transition active:scale-95 cursor-pointer"
                    >
                      <Sparkles size={13} className="text-orange-400" />
                      <span>3D 360°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoomScale(1);
                        setShowZoomModal(true);
                      }}
                      aria-label="Zoom product image"
                      className="px-2.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-900 dark:text-white text-xs font-bold backdrop-blur-md border border-slate-200 dark:border-slate-700 flex items-center gap-1 shadow-md hover:border-orange-500 transition cursor-pointer"
                    >
                      <ZoomIn size={13} className="text-orange-500" />
                      <span>Zoom</span>
                    </button>
                  </div>

                  <ProductImage
                    product={product}
                    src={product.productImgUrls?.[selectedImage]}
                    alt={`${product.name} photo ${selectedImage + 1}`}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-contain"
                  />
                  {hasDiscount && (
                    <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 bg-red-500 text-white px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm font-bold z-10 shadow-xs">
                      {product.discount}% OFF
                    </div>
                  )}
                  {product.onSale && (
                    <div className="absolute top-3 sm:top-4 right-3 sm:right-4 bg-orange-500 text-white px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm font-bold animate-pulse z-10 shadow-xs">
                      SALE
                    </div>
                  )}

                {/* Mobile & Desktop Image Navigation Arrows */}
                {product.productImgUrls && product.productImgUrls.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        pauseGalleryUntilRef.current = Date.now() + 8000;
                        setSelectedImage((prev) => (prev > 0 ? prev - 1 : product.productImgUrls.length - 1));
                      }}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-xs text-gray-800 dark:text-gray-200 flex items-center justify-center shadow-xs active:scale-90 transition cursor-pointer z-10"
                      aria-label="Previous image"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        pauseGalleryUntilRef.current = Date.now() + 8000;
                        setSelectedImage((prev) => (prev < product.productImgUrls.length - 1 ? prev + 1 : 0));
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-xs text-gray-800 dark:text-gray-200 flex items-center justify-center shadow-xs active:scale-90 transition cursor-pointer z-10"
                      aria-label="Next image"
                    >
                      <ChevronRight size={18} />
                    </button>
                    <span className="absolute bottom-2.5 right-2.5 bg-black/65 backdrop-blur-xs text-white text-[11px] font-bold px-2 py-0.5 rounded-md z-10">
                      {selectedImage + 1}/{product.productImgUrls.length}
                    </span>
                  </>
                )}
              </div>
              )}

              {/* Thumbnail Images */}
              {product.productImgUrls && product.productImgUrls.length > 1 && (
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {product.productImgUrls.map((image, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => {
                        pauseGalleryUntilRef.current = Date.now() + 8000;
                        setSelectedImage(index);
                      }}
                      className={`relative flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition cursor-pointer ${
                        selectedImage === index
                          ? "border-orange-500 shadow-md"
                          : "border-gray-200 hover:border-gray-400"
                      }`}
                    >
                      <ProductImage
                        src={image}
                        alt={`${product.name} ${index + 1}`}
                        fill
                        sizes="80px"
                        className="object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Info */}
            <div>
              {/* Category/Brand Badges */}
              <div className="flex flex-wrap gap-2 mb-3">
                {product.category && (
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                    {typeof product.category === 'object' ? product.category.name : product.category}
                  </span>
                )}
                {product.brand && (
                  <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
                    {typeof product.brand === 'object' ? product.brand.name : product.brand}
                  </span>
                )}
                {product.stock > 0 ? (
                  <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full flex items-center gap-1">
                    <Check className="w-3 h-3" /> In Stock
                  </span>
                ) : (
                  <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
                    Out of Stock
                  </span>
                )}
              </div>

              {/* Product Name */}
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">
                {product.name}
              </h1>

              {/* Rating (Real DB Reviews Only) */}
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                {reviewSummary.count > 0 ? (
                  <>
                    <div className="flex items-center gap-1" aria-label={`Rated ${reviewSummary.average} out of 5`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= Math.round(reviewSummary.average)
                              ? "fill-amber-400 text-amber-400"
                              : "text-gray-300 dark:text-zinc-600"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                      {reviewSummary.average} ({reviewSummary.count} verified {reviewSummary.count === 1 ? "review" : "reviews"})
                    </span>
                  </>
                ) : (
                  <span className="text-sm font-medium text-[#64748B] dark:text-slate-400">
                    No reviews yet
                  </span>
                )}
                <button
                  type="button"
                  onClick={scrollToReviews}
                  className="text-sm font-semibold text-[#F97316] hover:underline cursor-pointer"
                >
                  Write a review
                </button>
              </div>

              {/* Price (Single Shared PriceDisplay Component) */}
              <div className="mb-4">
                <PriceDisplay
                  price={product.price}
                  discount={product.discount}
                  size="lg"
                  showBadge
                  showSavings
                />
              </div>

              {/* Shipping & Sportify Plus Perks Strip */}
              <div className="mb-6 p-3 rounded-xl bg-[#F5E9D3]/60 dark:bg-slate-800/80 border border-orange-200 dark:border-slate-700 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex items-center bg-[#0F172A] text-white px-2 py-0.5 rounded-md text-[11px] font-black tracking-tight shrink-0">
                    <span>SPORTIFY</span>
                    <span className="text-[#F97316] ml-1">MEMBERSHIP</span>
                  </div>
                  <div className="text-xs text-[#0F172A] dark:text-slate-200 min-w-0">
                    <span className="font-bold">{STORE_CONFIG.shippingPromiseShort}</span>
                    <span className="text-[#64748B] dark:text-slate-400"> • Dispatched from {STORE_CONFIG.dispatchOrigin}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPrimeModal(true)}
                  className="text-xs font-bold text-[#F97316] hover:underline whitespace-nowrap cursor-pointer shrink-0"
                >
                  Membership ›
                </button>
              </div>
              {/* Stock Info */}
              {productInStock && product.stock < 10 && (
                <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                    Only {product.stock} left in stock
                  </span>
                </div>
              )}
              {!productInStock && (
                <div className="mb-5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#DC2626] dark:text-red-400">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      Currently Out of Stock
                    </span>
                    <a
                      href={buildWhatsAppUrl(
                        `Assalamu Alaikum Sportify Kashmir! Please notify me on WhatsApp when *${product.name}* (${typeof window !== "undefined" ? window.location.href : ""}) comes back in stock.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold shadow-sm transition cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 fill-white" />
                      Notify me on WhatsApp
                    </a>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.value)}
                      type="email"
                      placeholder="Or get back-in-stock email alert"
                      className="min-w-0 flex-1 rounded-xl border border-red-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-[#0F172A] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={subscribeBackInStock}
                      disabled={notifying}
                      className="rounded-xl bg-[#0F172A] hover:bg-slate-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
                    >
                      {notifying ? "Saving..." : "Notify Email"}
                    </button>
                  </div>
                </div>
              )}

              {/* Colors */}
              {product.colors && product.colors.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-gray-900 mb-3">Colors</h3>
                  <div className="flex flex-wrap gap-2">
                    {product.colors.map((color) => (
                      <button
                        key={color}
                        onClick={() => setSelectedColor(color)}
                        className={`px-4 py-2 border rounded-lg text-sm capitalize transition ${selectedColor === color
                          ? "border-orange-500 bg-orange-50 text-orange-600"
                          : "border-gray-300 hover:border-gray-400"
                          }`}
                      >
                        {color}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Sizes */}
              {product.sizes && product.sizes.length > 0 && (
                <div className="mb-6">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
                      <span>Available Sizes</span>
                      {selectedSize && (
                        <span className="text-xs font-semibold text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 px-2 py-0.5 rounded-md border border-orange-200 dark:border-orange-900/50">
                          {selectedSize}
                        </span>
                      )}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowSizeGuide(true)}
                      className="text-xs font-bold text-orange-600 hover:text-orange-700 dark:text-orange-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Size Guide</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {product.sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`min-w-[48px] h-10 px-3.5 py-1.5 border rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center shrink-0 cursor-pointer whitespace-nowrap ${
                          selectedSize === size
                            ? "border-orange-500 bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 shadow-sm ring-2 ring-orange-500/20"
                            : "border-gray-200 dark:border-gray-700 hover:border-orange-300 dark:hover:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity */}
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-900 dark:text-gray-200 mb-3">Quantity</h3>
                <div className="flex items-center gap-4">
                  <div className="flex items-center border border-gray-300 dark:border-gray-700 rounded-lg">
                    <button
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 transition disabled:opacity-50"
                      disabled={quantity <= 1}
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center font-bold">{quantity}</span>
                    <button
                      onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                      className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 transition disabled:opacity-50"
                      disabled={quantity >= product.stock}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="text-sm text-gray-500">
                    {product.stock} items available
                  </span>
                </div>
              </div>

              {/* Cricket Bat Special Value Add-ons (Free Knocking & Oiling) */}
              {isCricketProduct && (
                <div className="mb-6 p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent border border-amber-500/30">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-700 dark:text-amber-400 mb-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Free Kashmir Master Craftsman Services Included:</span>
                  </div>
                  <div className="space-y-1.5 text-xs text-gray-700 dark:text-gray-300">
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                      <span><strong>Free 15,000+ Machine Knocking</strong> & Linseed Oiling (Match Ready)</span>
                      <span className="ml-auto font-bold text-emerald-600 text-[11px]">FREE (₹0)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                      <span><strong>Free Premium Chevron Rubber Grip</strong> Pre-Applied</span>
                      <span className="ml-auto font-bold text-emerald-600 text-[11px]">FREE (₹0)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
                      <span><strong>Free Extratec Edge & Toe Guard Sheet</strong> Protection</span>
                      <span className="ml-auto font-bold text-emerald-600 text-[11px]">FREE (₹0)</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Bat Customisation Paid Add-On & Combo Bundles (for Cricket Products) */}
              {isCricketProduct && (
                <div className="mb-5 space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#F5E9D3]/60 dark:bg-zinc-800/80 border border-amber-200 dark:border-zinc-700">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                        <input
                          type="checkbox"
                          checked={includeBatCustom}
                          onChange={(e) => setIncludeBatCustom(e.target.checked)}
                          className="w-4 h-4 accent-[#F97316]"
                        />
                        <span>Add Custom Name Engraving &amp; Sticker</span>
                      </span>
                      <span className="text-xs font-extrabold text-[#F97316]">+₹199</span>
                    </label>
                    {includeBatCustom && (
                      <input
                        type="text"
                        maxLength={24}
                        value={batCustomName}
                        onChange={(e) => setBatCustomName(e.target.value)}
                        placeholder="Enter player name / initials (max 24 chars)"
                        className="mt-2.5 w-full min-h-[44px] rounded-xl border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 px-3 py-2 text-base sm:text-xs font-semibold text-[#0F172A] dark:text-white outline-none focus:border-[#F97316]"
                      />
                    )}
                  </div>
                  <Link
                    href="/bundles"
                    className="flex items-center justify-between p-3 rounded-xl border border-[#16A34A]/40 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/70 text-xs font-bold text-[#15803D] dark:text-emerald-300 transition"
                  >
                    <span>Build Match Kit Combo (Bat + Grip + Ball + Toe Guard)</span>
                    <span className="underline">Save 10% →</span>
                  </Link>
                </div>
              )}

              {/* Action Buttons (Equal Height & Balanced Pair) */}
              <div className="space-y-3 mb-6">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="grid grid-cols-2 gap-2.5 flex-1">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={!product.isAvailable || product.stock === 0}
                      className="sk-btn-cart w-full h-12 px-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <ShoppingCart className="w-4 h-4 shrink-0" />
                      <span>Add to Cart</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      disabled={!product.isAvailable || product.stock === 0}
                      className="sk-btn-primary w-full h-12 px-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Zap className="w-4 h-4 shrink-0" />
                      <span>Buy Now</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleWishlist}
                      className="sk-btn-secondary h-12 min-w-[48px] flex-1 sm:flex-none px-3 flex items-center justify-center cursor-pointer"
                      title="Wishlist"
                      aria-label="Toggle wishlist"
                    >
                      <Heart className={`w-5 h-5 ${wishlist.includes(product._id) ? "fill-[#DC2626] text-[#DC2626]" : "text-[#64748B]"}`} />
                    </button>
                    <button
                      type="button"
                      onClick={toggleCompareProduct}
                      className={`sk-btn-secondary h-12 min-w-[48px] flex-1 sm:flex-none px-3 flex items-center justify-center cursor-pointer ${
                        inCompare ? "border-[#F97316] bg-orange-50 dark:bg-orange-950/40" : ""
                      }`}
                      title={inCompare ? "Remove from compare" : "Add to compare"}
                      aria-label="Toggle product comparison"
                    >
                      <GitCompare className={`w-5 h-5 ${inCompare ? "text-[#F97316]" : "text-[#64748B]"}`} />
                    </button>
                    <button
                      type="button"
                      onClick={shareProduct}
                      className="sk-btn-secondary h-12 min-w-[48px] flex-1 sm:flex-none px-3 flex items-center justify-center cursor-pointer"
                      title="Share product"
                      aria-label="Share product"
                    >
                      <Share2 className="w-5 h-5 text-[#64748B]" />
                    </button>
                  </div>
                </div>

                {/* Order on WhatsApp Button */}
                <button
                  type="button"
                  onClick={handleWhatsAppOrder}
                  className="sk-btn-cart w-full px-4 py-3 text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-5 h-5 fill-white" />
                  <span>Order on WhatsApp (+91 9682645127)</span>
                </button>
              </div>

              {/* Delivery Info */}
              <div className="border-t border-gray-200 dark:border-gray-800 pt-6 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <MapPin className="w-5 h-5 text-orange-600 shrink-0" />
                  <span className="font-semibold">Check Kashmir / Pan-India Delivery:</span>
                  <div className="flex items-center gap-2">
                    <input
                      value={pincode}
                      inputMode="numeric"
                      maxLength={6}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setPincode(val);
                        if (val.length === 6) {
                          checkDeliveryPin(val);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") checkDeliveryPin();
                      }}
                      placeholder="Enter Pincode (e.g. 190001)"
                      className="w-48 min-h-[44px] rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent px-3 py-2 text-base sm:text-xs text-gray-900 dark:text-white outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={() => checkDeliveryPin()}
                      disabled={pincodeLoading}
                      className="min-h-[44px] rounded-lg bg-gray-900 dark:bg-gray-700 hover:bg-orange-600 px-4 py-2 text-xs font-bold text-white transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {pincodeLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{pincodeLoading ? "Checking..." : "Check"}</span>
                    </button>
                  </div>
                </div>
                {deliveryResult && (
                  <div
                    className={`p-4 rounded-2xl border transition-all duration-200 ${
                      deliveryResult.valid
                        ? "bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-transparent border-orange-500/30 shadow-xs"
                        : "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/40"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="text-xl shrink-0">{deliveryResult.express ? "⚡" : "📦"}</span>
                      <div className="text-xs flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 justify-between">
                          <div className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                            <span>
                              {selectedArea ? `${selectedArea}` : deliveryResult.location}
                              {deliveryResult.district && selectedArea ? ` (${deliveryResult.district} - ${deliveryResult.pincode})` : ""}
                            </span>
                            {deliveryResult.valid && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Serviceable
                              </span>
                            )}
                          </div>
                        </div>

                        {/* 📍 Select Specific Area Dropdown & Interactive Pills */}
                        {deliveryResult.areas && deliveryResult.areas.length > 0 && (
                          <div className="mt-2.5 pt-2.5 border-t border-orange-500/20">
                            <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1.5 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                              <span>Select your specific area / locality:</span>
                            </label>
                            
                            <select
                              value={selectedArea}
                              onChange={(e) => {
                                setSelectedArea(e.target.value);
                                saveLocationSelection({
                                  pincode: deliveryResult.pincode,
                                  area: e.target.value,
                                  label: deliveryResult.district || e.target.value,
                                  speed: deliveryResult.speed,
                                  express: deliveryResult.express,
                                });
                              }}
                              className="w-full bg-white dark:bg-gray-800 border border-orange-300 dark:border-gray-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-900 dark:text-gray-100 outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 cursor-pointer"
                            >
                              {deliveryResult.areas.map((area) => (
                                <option key={area} value={area}>
                                  📍 {area}
                                </option>
                              ))}
                            </select>

                            {deliveryResult.areas.length > 1 && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {deliveryResult.areas.slice(0, 8).map((area) => (
                                  <button
                                    key={area}
                                    type="button"
                                    onClick={() => {
                                      setSelectedArea(area);
                                      saveLocationSelection({
                                        pincode: deliveryResult.pincode,
                                        area,
                                        label: deliveryResult.district || area,
                                        speed: deliveryResult.speed,
                                        express: deliveryResult.express,
                                      });
                                    }}
                                    className={`px-2 py-1 rounded-md text-[10px] font-semibold transition cursor-pointer flex items-center gap-1 ${
                                      selectedArea === area
                                        ? "bg-orange-500 text-white shadow-xs"
                                        : "bg-white/90 dark:bg-gray-800/90 text-gray-700 dark:text-gray-300 hover:bg-orange-50 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700"
                                    }`}
                                  >
                                    {selectedArea === area && <Check className="w-3 h-3 text-white" />}
                                    <span>{area}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="text-gray-700 dark:text-gray-300 mt-2 font-medium flex items-center gap-1.5">
                          <span className="font-semibold text-orange-600 dark:text-orange-400">Delivery:</span>
                          <span>{deliveryResult.speed}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                  <Truck className="w-5 h-5 text-green-600 shrink-0" />
                  <span>{STORE_CONFIG.shippingPromiseDetailed}</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                  <Shield
                    className={`w-5 h-5 shrink-0 ${
                      product.returnPolicy === "not_returnable" ? "text-rose-600" : "text-emerald-600"
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        product.returnPolicy === "not_returnable"
                          ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                      }`}
                    >
                      {product.returnPolicy === "not_returnable"
                        ? "Not Return Policy"
                        : "7-Day Return Policy"}
                    </span>
                    <span>
                      {product.returnPolicy === "not_returnable"
                        ? "Non-returnable item • Not eligible for return or refund after delivery"
                        : "Handcrafted Kashmir Willow Guarantee • Eligible for 7-day easy return & replacement"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                  <RotateCcw className="w-5 h-5 text-purple-600 shrink-0" />
                  <span>Cash on Delivery (COD) &amp; UPI (GPay, PhonePe, Paytm) via Razorpay</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Collapsible Sections (Specs, Delivery, Returns, Reviews) */}
        <div className="md:hidden space-y-2.5 mb-8">
          <details open className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <summary className="px-4 py-3.5 font-bold text-sm text-[#0F172A] dark:text-white cursor-pointer flex items-center justify-between list-none">
              <span>Specifications &amp; Description</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </summary>
            <div className="px-4 pb-4 pt-1 text-sm text-gray-700 dark:text-gray-300 space-y-2 border-t border-gray-100 dark:border-gray-700">
              <p className="leading-relaxed whitespace-pre-wrap">{product.description || "Handcrafted sports gear by Sportify Kashmir."}</p>
              {product.batSpecs?.willowGrade && <p><strong>Willow Grade:</strong> {product.batSpecs.willowGrade}</p>}
              {product.batSpecs?.weightRange && <p><strong>Weight Range:</strong> {product.batSpecs.weightRange}</p>}
              {product.batSpecs?.grains && <p><strong>Grains:</strong> {product.batSpecs.grains}</p>}
              {product.batSpecs?.handleType && <p><strong>Handle:</strong> {product.batSpecs.handleType}</p>}
              {product.batSpecs?.batSize && <p><strong>Size:</strong> {product.batSpecs.batSize}</p>}
              {product.batSpecs?.ballType && <p><strong>Ball Type:</strong> {product.batSpecs.ballType}</p>}
            </div>
          </details>

          <details className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <summary className="px-4 py-3.5 font-bold text-sm text-[#0F172A] dark:text-white cursor-pointer flex items-center justify-between list-none">
              <span>Delivery &amp; Shipping</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </summary>
            <div className="px-4 pb-4 pt-2 text-xs text-gray-700 dark:text-gray-300 space-y-1.5 border-t border-gray-100 dark:border-gray-700">
              <p>{STORE_CONFIG.shippingPromiseDetailed}</p>
              <p>Dispatched from {STORE_CONFIG.dispatchOrigin} with Cash on Delivery &amp; Razorpay UPI.</p>
            </div>
          </details>

          <details className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <summary className="px-4 py-3.5 font-bold text-sm text-[#0F172A] dark:text-white cursor-pointer flex items-center justify-between list-none">
              <span>
                {product.returnPolicy === "not_returnable"
                  ? "Not Return Policy (Non-Returnable)"
                  : "Return Policy • 7-Day Easy Return"}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </summary>
            <div className="px-4 pb-4 pt-2 text-xs text-gray-700 dark:text-gray-300 space-y-1.5 border-t border-gray-100 dark:border-gray-700">
              <p>
                {product.returnPolicy === "not_returnable"
                  ? "This product is marked under Not Return Policy and is not eligible for return or refund after delivery."
                  : "Unused items in original packaging are covered by our 7-day easy replacement guarantee."}
              </p>
              <Link href="/return-policy" className="text-[#F97316] font-bold underline inline-block">Read Return Policy →</Link>
            </div>
          </details>

          <details className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <summary className="px-4 py-3.5 font-bold text-sm text-[#0F172A] dark:text-white cursor-pointer flex items-center justify-between list-none">
              <span>Reviews ({reviewSummary.count})</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </summary>
            <div className="px-4 pb-4 pt-2 text-xs text-gray-700 dark:text-gray-300 space-y-3 border-t border-gray-100 dark:border-gray-700">
              {reviews.length === 0 ? (
                <p className="text-[#64748B]">No reviews yet.</p>
              ) : (
                reviews.slice(0, 3).map((r) => (
                  <div key={r._id} className="border-b border-gray-100 dark:border-gray-700 pb-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0F172A] dark:text-white">{r.user?.username || "Customer"}</span>
                      <span className="text-amber-500">{"★".repeat(r.rating)}</span>
                    </div>
                    <p className="mt-1">{r.comment}</p>
                  </div>
                ))
              )}
              <button
                type="button"
                onClick={scrollToReviews}
                className="text-[#F97316] font-bold underline cursor-pointer"
              >
                Write / View Full Reviews
              </button>
            </div>
          </details>
        </div>

        {/* Product Tabs (Description & Specifications) */}
        <div className="hidden md:block bg-white dark:bg-gray-800 rounded-2xl shadow-xs border border-gray-200 dark:border-gray-700 mb-8">
          <div className="border-b border-gray-200 dark:border-gray-700">
            <div className="flex gap-6 px-6">
              <button
                onClick={() => setActiveTab("description")}
                className={`py-3.5 text-[14px] sm:text-[15px] font-semibold transition cursor-pointer ${
                  activeTab === "description"
                    ? "text-orange-600 border-b-2 border-orange-600"
                    : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                }`}
              >
                Description
              </button>
              <button
                onClick={() => setActiveTab("details")}
                className={`py-3.5 text-[14px] sm:text-[15px] font-semibold transition cursor-pointer ${
                  activeTab === "details"
                    ? "text-orange-600 border-b-2 border-orange-600"
                    : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                }`}
              >
                Specifications
              </button>
              <button
                type="button"
                onClick={scrollToReviews}
                className="py-3.5 text-[14px] sm:text-[15px] font-semibold text-gray-500 hover:text-orange-600 dark:hover:text-orange-400 transition cursor-pointer"
              >
                Reviews ({reviewSummary.count})
              </button>
            </div>
          </div>

          <div className="p-6">
            {activeTab !== "details" && (
              <div className="prose max-w-none text-[14px] sm:text-[15px]">
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                  {product.description || "No description available for this product."}
                </p>
              </div>
            )}

            {activeTab === "details" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px] sm:text-[14px]">
                <div className="space-y-3">
                  <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                    <span className="w-32 text-gray-500 dark:text-gray-400">Product Name</span>
                    <span className="text-gray-900 dark:text-white font-medium">{product.name}</span>
                  </div>
                  <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                    <span className="w-32 text-gray-500 dark:text-gray-400">Price</span>
                    <span className="text-gray-900 dark:text-white font-medium">₹{product.price}</span>
                  </div>
                  {hasDiscount && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Discount</span>
                      <span className="text-green-600 font-semibold">{product.discount}% OFF</span>
                    </div>
                  )}
                  <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                    <span className="w-32 text-gray-500 dark:text-gray-400">Stock Status</span>
                    <span className={product.stock > 0 ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
                      {product.stock > 0 ? `${product.stock} items` : "Out of Stock"}
                    </span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                    <span className="w-32 text-gray-500 dark:text-gray-400">Category</span>
                    <span className="text-gray-900 dark:text-white font-medium">{typeof product.category === 'object' ? product.category.name : product.category}</span>
                  </div>
                  {product.brand && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Brand</span>
                      <span className="text-gray-900 dark:text-white font-medium">{typeof product.brand === 'object' ? product.brand.name : product.brand}</span>
                    </div>
                  )}
                  <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                    <span className="w-32 text-gray-500 dark:text-gray-400">Colors</span>
                    <span className="text-gray-900 dark:text-white font-medium">{product.colors?.join(", ") || "N/A"}</span>
                  </div>
                  <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                    <span className="w-32 text-gray-500 dark:text-gray-400">Sizes</span>
                    <span className="text-gray-900 dark:text-white font-medium">{product.sizes?.join(", ") || "N/A"}</span>
                  </div>
                  {product.batSpecs?.willowGrade && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Willow Grade</span>
                      <span className="text-gray-900 dark:text-white font-medium">{product.batSpecs.willowGrade}</span>
                    </div>
                  )}
                  {product.batSpecs?.weightRange && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Weight Range</span>
                      <span className="text-gray-900 dark:text-white font-medium">{product.batSpecs.weightRange}</span>
                    </div>
                  )}
                  {product.batSpecs?.grains && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Grains</span>
                      <span className="text-gray-900 dark:text-white font-medium">{product.batSpecs.grains}</span>
                    </div>
                  )}
                  {product.batSpecs?.handleType && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Handle Type</span>
                      <span className="text-gray-900 dark:text-white font-medium">{product.batSpecs.handleType}</span>
                    </div>
                  )}
                  {product.batSpecs?.batSize && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Bat Size</span>
                      <span className="text-gray-900 dark:text-white font-medium">{product.batSpecs.batSize}</span>
                    </div>
                  )}
                  {product.batSpecs?.pressing && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Pressing</span>
                      <span className="text-gray-900 dark:text-white font-medium">{product.batSpecs.pressing}</span>
                    </div>
                  )}
                  {product.batSpecs?.ballType && (
                    <div className="flex py-2 border-b border-gray-100 dark:border-gray-700">
                      <span className="w-32 text-gray-500 dark:text-gray-400">Ball Type</span>
                      <span className="text-gray-900 dark:text-white font-medium">{product.batSpecs.ballType}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Always-Visible Product Reviews & Write a Review Section */}
        <section
          id="product-reviews"
          ref={reviewsSectionRef}
          className="scroll-mt-24 bg-white dark:bg-gray-800 rounded-2xl shadow-xs border border-gray-200 dark:border-gray-700 p-5 sm:p-6 mb-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-gray-100 dark:border-gray-700">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">
                Customer Reviews ({reviewSummary.count})
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
                Read ratings or share your review for {product.name}
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-[190px_1fr]">
              <div className="rounded-xl bg-[#F5E9D3]/60 dark:bg-zinc-900 p-5 text-center flex flex-col justify-center">
                <div className="text-4xl font-extrabold text-[#F97316]">
                  {reviewSummary.count > 0 ? reviewSummary.average : "—"}
                </div>
                <div className="mt-1 text-amber-500 text-lg">
                  {reviewSummary.count > 0
                    ? "★".repeat(Math.round(reviewSummary.average)) + "☆".repeat(5 - Math.round(reviewSummary.average))
                    : "☆☆☆☆☆"}
                </div>
                <div className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                  {reviewSummary.count > 0
                    ? `Based on ${reviewSummary.count} ${reviewSummary.count === 1 ? "review" : "reviews"}`
                    : "Be the first to review"}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="font-bold text-[#0F172A] dark:text-white">
                    {existingReviewId ? "Update Your Product Review" : "Write a Product Review"}
                  </h3>
                  {isBuyerSignedIn && isVerifiedBuyer && (
                    <span className="text-[11px] font-bold text-[#16A34A] bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                      Verified Purchase Eligible
                    </span>
                  )}
                </div>

                {!isBuyerSignedIn ? (
                  <div className="text-sm text-[#64748B] dark:text-slate-400 space-y-3">
                    <p>Sign in to rate this product, upload photos, and share your feedback.</p>
                    <Link
                      href="/login"
                      className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-bold transition"
                    >
                      Sign In to Write a Review
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="mb-3 flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                          aria-label={`${star} stars`}
                          className="cursor-pointer p-0.5"
                        >
                          <Star className={`h-6 w-6 transition ${star <= reviewForm.rating ? "fill-amber-400 text-amber-400" : "text-gray-300 dark:text-zinc-600"}`} />
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                        {reviewForm.rating} / 5
                      </span>
                    </div>
                    <input
                      value={reviewForm.title}
                      onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                      placeholder="Review title (optional, e.g., Great willow punch!)"
                      className="mb-2.5 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm text-[#0F172A] dark:text-white"
                    />
                    <textarea
                      value={reviewForm.comment}
                      onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                      placeholder="Share your honest experience (weight, punch, balance, quality)..."
                      rows={3}
                      className="mb-2.5 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm text-[#0F172A] dark:text-white"
                    />
                    <div className="mb-3 space-y-2">
                      <label className="block text-xs font-semibold text-[#64748B] dark:text-slate-400">
                        Add Customer Photos (up to 3)
                      </label>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        multiple
                        disabled={uploadingReviewPhotos || reviewForm.images.length >= 3}
                        onChange={handleReviewPhotoUpload}
                        className="block w-full text-xs text-zinc-600 dark:text-zinc-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-orange-50 file:text-orange-700 hover:file:bg-orange-100 cursor-pointer"
                      />
                      {reviewForm.images.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {reviewForm.images.map((url, idx) => (
                            <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-zinc-200">
                              <img
                                src={url.startsWith("/uploads/") ? `${API_URL}${url}` : url}
                                alt={`Review upload ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setReviewForm((prev) => ({
                                    ...prev,
                                    images: prev.images.filter((_, i) => i !== idx),
                                  }))
                                }
                                aria-label="Remove photo"
                                className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={submitReview}
                        disabled={reviewing || uploadingReviewPhotos}
                        className="rounded-xl bg-[#F97316] hover:bg-orange-600 px-5 py-2.5 min-h-[44px] text-sm font-bold text-white disabled:opacity-50 cursor-pointer transition"
                      >
                        {reviewing
                          ? "Saving..."
                          : existingReviewId
                          ? "Update Review"
                          : "Submit Review"}
                      </button>
                      {existingReviewId && (
                        <button
                          type="button"
                          onClick={deleteMyProductReview}
                          disabled={reviewing}
                          className="rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 px-4 py-2.5 min-h-[44px] text-xs font-bold text-red-600 disabled:opacity-50 cursor-pointer transition"
                        >
                          Delete Review
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {reviews.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#64748B] dark:text-slate-400">
                No reviews yet for this product. Share the first review above!
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-700">
                {reviews.map((review) => (
                  <article key={review._id} className="py-4 first:pt-2 last:pb-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[#0F172A] dark:text-white">
                        {review.user?.username || "Customer"}
                      </span>
                      {review.isVerifiedPurchase === true && (
                        <span className="text-[11px] font-bold text-[#16A34A] bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                          Verified Purchase
                        </span>
                      )}
                      <span className="text-amber-500">
                        {"★".repeat(review.rating)}
                        {"☆".repeat(5 - review.rating)}
                      </span>
                    </div>
                    {review.title && (
                      <h4 className="mt-1 font-medium text-[#0F172A] dark:text-white">
                        {review.title}
                      </h4>
                    )}
                    <p className="mt-1 text-sm text-zinc-700 dark:text-slate-300">
                      {review.comment}
                    </p>
                    {Array.isArray(review.images) && review.images.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {review.images.map((imgUrl, idx) => (
                          <img
                            key={idx}
                            src={imgUrl.startsWith("/uploads/") ? `${API_URL}${imgUrl}` : imgUrl}
                            alt={`Customer review photo ${idx + 1}`}
                            width={80}
                            height={80}
                            loading="lazy"
                            className="w-20 h-20 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700"
                          />
                        ))}
                      </div>
                    )}
                    <time className="mt-2 block text-xs text-zinc-400">
                      {new Date(review.createdAt).toLocaleDateString("en-IN")}
                    </time>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <div ref={relatedSectionRef} aria-hidden="true" className="h-px" />
        {/* Related Products (strictly same category / related sport only) */}
        {relatedProducts.length > 0 && (
          <div>
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-[22px] sm:text-[25px] md:text-[28px] font-bold text-gray-900 dark:text-white">
                {getCategoryName(product.category)
                  ? `Related ${getCategoryName(product.category)} Products`
                  : "Related Products"}
              </h2>
              <Link href="/products" className="text-orange-600 hover:text-orange-700 dark:text-orange-400 text-[13px] sm:text-[14px] font-semibold flex items-center gap-1">
                View All <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 md:gap-4.5">
              {relatedProducts.map((relatedProduct) => {
                const { finalPrice: relatedDiscountedPrice, isDiscounted: hasRelatedDiscount } =
                  calculateProductPricing(relatedProduct.price, relatedProduct.discount);

                return (
                  <ProductCard
                    key={relatedProduct._id}
                    product={relatedProduct as any}
                    discountedPrice={relatedDiscountedPrice}
                    hasDiscount={hasRelatedDiscount}
                    wishlist={wishlist}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Recently Viewed Products */}
        {allCatalogPool.length > 0 && (
          <RecentlyViewed products={allCatalogPool.filter((p) => p._id !== productId)} />
        )}

        {/* Interactive Gallery Lightbox & Zoom Modal */}
        {showZoomModal && product && (
          <div
            className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
            onClick={() => setShowZoomModal(false)}
          >
            <div className="flex items-center gap-2 mb-3 z-10" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.max(1, Number((s - 0.5).toFixed(1))))}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
              >
                - Zoom Out
              </button>
              <span className="text-xs font-bold text-white px-2">{zoomScale}x</span>
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.min(2.5, Number((s + 0.5).toFixed(1))))}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
              >
                + Zoom In
              </button>
              <button
                type="button"
                onClick={() => setShowZoomModal(false)}
                aria-label="Close zoom viewer"
                className="ml-2 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div
              className="relative max-w-3xl w-full max-h-[80vh] aspect-square overflow-auto bg-white dark:bg-slate-900 rounded-2xl p-4 flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={getImageUrl(product.productImgUrls?.[selectedImage] || "")}
                alt={product.name}
                style={{ transform: `scale(${zoomScale})`, transformOrigin: "center center" }}
                className="max-w-full max-h-full object-contain transition-transform duration-200"
              />
            </div>
          </div>
        )}
        {/* Size Guide Modal */}
        {showSizeGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="relative bg-white dark:bg-gray-900 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-6 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded-full transition cursor-pointer"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-2 mb-4">
                <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-900 dark:text-white">Official Size Guide</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Sportify Kashmir Standard Sizing Chart</p>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-1.5 sm:gap-2 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl mb-4 text-[11px] sm:text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setSizeGuideTab("bats")}
                  className={`flex-1 py-2 rounded-lg transition cursor-pointer ${
                    sizeGuideTab === "bats"
                      ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-xs"
                      : "text-gray-600 dark:text-gray-400"
                  }`}
                >
                  🏏 Cricket Bats
                </button>
                <button
                  type="button"
                  onClick={() => setSizeGuideTab("shoes")}
                  className={`flex-1 py-2 rounded-lg transition cursor-pointer ${
                    sizeGuideTab === "shoes"
                      ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-xs"
                      : "text-gray-600 dark:text-gray-400"
                  }`}
                >
                  👟 Shoes / Studs
                </button>
                <button
                  type="button"
                  onClick={() => setSizeGuideTab("apparel")}
                  className={`flex-1 py-2 rounded-lg transition cursor-pointer ${
                    sizeGuideTab === "apparel"
                      ? "bg-white dark:bg-gray-700 text-orange-600 dark:text-orange-400 shadow-xs"
                      : "text-gray-600 dark:text-gray-400"
                  }`}
                >
                  👕 Apparel / Kits
                </button>
              </div>

              {/* Tab 1: Bats */}
              {sizeGuideTab === "bats" && (
                <div className="space-y-3 text-xs">
                  <div className="overflow-x-auto">
                  <table className="w-full min-w-[300px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-800 text-gray-500 dark:text-gray-400 text-[11px]">
                        <th className="py-2">Bat Size</th>
                        <th className="py-2">Player Height</th>
                        <th className="py-2">Age Group</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-gray-800 dark:text-gray-200">
                      <tr className="bg-orange-50/50 dark:bg-orange-950/20 font-bold">
                        <td className="py-2 text-orange-600 dark:text-orange-400">Full Size (SH)</td>
                        <td className="py-2">5ft 8in – 6ft 2in</td>
                        <td className="py-2">15+ Yrs / Adults</td>
                      </tr>
                      <tr>
                        <td className="py-2 font-semibold">Long Handle (LH)</td>
                        <td className="py-2">6ft 2in+</td>
                        <td className="py-2">Adults (Tall)</td>
                      </tr>
                      <tr>
                        <td className="py-2 font-semibold">Harrow</td>
                        <td className="py-2">5ft 4in – 5ft 8in</td>
                        <td className="py-2">13 – 15 Yrs</td>
                      </tr>
                      <tr>
                        <td className="py-2 font-semibold">Size 6</td>
                        <td className="py-2">5ft 0in – 5ft 4in</td>
                        <td className="py-2">11 – 13 Yrs</td>
                      </tr>
                      <tr>
                        <td className="py-2 font-semibold">Size 5</td>
                        <td className="py-2">4ft 8in – 5ft 0in</td>
                        <td className="py-2">9 – 11 Yrs</td>
                      </tr>
                      <tr>
                        <td className="py-2 font-semibold">Size 4</td>
                        <td className="py-2">4ft 4in – 4ft 8in</td>
                        <td className="py-2">7 – 9 Yrs</td>
                      </tr>
                    </tbody>
                  </table>
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-2">
                    💡 <strong>Pro Tip:</strong> Full Size (SH) Short Handle is standard for 95% of adult cricketers in Kashmir and worldwide.
                  </p>
                </div>
              )}

              {/* Tab 2: Shoes */}
              {sizeGuideTab === "shoes" && (
                <div className="space-y-3 text-xs overflow-x-auto">
                  <table className="w-full min-w-[300px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-800 text-gray-500 dark:text-gray-400 text-[11px]">
                        <th className="py-2">UK / India</th>
                        <th className="py-2">US</th>
                        <th className="py-2">EU</th>
                        <th className="py-2">Foot Length (cm)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-gray-800 dark:text-gray-200">
                      <tr><td className="py-2 font-bold">UK 6</td><td className="py-2">US 7</td><td className="py-2">EU 40</td><td className="py-2">25.0 cm</td></tr>
                      <tr><td className="py-2 font-bold">UK 7</td><td className="py-2">US 8</td><td className="py-2">EU 41</td><td className="py-2">26.0 cm</td></tr>
                      <tr><td className="py-2 font-bold">UK 8</td><td className="py-2">US 9</td><td className="py-2">EU 42</td><td className="py-2">27.0 cm</td></tr>
                      <tr><td className="py-2 font-bold">UK 9</td><td className="py-2">US 10</td><td className="py-2">EU 43</td><td className="py-2">28.0 cm</td></tr>
                      <tr><td className="py-2 font-bold">UK 10</td><td className="py-2">US 11</td><td className="py-2">EU 44</td><td className="py-2">29.0 cm</td></tr>
                      <tr><td className="py-2 font-bold">UK 11</td><td className="py-2">US 12</td><td className="py-2">EU 45</td><td className="py-2">30.0 cm</td></tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tab 3: Apparel */}
              {sizeGuideTab === "apparel" && (
                <div className="space-y-3 text-xs overflow-x-auto">
                  <table className="w-full min-w-[320px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-800 text-gray-500 dark:text-gray-400 text-[11px]">
                        <th className="py-2">Size</th>
                        <th className="py-2">Chest (Inches)</th>
                        <th className="py-2">Waist (Inches)</th>
                        <th className="py-2">Fit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-gray-800 dark:text-gray-200">
                      <tr><td className="py-2 font-bold">S</td><td className="py-2">36 – 38"</td><td className="py-2">28 – 30"</td><td className="py-2">Athletic Slim</td></tr>
                      <tr><td className="py-2 font-bold">M</td><td className="py-2">38 – 40"</td><td className="py-2">30 – 32"</td><td className="py-2">Regular Fit</td></tr>
                      <tr><td className="py-2 font-bold">L</td><td className="py-2">40 – 42"</td><td className="py-2">32 – 34"</td><td className="py-2">Comfort Fit</td></tr>
                      <tr><td className="py-2 font-bold">XL</td><td className="py-2">42 – 44"</td><td className="py-2">34 – 36"</td><td className="py-2">Relaxed Fit</td></tr>
                      <tr><td className="py-2 font-bold">XXL</td><td className="py-2">44 – 46"</td><td className="py-2">36 – 38"</td><td className="py-2">Loose Fit</td></tr>
                    </tbody>
                  </table>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                className="w-full mt-5 py-2.5 bg-gray-900 hover:bg-orange-600 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Got It, Close
              </button>
            </div>
          </div>
        )}

        {/* Sportify Prime VIP Modal */}
        <PrimeMembershipModal
          isOpen={showPrimeModal}
          onClose={() => setShowPrimeModal(false)}
        />
      </div>

      {/* Mobile Fixed Sticky Bottom Bar: Price + Add to Cart + WhatsApp (44px+ targets) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 py-2 shadow-[0_-4px_20px_rgba(15,23,42,0.12)] safe-bottom">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC]">
                {formatInr(discountPrice)}
              </span>
              {hasDiscount && (
                <span className="text-[11px] text-[#64748B] dark:text-slate-400 line-through">
                  {formatInr(product.price)}
                </span>
              )}
            </div>
            <div className={`text-[11px] font-bold truncate ${productInStock ? "text-[#15803D] dark:text-emerald-400" : "text-[#DC2626] dark:text-red-400"}`}>
              <span>{productInStock ? "In Stock" : "Out of Stock"}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!product.isAvailable || product.stock === 0}
              className="sk-btn-cart px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              aria-label="Add to Cart"
            >
              <ShoppingCart size={15} />
              <span>Add to Cart</span>
            </button>
            <button
              type="button"
              onClick={handleWhatsAppOrder}
              className="sk-btn-primary min-w-[44px] px-3 py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
              title="Order on WhatsApp"
              aria-label="Order on WhatsApp"
            >
              <MessageCircle size={16} />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
