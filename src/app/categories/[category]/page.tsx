"use client";

import { Suspense, useEffect, useState } from "react";
import { Filter, Grid, List, Search, ChevronDown, Heart, ShoppingCart, Star, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ProductGridSkeleton } from "@/components/shared/SkeletonLoaders";
import ProductCard from "@/components/ProductCard";
import { cachedJson, setCachedJson } from "@/lib/clientCache";
import { resolveProductImage } from "@/lib/imageHelper";
import ProductImage from "@/components/ProductImage";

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
  isArchived: boolean;
  category?: { _id: string; name: string } | string;
  stock: number;
  onSale?: boolean;
  subcategory?: string;
}

function CategoryContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const categorySlug = (params.category as string) || "";
  const subcategoryParam = searchParams.get("subcategory");

  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [priceRange, setPriceRange] = useState({ min: 0, max: 50000 });
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState("newest");
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(subcategoryParam);
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [categoryImage, setCategoryImage] = useState<string>("");
  const [categoryDescription, setCategoryDescription] = useState<string>("");

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const getImageUrl = (url: string) => {
    return resolveProductImage(url);
  };

  const calculateDiscountedPrice = (price: number, discount?: number) => {
    if (discount && discount > 0) {
      return price - (price * discount) / 100;
    }
    return price;
  };

  const getCategoryName = (category: Product['category']): string => {
    if (!category) return '';
    if (typeof category === 'object' && category !== null) {
      return category.name || '';
    }
    if (typeof category === 'string') return category;
    return '';
  };

  const categoryTitle = categorySlug ? categorySlug.charAt(0).toUpperCase() + categorySlug.slice(1) : "Category";

  useEffect(() => {
    if (categorySlug) {
      fetchProductsByCategory();
      fetchCategoryData();
    }
    const savedWishlist = localStorage.getItem("wishlist");
    if (savedWishlist) {
      try {
        setWishlist(JSON.parse(savedWishlist));
      } catch {
        setWishlist([]);
      }
    }
  }, [categorySlug]);

  useEffect(() => {
    setSelectedSubcategory(subcategoryParam);
  }, [subcategoryParam]);

  const fetchCategoryData = async () => {
    try {
      const result = await cachedJson<{ success: boolean; data: any[] }>(`${API_URL}/category/all`);
      if (result?.success && result.data) {
        const slugNorm = categorySlug.toLowerCase().replace(/[^a-z0-9]+/g, "");
        const category = result.data.find((c: any) => {
          const nameNorm = (c.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
          return nameNorm === slugNorm || (c.name || "").toLowerCase() === categorySlug.toLowerCase();
        });
        if (category) {
          if (category.subcategories) setSubcategories(category.subcategories);
          if (category.image) setCategoryImage(category.image);
          if (category.description) setCategoryDescription(category.description);
        }
      }
    } catch (error) {
      console.error("Error fetching category data:", error);
    }
  };

  const fetchProductsByCategory = async () => {
    try {
      setLoading(true);
      const result = await cachedJson<{ success: boolean; data: any }>(`${API_URL}/product/category/${categorySlug}`);

      if (result?.success && result.data) {
        const list = Array.isArray(result.data) ? result.data : result.data?.items || [];
        list.forEach((p: any) => {
          if (p?._id) {
            setCachedJson(`${API_URL}/product/get/${p._id}`, { success: true, data: p }, 120_000);
          }
        });
        setProducts(list);
        setFilteredProducts(list);
      } else {
        setProducts([]);
        setFilteredProducts([]);
      }
    } catch (error) {
      console.error("Error fetching products:", error);
      setProducts([]);
      setFilteredProducts([]);
    } finally {
      setLoading(false);
    }
  };

  // Apply filters, sorting, and subcategory filter
  useEffect(() => {
    let filtered = [...products];

    // Subcategory filter
    if (selectedSubcategory) {
      filtered = filtered.filter((product) => {
        const productName = product.name.toLowerCase();
        const subcategoryLower = selectedSubcategory.toLowerCase();
        
        if (subcategoryLower === "bats") return productName.includes("bat");
        if (subcategoryLower === "balls") return productName.includes("ball");
        if (subcategoryLower === "pads") return productName.includes("pad");
        if (subcategoryLower === "gloves") return productName.includes("glove");
        if (subcategoryLower === "helmets") return productName.includes("helmet");
        if (subcategoryLower === "shoes" || subcategoryLower === "boots") return productName.includes("shoe") || productName.includes("boot");
        if (subcategoryLower === "jerseys") return productName.includes("jersey") || productName.includes("shirt");
        return productName.includes(subcategoryLower);
      });
    }

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (product) =>
          product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          product.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Price filter
    filtered = filtered.filter(
      (product) => product.price >= priceRange.min && product.price <= priceRange.max
    );

    // Sorting
    switch (sortBy) {
      case "price-low":
        filtered.sort((a, b) => a.price - b.price);
        break;
      case "price-high":
        filtered.sort((a, b) => b.price - a.price);
        break;
      case "discount":
        filtered.sort((a, b) => (b.discount || 0) - (a.discount || 0));
        break;
      default:
        break;
    }

    setFilteredProducts(filtered);
  }, [searchTerm, priceRange, products, sortBy, selectedSubcategory]);

  const handleAddToCart = async (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const token = localStorage.getItem("token");
      const cartId = localStorage.getItem("cartId");

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const body: any = { quantity: 1 };
      if (!token && cartId) body.cartId = cartId;

      const response = await fetch(`${API_URL}/cart/addtoCart/${productId}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });

      const result = await response.json();
      if (result.success) {
        if (!token && result.data?._id) localStorage.setItem("cartId", result.data._id);
        toast.success("Added to cart!");
        window.dispatchEvent(new Event("cartUpdated"));
      } else {
        toast.error(result.message || "Failed to add to cart");
      }
    } catch (error) {
      toast.error("Failed to add to cart");
    }
  };

  const toggleWishlist = (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    let newWishlist: string[];
    if (wishlist.includes(productId)) {
      newWishlist = wishlist.filter(id => id !== productId);
      toast.success("Removed from wishlist");
    } else {
      newWishlist = [...wishlist, productId];
      toast.success("Added to wishlist");
    }
    setWishlist(newWishlist);
    localStorage.setItem("wishlist", JSON.stringify(newWishlist));
  };

  const handleSubcategoryClick = (subcategory: string) => {
    if (selectedSubcategory === subcategory) {
      router.push(`/categories/${categorySlug}`);
      setSelectedSubcategory(null);
    } else {
      router.push(`/categories/${categorySlug}?subcategory=${subcategory.toLowerCase()}`);
      setSelectedSubcategory(subcategory);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setPriceRange({ min: 0, max: 50000 });
    setSortBy("newest");
    router.push(`/categories/${categorySlug}`);
    setSelectedSubcategory(null);
  };

  const sortOptions = [
    { value: "newest", label: "Newest First" },
    { value: "price-low", label: "Price: Low to High" },
    { value: "price-high", label: "Price: High to Low" },
    { value: "discount", label: "Biggest Discount" },
  ];

  const getCategoryGradient = () => {
    const cat = categorySlug.toLowerCase();
    if (cat === "cricket") return "from-green-600 to-emerald-700";
    if (cat === "football") return "from-blue-600 to-indigo-700";
    if (cat === "basketball") return "from-orange-500 to-red-600";
    if (cat === "tennis") return "from-yellow-500 to-yellow-700";
    if (cat.includes("fit") || cat.includes("gym")) return "from-red-500 to-orange-600";
    if (cat.includes("wear") || cat.includes("apparel")) return "from-pink-500 to-rose-600";
    return "from-gray-600 to-gray-800";
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Banner */}
      <div className={`relative overflow-hidden bg-gradient-to-r ${getCategoryGradient()} text-white py-8 md:py-12`}>
        {categoryImage && (
          <>
            <ProductImage
              product={categoryImage}
              alt={categoryTitle}
              fill
              sizes="100vw"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-[#0F172A]/60" />
          </>
        )}
        <div className="container mx-auto px-4 text-center relative z-10 flex flex-col items-center">
          {categoryImage && (
            <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-white/40 shadow-lg mb-3 bg-white/10">
              <ProductImage
                product={categoryImage}
                alt={categoryTitle}
                fill
                sizes="80px"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <h1 className="text-2xl md:text-4xl lg:text-5xl font-bold mb-2">{categoryTitle} Products</h1>
          <p className="text-sm md:text-lg text-white/90 max-w-2xl mx-auto">
            {categoryDescription || `Browse our premium collection of ${categoryTitle.toLowerCase()} equipment and gear`}
          </p>
        </div>
      </div>

      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-8">
        {/* Subcategories Navigation */}
        {subcategories.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border mb-4 sm:mb-6 overflow-x-auto">
            <div className="flex items-center gap-1 p-2 min-w-max">
              <span className="text-xs font-semibold text-gray-500 px-2">Shop by:</span>
              <button
                onClick={() => {
                  router.push(`/categories/${categorySlug}`);
                  setSelectedSubcategory(null);
                }}
                className={`px-3 py-1.5 text-sm rounded-full transition ${
                  !selectedSubcategory 
                    ? "bg-orange-500 text-white" 
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                All {categoryTitle}
              </button>
              {subcategories.map((sub) => (
                <button
                  key={sub}
                  onClick={() => handleSubcategoryClick(sub)}
                  className={`px-3 py-1.5 text-sm rounded-full transition whitespace-nowrap ${
                    selectedSubcategory === sub
                      ? "bg-orange-500 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search and Filter Bar */}
        <div className="bg-white rounded-xl shadow-sm border p-3 sm:p-4 mb-4 sm:mb-6 sticky top-0 z-20">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder={`Search ${categoryTitle} products...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[130px]">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full appearance-none pl-3 pr-7 py-2 text-sm border rounded-lg bg-white focus:ring-2 focus:ring-orange-500 cursor-pointer"
              >
                {sortOptions.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
            </div>

            <div className="flex gap-1 border rounded-lg p-1">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded transition ${viewMode === "grid" ? "bg-orange-500 text-white" : "hover:bg-gray-100"}`}
              >
                <Grid size={18} />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded transition ${viewMode === "list" ? "bg-orange-500 text-white" : "hover:bg-gray-100"}`}
              >
                <List size={18} />
              </button>
            </div>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border transition ${showFilters ? "bg-orange-500 text-white border-orange-500" : "hover:bg-gray-50"}`}
            >
              <SlidersHorizontal size={16} />
              <span>Filter</span>
            </button>
          </div>

          {showFilters && (
            <div className="mt-3 pt-3 border-t">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Price Range</label>
                  <div className="flex gap-2 items-center">
                    <div className="flex-1 relative">
                      <span className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-500 text-xs">₹</span>
                      <input
                        type="number"
                        value={priceRange.min}
                        onChange={(e) => setPriceRange({ ...priceRange, min: Number(e.target.value) })}
                        className="w-full pl-6 pr-2 py-2 text-sm border rounded-lg"
                        placeholder="Min"
                      />
                    </div>
                    <span className="text-gray-400 text-xs">-</span>
                    <div className="flex-1 relative">
                      <span className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-500 text-xs">₹</span>
                      <input
                        type="number"
                        value={priceRange.max}
                        onChange={(e) => setPriceRange({ ...priceRange, max: Number(e.target.value) })}
                        className="w-full pl-6 pr-2 py-2 text-sm border rounded-lg"
                        placeholder="Max"
                      />
                    </div>
                  </div>
                </div>
                <button
                  onClick={clearFilters}
                  className="w-full px-3 py-2 text-sm border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition"
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Results Count */}
        <div className="flex justify-between items-center mb-3 sm:mb-4">
          <p className="text-xs sm:text-sm text-gray-600">
            Showing <span className="font-semibold text-gray-900">{filteredProducts.length}</span> of{" "}
            <span className="font-semibold text-gray-900">{products.length}</span> products
          </p>
          {selectedSubcategory && (
            <p className="text-xs text-orange-600">
              Filtered by: <span className="font-semibold">{selectedSubcategory}</span>
            </p>
          )}
        </div>

        {/* Products Grid/List View */}
        {loading ? (
          <ProductGridSkeleton count={8} />
        ) : filteredProducts.length === 0 ? (
          products.length === 0 ? (
            <div className="text-center py-14 px-6 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm max-w-xl mx-auto">
              <div className="w-16 h-16 bg-amber-50 dark:bg-amber-950/40 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
                🏏
              </div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 text-xs font-bold uppercase tracking-wider mb-3">
                Coming Soon
              </span>
              <h3 className="text-xl font-bold text-[#0F172A] dark:text-white mb-2">
                {categoryTitle} Collection Restocking Soon
              </h3>
              <p className="text-sm text-[#64748B] dark:text-slate-400 mb-6">
                We are adding fresh inventory for {categoryTitle} at our Handwara hub. Need specific gear urgently or ordering for a school/academy?
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <a
                  href={`https://wa.me/919682645127?text=${encodeURIComponent(`Hi Sportify Kashmir, please notify me when ${categoryTitle} products are available.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-[#16A34A] hover:bg-green-700 text-white px-5 py-2.5 text-sm font-bold rounded-xl min-h-[44px] transition"
                >
                  Notify Me on WhatsApp
                </a>
                <Link
                  href="/products"
                  className="inline-flex items-center justify-center bg-[#F97316] hover:bg-orange-600 text-white px-5 py-2.5 text-sm font-bold rounded-xl min-h-[44px] transition"
                >
                  Browse Available Products
                </Link>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 bg-white dark:bg-zinc-900 rounded-xl shadow-sm">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Search className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">No matching products</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                {selectedSubcategory
                  ? `No ${selectedSubcategory.toLowerCase()} matched in ${categoryTitle}.`
                  : "Try adjusting your search or price filters"}
              </p>
              <button onClick={clearFilters} className="bg-[#F97316] text-white px-5 py-2.5 text-sm font-bold rounded-xl min-h-[44px] cursor-pointer">
                Clear Filters
              </button>
            </div>
          )
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 md:gap-4.5">
            {filteredProducts.map((product) => {
              const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
              const hasDiscount = !!(product.discount && product.discount > 0);
              
              return (
                <ProductCard
                  key={product._id}
                  product={product as any}
                  discountedPrice={discountedPrice}
                  hasDiscount={hasDiscount}
                  wishlist={wishlist}
                  getImageUrl={getImageUrl}
                  handleAddToCart={handleAddToCart}
                  toggleWishlist={toggleWishlist}
                />
              );
            })}
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {filteredProducts.map((product) => {
              const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
              const hasDiscount = !!(product.discount && product.discount > 0);
              
              return (
                <Link key={product._id} href={`/product/${product._id}`} className="group">
                  <div className="bg-white rounded-lg sm:rounded-xl shadow-sm border p-3 sm:p-4 hover:shadow-lg transition">
                    <div className="flex gap-3 sm:gap-4">
                      <div className="relative w-20 h-20 sm:w-24 sm:h-24 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                        <ProductImage
                          product={product}
                          alt={product.name}
                          fill
                          className="w-full h-full object-contain"
                        />
                        {hasDiscount && (
                          <div className="absolute top-1 left-1 bg-red-500 text-white text-xs font-bold px-1 py-0.5 rounded z-10">
                            {product.discount}%
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm sm:text-base text-gray-900 mb-0.5 line-clamp-2 group-hover:text-orange-600">
                          {product.name}
                        </h3>
                        <p className="text-gray-500 text-xs sm:text-sm mb-1.5 line-clamp-1 sm:line-clamp-2">{product.description}</p>

                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div>
                            <span className="text-base sm:text-lg font-bold text-orange-600">₹{discountedPrice.toFixed(2)}</span>
                            {hasDiscount && (
                              <span className="ml-1.5 text-xs text-gray-400 line-through">₹{product.price.toFixed(2)}</span>
                            )}
                          </div>
                          <button
                            onClick={(e) => handleAddToCart(product._id, e)}
                            disabled={!product.isAvailable || product.stock === 0}
                            className="px-3 py-1.5 sm:px-4 sm:py-2 bg-gray-900 text-white text-xs sm:text-sm rounded-lg font-medium hover:bg-orange-600 transition disabled:opacity-50 flex items-center gap-1"
                          >
                            <ShoppingCart size={14} />
                            Add to Cart
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CategoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg-primary)] p-8 flex items-center justify-center">
          <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
        </div>
      }
    >
      <CategoryContent />
    </Suspense>
  );
}
