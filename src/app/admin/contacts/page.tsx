"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Mail,
  Eye,
  Trash2,
  Search,
  RefreshCw,
  CheckCircle,
  Clock,
  MessageSquare,
  Archive,
  Reply,
  X,
  Loader2,
  Phone,
  Calendar,
} from "lucide-react";
import toast from "react-hot-toast";

interface Contact {
  _id: string;
  ticketNumber?: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: "unread" | "read" | "replied" | "resolved" | "closed" | "archived";
  createdAt: string;
  replyMessage?: string;
  repliedAt?: string;
}

interface Stats {
  total: number;
  unread: number;
  read: number;
  replied: number;
  resolved?: number;
  archived: number;
  last7Days: number;
}

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");

export default function AdminContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [replyLoading, setReplyLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({
    total: 0,
    unread: 0,
    read: 0,
    replied: 0,
    archived: 0,
    last7Days: 0,
  });

  const fetchStats = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/contact/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (result.success && result.data) {
        setStats(result.data);
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  }, []);

  const fetchContacts = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/contact/all`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (result.success && Array.isArray(result.data)) {
        setContacts(result.data);
        setFilteredContacts(result.data);
        if (result.stats) {
          setStats((prev) => ({ ...prev, ...result.stats }));
        }
      } else {
        toast.error(result.message || "Failed to load contacts");
      }
    } catch {
      toast.error("Failed to load contacts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContacts();
    fetchStats();
  }, [fetchContacts, fetchStats]);

  useEffect(() => {
    let filtered = [...contacts];

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (contact) =>
          contact.name?.toLowerCase().includes(q) ||
          contact.email?.toLowerCase().includes(q) ||
          contact.subject?.toLowerCase().includes(q) ||
          contact.message?.toLowerCase().includes(q) ||
          contact.ticketNumber?.toLowerCase().includes(q)
      );
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((contact) => contact.status === statusFilter);
    }

    setFilteredContacts(filtered);
  }, [searchTerm, statusFilter, contacts]);

  const notifySidebarBadge = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("contactUpdated"));
    }
  };

  const viewContact = async (contact: Contact) => {
    setSelectedContact(contact);
    setShowDetailModal(true);

    if (contact.status === "unread") {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/contact/${contact._id}/status`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: "read" }),
        });
        const result = await res.json();
        if (result.success) {
          setSelectedContact((prev) => (prev ? { ...prev, status: "read" } : prev));
          fetchContacts();
          fetchStats();
          notifySidebarBadge();
        }
      } catch (error) {
        console.error("Error updating status:", error);
      }
    }
  };

  const handleReply = async () => {
    if (!selectedContact) return;
    if (!replyMessage.trim()) {
      toast.error("Please enter a reply message");
      return;
    }

    setReplyLoading(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/contact/${selectedContact._id}/reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          replyMessage: replyMessage.trim(),
        }),
      });
      const result = await response.json();
      if (response.ok && result.success) {
        toast.success("Reply sent and marked as replied");
        setShowReplyModal(false);
        setReplyMessage("");
        fetchContacts();
        fetchStats();
        notifySidebarBadge();
        setSelectedContact(null);
        setShowDetailModal(false);
      } else {
        toast.error(result.message || "Failed to send reply");
      }
    } catch {
      toast.error("Failed to send reply");
    } finally {
      setReplyLoading(false);
    }
  };

  const deleteContact = async (contactId: string) => {
    if (!confirm("Are you sure you want to delete this message?")) return;

    setBusyId(contactId);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/contact/${contactId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (response.ok && result.success) {
        toast.success("Message deleted");
        fetchContacts();
        fetchStats();
        notifySidebarBadge();
      } else {
        toast.error(result.message || "Failed to delete message");
      }
    } catch {
      toast.error("Failed to delete contact");
    } finally {
      setBusyId(null);
    }
  };

  const archiveContact = async (contactId: string) => {
    setBusyId(contactId);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/contact/${contactId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: "archived" }),
      });
      const result = await response.json();
      if (response.ok && result.success) {
        toast.success("Message archived");
        fetchContacts();
        fetchStats();
        notifySidebarBadge();
      } else {
        toast.error(result.message || "Failed to archive message");
      }
    } catch {
      toast.error("Failed to archive contact");
    } finally {
      setBusyId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "unread":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
            <Clock className="w-3 h-3" /> Unread
          </span>
        );
      case "read":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
            <Eye className="w-3 h-3" /> Read
          </span>
        );
      case "replied":
      case "resolved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
            <CheckCircle className="w-3 h-3" /> {status === "resolved" ? "Resolved" : "Replied"}
          </span>
        );
      case "archived":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Archive className="w-3 h-3" /> Archived
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {status}
          </span>
        );
    }
  };

  const statCards = [
    { label: "Total Tickets", value: stats.total, icon: <MessageSquare className="w-5 h-5" />, accent: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" },
    { label: "Unread", value: stats.unread, icon: <Mail className="w-5 h-5" />, accent: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20" },
    { label: "Replied", value: stats.replied, icon: <CheckCircle className="w-5 h-5" />, accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" },
    { label: "Last 7 Days", value: stats.last7Days, icon: <Calendar className="w-5 h-5" />, accent: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Contact Messages
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage customer inquiries and support tickets
          </p>
        </div>
        <button
          onClick={() => {
            fetchContacts();
            fetchStats();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition text-sm font-semibold shadow-sm"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {stat.value}
                </p>
              </div>
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${stat.accent}`}>
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Search by name, email, ticket, subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>
          <div className="sm:w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            >
              <option value="all">All Status</option>
              <option value="unread">Unread</option>
              <option value="read">Read</option>
              <option value="replied">Replied</option>
              <option value="resolved">Resolved</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
      </div>

      {/* Contacts List */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="text-center py-14 px-4">
            <Mail className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-slate-600 dark:text-slate-400 font-medium">No messages found</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700">
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="p-4">Sender</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Subject</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Date</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {filteredContacts.map((contact) => (
                    <tr
                      key={contact._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition"
                    >
                      <td className="p-4">
                        <p className="font-semibold text-slate-900 dark:text-white">{contact.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{contact.email}</p>
                      </td>
                      <td className="p-4">
                        {contact.phone ? (
                          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{contact.phone}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No phone</span>
                        )}
                      </td>
                      <td className="p-4">
                        <p className="text-slate-900 dark:text-slate-100 font-medium max-w-[220px] truncate">
                          {contact.subject}
                        </p>
                      </td>
                      <td className="p-4">{getStatusBadge(contact.status)}</td>
                      <td className="p-4">
                        <p className="text-slate-700 dark:text-slate-300">
                          {new Date(contact.createdAt).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-slate-400">
                          {new Date(contact.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </td>
                      <td className="p-4">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => viewContact(contact)}
                            className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition"
                            title="View Details"
                          >
                            <Eye size={17} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedContact(contact);
                              setReplyMessage("");
                              setShowReplyModal(true);
                            }}
                            className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition"
                            title="Reply"
                          >
                            <Reply size={17} />
                          </button>
                          <button
                            onClick={() => archiveContact(contact._id)}
                            disabled={busyId === contact._id || contact.status === "archived"}
                            className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition disabled:opacity-40"
                            title="Archive"
                          >
                            <Archive size={17} />
                          </button>
                          <button
                            onClick={() => deleteContact(contact._id)}
                            disabled={busyId === contact._id}
                            className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition disabled:opacity-40"
                            title="Delete"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-700/60">
              {filteredContacts.map((contact) => (
                <div key={contact._id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">{contact.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{contact.email}</p>
                    </div>
                    {getStatusBadge(contact.status)}
                  </div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 line-clamp-1">
                    {contact.subject}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-slate-400">
                      {new Date(contact.createdAt).toLocaleDateString()}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => viewContact(contact)}
                        className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedContact(contact);
                          setReplyMessage("");
                          setShowReplyModal(true);
                        }}
                        className="p-2 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg"
                      >
                        <Reply size={16} />
                      </button>
                      <button
                        onClick={() => archiveContact(contact._id)}
                        className="p-2 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
                      >
                        <Archive size={16} />
                      </button>
                      <button
                        onClick={() => deleteContact(contact._id)}
                        className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Contact Detail Modal */}
      {showDetailModal && selectedContact && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-6">
              <div className="flex justify-between items-center mb-5 pb-4 border-b border-slate-100 dark:border-slate-700">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">Message Details</h2>
                  {selectedContact.ticketNumber && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Ticket #{selectedContact.ticketNumber}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs uppercase font-semibold text-slate-400">From</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{selectedContact.name}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{selectedContact.email}</p>
                    {selectedContact.phone && (
                      <p className="text-sm text-slate-600 dark:text-slate-300">{selectedContact.phone}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs uppercase font-semibold text-slate-400">Received</p>
                    <p className="text-sm text-slate-900 dark:text-white mt-0.5">
                      {new Date(selectedContact.createdAt).toLocaleString()}
                    </p>
                    <div className="mt-2">{getStatusBadge(selectedContact.status)}</div>
                  </div>
                </div>

                <div>
                  <p className="text-xs uppercase font-semibold text-slate-400">Subject</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{selectedContact.subject}</p>
                </div>

                <div>
                  <p className="text-xs uppercase font-semibold text-slate-400">Message</p>
                  <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 mt-1.5">
                    <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {selectedContact.message}
                    </p>
                  </div>
                </div>

                {selectedContact.replyMessage && (
                  <div>
                    <p className="text-xs uppercase font-semibold text-slate-400">Your Reply</p>
                    <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 mt-1.5">
                      <p className="text-sm text-slate-800 dark:text-emerald-100 whitespace-pre-wrap">
                        {selectedContact.replyMessage}
                      </p>
                      {selectedContact.repliedAt && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                          Sent: {new Date(selectedContact.repliedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t border-slate-100 dark:border-slate-700">
                <button
                  onClick={() => {
                    setShowDetailModal(false);
                    setReplyMessage("");
                    setShowReplyModal(true);
                  }}
                  className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl font-semibold hover:bg-orange-600 transition"
                >
                  Reply to Customer
                </button>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="flex-1 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 py-2.5 rounded-xl font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reply Modal */}
      {showReplyModal && selectedContact && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-lg w-full shadow-2xl">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Reply to {selectedContact.name}
                </h2>
                <button
                  onClick={() => setShowReplyModal(false)}
                  className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mb-4 p-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl">
                <p className="text-xs font-semibold text-slate-400">Original Message</p>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 line-clamp-3">
                  {selectedContact.message}
                </p>
              </div>

              <textarea
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                rows={5}
                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                placeholder="Type your reply here..."
              />

              <div className="flex gap-3 mt-4">
                <button
                  onClick={handleReply}
                  disabled={replyLoading}
                  className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl font-semibold hover:bg-orange-600 disabled:opacity-50 flex items-center justify-center gap-2 transition"
                >
                  {replyLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Reply className="w-4 h-4" />}
                  Send Reply
                </button>
                <button
                  onClick={() => setShowReplyModal(false)}
                  className="flex-1 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 py-2.5 rounded-xl font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
