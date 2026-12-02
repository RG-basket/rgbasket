import { useState, useRef, useEffect } from "react";
import { useAppContext } from "../../context/AppContext.jsx";
import { motion, AnimatePresence } from "framer-motion";
import { CalendarClock, X, Clock, CheckCircle2, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';

const IST_TIMEZONE = 'Asia/Kolkata';

const getISTDate = () => {
  return new Date(new Date().toLocaleString('en-US', { timeZone: IST_TIMEZONE }));
};

const getISTDateString = (date = null) => {
  const d = date || new Date();
  const istDate = new Date(d.toLocaleString('en-US', { timeZone: IST_TIMEZONE }));
  const year = istDate.getFullYear();
  const month = String(istDate.getMonth() + 1).padStart(2, '0');
  const day = String(istDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function HeaderSlotSelector({ mobile = false }) {
  const { selectedSlot, validateAndSetSlot, API_URL, isNonVegTheme } = useAppContext();
  const [isOpen, setIsOpen] = useState(false);
  const [dateTabs, setDateTabs] = useState([]);
  const [slotData, setSlotData] = useState({});
  const [activeDate, setActiveDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [allSlots, setAllSlots] = useState([]);

  const containerRef = useRef(null);

  // Fetch slot definitions on mount to ensure times are always available
  useEffect(() => {
    const fetchAllSlots = async () => {
      try {
        const res = await fetch(`${API_URL}/api/slots`);
        const data = await res.json();
        if (Array.isArray(data)) {
          setAllSlots(data);
        }
      } catch (err) {
        // silent
      }
    };
    fetchAllSlots();
  }, [API_URL]);

  // Format time to 12hr AM/PM
  const formatTime = (timeStr) => {
    if (!timeStr || typeof timeStr !== 'string' || !timeStr.includes(':')) return "";
    try {
      const [hours, minutes] = timeStr.split(':');
      let h = parseInt(hours, 10);
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12;
      h = h ? h : 12;
      return `${h}:${minutes} ${ampm}`;
    } catch (err) {
      return timeStr || "";
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      initializeDatesAndFetch();
    }
  }, [isOpen]);

  const initializeDatesAndFetch = async () => {
    setLoading(true);
    try {
      const tabs = [];
      const today = getISTDate();
      const fetchPromises = [];

      for (let i = 0; i < 3; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        const dateStr = getISTDateString(date);

        let label = "";
        if (i === 0) label = "Today";
        else if (i === 1) label = "Tomorrow";
        else {
          label = date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
        }

        tabs.push({ date: dateStr, label: label });
        fetchPromises.push(fetch(`${API_URL}/api/slots/availability?date=${dateStr}`));
      }

      setDateTabs(tabs);

      const responses = await Promise.all(fetchPromises);
      const data = await Promise.all(responses.map(res => res.json()));

      const newSlotData = {};
      let firstAvailableDate = null;

      tabs.forEach((tab, index) => {
        const slots = Array.isArray(data[index]) ? data[index].filter(s => s.isAvailable) : [];
        newSlotData[tab.date] = slots;

        if (!firstAvailableDate && slots.length > 0) {
          firstAvailableDate = tab.date;
        }
      });

      setSlotData(newSlotData);

      let targetDate = tabs[1].date; // Default to Tomorrow
      if (selectedSlot && selectedSlot.date) {
        const isKnownDate = tabs.some(t => t.date === selectedSlot.date);
        if (isKnownDate) {
          targetDate = selectedSlot.date;
        } else if (firstAvailableDate) {
          targetDate = firstAvailableDate;
        }
      } else if (firstAvailableDate) {
        targetDate = firstAvailableDate;
      }

      setActiveDate(targetDate);
    } catch (error) {
      console.error("Error fetching slots:", error);
      toast.error("Could not load delivery slots");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectSlot = (slot, dateStr) => {
    const newSlot = {
      date: dateStr,
      timeSlot: `${slot.name} (${formatTime(slot.startTime)} - ${formatTime(slot.endTime)})`,
      slotId: slot._id
    };

    validateAndSetSlot(newSlot, true);
    setIsOpen(false);
    toast.success(`Slot updated to ${slot.name}`);
  };

  const getSlotParts = () => {
    if (!selectedSlot || !selectedSlot.date || !selectedSlot.timeSlot) {
      return { dayStr: '', slotName: 'Select Slot', timeRange: '' };
    }

    const dateObj = new Date(selectedSlot.date);
    if (isNaN(dateObj)) return { dayStr: '', slotName: 'Select Slot', timeRange: '' };

    const todayStr = getISTDateString(getISTDate());
    const tomorrow = new Date(getISTDate());
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = getISTDateString(tomorrow);

    let dayStr = dateObj.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
    if (selectedSlot.date === todayStr) dayStr = "Today";
    else if (selectedSlot.date === tomorrowStr) dayStr = "Tomorrow";

    // Extract time range inside parentheses e.g. "Morning - First Half (6:00 AM - 9:00 AM)"
    const timeMatch = selectedSlot.timeSlot.match(/\(([^)]+)\)/);
    let timeRange = timeMatch ? timeMatch[1].trim() : '';
    let rawSlotName = selectedSlot.timeSlot.split('(')[0].trim();

    // Fallback 1: Look up in allSlots from backend
    if (!timeRange && allSlots && allSlots.length > 0) {
      const match = allSlots.find(s => 
        s._id === selectedSlot.slotId || 
        s.name?.toLowerCase() === rawSlotName.toLowerCase() ||
        (s.name && rawSlotName.toLowerCase().includes(s.name.toLowerCase()))
      );
      if (match && match.startTime && match.endTime) {
        timeRange = `${formatTime(match.startTime)} - ${formatTime(match.endTime)}`;
      }
    }

    // Fallback 2: Static dictionary for standard slot names
    if (!timeRange) {
      const fallbacks = {
        'morning': '7:00 AM - 10:00 AM',
        'morning - first half': '7:00 AM - 8:30 AM',
        'morning - 1st half': '7:00 AM - 8:30 AM',
        'morning - second half': '8:30 AM - 10:00 AM',
        'morning - 2nd half': '8:30 AM - 10:00 AM',
        'noon': '1:00 PM - 4:00 PM',
        'afternoon': '1:00 PM - 4:00 PM',
        'evening': '4:00 PM - 7:00 PM',
        'evening - first half': '4:00 PM - 5:30 PM',
        'evening - 1st half': '4:00 PM - 5:30 PM',
        'evening - second half': '5:30 PM - 7:00 PM',
        'evening - 2nd half': '5:30 PM - 7:00 PM',
        'night': '7:00 PM - 10:00 PM',
        'night - first half': '7:00 PM - 8:30 PM',
        'night - 1st half': '7:00 PM - 8:30 PM',
        'night - second half': '8:30 PM - 10:00 PM',
        'night - 2nd half': '8:30 PM - 10:00 PM'
      };
      timeRange = fallbacks[rawSlotName.toLowerCase().trim()] || '';
    }

    // SWAP "1st half" / "2nd half" / "First Half" / "Second Half" with real time
    const cleanSlotName = rawSlotName
      .replace(/\s*-\s*(1st|first|2nd|second)\s*half/gi, '')
      .replace(/\b(1st|first|2nd|second)\s*half\b/gi, '')
      .trim();

    // Display the real time directly (swapping out 1st/2nd half)
    const displayLabel = timeRange || cleanSlotName || rawSlotName;

    return { 
      dayStr, 
      displayLabel,
      timeRange 
    };
  };

  const themeColor = isNonVegTheme ? 'text-red-600 bg-red-50 border-red-200' : 'text-[#26544a] bg-emerald-50 border-emerald-200';
  const dotColor = isNonVegTheme ? 'bg-red-500' : 'bg-emerald-500';

  const slotParts = getSlotParts();

  return (
    <div ref={containerRef} className={`relative z-50 shrink-0 ${mobile ? 'w-full' : ''}`}>
      {/* Slot trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`${
          mobile
            ? 'w-full flex items-center justify-between px-3 py-1.5 rounded-xl border shadow-xs transition-all active:scale-[0.99]'
            : 'flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full border shadow-xs transition-all hover:scale-[1.02] active:scale-95 shrink-0'
        } ${themeColor}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarClock size={mobile ? 16 : 14} className="shrink-0" />
          <div className="flex flex-col items-start leading-tight text-left min-w-0">
            <span className="text-[8px] sm:text-[9px] text-gray-500 font-semibold uppercase tracking-wider whitespace-nowrap">
              {slotParts.dayStr ? `Delivering ${slotParts.dayStr}` : 'Delivering to'}
            </span>
            <span className="text-[11px] sm:text-[11.5px] font-bold text-gray-800 tracking-tight whitespace-nowrap">
              {slotParts.displayLabel}
            </span>
          </div>
        </div>
        <ChevronDown size={13} className="text-gray-400 group-hover:text-gray-600 ml-0.5 transition-transform duration-200 shrink-0" />
      </button>

      {/* Dropdown Slot Picker */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className={`absolute top-full ${
              mobile ? 'left-0 right-0 w-full' : 'left-0 w-72'
            } mt-2 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-50`}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-3 bg-gray-50 border-b border-gray-100">
              <span className="text-xs font-bold text-gray-700">Select Delivery Slot</span>
              <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={14} />
              </button>
            </div>

            {/* Date Tabs */}
            {dateTabs.length > 0 && (
              <div className="flex bg-gray-50/50 border-b border-gray-100 p-1">
                {dateTabs.map((tab) => (
                  <button
                    key={tab.date}
                    onClick={() => setActiveDate(tab.date)}
                    className={`flex-1 py-1.5 text-[10px] font-bold rounded-lg transition-all truncate ${activeDate === tab.date
                      ? 'bg-white text-emerald-700 shadow-sm border border-emerald-50'
                      : 'text-gray-400 hover:text-gray-600'
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {/* Slots list */}
            <div className="p-2 max-h-52 overflow-y-auto">
              {loading ? (
                <div className="flex justify-center py-6 text-emerald-500">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-current"></div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {activeDate && slotData[activeDate] && slotData[activeDate].length > 0 ? (
                    slotData[activeDate].map((slot) => {
                      const isSelected = selectedSlot?.timeSlot?.startsWith(slot.name) && selectedSlot?.date === activeDate;

                      return (
                        <button
                          key={slot._id}
                          onClick={() => handleSelectSlot(slot, activeDate)}
                          className={`w-full flex items-center justify-between p-2.5 rounded-xl border transition-all ${isSelected
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-white border-gray-50 hover:border-emerald-100 hover:bg-gray-50/50'
                            }`}
                        >
                          <div className="text-left flex items-center gap-2">
                            <Clock size={13} className={isSelected ? "text-emerald-600" : "text-gray-400"} />
                            <div>
                              <span className={`text-[12px] font-bold block ${isSelected ? 'text-emerald-800' : 'text-gray-700'}`}>
                                {slot.name.replace(/\s*-\s*(1st|first|2nd|second)\s*half/gi, '').trim() || slot.name}
                              </span>
                              <span className="text-[9px] text-gray-500 block mt-0.5">
                                {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                              </span>
                            </div>
                          </div>
                          {isSelected && <CheckCircle2 size={15} className="text-emerald-600" />}
                        </button>
                      );
                    })
                  ) : (
                    <div className="text-center py-6 text-gray-400 text-[11px]">
                      No slots available for this date.
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
