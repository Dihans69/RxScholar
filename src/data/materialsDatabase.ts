import { MaterialRecord, MaterialCategory } from '../types/equipment3d';

export const PHARMACEUTICAL_MATERIALS_DATABASE: MaterialRecord[] = [
  {
    id: 'mat-ss316l',
    name: 'AISI 316L Stainless Steel (Electropolished)',
    type: 'metal',
    typicalPharmaUse:
      'Primary product-contact metallic surfaces: compounding vessels, tablet punch dies, liquid filling needles, chromatographic flow paths, and autoclave chambers.',
    physicalProperties:
      'Density: 8.0 g/cm³; Tensile strength: 485–620 MPa; Low carbon content (≤0.03% C) prevents chromium carbide precipitation during welding; Surface roughness Ra < 0.4 µm after electropolishing.',
    chemicalResistance:
      'Exceptional resistance to organic solvents, alcohols, weak acids, and active pharmaceutical ingredients (APIs). Susceptible to pitting corrosion under high-temperature free chloride/halide solutions without adequate passivation.',
    corrosionResistance:
      'High resistance due to continuous passive chromium-oxide (Cr2O3) boundary film reinforced by 2–3% Molybdenum.',
    temperatureResistance:
      'Continuous service range from -196°C to +800°C. Withstands continuous SIP (Steam-In-Place) cycling at 121–134°C without mechanical creep.',
    cleanability:
      'Superior hygienic cleanability. Electropolished mirror finish minimizes particulate nucleation sites and bacterial adhesion (biofilm formation). Fully CIP/SIP compatible.',
    pharmaContactCompliance:
      'FDA 21 CFR §211.65 (Equipment construction); ASME BPE Part MM; Ph.Eur. 3.1.8; cGMP Non-reactive, non-absorptive contact surface.',
    advantages: [
      'Universal regulatory acceptance across FDA, EMA, and PMDA',
      'Electropolishable to Ra < 0.2 µm mirror hygiene',
      'High mechanical fatigue threshold under repetitive compression cycles',
      'Compatible with aggressive clean-in-place alkaline/acidic detergency',
    ],
    limitations: [
      'High initial capital metallurgical cost compared to 304 SS',
      'Requires periodic chemical passivation (nitric or citric acid) to rebuild passive layer after abrasive wear',
      'Vulnerable to stress corrosion cracking in high halide/hypochlorite environments',
    ],
    commonEquipment: [
      'Rotary Tablet Press (turret, feed frame, hopper)',
      'High-Pressure Liquid Chromatograph (stainless tubing, pump heads)',
      'Horizontal Steam Autoclave (pressure vessel, jacket)',
      'Sanitary Compounding Tank (internal shell, agitator impellers)',
      'USP Dissolution Tester (paddle shafts, basket mesh)',
    ],
    references: [
      'ASME BPE-2022 Bioprocessing Equipment Standard, Part MM (Metallic Materials)',
      'FDA 21 CFR §211.65: Equipment Construction',
      'ISPE Baseline Guide Vol 4: Water and Steam Systems',
    ],
  },
  {
    id: 'mat-ss304',
    name: 'AISI 304 Stainless Steel',
    type: 'metal',
    typicalPharmaUse:
      'External non-product-contact architectural panels, structural framework, motor covers, mounting brackets, and cleanroom exterior cladding.',
    physicalProperties:
      'Density: 7.9 g/cm³; 18% Cr, 8% Ni; Tensile strength: 515 MPa. Lacks molybdenum; standard satin brushed finish (Ra ≈ 0.8–1.2 µm).',
    chemicalResistance:
      'Good resistance to atmospheric oxidation, water, and mild detergent washdowns. Lower chemical inertness compared to 316L in contact with acidic/saline drug formulations.',
    corrosionResistance:
      'Moderate corrosion resistance in typical cleanroom conditions. Prone to pitting in contact with chlorides or aggressive decontamination vapors (chlorine dioxide, vaporized hydrogen peroxide at high concentrations).',
    temperatureResistance:
      'Operating range up to 800°C. Typically used at ambient cleanroom temperatures (18–25°C).',
    cleanability:
      'Easily wiped with standard 70% v/v Isopropyl Alcohol (IPA) and quaternary ammonium disinfectants.',
    pharmaContactCompliance:
      'Permitted for structural and non-contact exterior enclosures. Prohibited for direct sterile injectable drug contact under ASME BPE.',
    advantages: [
      'Economical balance of structural rigidity and cleanroom aesthetics',
      'Corrosion resistant against atmospheric exposure',
      'High tensile strength for heavy machinery chassis support',
    ],
    limitations: [
      'Not recommended for direct product contact with liquid parenterals or acidic oral doses',
      'Susceptible to rust staining if exposed to concentrated sanitizing hypochlorites',
    ],
    commonEquipment: [
      'Tablet Press outer housing and base frames',
      'Laminar Air Flow / Biosafety Cabinet external enclosures',
      'Fluid Bed Dryer outer insulation jacket',
      'Autoclave structural chassis and outer panels',
    ],
    references: [
      'ASTM A240: Standard Specification for Chromium and Chromium-Nickel Stainless Steel Plate',
      'ISPE Good Practice Guide: Cleaning Validation',
    ],
  },
  {
    id: 'mat-borosilicate-glass',
    name: 'Type I Neutral Borosilicate Glass 3.3',
    type: 'glass',
    typicalPharmaUse:
      'Analytical spectrophotometer cuvettes, dissolution test vessels, Soxhlet extraction apparatus, rotavapor boiling flasks, sight glasses, and parenterals packaging.',
    physicalProperties:
      'Composition: ~81% SiO2, 13% B2O3, 4% Na2O/K2O, 2% Al2O3. Coefficient of linear thermal expansion: 3.3 × 10⁻⁶ K⁻¹; Refractive index: 1.473; High optical transmittance (>90% from 350 to 2200 nm).',
    chemicalResistance:
      'Hydrolytic Class 1 resistance. Immune to water, organic solvents, neutral solutions, and strong acids (except hydrofluoric acid and concentrated hot phosphoric acid). Resistant to alkali leaching.',
    corrosionResistance:
      'Exceptional chemical inertness. Non-leaching surface prevents ion contamination into trace dissolution media or sensitive chromatographic analytes.',
    temperatureResistance:
      'Thermal shock resistance ΔT up to 100°C; Transformation temperature ~525°C; Softening point ~825°C.',
    cleanability:
      'Completely non-porous hydrophilic surface. Cleanable with neutral laboratory detergents, mild nitric acid baths, or pyrogen-removal depyrogenation ovens (250°C for 60 min).',
    pharmaContactCompliance:
      'USP <660> Containers: Glass Type I; Ph.Eur. 3.2.1 Glass containers for pharmaceutical use; ISO 3585.',
    advantages: [
      'Complete visual optical transparency enables real-time visual inspection of hydrodynamic vortex and dissolution wetting',
      'Near-zero thermal expansion prevents vessel dimension distortion across temperature ramps',
      'Highest compendial hydrolytic resistance class',
    ],
    limitations: [
      'Brittle mechanical failure under physical impact or over-torqued clamping',
      'Vulnerable to etching by hot concentrated caustic cleaning solutions (NaOH > 1M at >60°C)',
    ],
    commonEquipment: [
      'USP Dissolution Tester (1000 mL hemispherical bottom vessels)',
      'Soxhlet Extractor (distillation flask, thimble chamber, Allihn condenser)',
      'Double-Beam UV-Vis Spectrophotometer (10 mm quartz/borosilicate optical cells)',
      'Rotary Evaporator (diagonal spiral condenser, receiving flask)',
      'Franz Diffusion Cell (donor and receptor chambers)',
    ],
    references: [
      'USP-NF General Chapter <660>: Containers—Glass',
      'European Pharmacopoeia (Ph.Eur.) Chapter 3.2.1: Glass Containers for Pharmaceutical Use',
      'ISO 3585: Borosilicate glass 3.3—Properties',
    ],
  },
  {
    id: 'mat-ptfe',
    name: 'PTFE (Polytetrafluoroethylene / Teflon)',
    type: 'polymer',
    typicalPharmaUse:
      'Hermetic valve diaphragms, sanitary tri-clamp gaskets, HPLC pump piston seals, dissolution paddle coatings, and transfer tubing.',
    physicalProperties:
      'Fluoropolymer with high molecular weight (-CF2-CF2-)n; Density: 2.15–2.20 g/cm³; Lowest coefficient of friction against steel (0.04); Completely hydrophobic and oleophobic.',
    chemicalResistance:
      'Universal chemical inertness. Resistant to virtually all pharmaceutical solvents, HPLC mobile phases (acetonitrile, methanol, THF, trifluoroacetic acid), strong acids, bases, and oxidizing agents.',
    corrosionResistance:
      'Total immunity to corrosion and chemical leaching.',
    temperatureResistance:
      'Continuous service temperature from -200°C to +260°C. Withstands continuous autoclaving and hot steam sterilization.',
    cleanability:
      'Anti-adhesive non-stick surface prevents protein adsorption, powder cake binding, and cross-contamination. Compatible with all CIP/SIP cycles.',
    pharmaContactCompliance:
      'USP <87>/<88> Class VI Biocompatibility; FDA 21 CFR §177.1550 (Perfluorocarbon resins); 3-A Sanitary Standards.',
    advantages: [
      'Near-universal chemical resistance across entire pH 0–14 spectrum',
      'Exceptional anti-friction and non-stick release properties',
      'Ultra-pure formulation free of plasticizers, phthalates, or extractables',
    ],
    limitations: [
      'Subject to cold flow (mechanical creep) under high continuous compression loads',
      'Low thermal conductivity and low elastic recovery compared to elastomers',
    ],
    commonEquipment: [
      'High-Performance Liquid Chromatograph (rotor seal, degasser membranes, tubing)',
      'Sanitary Compounding Tank (bottom flush valve PTFE diaphragm)',
      'Fluid Bed Dryer (air distribution plate seal rings)',
      'USP Dissolution Tester (PTFE-coated paddles for aggressive media)',
    ],
    references: [
      'FDA 21 CFR §177.1550: Perfluorocarbon resins',
      'USP <88>: Biological Reactivity Tests, In Vivo (Class VI)',
      'ASME BPE Part SG: Sealing Components',
    ],
  },
  {
    id: 'mat-silicone-uspvi',
    name: 'Pharmaceutical-Grade Platinum-Cured Silicone (USP Class VI)',
    type: 'elastomer',
    typicalPharmaUse:
      'Peristaltic pump tubing, autoclave inflatable door seals, sterile fluid transfer lines, fermenter sampling septa, and sanitary o-rings.',
    physicalProperties:
      'Crosslinked dimethyl silicone elastomer cured with platinum catalyst (zero peroxide byproducts); Shore A Hardness 50–70; Elongation at break >400%; Translucent flexibility.',
    chemicalResistance:
      'Excellent resistance to aqueous solutions, biological buffers, cell culture media, weak acids, and dilute alcohols. Not recommended for concentrated non-polar solvents (hexane, ether, chloroform) due to swelling.',
    corrosionResistance:
      'Chemically inert to aqueous pharmaceutical formulations; ozone and UV resistant.',
    temperatureResistance:
      'Operating temperature range from -60°C to +230°C. Autoclavable repeatedly at 121°C / 134°C without embrittlement.',
    cleanability:
      'Smooth inner bore reduces particulate entrapment. Autoclavable, gamma-irradiable, and CIP cleanable.',
    pharmaContactCompliance:
      'USP <88> Class VI; FDA 21 CFR §177.2600 (Rubber articles intended for repeated use); EP 3.1.9; Animal-Derived Component Free (ADCF).',
    advantages: [
      'Extreme flexibility for dynamic peristaltic pumping with minimal spallation',
      'Platinum-curing ensures zero toxic catalyst residues or extractables',
      'Translucent formulation permits visual bubble and fluid flow verification',
    ],
    limitations: [
      'Permeable to certain gases (oxygen, carbon dioxide, moisture vapor)',
      'Swelling and loss of physical strength when exposed to non-polar organic solvents',
    ],
    commonEquipment: [
      'Liquid Vial Filling Line (peristaltic dosing pump tubes)',
      'Horizontal Saturated Steam Autoclave (pneumatic inflatable door gasket)',
      'Lab Bioreactor / Fermenter (feed lines, aeration sparger tubing, addition ports)',
      'Dynamic Pass Box (inflatable seal gasket)',
    ],
    references: [
      'USP General Chapter <381>: Elastomeric Components in Injectable Packaging',
      'FDA 21 CFR §177.2600: Rubber Articles Intended for Repeated Use',
      'European Pharmacopoeia 3.1.9: Silicone Elastomer for Closures and Tubing',
    ],
  },
  {
    id: 'mat-epdm',
    name: 'EPDM (Ethylene Propylene Diene Monomer - Steam Grade)',
    type: 'elastomer',
    typicalPharmaUse:
      'Steam-in-place (SIP) sanitary piping gaskets, autoclave manifold seals, water-for-injection (WFI) loop valve seats.',
    physicalProperties:
      'Terpolymer of ethylene, propylene, and a diene component; Shore A hardness 70–80; Superior compression set resistance in continuous hot water and high-pressure steam.',
    chemicalResistance:
      'Outstanding resistance to hot water, pressurized steam, polar solvents (ketones, alcohols), and dilute alkaline CIP chemicals. Poor resistance to non-polar hydrocarbons and mineral oils.',
    corrosionResistance:
      'Resistant to thermal degradation, oxidation, and ozone cleanroom sanitization.',
    temperatureResistance:
      'Continuous service from -45°C to +150°C (steam resistant formulations up to 160°C peak).',
    cleanability:
      'Excellent resistance to repeated CIP hot caustic wash (2% NaOH at 80°C) and pulsed pure steam.',
    pharmaContactCompliance:
      'USP Class VI; FDA 21 CFR §177.2600; 3-A Sanitary Standards 18-03; ASME BPE.',
    advantages: [
      'Industry standard elastomer for continuous pure steam and hot WFI loops',
      'Superior resistance to steam hardening compared to standard fluoroelastomers',
      'Low mechanical compression set maintains sealing torque over thermal cycles',
    ],
    limitations: [
      'Rapid degradation and swelling if exposed to hydrocarbon solvents or lipophilic oils',
    ],
    commonEquipment: [
      'Sanitary Jacketed Compounding Vessel (tri-clamp pipe gaskets)',
      'Horizontal Steam Autoclave (steam inlet solenoid valve seats)',
      'Pure Steam Generator and WFI circulation loops',
    ],
    references: [
      'ASME BPE Section SG: Gasket Standards for Pharmaceutical Piping',
      'ISO 10993: Biological Evaluation of Medical Devices',
    ],
  },
  {
    id: 'mat-tool-steel-d2',
    name: 'AISI D2 High-Carbon High-Chromium Tool Steel / Tungsten Carbide',
    type: 'metal',
    typicalPharmaUse:
      'Tablet compression punches, die cavities, granulation mill hammer tips, and high-speed cutting blades.',
    physicalProperties:
      'High-carbon (1.5%), high-chromium (12%) cold work tool steel. Hardened to 58–62 HRC (Rockwell C). Tungsten carbide inserts achieve up to 88–92 HRA for extreme wear resistance.',
    chemicalResistance:
      'Formulated primarily for mechanical abrasion rather than chemical immersion. Hard chromium plating (flash chrome) or Chromium Nitride (CrN/PVD) coatings provide surface chemical passivation.',
    corrosionResistance:
      'Moderate corrosion resistance. Susceptible to oxidation (rusting) if stored damp; requires storage in temperature/humidity-controlled tooling cabinets with food-grade protective oil.',
    temperatureResistance:
      'Thermal stability up to 400°C without loss of tempered hardness.',
    cleanability:
      'Requires delicate handling: ultrasonic cleaning in neutral enzymatic baths, followed by immediate deionized water rinse, warm air drying, and food-grade mineral oil preservation.',
    pharmaContactCompliance:
      'Tableting Specification Manual (TSM) standards; ISO 18084 (Press tools for tablets); FDA compliant when hard chromium or TiN coated.',
    advantages: [
      'Extreme hardness and compressive strength (>2000 MPa) resists punch tip deformation under 100 kN compaction forces',
      'Exceptional abrasive wear resistance against microcrystalline cellulose and hard minerals (calcium phosphate)',
      'Mirror finish punch tips ensure crisp tablet embossing and breakline geometry',
    ],
    limitations: [
      'Brittle: punch tips can chip if misaligned or dropped',
      'Requires strict tooling maintenance SOPs to prevent tarnishing and punch head mushrooming',
    ],
    commonEquipment: [
      'Rotary Tablet Press (upper punches, lower punches, die inserts)',
      'Single Punch Tablet Press (tooling set)',
      'Multi-Mill / Hammer Mill (beater blades)',
      'Oscillating Granulator (rotor screen blades)',
    ],
    references: [
      'TSM: Tableting Specification Manual (American Pharmacists Association)',
      'ISO 18084: Press Tools for Tablets—Punches and Dies',
      'IPT Standard: Eurostandard Tooling Specifications for Tablets',
    ],
  },
  {
    id: 'mat-peek',
    name: 'PEEK (Polyetheretherketone - Medical / Pharma Grade)',
    type: 'polymer',
    typicalPharmaUse:
      'HPLC/UHPLC high-pressure tubing, biocompatible pump heads, analytical column hardware, rotary valves, and aseptic scraper blades.',
    physicalProperties:
      'High-performance semicrystalline engineering thermoplastic; Tensile strength: 100 MPa; Flexural modulus: 4 GPa; Natural beige/tan color; Can withstand pressures up to 400 bar (6,000 psi).',
    chemicalResistance:
      'Outstanding chemical resistance to virtually all HPLC solvents (water, alcohols, acetonitrile, buffers) across pH 1 to 13. Attack by concentrated nitric and sulfuric acids.',
    corrosionResistance:
      '100% metal-free, preventing metal ion leaching (iron, nickel, chromium) into sensitive biomolecules (proteins, oligonucleotides, peptides).',
    temperatureResistance:
      'Continuous service temperature up to 250°C; Melting point 343°C. Autoclavable repeatedly.',
    cleanability:
      'Extremely smooth machined surface; low protein binding; CIP cleanable.',
    pharmaContactCompliance:
      'USP <88> Class VI; FDA 21 CFR §177.2415; Bio-inert for sensitive chromatographic bioassays.',
    advantages: [
      'Bio-inert: zero trace metal contamination essential for monoclonal antibodies and DNA assays',
      'Withstands high liquid chromatography pressures with flexible finger-tight fittings',
      'High dimensional rigidity and thermal resistance',
    ],
    limitations: [
      'Incompatible with pure tetrahydrofuran (THF), methylene chloride, and dimethyl sulfoxide (DMSO) at elevated pressures due to polymer embrittlement',
      'Higher material raw cost than PTFE or standard polymers',
    ],
    commonEquipment: [
      'High-Performance Liquid Chromatograph (biocompatible UHPLC flow lines, column end fittings)',
      'FPLC Protein Purification System (valves, mixer chambers)',
      'Tablet Coating Pan (anti-scratch spray nozzle components)',
    ],
    references: [
      'FDA 21 CFR §177.2415: Polyetheretherketone resins',
      'USP <87>/<88>: Biological Reactivity Standards',
    ],
  },
  {
    id: 'mat-hastelloy',
    name: 'Hastelloy C-22 / C-276 (Nickel-Chromium-Molybdenum Superalloy)',
    type: 'metal',
    typicalPharmaUse:
      'High-potency active synthesis reactors, aggressive API crystallizers, halogenated solvent extraction units, and high-acid mixing tanks.',
    physicalProperties:
      'Nickel-based superalloy (56% Ni, 22% Cr, 13% Mo, 3% W, 3% Fe); Density: 8.69 g/cm³; Yield strength: 350 MPa; Tensile strength: 790 MPa.',
    chemicalResistance:
      'Immune to wet chlorine gas, hypochlorite sanitizers, concentrated hydrochloric acid (HCl), and aggressive chlorides where 316L stainless steel suffers catastrophic stress corrosion cracking.',
    corrosionResistance:
      'Unequalled resistance to pitting, crevice corrosion, and intergranular attack across severe oxidizing and reducing environments.',
    temperatureResistance:
      'Maintains metallurgical integrity from cryogenic conditions up to 1000°C.',
    cleanability:
      'Electropolishable to sanitary standards; non-leaching in aggressive chemical syntheses.',
    pharmaContactCompliance:
      'ASME BPE Part MM; FDA 21 CFR compliant for severe duty pharmaceutical processing.',
    advantages: [
      'Solves pitting corrosion failures where 316L stainless steel fails within months',
      'Withstands direct contact with concentrated hydrochloric acid during API salt formation',
      'Superior weldability without intergranular precipitation',
    ],
    limitations: [
      'Extremely expensive (typically 5–8x the cost of 316L stainless steel)',
      'High density and challenging to machine',
    ],
    commonEquipment: [
      'High-Potency Active Pharmaceutical Ingredient (HPAPI) Synthesis Vessels',
      'Corrosive Solvent Stripping Rotavapors',
      'Hydrochloric acid salt crystallization tanks',
    ],
    references: [
      'ASME BPE-2022 Part MM: Metallic Materials of Construction for Bioprocessing',
      'NACE MR0175 / ISO 15156: Materials for use in corrosive environments',
    ],
  },
  {
    id: 'mat-alumina-ceramic',
    name: 'High-Purity Technical Alumina Ceramic (Al2O3 / Zirconia ZrO2)',
    type: 'ceramic',
    typicalPharmaUse:
      'HPLC piston plungers, rotary tablet press core centering bushings, valve check-valve balls, and dry powder dispersion orifices.',
    physicalProperties:
      '99.8% Alpha-Alumina (Al2O3) or Yttria-stabilized Tetragonal Zirconia Polycrystal (Y-TZP); Hardness: 1800–2000 HV (Vickers); Compressive strength: >3000 MPa; Mirror polished to sub-micron finish.',
    chemicalResistance:
      'Completely impervious to all organic solvents, concentrated acids, and alkaline buffers. Zero chemical reactivity with pharmaceutical molecules.',
    corrosionResistance:
      'Zero corrosion, zero ion release, and absolute dimensional stability over millions of piston strokes.',
    temperatureResistance:
      'Operating temperature threshold >1400°C; Zero thermal expansion at typical lab/pilot plant temperatures.',
    cleanability:
      'Glass-smooth non-porous ceramic surface prevents particulate shedding, scratching, or seal gouging.',
    pharmaContactCompliance:
      'USP Class VI bio-inert; ISO 13356; FDA cGMP non-contaminating surface.',
    advantages: [
      'Near-diamond hardness eliminates mechanical scratching by crystallized mobile phase buffer salts',
      'Chemically non-reactive with any pharmaceutical solvent or biologic',
      'Extreme dimensional precision (tolerance within ±0.0005 mm)',
    ],
    limitations: [
      'Low impact toughness: vulnerable to mechanical fracture if dropped or subjected to rapid eccentric torque',
    ],
    commonEquipment: [
      'HPLC / UHPLC High-Pressure Dual Piston Pump (sapphire / ceramic plungers)',
      'Liquid Aseptic Dosing Rotary Piston Pumps (valveless ceramic filling heads)',
      'High-Pressure Homogenizer (interaction chamber ceramic nozzles)',
    ],
    references: [
      'ISO 13356: Implants for surgery—Ceramic materials',
      'ASTM C1161: Test Method for Flexural Strength of Advanced Ceramics',
    ],
  },
  {
    id: 'mat-anodized-aluminum',
    name: 'Anodized Aircraft Aluminum 6061-T6 (Type III Hardcoat)',
    type: 'metal',
    typicalPharmaUse:
      'Optical instrument chassis, spectrophotometer monochromator housings, centrifuge rotors, balance internal counter-weights, and microscope frames.',
    physicalProperties:
      'Precipitation-hardened aluminum alloy (Al-Mg-Si); Density: 2.70 g/cm³ (one-third of stainless steel); High strength-to-weight ratio; Hardcoat anodized layer (50 µm thickness, 60 HRC surface).',
    chemicalResistance:
      'Hardcoat anodized oxide layer (Al2O3) provides good resistance to neutral detergents and cleanroom wiping. Poor resistance to direct contact with strong acids (pH < 4) or alkaline CIP solutions (pH > 9).',
    corrosionResistance:
      'Sealed anodic coating prevents atmospheric corrosion and galvanic oxidation in laboratory air environments.',
    temperatureResistance:
      'Service range from -50°C to +150°C.',
    cleanability:
      'Smooth sealed surface easily sanitized with 70% IPA cleanroom wipes.',
    pharmaContactCompliance:
      'Reserved exclusively for structural, optical, and mechanical non-product contact equipment parts.',
    advantages: [
      'Lightweight construction reduces centrifugal inertia in high-speed centrifuges',
      'Excellent thermal dissipation for electronic sensor compartments and optical benches',
      'Precision machinable for complex optical mirror mounts',
    ],
    limitations: [
      'Prohibited from direct contact with wet pharmaceutical drug formulations due to risk of aluminum ion leaching',
      'Attacked by alkaline CIP caustic washdowns (NaOH)',
    ],
    commonEquipment: [
      'Double-Beam UV-Vis Spectrophotometer (optical bench, monochromator chassis)',
      'Analytical Balance (internal draft shield frame, load cell base)',
      'Preparative Laboratory Centrifuge (angle rotors, bucket carriers)',
      'Compound Microscope (body tube, revolving nosepiece, mechanical stage)',
    ],
    references: [
      'MIL-A-8625F: Anodic Coatings for Aluminum and Aluminum Alloys (Type III Hardcoat)',
      'ASTM B580: Standard Specification for Anodic Oxide Coatings on Aluminum',
    ],
  },
  {
    id: 'mat-polycarbonate',
    name: 'Optical-Grade Polycarbonate (Lexan / Makrolon)',
    type: 'polymer',
    typicalPharmaUse:
      'Equipment safety barrier shields, tablet press turret acoustic interlock doors, isolator viewing windows, centrifuge transparent lids, and laminar flow sashes.',
    physicalProperties:
      'Amorphous thermoplastic; Density: 1.20 g/cm³; Tensile impact resistance up to 250x that of standard glass; High optical transmission (88–90%); Heat deflection temperature: 130°C.',
    chemicalResistance:
      'Good resistance to dilute acids, aliphatic hydrocarbons, and neutral detergents. Degraded by prolonged contact with strong organic solvents (acetone, chloroform, ethyl acetate) and aggressive alkaline cleansers.',
    corrosionResistance:
      'Immune to aqueous corrosion, rust, or cleanroom humidity oxidation.',
    temperatureResistance:
      'Service range from -40°C to +120°C. Typically sterilized with cold chemical disinfectants (quaternary ammonium or 70% IPA).',
    cleanability:
      'Requires non-abrasive microfiber wiping with compatible alcohol/detergent sanitizers. Hardcoat UV/scratch-resistant coating prevents hazing.',
    pharmaContactCompliance:
      'ISO 13485 cleanroom structural enclosure compliance; OSHA/ANSI Z97.1 impact resistance; Non-product contact structural barrier.',
    advantages: [
      'Virtually shatterproof impact resistance protecting operators from high-speed punch or mechanical fragmentation',
      'Crystal-clear optical transparency allows continuous line-of-sight visual monitoring',
      'Lightweight compared to laminated safety glass',
    ],
    limitations: [
      'Scratch-sensitive without specialized polysiloxane hardcoating',
      'Stress crazing if exposed to aggressive ester or ketone cleaning solvents',
    ],
    commonEquipment: [
      'Rotary Tablet Press (GMP transparent safety doors and sound enclosure)',
      'Class II Biosafety Cabinet (motorized front sliding sash)',
      'High-Speed Preparative Centrifuge (safety chamber inner lid)',
      'Automatic Capsule Filling Machine (dust containment enclosure)',
    ],
    references: [
      'ANSI Z97.1: Safety Glazing Materials Used in Buildings and Machinery',
      'ISO 13485: Medical Devices—Quality Management Systems',
    ],
  },
  {
    id: 'mat-fkm-viton',
    name: 'FKM Fluoroelastomer (Viton / Chemraz)',
    type: 'elastomer',
    typicalPharmaUse:
      'HPLC valve seals, solvent extraction pump O-rings, organic chemical synthesis reactor gaskets, and high-temperature CIP seals.',
    physicalProperties:
      'Fluorinated hydrocarbon rubber; Shore A Hardness 75; Tensile strength 14 MPa; High density (1.85 g/cm³); Exceptional compression set retention under harsh solvents.',
    chemicalResistance:
      'Outstanding resistance to aggressive organic solvents, aromatic hydrocarbons, halogenated compounds, concentrated mineral acids, and petroleum lubricants. Not recommended for ketones (acetone) or steam-in-place at >130°C (where EPDM or FFKM is preferred).',
    corrosionResistance:
      'Unaffected by ozone, atmospheric oxidation, and aggressive chemical degradation.',
    temperatureResistance:
      'Continuous service temperature from -20°C to +205°C (intermittent to +230°C).',
    cleanability:
      'Non-swelling in most organic solvents; cleanable with solvent rinses and mild acidic washdowns.',
    pharmaContactCompliance:
      'FDA 21 CFR §177.2600 compliant grades; USP Class VI certified formulations.',
    advantages: [
      'Superior solvent and acid resistance compared to silicone or nitrile rubbers',
      'High temperature thermal stability up to 200°C',
      'Low outgassing under high vacuum',
    ],
    limitations: [
      'Higher compression set in continuous pure steam loops than steam-grade EPDM',
      'Higher material cost than standard elastomers',
    ],
    commonEquipment: [
      'High-Performance Liquid Chromatograph (injector rotor seals, degasser manifold)',
      'Soxhlet Extractor (solvent-resistant joint seals)',
      'Industrial Jacketed Compounding Vessel (solvent extraction drain valve seals)',
    ],
    references: [
      'ASTM D1418: Standard Practice for Rubber and Rubber Latices—Nomenclature',
      'FDA 21 CFR §177.2600: Rubber Articles Intended for Repeated Use',
    ],
  },
  {
    id: 'mat-ss316',
    name: 'AISI 316 Stainless Steel (Standard Austenitic Molybdenum Grade)',
    type: 'metal',
    typicalPharmaUse:
      'Non-welded process piping, valve bodies, exterior manifolds, heat exchanger shells, and jacketed heating coils.',
    physicalProperties:
      'Density: 8.0 g/cm³; 16–18% Cr, 10–14% Ni, 2–3% Mo; Carbon ≤0.08%; Tensile strength: 515–620 MPa.',
    chemicalResistance:
      'Strong resistance to organic solvents, neutral salts, and dilute acids; more resistant to chloride pitting than 304 SS, though 316L is preferred after welding to prevent carbide sensitization.',
    corrosionResistance:
      'Good general corrosion resistance; may suffer intergranular corrosion at heat-affected weld zones unless post-weld annealed or replaced with low-carbon 316L.',
    temperatureResistance:
      'Continuous service up to 800°C; compatible with saturated steam heating up to 150°C.',
    cleanability:
      'Compatible with detergent washdowns and alkaline CIP rinses when passivated.',
    pharmaContactCompliance:
      'ASTM A240 / A312; ASME BPE prefers 316L for welded product-contact tubing.',
    advantages: [
      'High mechanical strength and thermal stability for heat exchanger tubes and valves',
      'Molybdenum addition markedly reduces halide pitting relative to 304 SS',
    ],
    limitations: [
      'Higher carbon content (up to 0.08%) increases sensitization risk near welds compared to 316L',
    ],
    commonEquipment: [
      'Shell & Tube Heat Exchanger (jacket & secondary utility loops)',
      'Industrial Mixing Tank (external utility manifold)',
      'Autoclave steam generator manifold',
    ],
    references: [
      'ASTM A240/A240M: Standard Specification for Chromium and Chromium-Nickel Stainless Steel',
      'ASME BPE-2022 Part MM (Comparison of 316 vs 316L weldment performance)',
    ],
  },
  {
    id: 'mat-titanium',
    name: 'Titanium Grade 2 / Ti-6Al-4V (Grade 5 Pharmaceutical & Biotech Alloy)',
    type: 'metal',
    typicalPharmaUse:
      'Ultrasonic homogenizer sonotrodes (probes), high-chloride fermentation heat exchangers, corrosive saline bioprocess reactors, and surgical-grade fluid nozzles.',
    physicalProperties:
      'Density: 4.43–4.51 g/cm³ (45% lighter than steel); Tensile strength: 345 MPa (Gr 2) to 950 MPa (Ti-6Al-4V); Self-healing TiO2 passive oxide layer.',
    chemicalResistance:
      'Virtually immune to concentrated chlorides, seawater, oxidizing acids, hypochlorites, and ferric chloride where 316L stainless steel pits rapidly. Vulnerable to hydrofluoric acid and dry chlorine gas.',
    corrosionResistance:
      'Extraordinary pitting and crevice corrosion immunity in high-salt bioreactor media and oxidizing bleach sanitization.',
    temperatureResistance:
      'Continuous mechanical service up to 400–500°C; maintains fatigue strength under ultrasonic cavitation.',
    cleanability:
      'Bio-inert oxide film resists protein fouling and withstands oxidizing CIP agents.',
    pharmaContactCompliance:
      'ASTM B265 / F136 (Biomedical & high-purity process contact); USP <88> Class VI bio-inert.',
    advantages: [
      'High acoustic fatigue resistance ideal for cavitation horns and homogenizer nozzles',
      'Immunity to chloride stress-corrosion cracking in saline buffers',
      'Exceptional strength-to-weight ratio',
    ],
    limitations: [
      'Significantly higher fabrication cost and specialized inert-gas welding requirements',
      'Susceptible to galling on unlubricated threaded fasteners',
    ],
    commonEquipment: [
      'High-Pressure Homogenizer & Ultrasonic Nanoparticle Processor',
      'Lab Bioreactor (corrosive chloride media heat coils)',
      'Spray Dryer high-wear two-fluid atomizer nozzle tips',
    ],
    references: [
      'ASTM B265: Standard Specification for Titanium and Titanium Alloy Strip, Sheet, and Plate',
      'ASME BPE-2022 Non-ferrous High-Corrosion Alloys Guidance',
    ],
  },
  {
    id: 'mat-polypropylene',
    name: 'Pharmaceutical-Grade Polypropylene / HDPE (Virgin Medical Thermoplastic)',
    type: 'polymer',
    typicalPharmaUse:
      'Single-use carboys, disposable membrane housings, centrifuge buckets/adapters, pipette tips, buffer preparation liners, and capsule hopper sight windows.',
    physicalProperties:
      'Semi-crystalline polyolefin; Density: 0.90–0.95 g/cm³; Low water absorption (<0.03%); Low extractables profile when formulated without slip additives.',
    chemicalResistance:
      'Excellent resistance to aqueous buffers, weak acids, alkalis, alcohols, and dilute hydrogen peroxide. Degraded by hot oxidizing acids and aromatic/chlorinated hydrocarbons.',
    corrosionResistance:
      'Completely rust-proof and non-conductive.',
    temperatureResistance:
      'Continuous use -10°C to +121°C (autoclave-compatible homopolymer PP up to 121°C).',
    cleanability:
      'Hydrophobic smooth molded surface; compatible with aqueous detergents and IPA; often deployed in validated single-use assemblies.',
    pharmaContactCompliance:
      'USP <661.1> Plastic Materials of Construction; USP <88> Class VI; FDA 21 CFR §177.1520.',
    advantages: [
      'Low cost, lightweight, and shatterproof replacement for glass utility containers',
      'Compliant with USP <661.1> extractables testing for purified buffers',
      'Autoclavable at 121°C (virgin homopolymer PP)',
    ],
    limitations: [
      'Softens above 130°C and cannot match PEEK or PTFE pressure ratings',
      'Susceptible to UV degradation over prolonged unshielded exposure',
    ],
    commonEquipment: [
      'Disintegration Test Apparatus (acrylic/polymer disc guides & basket racks)',
      'Centrifuge rotor adapters & safety buckets',
      'HPLC mobile phase waste reservoirs & buffer carboys',
    ],
    references: [
      'USP-NF <661.1>: Plastic Materials of Construction',
      'FDA 21 CFR §177.1520: Olefin Polymers',
    ],
  },
];

export function getMaterialDetails(materialNameOrId: string): MaterialRecord | null {
  const query = materialNameOrId.toLowerCase();
  return (
    PHARMACEUTICAL_MATERIALS_DATABASE.find(
      (m) =>
        m.id.toLowerCase() === query ||
        m.name.toLowerCase().includes(query) ||
        query.includes(m.name.toLowerCase()) ||
        query.includes(m.id.toLowerCase())
    ) || null
  );
}

export function getAllMaterials(): MaterialRecord[] {
  return PHARMACEUTICAL_MATERIALS_DATABASE;
}

export function getMaterialsByCategory(category: MaterialCategory): MaterialRecord[] {
  return PHARMACEUTICAL_MATERIALS_DATABASE.filter((m) => m.type === category);
}
