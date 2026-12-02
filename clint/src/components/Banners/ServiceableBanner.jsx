import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppContext } from "../../context/AppContext";
import { MapPin, ChevronDown, ChevronUp, Zap } from "lucide-react";

const DEFAULT_AREAS = [
  { name: "Buxi Bazaar", pincode: "753001" },
  { name: "Chandinchowk", pincode: "753002" },
  { name: "Chhatra Bazar", pincode: "753003" },
  { name: "College Square", pincode: "753004" },
  { name: "Barabati Stadium", pincode: "753005" },
  { name: "Jobra", pincode: "753006" },
  { name: "Tulasipur", pincode: "753007" },
  { name: "Bidanasi", pincode: "753008" },
  { name: "Rajabagicha", pincode: "753009" },
  { name: "Sikharpur", pincode: "753010" },
  { name: "Gopalpur", pincode: "753011" },
  { name: "A D Market", pincode: "753012" },
  { name: "Omp Square", pincode: "753013" },
  { name: "Avinab Bidanasi", pincode: "753014" },
  { name: "CDA", pincode: "753015" },
  { name: "Trisulia", pincode: "754005" },
  { name: "42 Mouza", pincode: "754112" },
];

const cleanAreaName = (name) => {
  if (!name) return "";
  return name.replace(/,\s*cuttack/gi, "").trim();
};

const ServiceableBanner = () => {
  const { serviceAreas } = useAppContext();
  const [isExpanded, setIsExpanded] = useState(false);

  const areas = (Array.isArray(serviceAreas) && serviceAreas.length > 0)
    ? serviceAreas
    : DEFAULT_AREAS;

  const displayedMobileAreas = isExpanded ? areas : areas.slice(0, 6);

  // Desktop animation variants (kept 100% original)
  const containerVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring",
        stiffness: 60,
        damping: 12,
        staggerChildren: 0.08,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, scale: 0.8, y: 10 },
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { type: "spring", stiffness: 80 },
    },
  };

  return (
    <div className="mb-2 md:mb-6">
      {/* ======================================================== */}
      {/* MOBILE VIEW (COMPACT, NATIVE APP-STYLE WITH ACCORDION)   */}
      {/* ======================================================== */}
      <div className="block md:hidden bg-white/95 backdrop-blur-sm border border-emerald-100 rounded-2xl p-3.5 shadow-xs">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-emerald-100/80 text-emerald-700 flex items-center justify-center shrink-0">
              <MapPin size={14} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-gray-900 leading-tight">
                Delivering in Cuttack
              </h3>
              <p className="text-[10px] text-gray-500 font-medium">
                {areas.length} active service areas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-bold shrink-0 active:scale-95 transition-transform cursor-pointer"
          >
            <span>{isExpanded ? "Show Less" : `View All (${areas.length})`}</span>
            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>

        {/* Chips Area */}
        <div className="mt-3">
          <div className="flex flex-wrap gap-1.5">
            {displayedMobileAreas.map((entry, index) => (
              <span
                key={index}
                className="px-2.5 py-1 rounded-lg bg-emerald-50/70 text-emerald-800 text-[11px] font-semibold border border-emerald-100/80 tracking-tight"
              >
                {cleanAreaName(entry.name)} <span className="text-emerald-600/70 font-normal">({entry.pincode})</span>
              </span>
            ))}

            {!isExpanded && areas.length > 6 && (
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="px-2.5 py-1 rounded-lg bg-gray-50 text-gray-600 text-[11px] font-bold border border-gray-200/70 hover:bg-emerald-50 hover:text-emerald-800 active:scale-95 transition-all cursor-pointer"
              >
                +{areas.length - 6} more...
              </button>
            )}
          </div>
        </div>

        {/* Sub-note */}
        <div className="mt-2.5 pt-2 border-t border-emerald-50 flex items-center justify-between text-[9.5px] text-gray-400 font-medium">
          <div className="flex items-center gap-1">
            <Zap size={10} className="text-amber-500" />
            <span>Fast scheduled & express delivery</span>
          </div>
          <span className="font-semibold text-emerald-700/80">Odisha</span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* DESKTOP VIEW (100% PRESERVED & UNCHANGED)                */}
      {/* ======================================================== */}
      <motion.div
        className="hidden md:block bg-white border border-green-200 rounded-xl px-4 py-5 shadow-md text-center"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.h2
          className="text-green-700 font-semibold text-base mb-3"
          variants={itemVariants}
        >
          RG Basket delivers to these areas in Cuttack:
        </motion.h2>

        <motion.div
          className="flex flex-wrap justify-center gap-2"
          variants={containerVariants}
        >
          {areas.map((entry, index) => (
            <motion.div
              key={index}
              className="px-3 py-1 rounded-full bg-green-100 text-green-800 text-sm font-medium border border-green-300 transition-transform duration-200 hover:-translate-y-1 hover:shadow"
              variants={itemVariants}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
            >
              {entry.name} ({entry.pincode})
            </motion.div>
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
};

export default ServiceableBanner;
