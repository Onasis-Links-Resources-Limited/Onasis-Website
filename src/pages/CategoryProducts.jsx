import { useState, useEffect, useMemo } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useCategories } from "../context/CategoryContext";
import { useProducts } from "../context/ProductContext";
import {
  CATEGORIES,
  normalizeCategorySlug,
} from "../data/productsData";
import {
  ArrowLeft, Search, Grid, List, SlidersHorizontal, X, Layers,
} from "lucide-react";
import { Helmet } from "react-helmet-async";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&q=80";

const CategoryProducts = () => {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { theme } = useTheme();
  const { categories } = useCategories();
  const { products } = useProducts();

  const [viewMode, setViewMode] = useState("grid");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // Selected subcategory slug comes from ?sub=… (linkable / shareable URL)
  const selectedSubSlug = searchParams.get("sub") || "all";

  const category = useMemo(
    () => categories.find((c) => c.slug === slug) || null,
    [categories, slug]
  );

  const categoryName =
    category?.name ||
    slug
      ?.split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ") ||
    "Category";

  // ✅ Real subcategories from the backend, sorted by name
  const subcategories = useMemo(() => {
    if (!category?.subcategories) return [];
    return [...category.subcategories]
      .filter((s) => s.is_active !== false)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [category]);

  // ✅ All products under this category (parent OR via sub)
  const categoryProducts = useMemo(() => {
    if (!category) return [];
    return products.filter(
      (p) => String(p.category_id) === String(category.id),
    );
  }, [products, category]);

  // ✅ Map subcategory_id → subcategory object for quick lookup
  const subById = useMemo(() => {
    const map = new Map();
    subcategories.forEach((s) => map.set(s.id, s));
    return map;
  }, [subcategories]);

  // ✅ Filter: selected sub (by slug), search, sort
  const filteredProducts = useMemo(() => {
    let result = [...categoryProducts];

    if (selectedSubSlug !== "all") {
      const matchSub = subcategories.find((s) => s.slug === selectedSubSlug);
      if (matchSub) {
        result = result.filter((p) => p.subcategory_id === matchSub.id);
      }
    }

    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      result = result.filter(
        (product) =>
          product.name?.toLowerCase().includes(searchLower) ||
          product.sku?.toLowerCase().includes(searchLower) ||
          product.brand?.toLowerCase().includes(searchLower)
      );
    }

    switch (sortBy) {
      case "name":
        result.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        break;
      case "name-desc":
        result.sort((a, b) => (b.name || "").localeCompare(a.name || ""));
        break;
      case "sku":
        result.sort((a, b) => (a.sku || "").localeCompare(b.sku || ""));
        break;
      case "availability":
        result.sort((a, b) =>
          (a.stock_quantity || 0) === (b.stock_quantity || 0)
            ? 0
            : (a.stock_quantity || 0) > 0
              ? -1
              : 1
        );
        break;
      default:
        break;
    }

    return result;
  }, [categoryProducts, subcategories, selectedSubSlug, searchTerm, sortBy]);

  // ✅ Group products by real subcategory (or "Other" for parent-level products)
  const groupedProducts = useMemo(() => {
    const groups = {};
    filteredProducts.forEach((product) => {
      const sub = product.subcategory_id
        ? subById.get(product.subcategory_id)
        : null;
      const heading = sub ? sub.name : "General";
      if (!groups[heading]) groups[heading] = [];
      groups[heading].push(product);
    });
    // Sort groups alphabetically, but push "General" to the end
    const sorted = Object.entries(groups).sort(([a], [b]) => {
      if (a === "General") return 1;
      if (b === "General") return -1;
      return a.localeCompare(b);
    });
    return Object.fromEntries(sorted);
  }, [filteredProducts, subById]);

  // Update the URL when the user picks a subcategory
  const setSelectedSub = (subSlug) => {
    const next = new URLSearchParams(searchParams);
    if (subSlug === "all") next.delete("sub");
    else next.set("sub", subSlug);
    setSearchParams(next, { replace: true });
    setIsMobileFilterOpen(false);
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setSelectedSub("all");
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024 && isMobileFilterOpen) {
        setIsMobileFilterOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isMobileFilterOpen]);

  // ─── Not found ───────────────────────────────────────────
  if (!category) {
    return (
      <div
        className={`pt-20 min-h-screen flex items-center justify-center ${
          theme === "dark" ? "text-white" : "text-[#280905]"
        }`}
      >
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Category Not Found</h2>
          <p
            className={`mb-4 ${
              theme === "dark" ? "text-gray-400" : "text-gray-600"
            }`}
          >
            The category "{slug}" does not exist.
          </p>
          <Link
            to="/products"
            className="text-[#C3110C] hover:text-[#E6501B] inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Products
          </Link>
        </div>
      </div>
    );
  }

  const getImageUrl = (product) =>
    product.image_url || product.image || FALLBACK_IMAGE;

  const darkBg = "bg-black";
  const darkCard = "bg-[#1A1A1A]";
  const darkBorder = "border-[#2A2A2A]";
  const darkHover = "hover:bg-[#212121]";
  const darkInput = "bg-[#1A1A1A] border-[#2A2A2A]";

  // ─── Sidebar (shared desktop + mobile drawer) ────────────
  const renderSidebar = (onClose) => (
    <div
      className={`${
        theme === "dark"
          ? "bg-[#1A1A1A] border-[#2A2A2A]"
          : "bg-white border-gray-200"
      } rounded-2xl border p-4`}
    >
      {onClose && (
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold">Subcategories</h3>
          <button
            onClick={onClose}
            className={`p-1 rounded-lg ${
              theme === "dark" ? "hover:bg-[#2A2A2A]" : "hover:bg-gray-100"
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="space-y-1">
        <button
          onClick={() => setSelectedSub("all")}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-left transition ${
            selectedSubSlug === "all"
              ? "bg-[#C3110C] text-white"
              : theme === "dark"
                ? "text-gray-300 hover:bg-[#242424]"
                : "text-gray-700 hover:bg-gray-100"
          }`}
        >
          <span className="font-medium">All products</span>
          <span
            className={`text-xs ${
              selectedSubSlug === "all"
                ? "text-white/80"
                : theme === "dark"
                  ? "text-gray-500"
                  : "text-gray-400"
            }`}
          >
            {categoryProducts.length}
          </span>
        </button>

        {subcategories.map((sub) => {
          const count = categoryProducts.filter(
            (p) => p.subcategory_id === sub.id
          ).length;
          const isActive = selectedSubSlug === sub.slug;
          return (
            <button
              key={sub.id}
              onClick={() => setSelectedSub(sub.slug)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm text-left transition ${
                isActive
                  ? "bg-[#C3110C] text-white"
                  : theme === "dark"
                    ? "text-gray-300 hover:bg-[#242424]"
                    : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <span className="truncate">{sub.name}</span>
              <span
                className={`text-xs shrink-0 ${
                  isActive
                    ? "text-white/80"
                    : theme === "dark"
                      ? "text-gray-500"
                      : "text-gray-400"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

        {subcategories.length === 0 && (
          <p
            className={`px-3 py-2 text-xs italic ${
              theme === "dark" ? "text-gray-500" : "text-gray-400"
            }`}
          >
            No subcategories in this category yet.
          </p>
        )}
      </div>
    </div>
  );

  const activeSub = subcategories.find((s) => s.slug === selectedSubSlug);

  return (
    <div
      className={`pt-20 min-h-screen ${
        theme === "dark" ? `${darkBg} text-white` : "bg-gray-50 text-[#280905]"
      }`}
    >
      <Helmet>
        <title>
          {`${activeSub ? `${activeSub.name} — ` : ""}${categoryName} | Products | Onasis Links Resources Limited`}
        </title>
        <meta
          name="description"
          content={`Browse ${activeSub?.name || categoryName} products from Onasis Links Resources Limited. Request a quote for bulk orders.`}
        />
        <link
          rel="canonical"
          href={`https://onasisltd.com/products/category/${slug}${
            activeSub ? `?sub=${activeSub.slug}` : ""
          }`}
        />
      </Helmet>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Link
          to="/products"
          className={`inline-flex items-center gap-2 mb-4 text-sm transition-colors ${
            theme === "dark"
              ? "text-gray-400 hover:text-white"
              : "text-gray-500 hover:text-[#280905]"
          }`}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Categories
        </Link>

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold">
                {activeSub ? (
                  <>
                    <span
                      className={
                        theme === "dark" ? "text-gray-400" : "text-gray-500"
                      }
                    >
                      {category.name} /
                    </span>{" "}
                    {activeSub.name}
                  </>
                ) : (
                  category.name
                )}
              </h1>
              <p
                className={`text-sm mt-1 ${
                  theme === "dark" ? "text-gray-400" : "text-gray-500"
                }`}
              >
                {activeSub?.description ||
                  category.description ||
                  `Explore our ${category.name} products`}
              </p>
            </div>
          </div>
          <div
            className={`flex items-center gap-4 text-sm ${
              theme === "dark" ? "text-gray-400" : "text-gray-500"
            }`}
          >
            <span>
              {filteredProducts.length} product
              {filteredProducts.length === 1 ? "" : "s"}
            </span>
            {subcategories.length > 0 && (
              <>
                <span className="w-px h-4 bg-gray-300 dark:bg-[#2A2A2A]" />
                <span>
                  {subcategories.length} subcategor
                  {subcategories.length === 1 ? "y" : "ies"}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Search & Sort bar */}
        <div
          className={`mb-6 rounded-2xl p-4 transition-all duration-300 ${
            theme === "dark"
              ? `${darkCard} border ${darkBorder}`
              : "bg-white shadow-sm border border-gray-100"
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="flex-1 min-w-50">
              <div className="relative">
                <div
                  className={`absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none ${
                    searchTerm
                      ? "text-[#C3110C]"
                      : theme === "dark"
                        ? "text-gray-500"
                        : "text-gray-400"
                  }`}
                >
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Search by name, SKU, or brand..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`w-full pl-11 pr-10 py-3 text-sm rounded-xl border-2 transition-all focus:outline-none focus:ring-4 ${
                    theme === "dark"
                      ? `${darkInput} text-white placeholder-gray-400 focus:border-[#E6501B] focus:ring-[#E6501B]/20`
                      : `bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-[#C3110C] focus:ring-[#C3110C]/20`
                  }`}
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {/* Mobile subcategory button */}
              {subcategories.length > 0 && (
                <button
                  onClick={() => setIsMobileFilterOpen(true)}
                  className={`lg:hidden flex items-center gap-2 px-4 py-3 text-sm rounded-xl border-2 transition ${
                    theme === "dark"
                      ? `${darkCard} ${darkBorder} text-white ${darkHover}`
                      : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  {activeSub ? activeSub.name : "All subcategories"}
                </button>
              )}

              <div className="relative">
                <SlidersHorizontal
                  className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${
                    theme === "dark" ? "text-gray-400" : "text-gray-400"
                  }`}
                />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className={`pl-9 pr-8 py-3 text-sm rounded-xl border-2 appearance-none cursor-pointer transition focus:outline-none focus:ring-4 ${
                    theme === "dark"
                      ? `${darkInput} text-white focus:border-[#E6501B] focus:ring-[#E6501B]/20`
                      : `bg-gray-50 border-gray-200 text-gray-700 focus:border-[#C3110C] focus:ring-[#C3110C]/20`
                  }`}
                >
                  <option value="name">Sort: Name A-Z</option>
                  <option value="name-desc">Sort: Name Z-A</option>
                  <option value="sku">Sort: SKU</option>
                  <option value="availability">Sort: Availability</option>
                </select>
              </div>

              <div
                className={`hidden sm:block w-px h-8 ${
                  theme === "dark" ? "bg-[#2A2A2A]" : "bg-gray-200"
                }`}
              />

              <div
                className={`flex gap-1 p-1 rounded-xl border-2 ${
                  theme === "dark" ? darkInput : "bg-gray-50 border-gray-200"
                }`}
              >
                <button
                  onClick={() => setViewMode("grid")}
                  className={`p-2.5 rounded-lg transition ${
                    viewMode === "grid"
                      ? "bg-[#C3110C] text-white shadow-md"
                      : theme === "dark"
                        ? "text-gray-400 hover:text-white"
                        : "text-gray-500 hover:text-[#280905]"
                  }`}
                  aria-label="Grid view"
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={`p-2.5 rounded-lg transition ${
                    viewMode === "list"
                      ? "bg-[#C3110C] text-white shadow-md"
                      : theme === "dark"
                        ? "text-gray-400 hover:text-white"
                        : "text-gray-500 hover:text-[#280905]"
                  }`}
                  aria-label="List view"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {(searchTerm || selectedSubSlug !== "all") && (
            <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t dark:border-[#2A2A2A] border-gray-200">
              <span
                className={`text-xs ${
                  theme === "dark" ? "text-gray-400" : "text-gray-500"
                }`}
              >
                Active filters:
              </span>
              {activeSub && (
                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 text-xs rounded-full ${
                    theme === "dark"
                      ? `${darkCard} text-gray-300 border ${darkBorder}`
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {activeSub.name}
                  <button
                    onClick={() => setSelectedSub("all")}
                    className="hover:text-red-500"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {searchTerm && (
                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 text-xs rounded-full ${
                    theme === "dark"
                      ? `${darkCard} text-gray-300 border ${darkBorder}`
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  Search: "{searchTerm}"
                  <button
                    onClick={() => setSearchTerm("")}
                    className="hover:text-red-500"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              <button
                onClick={handleClearFilters}
                className="text-xs px-3 py-1 rounded-full hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 transition"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* Main: sidebar + grid */}
        <div className="flex gap-6">
          {/* Desktop sidebar */}
          <aside className="hidden lg:block w-56 shrink-0">
            <div className="sticky top-24">
              {renderSidebar()}
            </div>
          </aside>

          {/* Products */}
          <div className="flex-1 min-w-0">
            {filteredProducts.length === 0 ? (
              <div
                className={`text-center py-16 ${
                  theme === "dark" ? "text-gray-400" : "text-gray-500"
                }`}
              >
                <Search className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                <p className="text-lg font-medium mb-2">No products found</p>
                <p className="text-sm">Try adjusting your search or filters</p>
              </div>
            ) : (
              <div>
                {Object.entries(groupedProducts).map(
                  ([groupName, groupProducts]) => (
                    <div key={groupName} className="mb-12">
                      <div className="relative flex items-center mb-6">
                        <div
                          className={`flex-1 border-t ${
                            theme === "dark"
                              ? "border-[#2A2A2A]"
                              : "border-gray-200"
                          }`}
                        />
                        <div className="flex flex-col items-center px-6">
                          <h2
                            className={`text-sm font-semibold uppercase tracking-wider ${
                              theme === "dark"
                                ? "text-gray-300"
                                : "text-gray-700"
                            }`}
                          >
                            {groupName}
                          </h2>
                          <span
                            className={`text-[10px] mt-0.5 ${
                              theme === "dark"
                                ? "text-gray-500"
                                : "text-gray-400"
                            }`}
                          >
                            {groupProducts.length} item
                            {groupProducts.length > 1 ? "s" : ""}
                          </span>
                        </div>
                        <div
                          className={`flex-1 border-t ${
                            theme === "dark"
                              ? "border-[#2A2A2A]"
                              : "border-gray-200"
                          }`}
                        />
                      </div>

                      <div
                        className={
                          viewMode === "grid"
                            ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5"
                            : "space-y-4"
                        }
                      >
                        {groupProducts.map((product) => (
                          <Link
                            key={product.id}
                            to={`/products/category/${slug}/product/${product.id}`}
                            className={`group block transition-all duration-300 hover:-translate-y-1 ${
                              viewMode === "grid"
                                ? `rounded-xl overflow-hidden ${
                                    theme === "dark"
                                      ? `${darkCard} ${darkHover} border ${darkBorder}`
                                      : "bg-white border border-gray-200"
                                  } shadow-sm hover:shadow-xl`
                                : `flex gap-5 p-4 rounded-xl ${
                                    theme === "dark"
                                      ? `${darkCard} ${darkHover} border ${darkBorder}`
                                      : "bg-white border border-gray-200"
                                  } shadow-sm hover:shadow-xl`
                            }`}
                          >
                            <div
                              className={
                                viewMode === "grid"
                                  ? "aspect-4/3 overflow-hidden bg-gray-100 dark:bg-[#1A1A1A]"
                                  : "w-28 h-28 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-[#1A1A1A]"
                              }
                            >
                              <img
                                src={getImageUrl(product)}
                                alt={product.name}
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                loading="lazy"
                                onError={(e) => {
                                  e.target.src = FALLBACK_IMAGE;
                                }}
                              />
                            </div>
                            <div
                              className={
                                viewMode === "grid" ? "p-4" : "flex-1 p-2"
                              }
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1">
                                  <h3
                                    className={`font-semibold ${
                                      viewMode === "grid"
                                        ? "text-base"
                                        : "text-lg"
                                    } line-clamp-1`}
                                  >
                                    {product.name}
                                  </h3>
                                  <p
                                    className={`text-xs mt-0.5 ${
                                      theme === "dark"
                                        ? "text-gray-400"
                                        : "text-gray-500"
                                    }`}
                                  >
                                    {product.brand || "No brand"} •{" "}
                                    {product.sku || "N/A"}
                                  </p>
                                </div>
                                <span
                                  className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${
                                    (product.stock_quantity || 0) > 0
                                      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                      : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                                  }`}
                                >
                                  {(product.stock_quantity || 0) > 0
                                    ? "In Stock"
                                    : "Out of Stock"}
                                </span>
                              </div>
                              <p
                                className={`text-sm mt-2 line-clamp-2 ${
                                  theme === "dark"
                                    ? "text-gray-300"
                                    : "text-gray-600"
                                }`}
                              >
                                {product.description ||
                                  "No description available"}
                              </p>
                              <div className="flex items-center gap-4 mt-2.5 text-xs">
                                <span
                                  className={
                                    theme === "dark"
                                      ? "text-gray-400"
                                      : "text-gray-500"
                                  }
                                >
                                  Min. Order: {product.min_order || 1}{" "}
                                  {product.unit || "unit"}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded ${
                                    theme === "dark"
                                      ? "bg-[#212121] text-gray-300"
                                      : "bg-gray-100 text-gray-600"
                                  }`}
                                >
                                  {product.sku || "N/A"}
                                </span>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile sidebar drawer */}
      {isMobileFilterOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div className="absolute right-0 top-0 h-full w-80 max-w-[90vw] p-4 overflow-y-auto bg-white dark:bg-[#0A0A0A]">
            {renderSidebar(() => setIsMobileFilterOpen(false))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoryProducts;