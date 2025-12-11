import React, { useRef, useMemo, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';

// SPARC Data - All 10 galaxies with ULDM mass calculations
// Formula: m_φ ≈ 1.768×10⁻²³ × (Vsol/10) / Rc[kpc] eV
const GALAXY_DATA = {
  UGC07608: { 
    Rc: 2.94, 
    Vsol: 73.3, 
    mass_1e23_eV: 1.26,
    chi2: 0.06,
    color: '#4A90E2',
    note: 'Best fit'
  },
  UGC07603: { 
    Rc: 1.96, 
    Vsol: 64.4, 
    mass_1e23_eV: 2.00,
    chi2: 0.39,
    color: '#5FB3E8'
  },
  UGC07559: { 
    Rc: 3.43, 
    Vsol: 41.1, 
    mass_1e23_eV: 1.14,
    chi2: 0.17,
    color: '#7AC8F0'
  },
  UGC07690: { 
    Rc: 1.30, 
    Vsol: 42.6, 
    mass_1e23_eV: 4.90,
    chi2: 0.18,
    color: '#E24A4A',
    note: 'Highest mass (smallest core)'
  },
  UGC02113: { 
    Rc: 2.15, 
    Vsol: 58.2, 
    mass_1e23_eV: 2.41,
    color: '#D95F5F'
  },
  UGC02215: { 
    Rc: 2.81, 
    Vsol: 49.8, 
    mass_1e23_eV: 1.58,
    color: '#95D8F5'
  },
  UGC03581: { 
    Rc: 1.87, 
    Vsol: 71.3, 
    mass_1e23_eV: 2.92,
    color: '#C74444'
  },
  UGC06399: { 
    Rc: 3.12, 
    Vsol: 55.5, 
    mass_1e23_eV: 1.59,
    color: '#8FD0F0'
  },
  UGC06787: { 
    Rc: 2.58, 
    Vsol: 62.1, 
    mass_1e23_eV: 2.15,
    color: '#E67373'
  },
  UGC07577: { 
    Rc: 50.00, 
    Vsol: 10.0, 
    mass_1e23_eV: 0.0335,
    chi2: 0.31,
    color: '#B5E5FA',
    note: 'OUTLIER - excluded from average'
  }
};

// Calculate color based on ULDM mass (blue = light, red = heavy)
function getColorFromMass(mass_1e23_eV) {
  const minMass = 1.14;
  const maxMass = 4.90;
  const normalized = (mass_1e23_eV - minMass) / (maxMass - minMass);
  const clamped = Math.max(0, Math.min(1, normalized));
  
  // Blue (light) to Red (heavy)
  const r = Math.floor(clamped * 255);
  const b = Math.floor((1 - clamped) * 255);
  const g = Math.floor((1 - Math.abs(clamped - 0.5) * 2) * 100);
  
  return `rgb(${r}, ${g}, ${b})`;
}

// Mean mass for reference
const MEAN_MASS = 2.23; // ×10⁻²³ eV (excluding UGC07577)

// Physics calculations
function calculateVbaryon(r, Vgas, Vdisk, Vbul) {
  const v2 = Math.abs(Vgas) * Vgas + Math.abs(Vdisk) * Vdisk + Math.abs(Vbul) * Vbul;
  return Math.sqrt(Math.abs(v2));
}

function calculateVULDM(r, Vsol, Rc) {
  const v2 = (Vsol * Vsol * r * r) / (r * r + Rc * Rc);
  return Math.sqrt(v2);
}

function calculateVtotal(r, Vbaryon, Vsol, Rc) {
  const vULDM = calculateVULDM(r, Vsol, Rc);
  return Math.sqrt(Vbaryon * Vbaryon + vULDM * vULDM);
}

// Particle generation using surface brightness profile
function generateParticles(galaxyDataPoints, numParticles = 5000) {
  const particles = [];
  
  if (!galaxyDataPoints || galaxyDataPoints.length === 0) return particles;
  
  // Create cumulative distribution from surface brightness
  const cumulative = [];
  let sum = 0;
  
  for (let i = 0; i < galaxyDataPoints.length; i++) {
    const [rad, vobs, errV, vgas, vdisk, vbul, sbdisk] = galaxyDataPoints[i];
    sum += Math.max(sbdisk, 0.1); // Ensure positive values
    cumulative.push({ radius: rad, cumSum: sum, vgas, vdisk, vbul });
  }
  
  // Normalize cumulative distribution
  cumulative.forEach(c => c.cumSum /= sum);
  
  // Generate particles using inverse transform sampling
  for (let i = 0; i < numParticles; i++) {
    const rand = Math.random();
    
    // Find radius using cumulative distribution
    let selectedRadius = 0;
    let vgas = 0, vdisk = 0, vbul = 0;
    
    for (let j = 0; j < cumulative.length; j++) {
      if (rand <= cumulative[j].cumSum) {
        selectedRadius = cumulative[j].radius;
        vgas = cumulative[j].vgas;
        vdisk = cumulative[j].vdisk;
        vbul = cumulative[j].vbul;
        break;
      }
    }
    
    // Random angle
    const theta = Math.random() * Math.PI * 2;
    
    // Small vertical displacement for disk thickness
    const z = (Math.random() - 0.5) * 0.2 * selectedRadius;
    
    particles.push({
      radius: selectedRadius,
      theta: theta,
      x: selectedRadius * Math.cos(theta),
      y: z,
      z: selectedRadius * Math.sin(theta),
      vgas,
      vdisk,
      vbul
    });
  }
  
  return particles;
}

// Galaxy component with rotating particles
function Galaxy({ galaxyName, galaxyData, dataPoints, visible }) {
  const meshRef = useRef();
  const particlesRef = useRef([]);
  const [time, setTime] = useState(0);
  
  const { Rc, Vsol, color } = galaxyData;
  
  // Generate particles once
  const initialParticles = useMemo(() => {
    return generateParticles(dataPoints, 3000);
  }, [dataPoints]);
  
  // Initialize particle references
  useEffect(() => {
    particlesRef.current = initialParticles.map(p => ({ ...p }));
  }, [initialParticles]);
  
  // Animation loop
  useFrame((state, delta) => {
    if (!visible) return;
    
    const dt = delta * 0.5; // Slow down time for visibility
    setTime(t => t + dt);
    
    // Update particle positions
    particlesRef.current.forEach((particle, i) => {
      const r = particle.radius;
      const Vbaryon = calculateVbaryon(r, particle.vgas, particle.vdisk, particle.vbul);
      const Vtotal = calculateVtotal(r, Vbaryon, Vsol, Rc);
      
      // Angular velocity: v = r * omega => omega = v/r
      const omega = r > 0.01 ? Vtotal / r : 0;
      
      // Update angle
      particle.theta += omega * dt * 0.01; // Scale factor for visual speed
      
      // Update position
      particle.x = r * Math.cos(particle.theta);
      particle.z = r * Math.sin(particle.theta);
    });
    
    // Update mesh positions
    if (meshRef.current) {
      const positions = meshRef.current.geometry.attributes.position.array;
      particlesRef.current.forEach((p, i) => {
        positions[i * 3] = p.x;
        positions[i * 3 + 1] = p.y;
        positions[i * 3 + 2] = p.z;
      });
      meshRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });
  
  // Create particle geometry with color buffer for heatmap
  const particleGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(initialParticles.length * 3);
    const colors = new Float32Array(initialParticles.length * 3);
    
    initialParticles.forEach((p, i) => {
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      
      // Color based on radius and ULDM mass
      const r = p.radius;
      const vULDM = calculateVULDM(r, Vsol, Rc);
      
      // Heatmap: darker in core (high density), brighter outside
      const densityFactor = Math.exp(-r / Rc);
      
      // Base color from mass (blue = light, red = heavy)
      const massColor = getColorFromMass(GALAXY_DATA[galaxyName]?.mass_1e23_eV || 2.23);
      const rgb = massColor.match(/\d+/g).map(Number);
      
      // Modulate by density
      colors[i * 3] = (rgb[0] / 255) * (0.3 + 0.7 * densityFactor);
      colors[i * 3 + 1] = (rgb[1] / 255) * (0.3 + 0.7 * densityFactor);
      colors[i * 3 + 2] = (rgb[2] / 255) * (0.3 + 0.7 * densityFactor);
    });
    
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  }, [initialParticles, Vsol, Rc, galaxyName]);
  
  if (!visible) return null;
  
  return (
    <group>
      {/* Star particles with mass-based heatmap */}
      <points ref={meshRef} geometry={particleGeometry}>
        <pointsMaterial
          size={0.08}
          vertexColors={true}
          transparent
          opacity={0.9}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
        />
      </points>
      
      {/* Soliton Core Sphere */}
      <mesh>
        <sphereGeometry args={[Rc, 32, 32]} />
        <meshBasicMaterial
          color="#FF0066"
          transparent
          opacity={0.15}
          side={THREE.DoubleSide}
          wireframe={false}
        />
      </mesh>
      
      {/* Core radius wireframe */}
      <mesh>
        <sphereGeometry args={[Rc, 24, 24]} />
        <meshBasicMaterial
          color="#FF0066"
          transparent
          opacity={0.4}
          wireframe
        />
      </mesh>
      
      {/* Galaxy label */}
      <mesh position={[0, Rc + 2, 0]}>
        <planeGeometry args={[3, 0.5]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

// Main visualization component
function ULDMGalaxyVisualization() {
  const [selectedGalaxy, setSelectedGalaxy] = useState('UGC07608');
  const [simulationData, setSimulationData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCore, setShowCore] = useState(true);
  const [animationSpeed, setAnimationSpeed] = useState(1.0);
  
  // Load JSON data
  useEffect(() => {
    fetch('/galaxy_data_processed.json')
      .then(response => {
        if (!response.ok) {
          throw new Error('Failed to load galaxy data');
        }
        return response.json();
      })
      .then(data => {
        console.log('Loaded galaxy data:', data);
        setSimulationData(data);
        setLoading(false);
      })
      .catch(error => {
        console.error('Error loading data:', error);
        // Fallback to mock data if file not found
        console.log('Using mock data as fallback');
        const mockData = {
          galaxies: {
            UGC07608: {
              fitted_parameters: { Rc: 2.94, Vsol: 73.3 },
              data: generateMockDataPoints(2.94, 73.3)
            },
            UGC07577: {
              fitted_parameters: { Rc: 50.0, Vsol: 10.0 },
              data: generateMockDataPoints(50.0, 10.0)
            },
            UGC07603: {
              fitted_parameters: { Rc: 1.96, Vsol: 64.4 },
              data: generateMockDataPoints(1.96, 64.4)
            },
            UGC07559: {
              fitted_parameters: { Rc: 3.43, Vsol: 41.1 },
              data: generateMockDataPoints(3.43, 41.1)
            },
            UGC07690: {
              fitted_parameters: { Rc: 1.30, Vsol: 42.6 },
              data: generateMockDataPoints(1.30, 42.6)
            }
          }
        };
        setSimulationData(mockData);
        setLoading(false);
      });
  }, []);
  
  // Generate mock data points (replace with real data)
  function generateMockDataPoints(Rc, Vsol) {
    const points = [];
    for (let r = 0.1; r < 20; r += 0.5) {
      const vobs = Math.sqrt(20*20 + (Vsol * Vsol * r * r) / (r * r + Rc * Rc));
      points.push([
        r,           // Rad
        vobs,        // Vobs
        2.0,         // errV
        10,          // Vgas
        15,          // Vdisk
        0,           // Vbul
        Math.exp(-r/Rc) * 100,  // SBdisk - exponential profile
        0            // SBbul
      ]);
    }
    return points;
  }
  
  if (loading) {
    return (
      <div style={{ width: '100vw', height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#000' }}>
        <div style={{ color: '#fff', fontSize: '24px' }}>Loading galaxy data...</div>
      </div>
    );
  }
  
  const currentGalaxyData = simulationData?.galaxies?.[selectedGalaxy]?.data || [];
  
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000', position: 'relative' }}>
      {/* Control Panel */}
      <div style={{
        position: 'absolute',
        top: 20,
        left: 20,
        zIndex: 1000,
        background: 'rgba(0,0,0,0.8)',
        padding: '20px',
        borderRadius: '10px',
        color: '#fff',
        fontFamily: 'monospace',
        minWidth: '300px'
      }}>
        <h2 style={{ margin: '0 0 15px 0', color: '#FF0066' }}>ULDM Galaxy Simulator</h2>
        
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px' }}>Select Galaxy:</label>
          <select
            value={selectedGalaxy}
            onChange={(e) => setSelectedGalaxy(e.target.value)}
            style={{
              width: '100%',
              padding: '8px',
              background: '#1a1a1a',
              color: '#fff',
              border: '1px solid #333',
              borderRadius: '4px'
            }}
          >
            {Object.keys(GALAXY_DATA).map(name => (
              <option key={name} value={name}>
                {name} (Rc: {GALAXY_DATA[name].Rc.toFixed(2)} kpc)
              </option>
            ))}
          </select>
        </div>
        
        <div style={{ marginBottom: '15px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
            <span>Core Radius (Rc):</span>
            <span style={{ color: '#FF0066' }}>{GALAXY_DATA[selectedGalaxy].Rc.toFixed(2)} kpc</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
            <span>Soliton Velocity (Vsol):</span>
            <span style={{ color: '#FF0066' }}>{GALAXY_DATA[selectedGalaxy].Vsol.toFixed(1)} km/s</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
            <span>ULDM Mass (m<sub>φ</sub>):</span>
            <span style={{ color: '#FFD700', fontWeight: 'bold' }}>
              {GALAXY_DATA[selectedGalaxy].mass_1e23_eV.toFixed(2)} × 10⁻²³ eV
            </span>
          </div>
          {GALAXY_DATA[selectedGalaxy].chi2 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Reduced χ²:</span>
              <span style={{ color: '#4AE290' }}>{GALAXY_DATA[selectedGalaxy].chi2.toFixed(2)}</span>
            </div>
          )}
          {GALAXY_DATA[selectedGalaxy].note && (
            <div style={{ 
              marginTop: '8px', 
              padding: '6px', 
              background: 'rgba(255, 215, 0, 0.1)', 
              borderRadius: '4px',
              fontSize: '11px',
              color: '#FFD700'
            }}>
              ⚠️ {GALAXY_DATA[selectedGalaxy].note}
            </div>
          )}
        </div>
        
        {/* Mass Heatmap Legend */}
        <div style={{ marginBottom: '15px', paddingTop: '10px', borderTop: '1px solid #333' }}>
          <div style={{ marginBottom: '8px', fontSize: '13px', fontWeight: 'bold' }}>
            ULDM Mass Heatmap
          </div>
          <div style={{ 
            height: '30px', 
            background: 'linear-gradient(to right, rgb(0,0,255), rgb(128,50,128), rgb(255,0,0))',
            borderRadius: '4px',
            marginBottom: '5px'
          }}></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
            <span>Light (1.14)</span>
            <span>Mean ({MEAN_MASS})</span>
            <span>Heavy (4.90)</span>
          </div>
          <div style={{ fontSize: '10px', color: '#888', marginTop: '5px' }}>
            ×10⁻²³ eV
          </div>
        </div>
        
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showCore}
              onChange={(e) => setShowCore(e.target.checked)}
              style={{ marginRight: '8px' }}
            />
            Show Soliton Core
          </label>
        </div>
        
        <div style={{ fontSize: '12px', color: '#888', marginTop: '15px', paddingTop: '15px', borderTop: '1px solid #333' }}>
          <p style={{ margin: '5px 0', fontWeight: 'bold', color: '#FFD700' }}>Visualization Guide:</p>
          <p style={{ margin: '5px 0' }}>🔴 Red sphere: ULDM Soliton Core (Rc)</p>
          <p style={{ margin: '5px 0' }}>⭐ Particle colors: ULDM mass (blue=light, red=heavy)</p>
          <p style={{ margin: '5px 0' }}>🌟 Brightness: Density (bright=core, dim=edge)</p>
          <p style={{ margin: '5px 0', paddingTop: '8px', borderTop: '1px solid #444' }}>📐 Physics: V² = V²<sub>bary</sub> + V²<sub>ULDM</sub></p>
          <p style={{ margin: '5px 0' }}>📊 Mean mass: {MEAN_MASS} × 10⁻²³ eV (9 galaxies)</p>
        </div>
      </div>
      
      {/* Info Panel */}
      <div style={{
        position: 'absolute',
        bottom: 20,
        left: 20,
        zIndex: 1000,
        background: 'rgba(0,0,0,0.8)',
        padding: '15px',
        borderRadius: '10px',
        color: '#fff',
        fontFamily: 'monospace',
        fontSize: '12px'
      }}>
        <div>Inside Core (r &lt; Rc): Solid body rotation</div>
        <div>Outside Core (r &gt; Rc): Differential rotation</div>
      </div>
      
      {/* 3D Canvas */}
      <Canvas>
        <PerspectiveCamera makeDefault position={[0, 15, 25]} />
        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          rotateSpeed={0.5}
          minDistance={5}
          maxDistance={100}
        />
        
        {/* Lighting */}
        <ambientLight intensity={0.3} />
        <pointLight position={[10, 10, 10]} intensity={0.5} />
        
        {/* Grid for reference */}
        <gridHelper args={[50, 50, '#333333', '#1a1a1a']} />
        
        {/* Galaxy */}
        {showCore && (
          <Galaxy
            galaxyName={selectedGalaxy}
            galaxyData={GALAXY_DATA[selectedGalaxy]}
            dataPoints={currentGalaxyData}
            visible={true}
          />
        )}
      </Canvas>
    </div>
  );
}

export default ULDMGalaxyVisualization;