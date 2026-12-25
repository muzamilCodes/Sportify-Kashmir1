"use client";

import {
  ArrowLeft,
  Check,
  Edit,
  Loader,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  X,
  ShoppingCart,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { saveLocationSelection } from "@/lib/storeConfig";

interface Address {
  _id: string;
  firstName: string;
  lastName: string;
  street: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  country: string;
  mobile: string;
  email?: string;
  isDefault?: boolean;
}

export default function AddressPage() {
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [saving, setSaving] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [locationError, setLocationError] = useState("");

  const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    street: "",
    city: "",
    district: "",
    state: "",
    pincode: "",
    country: "India",
    mobile: "",
    email: "",
    isDefault: false,
  });

  useEffect(() => {
    fetchAddresses();
  }, []);

  const fetchAddresses = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/addresses`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const result = await response.json();
      if (result.success) {
        setAddresses(result.data);
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load addresses");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      firstName: "",
      lastName: "",
      street: "",
      city: "",
      district: "",
      state: "",
      pincode: "",
      country: "India",
      mobile: "",
      email: "",
      isDefault: false,
    });
    setLocationError("");
  };

  const handleUseCurrentLocation = () => {
    setIsGettingLocation(true);
    setLocationError("");

    if (!navigator.geolocation) {
      const msg = "Geolocation is not supported by your browser.";
      setLocationError(msg);
      toast.error(msg);
      setIsGettingLocation(false);
      return;
    }

    toast.loading("Detecting your current location...", { id: "addr-location" });

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`
          );
          if (!response.ok) {
            throw new Error("Reverse geocoding failed");
          }
          const data = await response.json();
          toast.dismiss("addr-location");

          if (data && data.address) {
            const addr = data.address;
            const streetParts = [addr.house_number, addr.road, addr.suburb || addr.neighbourhood]
              .filter(Boolean)
              .join(", ");
            const detectedCity =
              addr.city || addr.town || addr.village || addr.county || addr.state_district || "";
            const detectedDistrict = addr.state_district || addr.county || detectedCity;
            const detectedState = addr.state || "";
            const detectedPin = String(addr.postcode || "").replace(/\D/g, "").slice(0, 6);
            const detectedCountry = addr.country || "India";

            setFormData((prev) => ({
              ...prev,
              street: streetParts || prev.street,
              city: detectedCity || prev.city,
              district: detectedDistrict || prev.district,
              state: detectedState || prev.state,
              pincode: detectedPin || prev.pincode,
              country: detectedCountry || prev.country,
            }));

            toast.success("Location detected! Address auto-filled.");
          } else {
            const msg = "Could not detect address details. Please enter manually.";
            setLocationError(msg);
            toast.error(msg);
          }
        } catch (error) {
          console.error("Reverse geocoding error:", error);
          toast.dismiss("addr-location");
          const msg = "Failed to fetch address details. Please enter manually.";
          setLocationError(msg);
          toast.error(msg);
        } finally {
          setIsGettingLocation(false);
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        toast.dismiss("addr-location");
        let msg = "Unable to get your location. ";
        if (error.code === error.PERMISSION_DENIED) {
          msg += "Please allow location access in your browser.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          msg += "Location information is unavailable.";
        } else if (error.code === error.TIMEOUT) {
          msg += "Location request timed out. Try again.";
        } else {
          msg += "Please enter your address manually.";
        }
        setLocationError(msg);
        toast.error(msg);
        setIsGettingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleAddNew = () => {
    resetForm();
    setEditingAddress(null);
    setIsAddingNew(true);
  };

  const handleEdit = (address: Address) => {
    setFormData({
      firstName: address.firstName,
      lastName: address.lastName,
      street: address.street,
      city: address.city,
      district: address.district,
      state: address.state,
      pincode: address.pincode,
      country: address.country,
      mobile: address.mobile,
      email: address.email || "",
      isDefault: address.isDefault || false,
    });
    setEditingAddress(address);
    setIsAddingNew(true);
  };

  const handleSave = async () => {
    try {
      if (
        !formData.firstName.trim() ||
        !formData.lastName.trim() ||
        !formData.street.trim() ||
        !formData.city.trim() ||
        !formData.state.trim() ||
        !formData.pincode.trim() ||
        !formData.mobile.trim()
      ) {
        toast.error("Please fill all required fields");
        return;
      }

      setSaving(true);
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please login to continue");
        return;
      }

      const addressData = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        street: formData.street,
        city: formData.city,
        district: formData.city,
        state: formData.state,
        pincode: formData.pincode,
        country: formData.country,
        email: formData.email,
        mobile: formData.mobile,
      };

      let response;
      if (editingAddress) {
        response = await fetch(
          `${API_URL}/addresses/update/${editingAddress._id}`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(addressData),
          }
        );
      } else {
        response = await fetch(
          `${API_URL}/addresses/create`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(addressData),
          }
        );
      }

      const result = await response.json();
      if (result.success) {
        const cleanPin = String(addressData.pincode || "").replace(/\D/g, "").slice(0, 6);
        if (/^\d{6}$/.test(cleanPin)) {
          const area = (addressData.city || addressData.district || "Delivery Location").trim();
          const isJK = cleanPin.startsWith("19") || cleanPin.startsWith("18");
          saveLocationSelection({
            pincode: cleanPin,
            area,
            label: `${area} ${cleanPin}`,
            speed: isJK ? "1–3 Business Days • Kashmir Express" : "4–7 Business Days • Courier",
            express: isJK,
          });
        }
        toast.success(
          editingAddress
            ? "Address updated successfully"
            : "Address added successfully"
        );
        fetchAddresses();
        window.dispatchEvent(new Event("addressesUpdated"));
        setIsAddingNew(false);
        resetForm();
        setEditingAddress(null);
      } else {
        toast.error(result.message || "Failed to save address");
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to save address");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!confirm("Are you sure you want to delete this address?")) return;

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please login to continue");
        return;
      }

      const response = await fetch(
        `${API_URL}/addresses/remove/${addressId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const result = await response.json();
      if (result.success) {
        toast.success("Address deleted successfully");
        fetchAddresses();
        window.dispatchEvent(new Event("addressesUpdated"));
      } else {
        toast.error(result.message || "Failed to delete address");
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to delete address");
    }
  };

  const handleSetDefault = async (addressId: string) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please login to continue");
        return;
      }

      const response = await fetch(
        `${API_URL}/addresses/setDefault/${addressId}`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const result = await response.json();
      if (result.success) {
        toast.success("Default address updated");
        fetchAddresses();
        window.dispatchEvent(new Event("addressesUpdated"));
      } else {
        toast.error(result.message || "Failed to set default address");
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to set default address");
    }
  };

  // ✅ PROCEED TO CHECKOUT FUNCTION
  const proceedToCheckout = () => {
    if (addresses.length === 0) {
      toast.error("Please add an address first");
      return;
    }
    // Save selected address to localStorage
    const defaultAddress = addresses.find(addr => addr.isDefault) || addresses[0];
    localStorage.setItem("selectedAddress", JSON.stringify(defaultAddress));
    // Redirect to checkout
    router.push("/checkout");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading addresses...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header with Proceed Button */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <Link href="/profile" className="p-2 hover:bg-gray-100 rounded-lg">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">My Addresses</h1>
              <p className="text-gray-600">Manage your delivery addresses</p>
            </div>
          </div>

          {/* ✅ PROCEED TO CHECKOUT BUTTON */}
          <button
            onClick={proceedToCheckout}
            className="flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors"
          >
            <ShoppingCart className="w-5 h-5" />
            Proceed to Checkout
          </button>
        </div>

        {/* Add New Address Button */}
        <div className="mb-6">
          <button
            onClick={handleAddNew}
            className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
          >
            <Plus className="w-5 h-5" />
            Add New Address
          </button>
        </div>

        {/* Addresses List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {addresses.map((address) => (
            <div
              key={address._id}
              className="bg-white rounded-xl shadow-lg border p-6 relative cursor-pointer hover:shadow-xl transition-shadow"
              onClick={() => {
                // Select address and proceed
                localStorage.setItem("selectedAddress", JSON.stringify(address));
                toast.success("Address selected!");
              }}
            >
              {address.isDefault && (
                <div className="absolute top-4 right-4 bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                  Default
                </div>
              )}

              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      {address.firstName} {address.lastName}
                    </h3>
                    <p className="text-sm text-gray-600">{address.mobile}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 mb-4">
                <p className="text-gray-800">{address.street}</p>
                <p className="text-gray-800">
                  {address.city}, {address.state} - {address.pincode}
                </p>
                <p className="text-gray-600">{address.country}</p>
              </div>

              <div className="flex items-center justify-between pt-4 border-t">
                <div className="flex gap-2">
                  {!address.isDefault && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSetDefault(address._id);
                      }}
                      className="text-sm px-3 py-1 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded"
                    >
                      Set as Default
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEdit(address);
                    }}
                    className="p-2 text-gray-400 hover:text-blue-600"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteAddress(address._id);
                    }}
                    className="p-2 text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Empty State */}
        {addresses.length === 0 && (
          <div className="text-center py-16">
            <MapPin className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              No addresses found
            </h3>
            <p className="text-gray-600 mb-6">
              Add your first delivery address to get started
            </p>
            <button
              onClick={handleAddNew}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
            >
              Add Address
            </button>
          </div>
        )}

        {/* Add/Edit Address Modal */}
        {isAddingNew && (
          <div className="fixed inset-0 bg-black/60 flex items-start sm:items-center justify-center z-[80] p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-lg max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl my-auto">
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 shrink-0">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                  {editingAddress ? "Edit Address" : "Add New Address"}
                </h2>
                <button
                  onClick={() => {
                    setIsAddingNew(false);
                    setEditingAddress(null);
                    resetForm();
                  }}
                  className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer"
                  aria-label="Close address modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={isGettingLocation}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2.5 px-4 transition cursor-pointer disabled:opacity-60"
                >
                  {isGettingLocation ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      <span>Detecting current location...</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="w-4 h-4" />
                      <span>Use My Current Location</span>
                    </>
                  )}
                </button>
                {locationError && (
                  <p className="text-xs font-medium text-red-600 text-center">{locationError}</p>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      First Name *
                    </label>
                    <input
                      type="text"
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                      }
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter first name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Last Name *
                    </label>
                    <input
                      type="text"
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData({ ...formData, lastName: e.target.value })
                      }
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter last name"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    value={formData.mobile}
                    onChange={(e) =>
                      setFormData({ ...formData, mobile: e.target.value })
                    }
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter mobile number"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter email"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    value={formData.street}
                    onChange={(e) =>
                      setFormData({ ...formData, street: e.target.value })
                    }
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter street address"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      City *
                    </label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) =>
                        setFormData({ ...formData, city: e.target.value })
                      }
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter city"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      State *
                    </label>
                    <input
                      type="text"
                      value={formData.state}
                      onChange={(e) =>
                        setFormData({ ...formData, state: e.target.value })
                      }
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter state"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Pincode *
                    </label>
                    <input
                      type="text"
                      value={formData.pincode}
                      onChange={(e) =>
                        setFormData({ ...formData, pincode: e.target.value })
                      }
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter pincode"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Country
                    </label>
                    <input
                      type="text"
                      value={formData.country}
                      onChange={(e) =>
                        setFormData({ ...formData, country: e.target.value })
                      }
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter country"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4">
                  <input
                    type="checkbox"
                    id="isDefault"
                    checked={formData.isDefault}
                    onChange={(e) =>
                      setFormData({ ...formData, isDefault: e.target.checked })
                    }
                    className="h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label
                    htmlFor="isDefault"
                    className="text-gray-700 font-medium"
                  >
                    Set as default address
                  </label>
                </div>
              </div>

              <div className="flex gap-3 px-5 py-4 border-t border-gray-100 shrink-0">
                <button
                  onClick={() => {
                    setIsAddingNew(false);
                    setEditingAddress(null);
                    resetForm();
                  }}
                  className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg hover:bg-gray-200 cursor-pointer"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      {editingAddress ? "Update Address" : "Save Address"}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}