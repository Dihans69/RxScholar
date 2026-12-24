import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Search,
  Filter,
  MapPin,
  Globe,
  Award,
  Bookmark,
  ExternalLink,
  ShieldCheck,
  Share2,
  Clock,
  Plus,
  X,
  Users,
  Video,
  Sparkles,
} from 'lucide-react';
import {
  PharmaEvent,
  EventCategory,
  UserProfile,
} from '../../types';
import { PHARMA_EVENTS_DATABASE } from '../../data/pharmaEventsData';

type EventFormat = 'All' | 'Online / Virtual' | 'In-Person' | 'Hybrid';

interface PharmaEventsViewProps {
  currentUser?: UserProfile | null;
}

export const PharmaEventsView: React.FC<PharmaEventsViewProps> = ({
  currentUser,
}) => {
  const [events, setEvents] = useState<PharmaEvent[]>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_custom_events');
      if (saved) {
        return [...PHARMA_EVENTS_DATABASE, ...JSON.parse(saved)];
      }
    } catch {}
    return PHARMA_EVENTS_DATABASE;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedFormat, setSelectedFormat] = useState<EventFormat>('All');

  // Bookmarks State
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_bookmarked_events');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Admin Modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newOrg, setNewOrg] = useState('');
  const [newCategory, setNewCategory] = useState<EventCategory>('Conference');
  const [newFormat, setNewFormat] = useState<'Online / Virtual' | 'In-Person' | 'Hybrid'>('Online / Virtual');
  const [newDate, setNewDate] = useState('2026-10-01');
  const [newEndDate, setNewEndDate] = useState('2026-10-03');
  const [newTime, setNewTime] = useState('09:00 AM - 05:00 PM');
  const [newLocation, setNewLocation] = useState('Virtual Stream / Zoom');
  const [newFee, setNewFee] = useState('Free for Students / $50 Professional');
  const [newDeadline, setNewDeadline] = useState('2026-09-25');
  const [newRegUrl, setNewRegUrl] = useState('https://www.example.com');
  const [newCpd, setNewCpd] = useState('6 CPD Credit Hours');
  const [newDesc, setNewDesc] = useState('');
  const [newTopics, setNewTopics] = useState('Pharmacology, Clinical Pharmacy, AI in Drug Discovery');

  const toggleBookmark = (id: string) => {
    const updated = bookmarkedIds.includes(id)
      ? bookmarkedIds.filter((b) => b !== id)
      : [...bookmarkedIds, id];
    setBookmarkedIds(updated);
    try {
      localStorage.setItem('rxscholar_bookmarked_events', JSON.stringify(updated));
    } catch {}
  };

  const categories: Array<EventCategory | 'All'> = [
    'All',
    'Conference',
    'Webinar',
    'Workshop',
    'Seminar',
    'Research Conference',
    'Pharmacy Event',
    'Competition',
    'Career Fair',
  ];

  const formats: EventFormat[] = ['All', 'Online / Virtual', 'In-Person', 'Hybrid'];

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const matchesCat = selectedCategory === 'All' || ev.category === selectedCategory;
      const matchesFormat = selectedFormat === 'All' || ev.format === selectedFormat;
      const matchesSearch =
        searchQuery === '' ||
        ev.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.organizer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.topics.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCat && matchesFormat && matchesSearch;
    });
  }, [events, searchQuery, selectedCategory, selectedFormat]);

  // Google Calendar Link generator
  const getGoogleCalendarUrl = (ev: PharmaEvent) => {
    const start = ev.date.replace(/-/g, '') + 'T090000Z';
    const end = (ev.endDate || ev.date).replace(/-/g, '') + 'T170000Z';
    const title = encodeURIComponent(ev.name);
    const details = encodeURIComponent(`${ev.description}\n\nOrganizer: ${ev.organizer}\nLink: ${ev.registrationInfo.link}`);
    const location = encodeURIComponent(ev.location);
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${start}/${end}&details=${details}&location=${location}`;
  };

  return (
    <div id="pharma-events-calendar-container" className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-purple-900/40">
        <div className="absolute right-0 top-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-semibold uppercase tracking-wider border border-purple-500/30">
              <Calendar className="w-3.5 h-3.5" />
              Global Pharmaceutical Calendar
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Pharmacy Conferences & Continuing Education Events
            </h1>
            <p className="text-sm sm:text-base text-purple-100/80 max-w-2xl">
              Discover international FIP congresses, DIA regulatory masterclasses, AAPS annual meetings, and university symposia with verified CPD accreditation.
            </p>
          </div>

          {currentUser?.role === 'admin' && (
            <button
              onClick={() => setAdminModalOpen(true)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-purple-500 hover:bg-purple-400 text-white transition-all shadow-md flex items-center gap-2 whitespace-nowrap self-start sm:self-center"
            >
              <Plus className="w-4 h-4" />
              Add Event
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-center gap-4">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by conference name, organizer (FIP, DIA, AAPS, CPhI), topic, or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={selectedFormat}
              onChange={(e) => setSelectedFormat(e.target.value as EventFormat)}
              className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-200"
            >
              {formats.map((f) => (
                <option key={f} value={f}>
                  {f === 'All' ? 'All Formats' : f}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Events Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredEvents.map((ev) => {
          const isSaved = bookmarkedIds.includes(ev.id);
          return (
            <div
              key={ev.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-sm hover:shadow-md transition-all hover:border-purple-500/50 group"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-purple-600 dark:text-purple-400 font-bold uppercase tracking-wider">
                      <span>{ev.category}</span>
                      <span>•</span>
                      <span>{ev.format}</span>
                    </div>
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white mt-1 group-hover:text-purple-600 transition-colors">
                      {ev.name}
                    </h3>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                      Organized by: {ev.organizer}
                    </div>
                  </div>

                  <button
                    onClick={() => toggleBookmark(ev.id)}
                    className={`p-2 rounded-xl border transition-all ${
                      isSaved
                        ? 'bg-purple-50 dark:bg-purple-950 border-purple-300 text-purple-600'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 text-slate-400'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                  {ev.description}
                </p>

                {/* Event Schedule & Location info */}
                <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <Calendar className="w-3.5 h-3.5 text-purple-600" />
                    <span>
                      {new Date(ev.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      {ev.endDate ? ` - ${new Date(ev.endDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : `, ${new Date(ev.date).getFullYear()}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    {ev.format === 'Online / Virtual' ? (
                      <Video className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-rose-600" />
                    )}
                    <span className="line-clamp-1">{ev.location}</span>
                  </div>
                  {ev.registrationInfo.cpdCredits && (
                    <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                      <Award className="w-3.5 h-3.5" />
                      <span>{ev.registrationInfo.cpdCredits}</span>
                    </div>
                  )}
                </div>

                {/* Topics Tag List */}
                <div className="flex flex-wrap gap-1.5">
                  {ev.topics.slice(0, 3).map((t, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      {t}
                    </span>
                  ))}
                  {ev.topics.length > 3 && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] text-slate-400">
                      +{ev.topics.length - 3}
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                <a
                  href={getGoogleCalendarUrl(ev)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5 transition-all"
                >
                  <Calendar className="w-3.5 h-3.5 text-purple-600" />
                  Add to Cal
                </a>

                <a
                  href={ev.registrationInfo.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold flex items-center gap-1.5 transition-all shadow-sm"
                >
                  Register
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Admin Add Event Modal */}
      {adminModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                Add Pharmaceutical Event / Conference
              </h3>
              <button onClick={() => setAdminModalOpen(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">Event Title</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. FIP World Congress 2026"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Organizer</label>
                  <input
                    type="text"
                    value={newOrg}
                    onChange={(e) => setNewOrg(e.target.value)}
                    placeholder="e.g. International Pharmaceutical Federation"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as EventCategory)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  >
                    {categories.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Start Date</label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">End Date</label>
                  <input
                    type="date"
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Format</label>
                  <select
                    value={newFormat}
                    onChange={(e) => setNewFormat(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  >
                    <option value="Online / Virtual">Online / Virtual</option>
                    <option value="In-Person">In-Person</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Location</label>
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="City, Country or Online Stream"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">CPD Credits</label>
                  <input
                    type="text"
                    value={newCpd}
                    onChange={(e) => setNewCpd(e.target.value)}
                    placeholder="e.g. 12 CPD Credits"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Registration URL</label>
                  <input
                    type="text"
                    value={newRegUrl}
                    onChange={(e) => setNewRegUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold block mb-1">Topics (comma-separated)</label>
                <input
                  type="text"
                  value={newTopics}
                  onChange={(e) => setNewTopics(e.target.value)}
                  placeholder="Pharmacology, Formulation, Regulatory..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe program objectives, key speakers, and agenda..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setAdminModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!newName) return;
                  const newEv: PharmaEvent = {
                    id: `event-${Date.now()}`,
                    name: newName,
                    organizer: newOrg || 'Pharmacy Council',
                    category: newCategory,
                    format: newFormat,
                    date: newDate,
                    endDate: newEndDate,
                    time: newTime,
                    location: newLocation || 'Online Stream',
                    registrationInfo: {
                      fee: newFee,
                      deadline: newDeadline,
                      link: newRegUrl || 'https://www.example.com',
                      cpdCredits: newCpd,
                    },
                    officialSource: newRegUrl,
                    targetAudience: ['Pharmacists', 'Researchers', 'Students'],
                    description: newDesc || 'Pharmacy academic and clinical continuing education program.',
                    topics: newTopics.split(',').map((t) => t.trim()).filter(Boolean),
                    isVerified: true,
                  };
                  const updated = [newEv, ...events];
                  setEvents(updated);
                  try {
                    localStorage.setItem('rxscholar_custom_events', JSON.stringify([newEv]));
                  } catch {}
                  setAdminModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-purple-600 text-white text-xs font-bold"
              >
                Publish Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
