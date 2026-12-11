"use client";

import { Wrench, Droplet, Sun, Shield, CheckCircle } from "lucide-react";

export default function MaintenanceTipsPage() {
  const tips = [
    {
      title: "1. Knocking-In Your Bat",
      icon: <Wrench className="w-6 h-6" />,
      tips: [
        "Use a wooden bat mallet at 45° angle across edges & toe (never hit sharp 90° edges directly)",
        "Complete 2–4 hours of gradual knocking before facing a hard leather ball",
        "Check seam marks with an old leather ball before taking the bat into match play",
        "Applies especially to leather ball Grade 1–3 Kashmir willow clefts",
      ],
    },
    {
      title: "2. Linseed Oiling Guide",
      icon: <Droplet className="w-6 h-6" />,
      tips: [
        "Apply 1–2 thin coats of raw linseed oil only on the face, toe, and back (2–3 teaspoons total)",
        "Avoid soaking the splice / handle joint where the cane meets the willow blade",
        "Let the oiled blade cure flat for 24 hours before knocking-in or reapplying scuff sheets",
        "Light re-oiling once every 2–3 months prevents surface cracking in dry winter weather",
      ],
    },
    {
      title: "3. Storing & Season Protection",
      icon: <Sun className="w-6 h-6" />,
      tips: [
        "Store horizontally in a cool, ventilated padded cover away from heaters & direct sunlight",
        "Install a rubber toe guard and wipe damp mud off immediately after wet outfield sessions",
        "Do not keep bats inside hot parked car trunks or beside damp concrete walls",
        "Apply an extratec scuff sheet after oiling dries to protect faces from seam impact",
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-10 h-10 text-orange-500" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900">Maintenance Tips</h1>
          <p className="text-gray-600 mt-2">Keep your sports equipment in top condition</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tips.map((tip, idx) => (
            <div key={idx} className="bg-white rounded-2xl shadow-sm border p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center text-orange-500">
                  {tip.icon}
                </div>
                <h2 className="text-xl font-bold text-gray-900">{tip.title}</h2>
              </div>
              <ul className="space-y-2">
                {tip.tips.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-600 text-sm">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 bg-blue-50 rounded-xl p-4 text-center">
          <p className="text-sm text-blue-800">
            💡 For professional cleaning and servicing, visit our Handwara store or contact us at +91 9682645127
          </p>
        </div>
      </div>
    </div>
  );
}