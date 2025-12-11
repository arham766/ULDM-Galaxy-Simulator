# 🌌 ULDM Galaxy Rotation Visualization - Enhanced Edition

**A fully-featured 3D interactive visualization of Ultralight Dark Matter (ULDM) Soliton Core galaxy rotation dynamics**

## 🎯 New Features (v2.0)

### ⏱️ **Time Evolution Simulation**
- **Fast-forward through cosmic time**: 1 Myr → 10 Gyr
- Real-time elapsed time tracker
- Watch galaxies evolve over billions of years
- Adjustable time scales for different phenomena

### 📊 **Real-Time Statistics**
- **Live rotation count**: See how many times stars have orbited
- **Average velocity calculation**: Real-time velocity measurements
- **Simulation time**: Track cosmic age progression
- **Dynamic updates**: All stats update every frame

### 🎨 **Advanced Visualizations**
1. **Mass-Based Heatmap**: Particles colored by ULDM mass (blue=light, red=heavy)
2. **Density Gradient**: Brightness indicates particle density (bright core, dim edges)
3. **Velocity Field Rings**: Optional orbital path visualization
4. **Soliton Core Sphere**: Semi-transparent core boundary

### 🗺️ **Multi-Galaxy Grid View**
- View all 10 galaxies simultaneously
- Side-by-side comparison
- Individual mass labels
- Synchronized time evolution

### 📈 **Interactive Progress Bars**
- **Core Radius (Rc)**: Visual scale comparison
- **Soliton Velocity (Vsol)**: Relative velocity strength
- **ULDM Mass**: Mass comparison across galaxies
- Color-coded indicators with smooth animations

### 🔬 **Hardcoded Physics**
- All 10 galaxies with complete parameters
- Realistic rotation curve data
- Proper surface brightness distributions
- Accurate velocity calculations

## 📋 Complete Galaxy Dataset

| Galaxy    | Rc (kpc) | Vsol (km/s) | m_φ (×10⁻²³ eV) | χ² | Distance (Mpc) |
|-----------|----------|-------------|-----------------|-----|----------------|
| UGC07608  | 2.94     | 73.3        | 1.26            | 0.06| 3.2            |
| UGC07690  | 1.30     | 42.6        | **4.90**        | 0.18| 3.5            |
| UGC03581  | 1.87     | 71.3        | 2.92            | -   | 3.9            |
| UGC07603  | 1.96     | 64.4        | 2.00            | 0.39| 4.1            |
| UGC02113  | 2.15     | 58.2        | 2.41            | -   | 4.7            |
| UGC06787  | 2.58     | 62.1        | 2.15            | -   | 4.4            |
| UGC02215  | 2.81     | 49.8        | 1.58            | -   | 6.2            |
| UGC06399  | 3.12     | 55.5        | 1.59            | -   | 5.1            |
| UGC07559  | 3.43     | 41.1        | **1.14**        | 0.17| 5.8            |
| UGC07577  | 50.00    | 10.0        | 0.0335 ⚠️      | 0.31| 8.9            |

**Mean mass**: 2.23 × 10⁻²³ eV (excluding outlier)

## 🚀 Quick Start

### Installation

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open `http://localhost:3000` in your browser.

### No Build Required? Use Python Script

```bash
# Process your own data (optional)
python3 process_galaxy_data.py your_data.json public/galaxy_data_processed.json
```

## 🎮 Complete Controls Guide

### View Modes

**Single Galaxy Mode**
- Focus on one galaxy at a time
- Full statistics and real-time tracking
- Detailed parameter visualization
- Best for presentations and analysis

**Grid View Mode**
- See all 10 galaxies at once
- Compare masses visually
- Synchronized time evolution
- Great for overview and comparison

### Time Control

| Setting | Speed | Best For |
|---------|-------|----------|
| 1 Myr   | 1x    | Slow, detailed observation |
| 10 Myr  | 10x   | Medium-term evolution |
| 100 Myr | 100x  | Faster orbital cycles |
| 1 Gyr   | 1000x | See multiple rotations |
| 10 Gyr  | 10000x| Fast-forward through cosmic time |

### Mouse/Camera Controls

- **Left Click + Drag**: Rotate camera
- **Right Click + Drag**: Pan view
- **Scroll Wheel**: Zoom in/out
- **Double Click**: Reset camera

### Visualization Toggles

- ✅ **Show Soliton Core Sphere**: Red boundary at radius Rc
- ✅ **Show Velocity Field Rings**: Orbital path indicators

## 🔬 The Physics Behind It

### ULDM Mass Calculation

```
m_φ ≈ 1.768×10⁻²³ × (Vsol/10) / Rc[kpc] eV
```

This formula relates the soliton core properties to the ULDM particle mass.

### Velocity Calculations (Per Particle)

```javascript
// 1. Baryonic contribution
V²_baryon = |Vgas|·Vgas + |Vdisk|·Vdisk + |Vbul|·Vbul

// 2. ULDM soliton contribution  
V²_ULDM = Vsol² · r² / (r² + Rc²)

// 3. Total orbital velocity
V_total = √(V²_baryon + V²_ULDM)

// 4. Angular velocity
ω = V_total / r

// 5. Update position each frame
θ_new = θ_old + ω · dt · timeScale
```

### Particle Distribution

Particles are spawned using **inverse transform sampling** from the surface brightness profile:

1. Calculate cumulative distribution from SBdisk column
2. Sample radii according to brightness (more particles where brighter)
3. Assign random angles θ ∈ [0, 2π]
4. Add small vertical displacement for disk thickness

### Color Mapping

**Mass Heatmap** (blue → red):
```javascript
normalized = (mass - 1.14) / (4.90 - 1.14)
color = lerp(blue, red, normalized)
```

**Density Gradient**:
```javascript
densityFactor = exp(-r / Rc)
brightness = 0.3 + 0.7 × densityFactor
```

## 📊 Real-Time Statistics Explained

### Elapsed Time
Tracks simulation time in Million years (Myr). With time scaling:
- At 1x: Real-time seconds ≈ cosmic years
- At 1000x (1 Gyr): 1 second ≈ 1 billion years

### Total Rotations
Maximum number of complete orbits any particle has made:
```
rotations = |θ_current - θ_initial| / 2π
```

### Average Velocity
Mean of all particle velocities in the galaxy:
```
v̄ = (Σ V_total) / N_particles
```

## 🎨 Customization Guide

### Change Particle Count

In `uldm-galaxy-viz.jsx`, line ~179:
```javascript
const initialParticles = useMemo(() => {
  return generateParticles(dataPoints, 4000); // Change 4000 to your value
}, [dataPoints]);
```

### Adjust Core Sphere Opacity

Line ~306:
```javascript
<meshBasicMaterial
  color="#FF0066"
  transparent
  opacity={0.12}  // Change 0.12 to 0-1
  side={THREE.DoubleSide}
/>
```

### Modify Time Scales

Line ~56:
```javascript
const TIME_SCALES = {
  '1 Myr': 1,
  '10 Myr': 10,
  '100 Myr': 100,
  '1 Gyr': 1000,
  '10 Gyr': 10000,
  // Add your own scales here
};
```

### Change Heatmap Colors

Line ~43:
```javascript
function getColorFromMass(mass_1e23_eV) {
  // Modify the color gradient here
  const r = Math.floor(clamped * 255);  // Red channel
  const b = Math.floor((1 - clamped) * 255);  // Blue channel
  const g = Math.floor((1 - Math.abs(clamped - 0.5) * 2) * 100);  // Green
  
  return new THREE.Color(`rgb(${r}, ${g}, ${b})`);
}
```

## 🐛 Troubleshooting

### Performance Issues

**Problem**: Laggy animation, low FPS

**Solutions**:
1. Reduce particle count (default: 4000 → try 2000)
2. Disable velocity field rings
3. Use single galaxy mode instead of grid view
4. Close other browser tabs
5. Try a smaller galaxy (e.g., UGC07690 with Rc=1.30)

### Particles Not Moving

**Problem**: Simulation appears frozen

**Solutions**:
1. Check that time scale is not 1 Myr (very slow)
2. Refresh the page
3. Check browser console for errors
4. Try switching galaxies

### Core Sphere Not Visible

**Problem**: Can't see the red sphere

**Solutions**:
1. Ensure "Show Soliton Core" is checked
2. Zoom out (scroll out)
3. Try a galaxy with smaller Rc (e.g., UGC07690)
4. Check that `showCore` state is true

### Grid View Too Crowded

**Problem**: Can't see individual galaxies in grid mode

**Solutions**:
1. Zoom out more (scroll wheel)
2. Increase grid spacing (line ~334: change `spacing = 15` to `20`)
3. Use single galaxy mode for detailed view

## 📚 Technical Details

### Dependencies

```json
{
  "react": "^18.2.0",
  "react-dom": "^18.2.0",
  "three": "^0.160.0",
  "@react-three/fiber": "^8.15.0",
  "@react-three/drei": "^9.92.0"
}
```

### File Structure

```
src/
├── uldm-galaxy-viz.jsx    # Main visualization component (1000+ lines)
├── main.jsx               # React entry point
public/
├── galaxy_data_processed.json  # Processed galaxy data (optional)
```

### Performance Specs

- **Particles per galaxy**: 4,000
- **Grid view**: 9 galaxies × 4,000 = 36,000 particles
- **Target FPS**: 60 fps
- **Recommended GPU**: Integrated graphics or better

## 🔧 Building for Production

```bash
# Create optimized build
npm run build

# Preview production build
npm run preview
```

Deploy the `dist/` folder to:
- GitHub Pages
- Netlify
- Vercel
- Any static hosting service

## 📖 Scientific Background

### What is ULDM?

Ultralight Dark Matter is a proposed alternative to Cold Dark Matter (CDM). Instead of being made of heavy particles, ULDM consists of extremely light bosonic particles (m ~ 10⁻²² eV) that behave like waves on galactic scales.

### The Soliton Core

The quantum pressure of ULDM creates a constant-density "core" in the center of galaxies, solving the "cusp-core problem" where CDM predicts density cusps but observations show flat cores.

**Key Predictions**:
- Inside core (r < Rc): ρ ≈ constant (flat)
- Outside core (r > Rc): ρ ∝ r⁻³ (NFW-like)

### Why This Matters

Your research shows that ULDM fits 9 out of 10 LSB galaxies better than CDM, providing strong evidence for this alternative dark matter model.

## 🎓 Citations

If you use this visualization in your research or presentations, please cite:

- **SPARC Database**: Lelli et al. (2016), AJ, 152, 157
- **ULDM Theory**: Hui et al. (2017), Phys. Rev. D, 95, 043541
- **Soliton Cores**: Schive et al. (2014), Nature Physics, 10, 496

## 📝 License

MIT License - Feel free to use, modify, and distribute!

## 🤝 Contributing

Found a bug? Want to add features? 

1. Fork the repository
2. Create your feature branch
3. Submit a pull request

## 📧 Contact

Questions? Reach out via GitHub issues or email.

---

**Made with ❤️ for astrophysics research and education**

*Visualizing the invisible universe, one soliton core at a time...*
