# Oligarchy — Component Visual Reference

Purpose: give art agents and future contributors a shared visual language for the campus components. The game is bright and stylised, but each object should read as the real thing at a glance: correct silhouette, local materials, realistic colors and a few distinctive details. Do not copy brand logos or trademarks into the art.

## 1. GPU Racks and Compute

### NVIDIA DGX H100 / H200 (8U node)
- 8U rackmount chassis, dark/black front, 19-inch width; four nodes fill a 42U rack.
- Front bezel with power button, ID button and status LEDs (green = power, blue = ID, amber = fault).
- Six hot-swap PSUs at the rear; air-cooled front-to-back airflow.
- Game cue: dark graphite cabinet with gold (H100) or orange (H200) trim, sled handles and LED accents.
- Sources: https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html · https://www.servethehome.com/supermicro-sys-821ge-tnhr-8x-nvidia-h200-gpu-air-cooled-bluefield-intel-xeon-astera-broadcom

### NVIDIA HGX B200 (8U–10U node)
- Large 8-GPU baseboard with very tall heatsinks; 8U or 10U chassis depending on vendor.
- Front drive bays and service I/O; 8× 400G NICs plus BlueField-3 DPU.
- Dark chassis; dense finned heatsinks and green accent trim read well at game scale.
- Sources: https://www.servethehome.com/exploring-the-nvidia-hgx-b200-lambda-ai-cluster-at-cologix-with-supermicro/2 · https://www.servethehome.com/asrock-rack-8u8x-gnr2-syn-b200-review-nvidia-hgx-b200-8-gpu-server-intel-xeon

### AMD Instinct MI300X (8U node)
- Supermicro AS-8125GS-TNMR2: 8U, “black front and silver body”.
- Front split into two trays: GPU tray with hexagonal open mesh on top, compute/storage tray below.
- Rear dominated by fans and PSUs; ruby/red accent trim fits the game’s MI300X color.
- Sources: https://www.supermicro.com/en/products/system/gpu/8u/as%20-8125gs-tnmr2 · https://boston.co.uk/content-hub/unboxing-the-supermicro-as-8125gs-tnmr2-with-amd-instinct-mi300x-powerhouse-of-ai-and-hpc

### NVIDIA GB200 NVL72
- One tall black rack: 18 compute trays, 9 NVLink switch trays in the middle, 8 power shelves (top and bottom).
- Gold-colored handles on the NVSwitch shelves; dense InfiniBand/management ports on compute trays.
- Rear: copper NVLink spine, 48 V busbar, blind-mate liquid-cooling manifolds.
- Game cue: black cabinet, teal accent, thin tray lines, aqua supply and coral return manifolds.
- Sources: https://www.servethehome.com/this-is-the-nvidia-dgx-gb200-nvl72/ · https://www.theregister.com/on-prem/2024/03/21/a-closer-look-at-nvidias-120kw-dgx-gb200-nvl72-rack-system/912087

### NVIDIA GB300 NVL72
- Same 18 compute + 9 switch tray layout; management switches at the top, power shelves above and below.
- Rear has four NVLink cable cartridges, copper spine, liquid-cooling hoses and a 1,400 A busbar.
- Black cabinet with blue accent; gold/brass power-shelf details.
- Sources: https://www.servethehome.com/pegatron-nvidia-gb300-nvl72-and-more-at-nvidia-gtc-2025/ · https://mp.weixin.qq.com/s/8fA-dBUxuhUKMhLiexnPXw

### NVIDIA Vera Rubin NVL72
- Open black cabinet with a rounded champagne/gold bezel; 18 compute trays and 9 NVLink switch trays.
- Black perforated power shelves above the bezel; switch trays have oval handle scoops and a white pull tag.
- Compute trays: network cages left/right, BlueField-4 management ports in the middle, black cables with white label sleeves to side managers.
- 100% liquid-cooled, fanless trays; braided coolant hoses and stainless quick disconnects; 45°C warm-water loop and 800 VDC input.
- Game cue: black cabinet, violet accent, champagne bezel, black power shelves, warm manifold strips.
- Sources: https://temperature2.com/p/2026-10-03-vera-rubin-nvl72-in-3d · https://docs.nvidia.com/dgx/dgxvr-user-guide/hardware.html

## 2. Power and Electrical

### Utility lattice pylons / grid interconnect
- Steel lattice towers with tapered legs, cross-bracing, cross-arms and hanging insulator strings.
- Conductors sag between towers; ceramic/glass insulators are pale cream or brown.
- Pair with a small meter cabinet and concrete pad at the campus edge.
- Sources: https://commons.wikimedia.org/wiki/Category:Electricity_pylons · https://www.amprion.net/Press/Picture-archive/Stations.html

### Main substation oil-filled transformers
- Large cream/grey steel tanks with radiator fin banks on the sides, conservator cylinder on top and porcelain bushings.
- Surrounded by gravel pad, oil containment, blast wall, steel gantry, surge arresters and a control cabinet.
- Wires drop from gantry to bushings; hazard bollards and warning signs at the front.
- Sources: https://commons.wikimedia.org/wiki/File:Pont-l%27Abb%C3%A9_high-voltage_substation_07_-_Western_transformer.jpg · https://unsplash.com/photos/electrical-transformer-in-power-substation-VuR4oHZ3ucc

### MV metal-clad switchgear
- Long lineup of grey/light-grey steel cubicles with drawout breaker compartments and hinged doors.
- Each door has a viewing window, racking handle, status indicators and a mimic bus line.
- Add top cable entry, arc-resistant plenum, warning labels and a cable trench in front.
- Sources: https://www.eaton.com/us/en-us/catalog/medium-voltage-power-distribution-control-systems/vacclad-w-5-15-kv-metal-clad-medium-voltage-switchgear.html · https://www.eaton.com/us/en-us/catalog/medium-voltage-power-distribution-control-systems/vacclad-w-27-kv-metal-clad-medium-voltage-switchgear.html

### Unit substations / pad-mounted transformers
- Compact pad-mounted tanks, often cream, grey or green, with radiator fins and dead-front cabinets.
- Three porcelain bushings on top; concrete pad, cable trench and bollards.
- Multiple units in a row show capacity growth.
- Sources: https://www.eaton.com/us/en-us/catalog/medium-voltage-power-distribution-control-systems/three-phase-pad-mounted-transformer.html · https://www.se.com/us/en/product-range/60292-medium-voltage-unit-substations

### EPMS / control house
- Prefabricated control house or small glass pavilion with a video wall visible through the windows.
- Roof HVAC, antenna mast, satellite dish and cable entry; interior glow in aqua/blue.
- Sources: https://www.google.com/about/datacenters/gallery · https://dev.perkinswill.com/project/network-operations-center

### Diesel generator containers
- 40 ft acoustic enclosure: white/grey/beige container with louvered access doors, roof radiator fans and exhaust stacks.
- Yellow safety accents, control panel, day tank and concrete pad; planned pads can be dashed ghosts.
- Cat 3516B package is roughly 5.9–6.4 m long, 2.3 m wide and 2.4 m high.
- Sources: https://www.cat.com/en_US/products/new/power-systems/electric-power/diesel-generator-sets/1000028973.html · https://emc.cat.com/n/api/pubdirect?media_string_id=SS-11504423-1000028973-031.pdf

### Bulk fuel farm
- Cylindrical steel tanks with hazard bands, level gauges, ladders and top vents.
- Concrete bund wall around the tank group, yellow pipe manifold, valves and pump skid.
- Yellow/black hazard diamond on the bund.
- Sources: https://fsuktanks.com/case-studies/netwise-london-east · https://commons.wikimedia.org/wiki/File:Una_batteria_di_grossi_generatori_alimentati_a_gasolio_in_un_Data_Center_in_via_di_ultimazione.jpg

### BESS containers
- 20 ft or 40 ft ISO containers, white/grey, with battery compartment doors, louvered vents and HVAC units.
- Separate PCS/control compartment; concrete foundation, cable trenches and bollards.
- Green accent trim fits the game’s BESS color.
- Sources: https://www.kranhauss.com/en/products/bess-containers · https://etenz.com/cases/abag-24-unit-grid-forming-bess-containers

### UPS and battery cabinets
- Tall monolithic cabinets in a row; white/light grey or dark grey depending on vendor.
- Large LED status bars (blue = normal, yellow = battery/bypass, red = alert), touchscreen and front doors.
- Battery cabinets match the UPS lineup; add top exhaust and cable entry.
- Sources: https://www.eaton.com/us/en-us/catalog/backup-power-ups-surge-it-power-distribution/eaton-9395xr-ups.html · https://www.se.com/us/en/product-range/209756733-galaxy-vxl

### 800 VDC power racks and busway
- Standard 19-inch sidecar power racks next to compute racks; rectifier shelves convert 480 VAC to 800 VDC.
- Thick orange/red DC busway or DC whips feed adjacent IT racks; no AC PDU inside the compute rack.
- Blue AC input side, orange DC output side; power shelves and breakers visible.
- Sources: https://www.nvidia.com/en-us/data-center/technologies/800-vdc-architecture · https://www.vertiv.com/4aa1fb/globalassets/documents/white-papers/vertiv-800vdc-distribution-architectures-ai-data-center_white-paper_global-english_cs-10047.pdf

### Network fabric core / switch racks
- Dark racks filled with 1U/2U switches, dense QSFP/OSFP cages and rows of tiny green/amber LEDs.
- Fiber patch panels with blue, aqua, magenta and yellow cables; overhead yellow cable trays.
- Sources: https://www.google.com/about/datacenters/gallery · https://www.pexels.com/photo/numerous-wires-mounted-into-patch-panel-5087172/

## 3. Cooling and Water

### Air-cooled chillers
- White/cream rectangular enclosures with V-shaped condenser coils and large top fans.
- Side control cabinet, louvered panels, copper/blue coil hints and pump skid.
- Sources: https://www.qagraphics.com/equipment-library-chillers · https://commons.wikimedia.org/wiki/File:Air_Cooled_Liquid_Chiller.jpg

### Water-cooled centrifugal chillers
- Large horizontal cylindrical barrels (evaporator and condenser), compressor dome, control panel and pumps.
- Often teal/blue or grey; pipes, valves and gauges connect to a header.
- Sources: https://www.qagraphics.com/equipment-library-chillers · https://storymaps.arcgis.com/stories/c9f5c80efa8d4406b7be3188c2fcc90a

### Evaporative cooling towers
- Boxy crossflow cells in galvanized steel or beige fiberglass; louvered air intakes on the sides.
- Top fan deck with large axial fan, basin with water, access stairs and railings.
- White mist plume rises from the fan stack.
- Sources: https://spxcooling.com/cooling-towers/marley-nc/ · https://spxcooling.com/cooling-towers/marley-nc-fiberglass

### Dry / adiabatic fluid coolers
- Galvanized/stainless casing with V-shaped or flat coil banks and large top fans.
- Adiabatic units add recirculating pads, spray manifold and a small water tank.
- No visible plume in dry mode; faint mist only in hot weather.
- Sources: https://spxcooling.com/marley-olympusmax/ · https://transtherm.co.uk/gallery

### CDU skids
- Compact skid or cabinet with plate heat exchanger, dual pumps, touchscreen and leak sensors.
- Aqua supply and coral return manifolds; braided hoses and quick disconnects.
- Sources: https://www.vertiv.com/en-us/products-catalog/thermal-management/high-density-solutions/vertiv-coolchip-cdu-1350 · https://www.vertiv.com/en-in/products-catalog/thermal-management/high-density-solutions/liebert-xdu-x-treme-density-coolant-distribution-unit

### Water storage tanks
- Large cylindrical steel tanks, white/cream or blue, with ribs, ladder, level gauge and top vent.
- Concrete ring base, inlet/outlet pipes and valve wheels.
- Sources: https://www.google.com/about/datacenters/gallery · https://commons.wikimedia.org/wiki/File:Water_storage_-_Anstey_Hill_filtration_plant.JPG

### Water treatment / RO skids
- Rows of horizontal pressure vessels (white/fiberglass), membrane housings, pumps and control panel.
- Chemical tanks, flow meters, gauges and a network of blue/white pipes.
- Sources: https://commons.wikimedia.org/wiki/File:Reverse_Osmosis_Skid.jpg · https://commons.wikimedia.org/wiki/File:RO_Plant.jpg

### Heat-reuse heat pumps
- Energy-centre building with large plate heat exchangers, compressors, pumps and warm-water pipes.
- District-heating pipes leave the site; coral/orange accents and heat shimmer.
- Sources: https://www.alfalaval.com/media/stories/industrial-heat-pumps/waste-heat-from-odense-data-center-to-warm-local-community/ · https://www.ramboll.com/projects/energy/meta-surplus-heat-to-district-heating

### Thermal storage tanks
- Tall cylindrical insulated tanks, white/grey, with ribs, ladder, gauges and large chilled-water pipes.
- Concrete base and valve manifold; often paired tanks.
- Sources: https://www.unh.edu/news/what-mysterious-cylinder-campus-get-know-unhs-thermal-energy-storage-tank · https://commons.wikimedia.org/wiki/File:Vuosaari_power_plant_-_thermal_energy_storage.jpg

## 4. Site, Security and Community

### NOC and admin building
- Modern glass pavilion with a bright video wall visible through the curtain wall.
- Roof HVAC, solar panels, green roof, comms mast and satellite dish.
- Sources: https://www.google.com/about/datacenters/gallery · https://dev.perkinswill.com/project/network-operations-center

### Training center
- Modern campus building with glass bands, warm coral/terracotta accents and rooftop garden.
- Entrance canopy, signage, people and a small atrium.
- Sources: https://www.google.com/about/datacenters/gallery · https://situ.nyc/studio/projects/google-humboldt-campus

### Loading dock
- Dock building with roll-up doors, concrete apron, canopy, bollards and staging crates.
- Parked delivery truck, forklift and spare-parts cage.
- Sources: https://www.google.com/about/datacenters/gallery · https://www.iij.ad.jp/en/datacenter/museum/photo.html

### Security gate and guardhouse
- Small guardhouse with sliding window, red/white boom barrier, card reader and CCTV poles.
- Fixed bollards, sliding gate, mantrap vestibule and patrol car at higher tiers.
- Sources: https://www.frontierpitts.com/solutions/case-studies/sliding-gates/datacentres · https://guard-buildings.com/data-center-guardhouses/

### Meet-me room
- Carrier hotel with fiber patch panels, dense blue/aqua/magenta cables and locked carrier cages.
- Roof antennas, fiber conduits and indigo/magenta accent trim.
- Sources: https://www.stackinfra.com/resources/blog/whats-it-like-inside-stack-infrastructures-newest-basis-of-design-data-center · https://www.corning.com/data-center/worldwide/en/home/applications/multi-tenant-data-center/meet-me-room.html

### Parking and solar canopy
- Asphalt stalls with white lines, parked cars and EV charger posts.
- Elevated solar canopies on steel posts over the bays; blue panels with visible frames.
- Sources: https://trustesd.com/projects/davidson-college · https://commons.wikimedia.org/wiki/File:Parking_under_Solar_Canopy_(52937580768).jpg

### Solar field
- Rows of tilted blue photovoltaic panels on grass, with inverters and battery cabinets.
- Panel frames, cell grid and a few glints.
- Sources: https://www.google.com/about/datacenters/gallery · https://www.pexels.com/photo/aerial-photography-of-solar-panels-9799727

### Plaza and café
- Outdoor seating with umbrellas, tables, planters and people.
- Small café pavilion with striped awning and a glass visitor pavilion at higher tiers.
- Sources: https://www.google.com/about/datacenters/gallery · https://situ.nyc/studio/projects/google-humboldt-campus

### Retention pond
- Naturalized pond with sandy rim, rocks, reeds, lily pads and a small fountain.
- Walking path, benches, trees and flower beds around the edge.
- Sources: https://www.google.com/about/datacenters/gallery · https://www.pexels.com/photo/aerial-view-of-large-solar-farm-with-pond-35425747

### Fab lab
- Workshop with roll-up door, workbenches, burn-in racks, spare parts and a technician.
- Glass liquid-cooling test loop and model-foundry racks at higher tiers.
- Sources: https://www.google.com/about/datacenters/gallery · https://www.yoncu.com/en/datacenter/gallery

### Immersion cooling lab
- Open-top or lidded tank with glass/steel sides, dielectric fluid and submerged server boards.
- Condenser coil or lid above the tank, coolant pipes, bubbles and a control console.
- Sources: https://commons.wikimedia.org/wiki/File:Submer_Immersion_Cooling_SmartPodX.jpg · https://www.datacenterknowledge.com/cooling/closer-look-3m-s-boiling-liquid-cooling

## Palette and Material Notes

- **Bright daylight:** keep the campus sunny and clean. Use realistic local colors, not dark mood lighting.
- **GPU racks:** dark graphite/black cabinets with bright model accents: H100 gold, H200 orange, MI300X ruby, B200 green, GB200 teal, GB300 blue, Vera Rubin violet. Accents go on trim, trays, manifolds and LEDs, not the whole cabinet.
- **Power:** cream/grey transformer tanks, galvanized steel, concrete pads, porcelain insulators, safety yellow/orange/red, copper busbars.
- **Cooling:** white/cream equipment, galvanized steel, aqua/blue water and coolant, coral warm return, green/teal efficiency accents.
- **Site:** warm white/cream buildings, glass, timber/coral accents, green roofs, asphalt grey, grass and tree greens.
- **Materials:** use gradients, contact shadows, panel seams, vents, bolts, hazard stripes, gauges and small labels. Avoid flat white boxes and heavy black outlines.
- **Text:** use short stencils or nameplates only where they help recognition. Do not use brand logos or trademarks.
- **Performance:** detail lives in cached sprites for non-hall objects and racks; keep live hall drawing light.
