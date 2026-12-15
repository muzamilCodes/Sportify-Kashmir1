"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Trophy,
  Star,
  Users,
  Package,
  Award,
  Heart,
  Truck,
  Shield,
  Clock,
  Quote,
  ChevronRight,
  Facebook,
  Instagram,
  Twitter,
  Linkedin,
  Mail,
  Phone,
  MapPin,
  CheckCircle,
  TrendingUp,
  Target,
  Eye,
  Lightbulb,
  Leaf,
  Handshake,
  Sparkles,
  Zap,
  Globe,
  Coffee,
  Smile,
  ThumbsUp,
  Crown,
  Diamond,
  Rocket,
  Headphones,
  CreditCard,
  RefreshCw,
} from "lucide-react";

const ABOUT_STATS = [
  { value: 15000, label: "Happy Customers", icon: <Smile className="w-7 h-7" />, suffix: "+", color: "from-[#0F172A] to-[#1E293B]" },
  { value: 800, label: "Products", icon: <Package className="w-7 h-7" />, suffix: "+", color: "from-[#0F172A] to-[#1E293B]" },
  { value: 70, label: "Brands", icon: <Crown className="w-7 h-7" />, suffix: "+", color: "from-[#F97316] to-[#EA580C]" },
  { value: 6, label: "Years", icon: <Diamond className="w-7 h-7" />, suffix: "+", color: "from-[#0F172A] to-[#1E293B]" },
  { value: 99, label: "Satisfaction", icon: <ThumbsUp className="w-7 h-7" />, suffix: "%", color: "from-[#F97316] to-[#EA580C]" },
  { value: 24, label: "Support", icon: <Clock className="w-7 h-7" />, suffix: "/7", color: "from-[#0F172A] to-[#1E293B]" },
];

export default function AboutPage() {
  const [activeSection, setActiveSection] = useState("hero");
  const [countersStarted, setCountersStarted] = useState(false);
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);
  const statsRef = useRef<HTMLElement>(null);
  const [currentTestimonial, setCurrentTestimonial] = useState(0);

  const [countedValues, setCountedValues] = useState(ABOUT_STATS.map(() => 0));

  const testimonials = [
    {
      name: "Mubashir nabi war",
      role: "Adventure Enthusiast",
      content: "Sportify Kashmir has transformed my outdoor adventures. The quality of their equipment is unmatched, and their customer service is exceptional!",
      rating: 5,
      image: "", 
      location: "Handwara",
    },
    {
      name: "Mudasir Nabi war",
      role: "Cricket Coach",
      content: "As a cricket coach, I need reliable equipment for my team. Sportify Kashmir has never disappointed. Their expert advice is invaluable.",
      rating: 5, 
      image: "",
      location: "Handwara, Qalamabad",
    },
    {
      name: "Aamir nabi war",
      role: "Yoga Instructor",
      content: "The yoga equipment from Sportify Kashmir is simply the best. Premium quality, affordable prices, and fast delivery. Highly recommended!",
      rating: 5,
      image: "",
      location: "Handwara, Qalamabad",
    },
  ];

  useEffect(() => {
    const sections = ["hero", "story", "mission", "values", "whyus", "stats"];
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const scrollPosition = window.scrollY + 200;
          for (const section of sections) {
            const element = document.getElementById(section);
            if (element) {
              const { offsetTop, offsetHeight } = element;
              if (scrollPosition >= offsetTop && scrollPosition < offsetTop + offsetHeight) {
                setActiveSection(section);
                break;
              }
            }
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !countersStarted) {
            setCountersStarted(true);
            ABOUT_STATS.forEach((stat, index) => {
              let start = 0;
              const end = stat.value;
              const duration = 2000;
              const increment = end / (duration / 16);
              
              const timer = setInterval(() => {
                start += increment;
                if (start >= end) {
                  setCountedValues(prev => {
                    const newValues = [...prev];
                    newValues[index] = end;
                    return newValues;
                  });
                  clearInterval(timer);
                } else {
                  setCountedValues(prev => {
                    const newValues = [...prev];
                    newValues[index] = Math.floor(start);
                    return newValues;
                  });
                }
              }, 16);
            });
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.5 }
    );

    if (statsRef.current) {
      observer.observe(statsRef.current);
    }

    return () => {
      if (statsRef.current) {
        observer.unobserve(statsRef.current);
      }
    };
  }, [countersStarted]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTestimonial((prev) => (prev + 1) % testimonials.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const whyChooseUs = [
    {
      icon: <Truck className="w-7 h-7" />,
      title: "Fast Kashmir & India Delivery",
      description: "Free shipping on orders above ₹999 with express dispatch from Handwara.",
      color: "from-[#0F172A] to-[#1E293B]",
      stat: "1-3 Days",
    },
    {
      icon: <Shield className="w-7 h-7" />,
      title: "Authentic Willow & Gear",
      description: "Hand-inspected bats and genuine athletic equipment with quality guarantee.",
      color: "from-[#F97316] to-[#EA580C]",
      stat: "100% Genuine",
    },
    {
      icon: <Headphones className="w-7 h-7" />,
      title: "Dedicated Player Support",
      description: "Direct guidance via WhatsApp and phone for bat weight, balance, and sizing.",
      color: "from-[#0F172A] to-[#1E293B]",
      stat: "Daily Support",
    },
    {
      icon: <RefreshCw className="w-7 h-7" />,
      title: "7-Day Replacement Guarantee",
      description: "Straightforward 7-day replacement guarantee on unused items in original packaging.",
      color: "from-[#F97316] to-[#EA580C]",
      stat: "7 Days",
    },
    {
      icon: <CreditCard className="w-7 h-7" />,
      title: "Secure Payments",
      description: "COD, UPI, and card payments protected with server-side verification.",
      color: "from-[#0F172A] to-[#1E293B]",
      stat: "Verified",
    },
    {
      icon: <Award className="w-7 h-7" />,
      title: "Workshop Cleft Selection",
      description: "Crafted and pressed in Sangam & Anantnag for tournament durability.",
      color: "from-[#F97316] to-[#EA580C]",
      stat: "Crafted",
    },
  ];

  const values = [
    { icon: <Diamond className="w-7 h-7" />, title: "Quality First", description: "Consistent willow selection and strict inspection.", color: "from-[#0F172A] to-[#1E293B]" },
    { icon: <Handshake className="w-7 h-7" />, title: "Customer Trust", description: "Transparent pricing, honest specs, real reviews.", color: "from-[#F97316] to-[#EA580C]" },
    { icon: <Heart className="w-7 h-7" />, title: "Community Focus", description: "Supporting athletes, clubs, and school academies.", color: "from-[#0F172A] to-[#1E293B]" },
    { icon: <Leaf className="w-7 h-7" />, title: "Responsible Craft", description: "Sustainable local Kashmir willow seasoning.", color: "from-[#F97316] to-[#EA580C]" },
    { icon: <Rocket className="w-7 h-7" />, title: "Modern Fit", description: "Smart Bat Finder recommendations for every player.", color: "from-[#0F172A] to-[#1E293B]" },
    { icon: <Zap className="w-7 h-7" />, title: "Built to Play", description: "Balanced gear ready for match day.", color: "from-[#F97316] to-[#EA580C]" },
  ];

  const milestones = [
    { year: "2020", title: "Founded", description: "Started as a small local store", icon: <Coffee className="w-6 h-6" /> },
    { year: "2021", title: "First Milestone", description: "Reached 1,000 customers", icon: <Smile className="w-6 h-6" /> },
    { year: "2022", title: "Expansion", description: "Launched online store", icon: <Globe className="w-6 h-6" /> },
    { year: "2023", title: "Growth", description: "Added 50+ brands", icon: <Crown className="w-6 h-6" /> },
    { year: "2024", title: "Community", description: "15,000+ happy customers", icon: <Heart className="w-6 h-6" /> },
  ];

  const navItems = [
    { id: "story", label: "Story", icon: <BookOpen className="w-4 h-4" /> },
    { id: "mission", label: "Mission", icon: <Target className="w-4 h-4" /> },
    { id: "values", label: "Values", icon: <Heart className="w-4 h-4" /> },
    { id: "whyus", label: "Why Us", icon: <ThumbsUp className="w-4 h-4" /> },
    { id: "stats", label: "Impact", icon: <TrendingUp className="w-4 h-4" /> },
  ];

  return (
    <div className="about-page min-h-screen bg-[#FAFAFA] dark:bg-[#0B1120]">
      {/* Clean Minimal Editorial Hero Section */}
      <section id="hero" className="bg-[#0F172A] text-white py-20 md:py-28 border-b border-slate-800">
        <div className="container max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F97316]">
              Our Story &amp; Workshop
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight leading-[1.1]">
              Crafted to transform{" "}
              <span className="text-[#F97316]">sports in Kashmir</span>
            </h1>
            <p className="text-sm sm:text-lg text-slate-300 max-w-xl mx-auto leading-relaxed">
              Hand-seasoned Sangam willow cricket bats and authentic match gear, tested for athletes and academies across India.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link href="/products" className="sk-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm">
                <span>Explore Products</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
              <Link href="/contact" className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] border border-white/25 text-white hover:bg-white/10 rounded-xl font-semibold text-sm transition">
                Get in Touch
              </Link>
            </div>

            <div className="flex flex-wrap justify-center gap-6 pt-8 text-xs sm:text-sm text-slate-300 border-t border-slate-800/80">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#F97316]" />
                <span>Authentic Willow</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#F97316]" />
                <span>Free Shipping ₹999+</span>
              </div>
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-[#F97316]" />
                <span>7-Day Replacement Guarantee</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Sticky Section Navigation */}
      <div className="sticky top-16 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="container max-w-[1400px] mx-auto px-4">
          <div className="flex items-center justify-center gap-2 py-3 overflow-x-auto scrollbar-none">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  activeSection === item.id
                    ? "bg-[#F97316] text-[#0F172A]"
                    : "text-slate-600 dark:text-slate-300 hover:text-[#F97316] hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Story Section */}
      <section id="story" className="py-24 relative overflow-hidden">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="relative">
              <div className="absolute -top-10 -left-10 w-40 h-40 bg-orange-100 rounded-full blur-2xl"></div>
              <div className="relative rounded-2xl overflow-hidden shadow-2xl">
                <img
                  src="https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800"
                  alt="Our Story"
                  className="w-full h-auto object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
                <div className="absolute bottom-8 left-8 right-8">
                  <Quote className="w-10 h-10 text-white mb-3 opacity-80" />
                  <p className="text-white font-semibold text-xl">"Sports is not just business, it's our passion"</p>
                  <p className="text-white/80 text-sm mt-1">- War Muzamil, Founder</p>
                </div>
              </div>
            </div>
            <div>
              <div className="inline-flex items-center gap-2 bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 rounded-full px-4 py-1.5 mb-6">
                <BookOpen className="w-4 h-4" />
                <span className="text-sm font-medium">Our Journey</span>
              </div>
              <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-6">
                From a Dream to
                <span className="bg-gradient-to-r from-orange-500 to-red-500 bg-clip-text text-transparent"> Kashmir's Premier</span>
                Sports Store
              </h2>
              <div className="space-y-4 text-gray-600 dark:text-slate-300">
                <p className="leading-relaxed">
                  Founded in 2020, Sportify Kashmir began as a small local store in Handwara, Qalamabad.
                  We recognized the growing need for quality sports equipment in our beautiful region 
                  and set out to bridge that gap.
                </p>
                <p className="leading-relaxed">
                  What started as a passion project has grown into Kashmir's premier destination 
                  for sports enthusiasts. We've expanded our online presence and built a community 
                  of over 15,000 satisfied customers who trust us for their sporting needs.
                </p>
                <p className="leading-relaxed">
                  Our journey has been about more than just selling products. It's about fostering 
                  a culture of health, fitness, and community spirit across Kashmir.
                </p>
              </div>
              
              <div className="mt-8">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Our Journey Timeline</h3>
                <div className="flex flex-wrap gap-4">
                  {milestones.map((m, idx) => (
                    <div key={idx} className="flex-1 min-w-[100px] text-center">
                      <div className="w-12 h-12 bg-gradient-to-br from-orange-100 to-red-100 dark:from-slate-800 dark:to-slate-800 border border-orange-200/60 dark:border-slate-700 rounded-full flex items-center justify-center mx-auto mb-2 text-orange-600 dark:text-orange-400">
                        {m.icon}
                      </div>
                      <div className="text-sm font-bold text-orange-600 dark:text-orange-400">{m.year}</div>
                      <div className="text-xs font-medium text-gray-900 dark:text-white">{m.title}</div>
                      <div className="text-xs text-gray-500 dark:text-slate-400 mt-1 hidden md:block">{m.description}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sangam & Anantnag Workshop Story, Photos & Video */}
      <section aria-labelledby="workshop-media-heading" className="py-16 bg-[#F5E9D3] dark:bg-[#1E293B]">
        <div className="container mx-auto px-4 max-w-6xl space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-block px-3 py-1 rounded-full bg-[#0F172A] text-white text-xs font-bold mb-3">
              Sangam &amp; Anantnag Workshops
            </span>
            <h2 id="workshop-media-heading" className="font-display text-3xl font-extrabold text-[#0F172A] dark:text-white">
              Inside Our Kashmir Willow Crafting Process
            </h2>
            <p className="text-sm text-[#0F172A]/80 dark:text-slate-300 mt-2">
              Hand-curing willow clefts in Sangam and Anantnag before final balance checks and dispatch from Handwara, Qalamabad.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                img: "/hero-banner-1.webp",
                title: "1. Cleft Seasoning & Pressing",
                desc: "Air-dried Kashmir willow billets are inspected for straight grains and hydraulic-pressed for clean ping.",
              },
              {
                img: "/hero-banner-2.webp",
                title: "2. Spine Shaping & Cane Handle",
                desc: "Singapore cane handles are spliced to match Short Handle, Long Handle, Harrow, and Youth grips.",
              },
              {
                img: "/hero-banner-3.webp",
                title: "3. Knocking & Quality Dispatch",
                desc: "Oiling, toe-guard fitting, and weight verification before shipping from Handwara across Kashmir & India.",
              },
            ].map((stage) => (
              <div key={stage.title} className="rounded-2xl overflow-hidden bg-white dark:bg-[#0F172A] border border-amber-200 dark:border-slate-700 shadow-sm">
                <img
                  src={stage.img}
                  alt={stage.title}
                  width={600}
                  height={320}
                  loading="lazy"
                  className="w-full h-44 object-cover"
                />
                <div className="p-4">
                  <h3 className="text-base font-bold text-[#0F172A] dark:text-white">{stage.title}</h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-300 mt-1 leading-relaxed">{stage.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-[#0F172A] text-white p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h3 className="font-display text-xl font-bold">
                Watch Bat Making &amp; Knocking-In From Sangam Workshops
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                See cleft shaping, mallet knocking, linseed oiling, and ping tests on our YouTube channel or book a live workshop video call on WhatsApp before your bat ships.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <a
                href="https://www.youtube.com/@sportifykashmir"
                target="_blank"
                rel="noopener noreferrer"
                className="sk-btn-primary px-5 py-2.5 text-xs sm:text-sm inline-flex items-center"
              >
                Watch Workshop Videos
              </a>
              <a
                href="https://wa.me/919682645127?text=Assalamu%20Alaikum%20Sportify%20Kashmir!%20Please%20share%20a%20live%20workshop%20video%20of%20your%20Sangam%20bats."
                target="_blank"
                rel="noopener noreferrer"
                className="sk-btn-cart px-5 py-2.5 text-xs sm:text-sm inline-flex items-center"
              >
                Request Live Bat Video
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Mission Section */}
      <section id="mission" className="py-24 bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 rounded-full px-4 py-1.5 mb-4">
              <Target className="w-4 h-4" />
              <span className="text-sm font-medium">Our Direction</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">Mission & Vision</h2>
            <p className="text-xl text-gray-600 dark:text-slate-300">Guiding our journey forward</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            <div className="group relative bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-2xl p-8 shadow-lg hover:shadow-2xl transition-all duration-500 hover:-translate-y-2 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-green-500 to-emerald-500 opacity-0 group-hover:opacity-5 transition duration-500"></div>
              <div className="w-20 h-20 bg-green-100 dark:bg-green-950/60 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition">
                <Target className="w-10 h-10 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Our Mission</h3>
              <p className="text-gray-600 dark:text-slate-300 leading-relaxed">
                To provide Kashmir with the highest quality sports equipment and apparel,
                making professional-grade gear accessible to athletes at every level. We strive
                to support local sports communities and promote active, healthy lifestyles
                throughout our region.
              </p>
              <div className="mt-6 flex items-center gap-2 text-green-600 dark:text-green-400">
                <span className="text-sm font-medium">Read more</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </div>
            </div>
            <div className="group relative bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-2xl p-8 shadow-lg hover:shadow-2xl transition-all duration-500 hover:-translate-y-2 overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500 to-pink-500 opacity-0 group-hover:opacity-5 transition duration-500"></div>
              <div className="w-20 h-20 bg-purple-100 dark:bg-purple-950/60 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition">
                <Eye className="w-10 h-10 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Our Vision</h3>
              <p className="text-gray-600 dark:text-slate-300 leading-relaxed">
                To become Kashmir's leading sports destination, recognized for our commitment
                to quality, customer service, and community development. We envision a future
                where every Kashmiri has access to the tools they need to pursue their athletic
                passions.
              </p>
              <div className="mt-6 flex items-center gap-2 text-purple-600 dark:text-purple-400">
                <span className="text-sm font-medium">Read more</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section id="values" className="py-24">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 rounded-full px-4 py-1.5 mb-4">
              <Heart className="w-4 h-4" />
              <span className="text-sm font-medium">Our Principles</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">What We Stand For</h2>
            <p className="text-xl text-gray-600 dark:text-slate-300">The values that drive everything we do</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {values.map((value, index) => (
              <div
                key={index}
                className="group bg-white dark:bg-slate-900 rounded-xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border border-gray-100 dark:border-slate-800"
                onMouseEnter={() => setHoveredCard(index)}
                onMouseLeave={() => setHoveredCard(null)}
              >
                <div className={`w-14 h-14 bg-gradient-to-br ${value.color} rounded-xl flex items-center justify-center mb-4 text-white group-hover:scale-110 transition duration-300`}>
                  {value.icon}
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{value.title}</h3>
                <p className="text-gray-600 dark:text-slate-300 text-sm leading-relaxed">{value.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section id="whyus" className="py-24 bg-gradient-to-b from-gray-50 to-white dark:from-slate-900 dark:to-slate-950">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 rounded-full px-4 py-1.5 mb-4">
              <ThumbsUp className="w-4 h-4" />
              <span className="text-sm font-medium">Why Choose Us</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
              What Makes Us
              <span className="bg-gradient-to-r from-orange-500 to-red-500 bg-clip-text text-transparent"> Different</span>
            </h2>
            <p className="text-xl text-gray-600 dark:text-slate-300">Experience the Sportify Kashmir advantage</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {whyChooseUs.map((item, index) => (
              <div
                key={index}
                className="group bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-md hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 border border-gray-100 dark:border-slate-700"
              >
                <div className={`w-16 h-16 bg-gradient-to-br ${item.color} rounded-xl flex items-center justify-center mb-5 text-white group-hover:scale-110 transition duration-300 shadow-lg`}>
                  {item.icon}
                </div>
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">{item.title}</h3>
                  <span className="text-xs font-semibold text-orange-600 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/60 px-2 py-1 rounded-full">{item.stat}</span>
                </div>
                <p className="text-gray-600 dark:text-slate-300 text-sm leading-relaxed">{item.description}</p>
                <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-700">
                  <div className="flex items-center gap-1 text-orange-500 dark:text-orange-400 text-xs font-medium">
                    <CheckCircle className="w-3 h-3" />
                    <span>Guaranteed</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          <div className="mt-12 bg-gradient-to-r from-orange-50 to-red-50 dark:from-slate-800 dark:to-slate-900 border border-orange-200/70 dark:border-slate-700 rounded-2xl p-8 text-center">
            <div className="flex flex-wrap justify-center gap-8 items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-white" />
                </div>
                <span className="text-gray-700 dark:text-slate-100 font-medium">100% Money Back Guarantee</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center">
                  <Truck className="w-5 h-5 text-white" />
                </div>
                <span className="text-gray-700 dark:text-slate-100 font-medium">Free Replacement on Damages</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center">
                  <RefreshCw className="w-5 h-5 text-white" />
                </div>
                <span className="text-gray-700 dark:text-slate-100 font-medium">7-Day Return / Easy Returns</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section id="stats" ref={statsRef} className="py-24 bg-gradient-to-r from-orange-600 via-red-600 to-pink-600 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-black/20"></div>
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-white/5 rounded-full blur-3xl"></div>
        
        <div className="container mx-auto px-4 relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-4xl md:text-5xl font-bold mb-4">Our Impact in Numbers</h2>
            <p className="text-xl text-orange-100">Creating a sporting revolution across Kashmir</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {ABOUT_STATS.map((stat, index) => (
              <div key={index} className="text-center group">
                <div className={`w-16 h-16 bg-gradient-to-br ${stat.color} rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition duration-300 shadow-lg`}>
                  {stat.icon}
                </div>
                <div className="text-3xl md:text-4xl font-bold">
                  {countedValues[index]}{stat.suffix}
                </div>
                <p className="text-sm text-orange-100 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-24 bg-gray-50 dark:bg-slate-900">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 bg-yellow-100 dark:bg-yellow-950/60 text-yellow-700 dark:text-yellow-300 rounded-full px-4 py-1.5 mb-4">
              <Star className="w-4 h-4" />
              <span className="text-sm font-medium">Testimonials</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">What Our Customers Say</h2>
            <p className="text-xl text-gray-600 dark:text-slate-300">Real stories from our satisfied community</p>
          </div>
          
          <div className="max-w-4xl mx-auto">
            <div className="relative bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-2xl shadow-xl p-8 md:p-10">
              <Quote className="absolute top-6 right-6 w-12 h-12 text-orange-100 dark:text-slate-700" />
              <div className="flex items-center gap-4 mb-6">
                {testimonials[currentTestimonial].image ? (
                  <img src={testimonials[currentTestimonial].image} alt="" className="w-14 h-14 rounded-full object-cover" />
                ) : (
                  <div className="w-14 h-14 bg-gradient-to-br from-orange-400 to-red-400 rounded-full flex items-center justify-center text-white text-xl font-bold">
                    {testimonials[currentTestimonial].name.charAt(0)}
                  </div>
                )}
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-white text-lg">{testimonials[currentTestimonial].name}</h4>
                  <p className="text-sm text-gray-500 dark:text-slate-400">{testimonials[currentTestimonial].role} • {testimonials[currentTestimonial].location}</p>
                  <div className="flex gap-1 mt-1">
                    {[...Array(testimonials[currentTestimonial].rating)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-gray-700 dark:text-slate-200 text-lg leading-relaxed italic">
                "{testimonials[currentTestimonial].content}"
              </p>
              
              <div className="flex justify-center gap-2 mt-8">
                {testimonials.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentTestimonial(idx)}
                    className={`w-2 h-2 rounded-full transition-all duration-300 ${
                      currentTestimonial === idx ? "w-6 bg-orange-500" : "bg-gray-300 dark:bg-slate-600"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-r from-gray-900 to-gray-800 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-orange-600/20 to-red-600/20"></div>
        <div className="container mx-auto px-4 text-center relative z-10">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-4xl md:text-5xl font-bold mb-6">Ready to Elevate Your Game?</h2>
            <p className="text-xl text-gray-300 mb-10">
              Join thousands of satisfied customers who trust Sportify Kashmir for their sports equipment needs. 
              Experience the difference quality makes.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link href="/products" className="group inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-full font-semibold hover:shadow-xl transition-all duration-300 hover:scale-105">
                Shop Now
                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition" />
              </Link>
              <Link href="/contact" className="inline-flex items-center gap-2 px-8 py-4 border-2 border-white/30 text-white rounded-full font-semibold hover:bg-white/10 transition-all duration-300">
                Contact Us
              </Link>
            </div>
            <p className="text-sm text-gray-400 mt-8">
              🔒 Secure checkout • 🚚 Free shipping on orders ₹999+ • 💯 Authentic products • 🔄 7-Day Return / Easy Returns
            </p>
          </div>
        </div>
      </section>

      <style jsx>{`
        @keyframes fade-in-up {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-20px); }
        }
        @keyframes scroll {
          0% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(15px); opacity: 0; }
        }
        .animate-fade-in-up {
          animation: fade-in-up 0.6s ease-out forwards;
          opacity: 0;
        }
        .animation-delay-200 { animation-delay: 0.2s; }
        .animation-delay-400 { animation-delay: 0.4s; }
        .animation-delay-600 { animation-delay: 0.6s; }
        .animation-delay-800 { animation-delay: 0.8s; }
        .animate-float { animation: float 6s ease-in-out infinite; }
        .animate-scroll { animation: scroll 1.5s ease-in-out infinite; }
        .delay-1000 { animation-delay: 1s; }
        .delay-1500 { animation-delay: 1.5s; }
        .delay-2000 { animation-delay: 2s; }
      `}</style>
      <style jsx global>{`
        .dark .about-page .text-gray-900 { color: #f8fafc !important; }
        .dark .about-page .text-gray-700 { color: #e2e8f0 !important; }
        .dark .about-page .text-gray-600 { color: #cbd5e1 !important; }
        .dark .about-page .text-gray-500 { color: #94a3b8 !important; }
        .dark .about-page .bg-white { background-color: #0f172a !important; }
        .dark .about-page .bg-gray-50 { background-color: #0f172a !important; }
        .dark .about-page .border-gray-100,
        .dark .about-page .border-gray-200,
        .dark .about-page .border-gray-300 { border-color: #334155 !important; }
        .dark .about-page .bg-orange-50,
        .dark .about-page .bg-red-50 { background-color: rgb(67 20 7 / 0.5) !important; }
      `}</style>
    </div>
  );
}

const BookOpen = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);
