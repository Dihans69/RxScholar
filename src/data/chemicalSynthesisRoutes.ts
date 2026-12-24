import { ChemicalSynthesisRoute, ProposedRetrosynthesisStep } from '../types';

export const PRESET_SYNTHESIS_ROUTES: Record<string, ChemicalSynthesisRoute> = {
  paracetamol: {
    compoundName: 'Paracetamol (Acetaminophen)',
    iupacName: 'N-(4-hydroxyphenyl)acetamide',
    formula: 'C8H9NO2',
    smiles: 'CC(=O)NC1=CC=C(O)C=C1',
    estimatedDifficulty: 'Accessible (1-3 steps)',
    overallYield: '76% overall',
    startingMaterials: ['Phenol', 'Sodium Nitrite / Dilute H2SO4', 'Acetic Anhydride'],
    generalLabSafety: [
      'Perform nitration and acetic anhydride handling inside a certified chemical fume hood.',
      'Wear nitrile gloves, chemical splash goggles, and flame-resistant lab coat.',
      'Neutralize acidic aqueous filtrates carefully before disposal.',
    ],
    sourceType: 'compendial-reference',
    syntheticSteps: [
      {
        stepNumber: 1,
        reactionType: 'Electrophilic Para-Nitrosation / Nitration',
        intermediateName: '4-Nitrophenol',
        reagents: 'NaNO2 (1.1 eq) or dilute HNO3 (20% w/w), H2SO4 catalyst',
        solvent: 'Aqueous H2O / Ice bath',
        catalyst: 'Dilute H2SO4',
        temperature: '0–5 °C (exothermic control)',
        duration: '2.5 hours',
        atmosphere: 'Ambient air (ice-cooled)',
        reactionConditions: 'Slow dropwise addition at 0–5 °C followed by steam distillation separation of ortho/para isomers',
        yieldEstimate: '82%',
        description: 'Regioselective electrophilic aromatic substitution of phenol at the para position, separated from volatile 2-nitrophenol by steam distillation.',
        mechanismSummary: 'Nitronium/nitrosonium ion generation followed by sigma-complex formation stabilized by the phenolic -OH group.',
        workupAndPurification: 'Steam distillation removes o-nitrophenol; hot water recrystallization isolates pale-yellow crystalline 4-nitrophenol.',
        safetyPrecautions: [
          'Corrosive oxidizer hazard: add nitric/sulfuric acid slowly into chilled water, never reverse.',
          'Monitor internal flask temperature continuously; keep below 10 °C to suppress polynitration.',
          '4-Nitrophenol is toxic upon skin absorption—double-glove with nitrile and avoid inhalation.',
        ],
        hazardLevel: 'High',
      },
      {
        stepNumber: 2,
        reactionType: 'Catalytic Hydrogenation Reduction',
        intermediateName: '4-Aminophenol',
        reagents: 'H2 gas (3 bar) or NaBH4 / Fe-HCl',
        solvent: 'Ethanol / Water (4:1)',
        catalyst: '10% Pd/C (2 mol%)',
        temperature: '25–40 °C',
        duration: '4 hours',
        atmosphere: 'H2 pressurized atmosphere (3 bar, N2-purged)',
        reactionConditions: 'Purge vessel 3x with N2 before charging H2; vigorous mechanical stirring at 40 °C until H2 uptake ceases',
        yieldEstimate: '94%',
        description: 'Chemoselective reduction of the aromatic nitro functionality to the primary aromatic amine (4-aminophenol).',
        mechanismSummary: 'Surface-mediated six-electron catalytic hydrogenation proceeding via nitroso and hydroxylamine intermediates.',
        workupAndPurification: 'Filter catalyst through a Celite pad under N2 blanket; keep filtrate protected from air oxidation.',
        safetyPrecautions: [
          'Pyrophoric catalyst hazard: never allow Pd/C filter cake to dry in air; keep wet with water or ethanol.',
          'Purge all headspace oxygen with nitrogen prior to introducing hydrogen gas to prevent explosive mixtures.',
          '4-Aminophenol is a skin sensitizer and methemoglobinemia agent; handle under inert atmosphere.',
        ],
        hazardLevel: 'High',
      },
      {
        stepNumber: 3,
        reactionType: 'Chemoselective N-Acetylation',
        intermediateName: 'Paracetamol (N-(4-hydroxyphenyl)acetamide)',
        reagents: 'Acetic anhydride (1.15 eq)',
        solvent: 'Water / Glacial Acetic Acid trace',
        catalyst: 'None (amine nucleophilicity exceeds phenol)',
        temperature: '50–60 °C then cool to 5 °C',
        duration: '45 minutes',
        atmosphere: 'Ambient / dry condenser',
        reactionConditions: 'Suspend 4-aminophenol in warm water (50 °C), add acetic anhydride portionwise, heat briefly then chill for crystallization',
        yieldEstimate: '98%',
        description: 'Selective N-acylation of the nucleophilic aniline nitrogen over the phenolic hydroxyl to yield pharmaceutical-grade paracetamol.',
        mechanismSummary: 'Nucleophilic acyl substitution via tetrahedral intermediate collapse releasing acetic acid byproduct.',
        workupAndPurification: 'Vacuum filtration, cold water wash, and recrystallization from ethanol/water with decolorizing charcoal (MP 169–171 °C).',
        safetyPrecautions: [
          'Acetic anhydride is a lachrymator and corrosive moisture-sensitive reagent—dispense in fume hood.',
          'Quench excess acetic anhydride slowly with cold water before disposing of mother liquor.',
          'Verify absence of residual 4-aminophenol impurity (<50 ppm per USP/Ph. Eur. limit).',
        ],
        hazardLevel: 'Moderate',
      },
    ],
  },
  aspirin: {
    compoundName: 'Aspirin (Acetylsalicylic Acid)',
    iupacName: '2-acetoxybenzoic acid',
    formula: 'C9H8O4',
    smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O',
    estimatedDifficulty: 'Accessible (1-3 steps)',
    overallYield: '84% overall',
    startingMaterials: ['Sodium Phenoxide', 'Carbon Dioxide (CO2)', 'Acetic Anhydride'],
    generalLabSafety: [
      'Maintain strictly anhydrous conditions during O-acetylation to prevent hydrolysis.',
      'Use thermal gloves and pressure-rated reactors during Kolbe-Schmitt carboxylation.',
    ],
    sourceType: 'compendial-reference',
    syntheticSteps: [
      {
        stepNumber: 1,
        reactionType: 'Kolbe-Schmitt Carboxylation',
        intermediateName: 'Salicylic Acid',
        reagents: 'NaOH (1 eq), CO2 (100 atm), followed by H2SO4 acidification',
        solvent: 'Neat dry sodium phenoxide melt, then aqueous H2SO4 workup',
        catalyst: 'Chelated Na+ counterion directs ortho attack',
        temperature: '125–150 °C',
        duration: '3 hours',
        atmosphere: 'Pressurized CO2 (80–100 atm)',
        reactionConditions: 'High-pressure autoclave heating of dry sodium phenoxide under CO2 followed by acidic precipitation',
        yieldEstimate: '91%',
        description: 'Ortho-selective electrophilic carboxylation of phenoxide ion converting phenol directly into salicylic acid.',
        mechanismSummary: 'Six-membered chelated transition state between Na+, phenoxide oxygen, and CO2 favors ortho C-C bond formation.',
        workupAndPurification: 'Acidify aqueous sodium salicylate with H2SO4 to pH 2, collect white needles, and dry under vacuum.',
        safetyPrecautions: [
          'High-pressure gas hazard: inspect autoclave pressure relief valves before pressurizing with CO2.',
          'Phenol causes severe chemical burns; keep polyethylene glycol 400 wash nearby.',
        ],
        hazardLevel: 'High',
      },
      {
        stepNumber: 2,
        reactionType: 'Acid-Catalyzed O-Acetylation',
        intermediateName: 'Acetylsalicylic Acid (Aspirin)',
        reagents: 'Acetic anhydride (1.4 eq)',
        solvent: 'Neat Ac2O (or EtOAc co-solvent)',
        catalyst: '85% H3PO4 or conc. H2SO4 (3–5 drops)',
        temperature: '85 °C (water bath) then 0 °C crystallization',
        duration: '20 minutes',
        atmosphere: 'Dry air with CaCl2 drying tube',
        reactionConditions: 'Heat salicylic acid with acetic anhydride and acid catalyst at 85 °C for 20 min, then add cold water to decompose excess Ac2O',
        yieldEstimate: '92%',
        description: 'Esterification of the phenolic hydroxyl group of salicylic acid to form acetylsalicylic acid.',
        mechanismSummary: 'Acid protonates acetic anhydride carbonyl oxygen, accelerating nucleophilic attack by the phenolic -OH.',
        workupAndPurification: 'Decompose residual anhydride with ice-cold water, filter crystals, and recrystallize from EtOH/water (<60 °C to avoid hydrolysis).',
        safetyPrecautions: [
          'Exothermic water quench: add cold water drop-by-drop once flask cools below 50 °C.',
          'Acetic anhydride vapor causes severe eye and respiratory tract irritation.',
          'Confirm purity via FeCl3 test (absence of violet color indicates no free salicylic acid).',
        ],
        hazardLevel: 'Moderate',
      },
    ],
  },
  atorvastatin: {
    compoundName: 'Atorvastatin Calcium',
    iupacName: '(3R,5R)-7-[2-(4-fluorophenyl)-3-phenyl-4-(phenylcarbamoyl)-5-propan-2-ylpyrrol-1-yl]-3,5-dihydroxyheptanoic acid;calcium',
    formula: 'C66H68CaF2N4O10',
    smiles: 'CC(C)C1=C(C(=C(N1CCC(CC(CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4',
    estimatedDifficulty: 'Moderate (4-6 steps)',
    overallYield: '58% overall',
    startingMaterials: ['4-Fluoro-alpha-diketone Precursor', 'Chiral (4R,6R)-Acetonide Side-Chain Amine', 'Calcium Acetate'],
    generalLabSafety: [
      'Monitor chiral centers by chiral HPLC to verify (3R,5R) enantiomeric excess >99.5%.',
      'Use closed-system transfer for pivalic acid and THF solvents.',
    ],
    sourceType: 'compendial-reference',
    syntheticSteps: [
      {
        stepNumber: 1,
        reactionType: 'Stetter 1,4-Addition',
        intermediateName: '1,4-Diketone Intermediate',
        reagents: '4-Fluorobenzaldehyde, alpha,beta-unsaturated ketoamide, Et3N',
        solvent: 'Ethanol / Isopropanol',
        catalyst: 'Thiazolium salt N-heterocyclic carbene (NHC) catalyst (5 mol%)',
        temperature: '75 °C (reflux)',
        duration: '12 hours',
        atmosphere: 'Nitrogen (N2)',
        reactionConditions: 'Thiazolium-catalyzed umpolung conjugate addition under anhydrous N2',
        yieldEstimate: '84%',
        description: 'Constructs the substituted 1,4-diketone framework bearing the 4-fluorophenyl and phenylcarbamoyl rings.',
        mechanismSummary: 'NHC reverses polarity of 4-fluorobenzaldehyde (Breslow intermediate) for conjugate addition.',
        workupAndPurification: 'Distill solvent under reduced pressure and recrystallize from heptane/ethyl acetate.',
        safetyPrecautions: [
          'Fluorinated benzaldehyde and thiazolium salts may cause sensitization; handle in fume hood.',
          'Triethylamine is flammable and corrosive—ensure grounded glassware.',
        ],
        hazardLevel: 'Moderate',
      },
      {
        stepNumber: 2,
        reactionType: 'Paal-Knorr Pyrrole Cyclocondensation',
        intermediateName: 'Protected Pyrrole Acetonide Ester',
        reagents: 'Chiral (4R,6R)-tert-butyl 2-(6-(2-aminoethyl)-2,2-dimethyl-1,3-dioxan-4-yl)acetate, Pivalic acid',
        solvent: 'Heptane / Toluene / THF (4:1:1)',
        catalyst: 'Pivalic acid (0.5 eq)',
        temperature: '85–95 °C (azeotropic Dean-Stark)',
        duration: '24 hours',
        atmosphere: 'Nitrogen (N2)',
        reactionConditions: 'Dean-Stark azeotropic water removal in heptane/toluene with pivalic acid acid-catalysis',
        yieldEstimate: '86%',
        description: 'Condenses the chiral diol-protected primary amine with the 1,4-diketone to forge the penta-substituted pyrrole core.',
        mechanismSummary: 'Imine formation, enamine tautomerization, intramolecular ring closure, and dehydration driven by aromatic stabilization.',
        workupAndPurification: 'Wash organic layer with aq. NaOH and brine; concentrate and crystallize from isopropanol.',
        safetyPrecautions: [
          'Flammable solvent mixture (heptane/toluene) at reflux: eliminate ignition sources and use heating mantles only.',
          'Toluene reproductive toxicity hazard—use closed ventilation.',
        ],
        hazardLevel: 'Moderate',
      },
      {
        stepNumber: 3,
        reactionType: 'Acidic Acetonide Cleavage & Ester Saponification',
        intermediateName: 'Atorvastatin Sodium Salt',
        reagents: '1) Aq. HCl (1.5 M); 2) NaOH (2.2 eq)',
        solvent: 'Methanol / Water',
        catalyst: 'HCl (acetonide hydrolysis)',
        temperature: '25–35 °C',
        duration: '6 hours',
        atmosphere: 'Nitrogen (N2) to prevent oxidative degradation',
        reactionConditions: 'Two-stage hydrolysis: mild HCl deprotects 1,3-dioxane diol, followed by NaOH hydrolysis of tert-butyl ester',
        yieldEstimate: '91%',
        description: 'Reveals the biologically essential (3R,5R)-dihydroxyheptanoic acid pharmacophore (mevalonate mimic).',
        mechanismSummary: 'Acid-catalyzed ketal hydrolysis followed by hydroxide cleavage yielding water-soluble sodium carboxylate.',
        workupAndPurification: 'Extract neutral organic impurities with MTBE before advancing aqueous sodium salt directly.',
        safetyPrecautions: [
          'Avoid prolonged acid exposure or elevated heat (>40 °C) to prevent lactonization byproduct formation.',
          'MTBE is highly volatile and flammable; quench vapors in fume hood.',
        ],
        hazardLevel: 'Low',
      },
      {
        stepNumber: 4,
        reactionType: 'Calcium Salt Metathesis & Polymorph Crystallization',
        intermediateName: 'Atorvastatin Calcium Trihydrate (Form I)',
        reagents: 'Calcium acetate monohydrate (0.55 eq)',
        solvent: 'Water / Ethanol (seeded)',
        catalyst: 'Form I crystal seeds',
        temperature: '45–50 °C then controlled cool to 15 °C',
        duration: '4 hours',
        atmosphere: 'Ambient / filtered nitrogen dry',
        reactionConditions: 'Controlled dropwise addition of aq. Ca(OAc)2 at 48 °C with crystalline Form I seeding',
        yieldEstimate: '89%',
        description: 'Precipitates the thermodynamically stable crystalline trihydrate calcium salt (2:1 API:Ca2+).',
        mechanismSummary: 'Ionic metathesis driven by low aqueous solubility of crystalline atorvastatin calcium trihydrate.',
        workupAndPurification: 'Isolate crystalline cake by Nutsche filtration and vacuum-dry at 45 °C (<4% moisture specification).',
        safetyPrecautions: [
          'Potent API dust hazard (OEB-3): wear P100/FFP3 particulate respirator during dry milling and sieving.',
          'Control drying temperature strictly to preserve trihydrate crystal lattice.',
        ],
        hazardLevel: 'Low',
      },
    ],
  },
  ibuprofen: {
    compoundName: 'Ibuprofen (BHC Green 3-Step Route)',
    iupacName: '(RS)-2-(4-(2-methylpropyl)phenyl)propanoic acid',
    formula: 'C13H18O2',
    smiles: 'CC(C)CC1=CC=C(C=C1)C(C)C(=O)O',
    estimatedDifficulty: 'Accessible (1-3 steps)',
    overallYield: '77% atom-economic route',
    startingMaterials: ['Isobutylbenzene', 'Acetic Anhydride', 'Carbon Monoxide (CO)'],
    generalLabSafety: [
      'Anhydrous HF and CO require specialized closed-loop industrial Scrubbers and CO gas detectors.',
      'Handle Raney/Pd hydrogenation catalysts strictly wet under inert gas.',
    ],
    sourceType: 'compendial-reference',
    syntheticSteps: [
      {
        stepNumber: 1,
        reactionType: 'Friedel-Crafts Acylation (HF Solvent/Catalyst)',
        intermediateName: '4-Isobutylacetophenone',
        reagents: 'Acetic anhydride (1.05 eq)',
        solvent: 'Anhydrous Liquid HF (recyclable solvent & catalyst)',
        catalyst: 'HF (99% recovered & recycled)',
        temperature: '20 °C',
        duration: '2 hours',
        atmosphere: 'Closed PTFE/Monel pressure reactor',
        reactionConditions: 'Acylation in anhydrous HF achieving 96% para selectivity with full catalyst recycling',
        yieldEstimate: '94%',
        description: 'Installs the acetyl handle para to the isobutyl chain without generating stoichiometric AlCl3 waste.',
        mechanismSummary: 'Acylium ion formation in superacidic HF followed by para-selective electrophilic aromatic substitution.',
        workupAndPurification: 'Distill off HF for reuse; vacuum fractional distillation yields pure 4-isobutylacetophenone.',
        safetyPrecautions: [
          'EXTREME HAZARD: Anhydrous HF causes deep, delayed tissue necrosis and systemic hypocalcemia—keep calcium gluconate gel immediately accessible.',
          'Use Monel or PTFE-lined apparatus only; HF etches borosilicate glass.',
        ],
        hazardLevel: 'High',
      },
      {
        stepNumber: 2,
        reactionType: 'Catalytic Ketone Hydrogenation',
        intermediateName: '1-(4-Isobutylphenyl)ethanol',
        reagents: 'H2 gas (15 bar)',
        solvent: 'Ethanol / Neat',
        catalyst: 'Raney Nickel (5 wt%)',
        temperature: '60 °C',
        duration: '3 hours',
        atmosphere: 'Pressurized H2 (15 bar)',
        reactionConditions: 'High-pressure slurry hydrogenation reducing aryl ketone cleanly to secondary benzylic alcohol',
        yieldEstimate: '95%',
        description: 'Reduces 4-isobutylacetophenone quantitatively to the secondary benzylic alcohol.',
        mechanismSummary: 'Heterogeneous hydride addition on activated nickel surface.',
        workupAndPurification: 'Filter Raney Ni under N2 blanket and transfer crude alcohol directly to carbonylation.',
        safetyPrecautions: [
          'Raney Nickel is spontaneously pyrophoric when dry—always keep submerged under water or ethanol.',
          'Vent reactor hydrogen cleanly via flame-arrested stack.',
        ],
        hazardLevel: 'High',
      },
      {
        stepNumber: 3,
        reactionType: 'Palladium-Catalyzed Carbonylation',
        intermediateName: 'Ibuprofen (Racemic)',
        reagents: 'Carbon monoxide (CO, 50 atm), HCl / H2O',
        solvent: '2-Butanone / Aqueous HCl',
        catalyst: 'PdCl2(PPh3)2 (0.2 mol%)',
        temperature: '130 °C',
        duration: '2 hours',
        atmosphere: 'Pressurized CO (50 atm)',
        reactionConditions: 'Pd(II)/phosphine-catalyzed benzylic carbonylation directly yielding carboxylic acid with 100% atom economy on CO',
        yieldEstimate: '86%',
        description: 'Converts the benzylic alcohol directly into the alpha-arylpropionic acid pharmacophore.',
        mechanismSummary: 'Benzylic chloride formation, oxidative addition to Pd(0), migratory CO insertion, and reductive hydrolysis.',
        workupAndPurification: 'Recycle Pd catalyst, extract into aqueous base, acidify, and recrystallize from hexane (MP 75–77 °C).',
        safetyPrecautions: [
          'TOXIC GAS HAZARD: Carbon monoxide (CO) is odorless and lethal—operate only inside alarmed CO-monitored fume enclosure.',
          'High pressure & temperature require bursting-disc rated autoclave.',
        ],
        hazardLevel: 'High',
      },
    ],
  },
  ciprofloxacin: {
    compoundName: 'Ciprofloxacin Hydrochloride',
    iupacName: '1-cyclopropyl-6-fluoro-4-oxo-7-(piperazin-1-yl)-1,4-dihydroquinoline-3-carboxylic acid',
    formula: 'C17H18FN3O3',
    smiles: 'O=C(O)C1=CN(C2CC2)C3=CC(N4CCNCC4)=C(F)C=C3C1=O',
    estimatedDifficulty: 'Moderate (4-6 steps)',
    overallYield: '62% overall',
    startingMaterials: ['2,4-Dichloro-5-fluorobenzoyl chloride', 'Ethyl 3-(dimethylamino)acrylate', 'Cyclopropylamine', 'Piperazine'],
    generalLabSafety: [
      'Observe photostability precautions: quinoline intermediates and ciprofloxacin are light-sensitive.',
      'Control exothermic base/cyclopropylamine additions with chilled glycol baths.',
    ],
    sourceType: 'compendial-reference',
    syntheticSteps: [
      {
        stepNumber: 1,
        reactionType: 'Beta-Keto Ester / Enaminoate Condensation',
        intermediateName: 'Ethyl 2-(2,4-dichloro-5-fluorobenzoyl)-3-(dimethylamino)acrylate',
        reagents: 'Ethyl 3-(dimethylamino)acrylate, Et3N',
        solvent: 'Toluene',
        catalyst: 'Et3N base',
        temperature: '80 °C',
        duration: '4 hours',
        atmosphere: 'Nitrogen (N2)',
        reactionConditions: 'Acylation of enaminoate ester in dry toluene removing Et3N·HCl precipitate',
        yieldEstimate: '89%',
        description: 'Builds the functionalized acrylate precursor ready for cyclopropylamine exchange.',
        mechanismSummary: 'Acyl substitution at the nucleophilic beta-carbon of the enaminoate.',
        workupAndPurification: 'Filter triethylamine hydrochloride salt and concentrate filtrate.',
        safetyPrecautions: [
          'Benzoyl chloride precursor is corrosive and moisture-reactive—avoid contact with water.',
        ],
        hazardLevel: 'Moderate',
      },
      {
        stepNumber: 2,
        reactionType: 'Amine Exchange & Intramolecular SNAr Quinolone Cyclization',
        intermediateName: 'Ethyl 7-chloro-1-cyclopropyl-6-fluoro-4-oxoquinolone-3-carboxylate',
        reagents: '1) Cyclopropylamine (1.05 eq); 2) K2CO3 (1.5 eq)',
        solvent: 'DMF or DMSO',
        catalyst: 'K2CO3 base',
        temperature: '25 °C then 110 °C',
        duration: '5 hours',
        atmosphere: 'Nitrogen (N2)',
        reactionConditions: 'Michael addition-elimination with cyclopropylamine followed by K2CO3-promoted ortho-chloro displacement',
        yieldEstimate: '81%',
        description: 'Forges the bicyclic 6-fluoroquinolone core with the essential N-1 cyclopropyl substituent.',
        mechanismSummary: 'Conjugate addition-elimination followed by base-mediated intramolecular nucleophilic aromatic substitution.',
        workupAndPurification: 'Pour into ice water, filter off-white quinolone ester, and wash with cold ethanol.',
        safetyPrecautions: [
          'Cyclopropylamine is volatile (BP 49 °C) and highly flammable—keep chilled before dosing.',
          'DMF can penetrate skin and carry dissolved intermediates; double-glove.',
        ],
        hazardLevel: 'Moderate',
      },
      {
        stepNumber: 3,
        reactionType: 'Regioselective C-7 SNAr Piperazine Coupling & Hydrolysis',
        intermediateName: 'Ciprofloxacin Free Base / HCl',
        reagents: 'Anhydrous Piperazine (3 eq), followed by aq. HCl / NaOH pH adjustment',
        solvent: 'DMSO / Pyridine or NMP, then EtOH/HCl',
        catalyst: 'Excess piperazine acts as nucleophile and HCl scavenger',
        temperature: '120 °C then 80 °C hydrolysis',
        duration: '6 hours',
        atmosphere: 'Nitrogen (protected from UV light)',
        reactionConditions: 'Regioselective nucleophilic substitution of C-7 chlorine over C-6 fluorine, followed by ester hydrolysis and HCl salt formation',
        yieldEstimate: '86%',
        description: 'Installs the C-7 basic piperazine ring required for bacterial cell wall penetration and zwitterionic balance.',
        mechanismSummary: 'Electron-withdrawing C-4 ketone activates C-7 selectively via para conjugation.',
        workupAndPurification: 'Recrystallize monohydrochloride monohydrate from aqueous ethanol in amber glassware.',
        safetyPrecautions: [
          'Piperazine is a corrosive respiratory sensitizer; weigh inside containment hood.',
          'Wrap reaction vessels in amber foil to prevent UV-induced C-6 defluorination.',
        ],
        hazardLevel: 'Moderate',
      },
    ],
  },
  metformin: {
    compoundName: 'Metformin Hydrochloride',
    iupacName: '1,1-dimethylbiguanide hydrochloride',
    formula: 'C4H11N5·HCl',
    smiles: 'CN(C)C(=N)NC(=N)N',
    estimatedDifficulty: 'Accessible (1-3 steps)',
    overallYield: '89%',
    startingMaterials: ['Dicyandiamide (2-Cyanoguanidine)', 'Dimethylamine Hydrochloride'],
    generalLabSafety: [
      'Control exothermic biguanide fusion carefully around 135–145 °C.',
      'Ensure anhydrous purge when venting residual dimethylamine.',
    ],
    sourceType: 'compendial-reference',
    syntheticSteps: [
      {
        stepNumber: 1,
        reactionType: 'Thermal Biguanide Addition Condensation',
        intermediateName: 'Crude Metformin Hydrochloride',
        reagents: 'Dimethylamine hydrochloride (1.05 eq), Dicyandiamide (1.0 eq)',
        solvent: 'Xylene or Neat Fusion Melt',
        catalyst: 'None (thermal nucleophilic nitrile addition)',
        temperature: '135–145 °C',
        duration: '3 hours',
        atmosphere: 'Dry air / N2 with acid scrubber',
        reactionConditions: 'Reflux in xylene or heat molten mixture at 140 °C until nitrile IR band (2160 cm-1) disappears',
        yieldEstimate: '93%',
        description: 'Nucleophilic attack of dimethylamine across the nitrile carbon of dicyandiamide produces the biguanide HCl salt.',
        mechanismSummary: 'Protonation of nitrile by HCl salt activates electrophilic addition of secondary amine.',
        workupAndPurification: 'Cool reaction mass, decant xylene, and wash crystalline cake with cold acetone.',
        safetyPrecautions: [
          'Elevated melt temperature (145 °C): avoid hot spots using oil bath with thermocouple feedback.',
          'Dimethylamine gas liberation has strong ammonia odor and is flammable—route vent through HCl scrubber.',
        ],
        hazardLevel: 'Moderate',
      },
      {
        stepNumber: 2,
        reactionType: 'Compendial Recrystallization & Impurity Purge',
        intermediateName: 'Metformin Hydrochloride (USP/BP)',
        reagents: 'Activated charcoal, Isopropanol / Water',
        solvent: '85% Aqueous Isopropanol',
        catalyst: 'None',
        temperature: '75 °C dissolve -> 5 °C crystallize',
        duration: '2 hours',
        atmosphere: 'Ambient',
        reactionConditions: 'Hot filtration through charcoal followed by controlled cooling ramp to 5 °C',
        yieldEstimate: '96%',
        description: 'Removes trace cyanoguanidine (<0.02%) and melamine-related impurities to meet pharmacopeial purity.',
        mechanismSummary: 'Differential solubility crystallization isolates pure white monoclinic crystals.',
        workupAndPurification: 'Vacuum dry at 60 °C (MP 222–226 °C); verify loss on drying <0.5%.',
        safetyPrecautions: [
          'Isopropanol vapors are flammable; use spark-free filtration and drying oven.',
        ],
        hazardLevel: 'Low',
      },
    ],
  },
  empagliflozin: {
    compoundName: 'Empagliflozin / SGLT2 C-Glucoside Scaffold',
    iupacName: '(2S,3R,4R,5S,6R)-2-[4-chloro-3-[[4-[(3S)-oxolan-3-yl]oxyphenyl]methyl]phenyl]-6-(hydroxymethyl)oxane-3,4,5-triol',
    formula: 'C23H27ClO7',
    smiles: 'ClC1=CC=C(C=C1CC2=CC=C(O[C@H]3CCOC3)C=C2)[C@H]4O[C@H](CO)[C@@H](O)[C@H](O)[C@H]4O',
    estimatedDifficulty: 'Moderate (4-6 steps)',
    overallYield: '54% overall',
    startingMaterials: ['2-Chloro-5-iodobenzoyl chloride', 'Fluorobenzene / (S)-3-Hydroxytetrahydrofuran', 'Per-TMS-D-Gluconolactone'],
    generalLabSafety: [
      'n-BuLi is pyrophoric on exposure to air or moisture—use strict Schlenk/cannula air-free techniques.',
      'Cool cryogenic -78 °C dry-ice/acetone baths prior to organolithium addition.',
    ],
    sourceType: 'compendial-reference',
    syntheticSteps: [
      {
        stepNumber: 1,
        reactionType: 'Friedel-Crafts Acylation',
        intermediateName: '4-Chloro-3-iodophenyl Aryl Ketone',
        reagents: 'AlCl3 (1.2 eq), Fluorobenzene',
        solvent: 'Dichloromethane (CH2Cl2)',
        catalyst: 'Anhydrous AlCl3 (Lewis Acid)',
        temperature: '0 °C to 25 °C',
        duration: '4 hours',
        atmosphere: 'Dry Nitrogen (N2)',
        reactionConditions: 'Portionwise AlCl3 addition at 0 °C followed by ambient stirring',
        yieldEstimate: '88%',
        description: 'Couples 2-chloro-5-iodobenzoyl chloride with aryl ring to establish the diaryl ketone core.',
        mechanismSummary: 'Lewis-acid activation generates acylium ion for regioselective para acylation.',
        workupAndPurification: 'Quench cautiously over crushed ice/2M HCl, extract with CH2Cl2, and recrystallize.',
        safetyPrecautions: [
          'Exothermic HCl gas evolution on aqueous quench—quench slowly over ice in fume hood.',
          'CH2Cl2 is a suspect carcinogen and penetrates nitrile gloves rapidly; use Viton or butyl gloves.',
        ],
        hazardLevel: 'High',
      },
      {
        stepNumber: 2,
        reactionType: 'Lewis Acid-Promoted Silane Reduction',
        intermediateName: 'Diarylmethane Intermediate',
        reagents: 'Et3SiH (2.5 eq), BF3·OEt2 (2.2 eq)',
        solvent: 'Acetonitrile / CH2Cl2 (2:1)',
        catalyst: 'BF3·OEt2',
        temperature: '10 °C to 35 °C',
        duration: '3.5 hours',
        atmosphere: 'Dry Nitrogen (N2)',
        reactionConditions: 'Dropwise addition of BF3·OEt2 to chilled ketone/triethylsilane solution',
        yieldEstimate: '92%',
        description: 'Chemoselective ionic deoxygenation converting the diaryl ketone cleanly to the methylene bridge.',
        mechanismSummary: 'Successive hydride transfers from Et3SiH onto oxocarbenium and benzylic carbocation intermediates.',
        workupAndPurification: 'Quench with saturated aq. NaHCO3, separate phases, and purify over short silica plug.',
        safetyPrecautions: [
          'BF3·OEt2 fumes vigorously on contact with moist air and hydrolyzes to HF/boric acid—handle under N2.',
          'Triethylsilane can generate trace H2 gas; vent reaction flask gently.',
        ],
        hazardLevel: 'High',
      },
      {
        stepNumber: 3,
        reactionType: 'Cryogenic Halogen-Lithium Exchange & C-Glycosylation',
        intermediateName: 'Methyl O-Glycoside Anomer Mixture',
        reagents: 'n-BuLi (2.5 M in hexanes, 1.05 eq), Per-TMS-gluconolactone, then MeSO3H / MeOH',
        solvent: 'Anhydrous THF / Toluene (1:1)',
        catalyst: 'Methanesulfonic acid (for ketalization & TMS cleavage)',
        temperature: '-78 °C (cryogenic) -> -20 °C',
        duration: '3 hours',
        atmosphere: 'Strict Argon / Anhydrous Schlenk line',
        reactionConditions: 'Maintain internal temperature strictly <= -72 °C during n-BuLi lithium-halogen exchange',
        yieldEstimate: '76%',
        description: 'Installs the C-C bond at C-1 of D-gluconolactone via aryllithium addition.',
        mechanismSummary: 'Regioselective iodine-lithium exchange followed by 1,2-addition into lactone carbonyl.',
        workupAndPurification: 'Quench with MeSO3H in MeOH at -78 °C to cleave TMS ethers and form methyl lactol.',
        safetyPrecautions: [
          'PYROPHORIC & CRYOGENIC HAZARD: n-BuLi ignites spontaneously in humid air. Use oven-dried glassware, flame-resistant lab coat, face shield, and dry sand/Class D extinguisher nearby.',
          'Cryogenic acetone/dry-ice splash protection required.',
        ],
        hazardLevel: 'Pyrophoric/Cryogenic',
      },
      {
        stepNumber: 4,
        reactionType: 'Stereoselective Beta-Anomeric Silane Reduction',
        intermediateName: 'Beta-C-Aryl Glucoside (Target)',
        reagents: 'Et3SiH (3.0 eq), BF3·OEt2 (2.5 eq)',
        solvent: 'CH2Cl2 / MeCN (1:1)',
        catalyst: 'BF3·OEt2',
        temperature: '-30 °C to 0 °C',
        duration: '2 hours',
        atmosphere: 'Dry Nitrogen (N2)',
        reactionConditions: 'Low-temperature axial hydride delivery yields >98:2 beta-anomer selectivity',
        yieldEstimate: '87%',
        description: 'Stereoselectively reduces the anomeric methoxy group to furnish the biologically active beta-C-glucoside.',
        mechanismSummary: 'Oxocarbenium chair transition state favors axial hydride attack via Woerpel-type stereoelectronic control.',
        workupAndPurification: 'Quench with aq. NaHCO3, crystallize final API from ethanol/heptane.',
        safetyPrecautions: [
          'Wear full splash protection and handle BF3·OEt2 strictly in fume hood.',
          'Test final crystalline product by chiral HPLC & NMR for alpha-anomer <0.5%.',
        ],
        hazardLevel: 'High',
      },
    ],
  },
};

/**
 * Enriches any ProposedRetrosynthesisStep with parsed solvent, reaction conditions,
 * and chemical-hazard-aware safety precautions so every node inspector displays rich data.
 */
export function enrichSynthesisStep(step: ProposedRetrosynthesisStep): ProposedRetrosynthesisStep {
  const reagentsText = step.reagents || '';
  const combined = `${step.reactionType} ${reagentsText} ${step.description}`.toLowerCase();

  // Derive solvent if not explicitly present
  let solvent = step.solvent;
  if (!solvent) {
    if (combined.includes('ch2cl2') || combined.includes('dcm')) solvent = 'Dichloromethane (CH2Cl2)';
    else if (combined.includes('thf')) solvent = 'Anhydrous Tetrahydrofuran (THF)';
    else if (combined.includes('dioxane')) solvent = '1,4-Dioxane / H2O';
    else if (combined.includes('mecn') || combined.includes('acetonitrile')) solvent = 'Acetonitrile (MeCN)';
    else if (combined.includes('etoh') || combined.includes('ethanol')) solvent = 'Ethanol (EtOH)';
    else if (combined.includes('meoh') || combined.includes('methanol')) solvent = 'Methanol (MeOH)';
    else if (combined.includes('t-buoh')) solvent = 'tert-Butanol (t-BuOH)';
    else if (combined.includes('dmf')) solvent = 'N,N-Dimethylformamide (DMF)';
    else if (combined.includes('dmso')) solvent = 'Dimethyl Sulfoxide (DMSO)';
    else if (combined.includes('acoh') || combined.includes('acetic acid')) solvent = 'Glacial Acetic Acid';
    else if (combined.includes('isopropanol')) solvent = 'Isopropanol / Water';
    else solvent = 'Anhydrous Polar Aprotic / Organic Medium';
  }

  // Derive temperature & conditions if not explicitly present
  let temperature = step.temperature;
  if (!temperature) {
    const tempMatch = reagentsText.match(/(-?\d+\s*°C(?:\s*to\s*(?:RT|-?\d+\s*°C))?)/i);
    if (tempMatch) temperature = tempMatch[1];
    else if (combined.includes('reflux')) temperature = 'Reflux (solvent boiling point)';
    else if (combined.includes('-78')) temperature = '-78 °C (Dry Ice / Acetone)';
    else if (combined.includes('rt') || combined.includes('room')) temperature = '20–25 °C (Ambient)';
    else temperature = '25–80 °C (Controlled thermal jacket)';
  }

  const reactionConditions =
    step.reactionConditions ||
    `Solvent: ${solvent} · Temp: ${temperature} · Atmosphere: ${
      step.atmosphere || (combined.includes('h2') ? 'H2 (N2-purged)' : combined.includes('buli') || combined.includes('pd') ? 'Inert Ar / N2' : 'Dry N2 blanket')
    }`;

  // Derive chemical safety precautions automatically if not supplied
  let safetyPrecautions = step.safetyPrecautions && step.safetyPrecautions.length > 0 ? step.safetyPrecautions : [];
  let hazardLevel = step.hazardLevel || 'Moderate';

  if (safetyPrecautions.length === 0) {
    const precautions: string[] = [];
    if (combined.includes('buli') || combined.includes('-78')) {
      hazardLevel = 'Pyrophoric/Cryogenic';
      precautions.push(
        'PYROPHORIC ORGANOLITHIUM HAZARD: n-BuLi/t-BuLi ignites spontaneously in humid air—use oven-dried glassware, strict Schlenk technique, and keep Class D / dry sand extinguisher within reach.'
      );
      precautions.push(
        'CRYOGENIC SAFETY: Pre-cool flask to -78 °C using dry-ice/acetone bath and wear cryogenic gloves + face shield.'
      );
    }
    if (combined.includes('h2') || combined.includes('pd/c') || combined.includes('hydrogenation') || combined.includes('hydrogenolysis')) {
      if (hazardLevel !== 'Pyrophoric/Cryogenic') hazardLevel = 'High';
      precautions.push(
        'PYROPHORIC CATALYST & FLAMMABLE GAS: Purge vessel 3x with N2 before charging H2; never let Pd/C filter cake dry out in air.'
      );
    }
    if (combined.includes('alcl3') || combined.includes('bf3') || combined.includes('hcl') || combined.includes('hf')) {
      if (hazardLevel === 'Moderate') hazardLevel = 'High';
      precautions.push(
        'CORROSIVE LEWIS / MINERAL ACID: Fumes on moisture contact and evolves corrosive HCl/HF gas—work exclusively inside fume hood with acid scrubber.'
      );
    }
    if (combined.includes('pd(') || combined.includes('pd2(') || combined.includes('suzuki') || combined.includes('buchwald')) {
      precautions.push(
        'HEAVY METAL & AIR-SENSITIVE CATALYSIS: Degas solvents via freeze-pump-thaw or N2 sparging; segregate Pd-contaminated aqueous waste for heavy-metal recovery.'
      );
    }
    if (combined.includes('nbs') || combined.includes('aibn') || combined.includes('radical')) {
      precautions.push(
        'RADICAL INITIATOR / EXOTHERM RISK: AIBN decomposes thermally above 60 °C liberating N2 gas—avoid overheating or sealed glass confinement.'
      );
    }
    if (precautions.length === 0) {
      hazardLevel = 'Moderate';
      precautions.push(
        'Standard chemical fume hood containment required with chemical splash goggles, nitrile gloves, and flame-resistant lab coat.'
      );
      precautions.push(
        'Monitor reaction progress by TLC/LC-MS before aqueous quench and segregate halogenated vs. non-halogenated waste streams.'
      );
    }
    safetyPrecautions = precautions;
  }

  return {
    ...step,
    solvent,
    temperature,
    duration: step.duration || '2–6 hours',
    atmosphere:
      step.atmosphere ||
      (combined.includes('h2')
        ? 'Hydrogen (N2-purged)'
        : combined.includes('buli') || combined.includes('pd') || combined.includes('bf3')
        ? 'Anhydrous Nitrogen / Argon'
        : 'Dry Nitrogen Blanket'),
    reactionConditions,
    safetyPrecautions,
    hazardLevel,
    intermediateName: step.intermediateName || `Step ${step.stepNumber} Product`,
    workupAndPurification:
      step.workupAndPurification ||
      'Controlled quench, phase extraction, drying over anhydrous Na2SO4, and flash chromatography / recrystallization.',
  };
}

export function findPresetSynthesisRoute(nameOrSmiles: string): ChemicalSynthesisRoute | null {
  const q = (nameOrSmiles || '').toLowerCase();
  if (!q) return null;
  if (q.includes('paracetamol') || q.includes('acetaminophen')) return PRESET_SYNTHESIS_ROUTES.paracetamol;
  if (q.includes('aspirin') || q.includes('acetylsalicylic')) return PRESET_SYNTHESIS_ROUTES.aspirin;
  if (q.includes('atorvastatin') || q.includes('lipitor')) return PRESET_SYNTHESIS_ROUTES.atorvastatin;
  if (q.includes('ibuprofen')) return PRESET_SYNTHESIS_ROUTES.ibuprofen;
  if (q.includes('ciprofloxacin')) return PRESET_SYNTHESIS_ROUTES.ciprofloxacin;
  if (q.includes('metformin')) return PRESET_SYNTHESIS_ROUTES.metformin;
  if (q.includes('empagliflozin') || q.includes('sglt2') || q.includes('rx-701')) return PRESET_SYNTHESIS_ROUTES.empagliflozin;
  return null;
}
