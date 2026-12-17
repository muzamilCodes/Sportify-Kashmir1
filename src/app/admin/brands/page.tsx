"use client";

import { Edit, Plus, Search, Trash2, Award, X, Loader2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import ProductImage from "@/components/ProductImage";
import { isValidUploadImageFile } from "@/lib/imageHelper";
import { clearCachedJson } from "@/lib/clientCache";

interface Brand {
  _id: string;
  name: string;
  description: string;
  image?: string;
  logo?: string;
  createdAt: string;
  updatedAt: string;
}

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [filteredBrands, setFilteredBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [formData, setFormData] = useState({ name: "", description: "", image: "" });

  const getApiUrl = () => (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  useEffect(() => {
    fetchBrands();
  }, []);

  const fetchBrands = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${getApiUrl()}/brand/all`, { cache: "no-store" });
      const result = await response.json();

      if (result.success && result.data) {
        setBrands(result.data);
        setFilteredBrands(result.data);
      } else {
        setBrands([]);
        setFilteredBrands([]);
      }
    } catch (error) {
      console.error("Error fetching brands:", error);
      toast.error("Failed to load brands");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let filtered = [...brands];
    if (searchTerm) {
      filtered = filtered.filter(
        (brand) =>
          brand.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (brand.description && brand.description.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    setFilteredBrands(filtered);
  }, [searchTerm, brands]);

  const clearPickedImage = () => {
    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview("");
    setFormData((prev) => ({ ...prev, image: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isValidUploadImageFile(file)) {
      toast.error("Please select a valid image file (JPG, PNG, WEBP, etc. under 8MB)");
      e.target.value = "";
      return;
    }
    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const openAddModal = () => {
    clearPickedImage();
    setEditingBrand(null);
    setFormData({ name: "", description: "", image: "" });
    setShowModal(true);
  };

  const openEditModal = (brand: Brand) => {
    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview("");
    setEditingBrand(brand);
    setFormData({
      name: brand.name,
      description: brand.description || "",
      image: brand.image || brand.logo || "",
    });
    setShowModal(true);
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Brand name is required");
      return;
    }

    setSaving(true);
    try {
      const apiUrl = getApiUrl();
      const token = localStorage.getItem("token");
      const endpoint = editingBrand
        ? `${apiUrl}/brand/edit/${editingBrand._id}`
        : `${apiUrl}/brand/add`;
      const method = editingBrand ? "PUT" : "POST";

      const payload = new FormData();
      payload.append("name", formData.name.trim());
      payload.append("description", formData.description.trim());
      if (imageFile) {
        payload.append("image", imageFile);
      } else {
        payload.append("image", formData.image.trim());
        payload.append("logo", formData.image.trim());
      }

      const response = await fetch(endpoint, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: payload,
      });

      const result = await response.json();

      if (result.success) {
        clearCachedJson(`${apiUrl}/brand`);
        toast.success(editingBrand ? "Brand updated successfully!" : "Brand added successfully!");
        setShowModal(false);
        setEditingBrand(null);
        clearPickedImage();
        fetchBrands();
      } else {
        toast.error(result.message || "Failed to save brand");
      }
    } catch (error) {
      console.error("Error saving brand:", error);
      toast.error("Failed to save brand");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBrand = async (brandId: string) => {
    setDeletingId(brandId);
    try {
      const apiUrl = getApiUrl();
      const token = localStorage.getItem("token");
      const response = await fetch(`${apiUrl}/brand/delete/${brandId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (result.success) {
        clearCachedJson(`${apiUrl}/brand`);
        toast.success("Brand deleted successfully!");
        setShowDeleteConfirm(null);
        fetchBrands();
      } else {
        toast.error(result.message || "Failed to delete brand");
      }
    } catch (error) {
      console.error("Error deleting brand:", error);
      toast.error("Failed to delete brand");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-orange-500 mx-auto" />
          <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">Loading brands...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Brands Management</h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">Manage brand partnerships and logos</p>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg font-semibold text-sm transition shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add New Brand
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search brands by name or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-gray-200 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-orange-500 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          />
        </div>
      </div>

      {/* Brands Grid */}
      {filteredBrands.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-12 text-center">
          <Award className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p className="text-gray-500 dark:text-gray-300 font-medium">No brands found</p>
          <p className="text-gray-400 text-xs mt-1">Add your first sports brand to get started</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filteredBrands.map((brand) => (
            <div
              key={brand._id}
              className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between"
            >
              {/* Brand Logo Display */}
              <div className="relative h-28 w-full bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-3 border-b border-gray-200 dark:border-gray-700">
                {brand.image || brand.logo ? (
                  <div className="relative w-20 h-20 rounded-full overflow-hidden border border-gray-200 p-1 bg-white shadow-sm">
                    <ProductImage
                      product={brand.image || brand.logo}
                      alt={brand.name}
                      fill
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-16 h-16 bg-orange-100 dark:bg-orange-950/50 rounded-full flex items-center justify-center">
                    <Award className="w-8 h-8 text-orange-500" />
                  </div>
                )}
              </div>

              <div className="p-4 flex flex-col flex-1 justify-between">
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1 text-center">
                    {brand.name}
                  </h3>
                  {brand.description && (
                    <p className="text-gray-500 dark:text-gray-400 text-xs text-center line-clamp-2 mb-3">
                      {brand.description}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
                  <button
                    onClick={() => openEditModal(brand)}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-100 transition text-xs font-semibold cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(brand._id)}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-100 transition text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Brand Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {editingBrand ? "Edit Brand" : "Add New Brand"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBrand} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                  Brand Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g., Nike, Adidas, SS, SG"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2.5 border border-gray-200 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                  Brand Logo / Image (Upload or URL)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileSelect}
                  className="hidden"
                />
                <div className="flex items-center gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 py-2 px-3 border border-dashed border-orange-400 rounded-lg text-xs font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30 transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{imageFile ? imageFile.name : "Upload Brand Logo"}</span>
                  </button>
                  {(imagePreview || formData.image) && (
                    <button
                      type="button"
                      onClick={clearPickedImage}
                      className="py-2 px-3 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 text-xs font-semibold transition cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Or paste logo/image URL (https://...)"
                  value={formData.image}
                  onChange={(e) => {
                    setImageFile(null);
                    setImagePreview("");
                    setFormData({ ...formData, image: e.target.value });
                  }}
                  className="w-full p-2.5 border border-gray-200 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                {(imagePreview || formData.image) && (
                  <div className="mt-2 relative h-20 w-20 mx-auto rounded-full overflow-hidden border border-gray-200 bg-white p-1">
                    {imagePreview ? (
                      <img
                        src={imagePreview}
                        alt="Brand preview"
                        className="w-full h-full object-contain rounded-full"
                      />
                    ) : (
                      <ProductImage
                        product={formData.image}
                        alt="Brand preview"
                        fill
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                  Description
                </label>
                <textarea
                  placeholder="Brief description of the brand..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full p-2.5 border border-gray-200 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-orange-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2 border border-gray-200 dark:border-gray-600 rounded-lg text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-1 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingBrand ? "Update Brand" : "Save Brand"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl max-w-sm w-full p-5 shadow-2xl text-center border border-gray-200 dark:border-gray-700">
            <Trash2 className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1">Delete Brand?</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Are you sure you want to delete this brand? This action cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="flex-1 py-2 border border-gray-200 dark:border-gray-600 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteBrand(showDeleteConfirm)}
                disabled={deletingId === showDeleteConfirm}
                className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50 flex items-center justify-center"
              >
                {deletingId === showDeleteConfirm ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
