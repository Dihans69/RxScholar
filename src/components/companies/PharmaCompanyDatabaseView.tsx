import React, { useState, useMemo } from 'react';
import {
  Building2,
  Search,
  Filter,
  Globe,
  MapPin,
  ExternalLink,
  ShieldCheck,
  Award,
  FlaskConical,
  Factory,
  Briefcase,
  Layers,
  ChevronRight,
  Plus,
  X,
  Sparkles,
} from 'lucide-react';
import {
  PharmaCompany,
  CompanyType,
  UserProfile,
} from '../../types';
import { PHARMA_COMPANIES_DATABASE } from '../../data/pharmaCompaniesData';

interface PharmaCompanyDatabaseViewProps {
  currentUser?: UserProfile | null;
}

export const PharmaCompanyDatabaseView: React.FC<PharmaCompanyDatabaseViewProps> = ({
  currentUser,
}) => {
  const [companies, setCompanies] = useState<PharmaCompany[]>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_custom_companies');
      if (saved) {
        return [...PHARMA_COMPANIES_DATABASE, ...JSON.parse(saved)];
      }
    } catch {}
    return PHARMA_COMPANIES_DATABASE;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedTherapeuticArea, setSelectedTherapeuticArea] = useState<string>('All');
  const [selectedCompany, setSelectedCompany] = useState<PharmaCompany | null>(null);

  // Admin Modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newCountry, setNewCountry] = useState('');
  const [newRegion, setNewRegion] = useState<'North America' | 'Europe' | 'Asia-Pacific' | 'India' | 'Global'>('India');
  const [newType, setNewType] = useState<CompanyType>('Innovative Biopharma');
  const [newWebsite, setNewWebsite] = useState('');
  const [newCareers, setNewCareers] = useState('');
  const [newOverview, setNewOverview] = useState('');

  const regions = ['All', 'India', 'Europe', 'North America', 'Asia-Pacific', 'Global'];
  const companyTypes: Array<CompanyType | 'All'> = [
    'All',
    'Innovative Biopharma',
    'Generic MNC',
    'Specialty Pharma',
    'CDMO / CRO',
    'Biotech',
    'API Manufacturer',
  ];

  const therapeuticAreasList = [
    'All',
    'Oncology',
    'Cardiovascular & Renal',
    'Immunology & Dermatology',
    'Neuroscience',
    'Gastroenterology',
    'Diabetology',
    'Biologics',
    'Ophthalmology',
  ];

  const filteredCompanies = useMemo(() => {
    return companies.filter((comp) => {
      const matchesRegion = selectedRegion === 'All' || comp.headquarters.region === selectedRegion;
      const matchesType = selectedType === 'All' || comp.companyType === selectedType;
      const matchesTherapeutic =
        selectedTherapeuticArea === 'All' ||
        comp.therapeuticAreas.some((t) => t.toLowerCase().includes(selectedTherapeuticArea.toLowerCase()));
      const matchesSearch =
        searchQuery === '' ||
        comp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        comp.headquarters.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
        comp.headquarters.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
        comp.products.some((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.genericName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        comp.researchAreas.some((r) => r.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesRegion && matchesType && matchesTherapeutic && matchesSearch;
    });
  }, [companies, searchQuery, selectedRegion, selectedType, selectedTherapeuticArea]);

  return (
    <div id="pharma-company-database-container" className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden border border-indigo-900/40">
        <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold uppercase tracking-wider border border-indigo-500/30">
              <Building2 className="w-3.5 h-3.5" />
              Global Pharmaceutical Directory
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Pharmaceutical Company Database
            </h1>
            <p className="text-sm sm:text-base text-indigo-100/80 max-w-2xl">
              Search verified global and regional biopharma innovators, generic MNCs, CDMOs, and biotech enterprises with complete product portfolios and regulatory accreditations.
            </p>
          </div>

          {currentUser?.role === 'admin' && (
            <button
              onClick={() => setAdminModalOpen(true)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-500 hover:bg-indigo-400 text-white transition-all shadow-md flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Company Profile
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
              placeholder="Search companies by name, blockbuster product (Entresto, Semglee), or research area..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-200"
            >
              {companyTypes.map((t) => (
                <option key={t} value={t}>
                  {t === 'All' ? 'All Company Types' : t}
                </option>
              ))}
            </select>

            <select
              value={selectedTherapeuticArea}
              onChange={(e) => setSelectedTherapeuticArea(e.target.value)}
              className="px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-700 dark:text-slate-200"
            >
              {therapeuticAreasList.map((a) => (
                <option key={a} value={a}>
                  {a === 'All' ? 'All Therapeutic Areas' : a}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Region Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          {regions.map((reg) => (
            <button
              key={reg}
              onClick={() => setSelectedRegion(reg)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                selectedRegion === reg
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              {reg}
            </button>
          ))}
        </div>
      </div>

      {/* Companies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCompanies.map((comp) => (
          <div
            key={comp.id}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-sm hover:shadow-md transition-all hover:border-indigo-500/50 group"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{comp.verifiedStatus}</span>
                  </div>
                  <h3 className="font-bold text-lg text-slate-900 dark:text-white mt-1 group-hover:text-indigo-600 transition-colors">
                    {comp.name}
                  </h3>
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {comp.headquarters.city}, {comp.headquarters.country}
                  </div>
                </div>

                <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {comp.companyType}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {comp.overview}
              </p>

              {/* Therapeutic Areas */}
              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Therapeutic Focus:
                </div>
                <div className="flex flex-wrap gap-1">
                  {comp.therapeuticAreas.slice(0, 3).map((area, i) => (
                    <span key={i} className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                      {area}
                    </span>
                  ))}
                  {comp.therapeuticAreas.length > 3 && (
                    <span className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-400 font-medium">
                      +{comp.therapeuticAreas.length - 3} more
                    </span>
                  )}
                </div>
              </div>

              {/* Flagship Products */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <div className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-indigo-600" />
                  Key Products & Leads:
                </div>
                <div className="text-slate-600 dark:text-slate-300 line-clamp-1">
                  {comp.products.map((p) => p.name).join(', ')}
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                onClick={() => setSelectedCompany(comp)}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                View Full Profile <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-2">
                <a
                  href={comp.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 transition-all"
                  title="Official Website"
                >
                  <Globe className="w-3.5 h-3.5" />
                </a>
                <a
                  href={comp.careersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all shadow-sm flex items-center gap-1"
                >
                  Careers <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Company Detail Modal */}
      {selectedCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300">
                    {selectedCompany.companyType}
                  </span>
                  <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> {selectedCompany.verifiedStatus}
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  {selectedCompany.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Headquarters: {selectedCompany.headquarters.city}, {selectedCompany.headquarters.country} • Founded: {selectedCompany.foundedYear} • Employees: {selectedCompany.employeeCount}
                </p>
              </div>

              <button
                onClick={() => setSelectedCompany(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">Company Overview</h4>
                <p>{selectedCompany.overview}</p>
              </div>

              {/* Products Table */}
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-2">Key Commercial Products</h4>
                <div className="space-y-2">
                  {selectedCompany.products.map((p, i) => (
                    <div key={i} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">{p.name}</span>{' '}
                        <span className="text-slate-500">({p.genericName})</span>
                        <div className="text-[11px] text-indigo-600 dark:text-indigo-400">{p.therapeuticClass}</div>
                      </div>
                      {p.isBlockbuster && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                          Blockbuster
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Manufacturing Facilities */}
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-2">Manufacturing Sites & Regulatory Approvals</h4>
                <div className="space-y-2">
                  {selectedCompany.manufacturingFacilities.map((fac, i) => (
                    <div key={i} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="font-semibold text-slate-900 dark:text-white">{fac.location}</div>
                      <div className="text-slate-500">{fac.facilityType}</div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {fac.regulatoryCertifications.map((cert, cI) => (
                          <span key={cI} className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                            {cert}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <a
                href={selectedCompany.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Visit Official Website
              </a>
              <a
                href={selectedCompany.careersUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-md"
              >
                Explore Careers Portal
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Admin Add Company Modal */}
      {adminModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-600" />
                Add Pharmaceutical Company (Admin)
              </h3>
              <button onClick={() => setAdminModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Company Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Cipla Ltd."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Headquarters City</label>
                  <input
                    type="text"
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="Mumbai"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Country</label>
                  <input
                    type="text"
                    value={newCountry}
                    onChange={(e) => setNewCountry(e.target.value)}
                    placeholder="India"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Company Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as CompanyType)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg"
                >
                  {companyTypes.filter((t) => t !== 'All').map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold block mb-1">Overview Description</label>
                <textarea
                  rows={3}
                  value={newOverview}
                  onChange={(e) => setNewOverview(e.target.value)}
                  placeholder="Official profile overview..."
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
                  const newComp: PharmaCompany = {
                    id: `comp-${Date.now()}`,
                    name: newName,
                    headquarters: {
                      city: newCity || 'Global',
                      country: newCountry || 'Global',
                      region: newRegion,
                    },
                    companyType: newType,
                    therapeuticAreas: ['General Formulations', 'Cardiovascular'],
                    products: [{ name: 'Key Formulation', genericName: 'Generic Active', therapeuticClass: 'Therapeutic Agent' }],
                    researchAreas: ['Formulation Optimization'],
                    manufacturingFacilities: [{ location: `${newCity}, ${newCountry}`, facilityType: 'Finished Dosage Unit', regulatoryCertifications: ['WHO GMP'] }],
                    careersUrl: newCareers || 'https://www.example.com/careers',
                    websiteUrl: newWebsite || 'https://www.example.com',
                    verifiedStatus: 'Verified Official',
                    overview: newOverview || 'Pharmaceutical manufacturing enterprise.',
                  };
                  const updated = [newComp, ...companies];
                  setCompanies(updated);
                  try {
                    localStorage.setItem('rxscholar_custom_companies', JSON.stringify([newComp]));
                  } catch {}
                  setAdminModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold"
              >
                Save Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
