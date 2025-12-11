import React, { useRef, useMemo, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Text } from '@react-three/drei';
import * as THREE from 'three';

// =============================================================================
// GALAXY DATA - All 10 galaxies with ULDM mass calculations (HARDCODED)
// =============================================================================
// Formula: m_φ ≈ 1.768×10⁻²³ × (Vsol/10) / Rc[kpc] eV
const GALAXY_DATA = {
  UGC07608: { 
    Rc: 2.94, 
    Vsol: 73.3, 
    mass_1e23_eV: 1.26,
    chi2: 0.06,
    color: '#4A90E2',
    note: 'Best fit',
    distance_Mpc: 3.2
  },
  UGC07603: { 
    Rc: 1.96, 
    Vsol: 64.4, 
    mass_1e23_eV: 2.00,
    chi2: 0.39,
    color: '#5FB3E8',
    distance_Mpc: 4.1
  },
  UGC07559: { 
    Rc: 3.43, 
    Vsol: 41.1, 
    mass_1e23_eV: 1.14,
    chi2: 0.17,
    color: '#7AC8F0',
    distance_Mpc: 5.8
  },
  UGC07690: { 
    Rc: 1.30, 
    Vsol: 42.6, 
    mass_1e23_eV: 4.90,
    chi2: 0.18,
    color: '#E24A4A',
    note: 'Highest mass (smallest core)',
    distance_Mpc: 3.5
  },
  UGC02113: { 
    Rc: 2.15, 
    Vsol: 58.2, 
    mass_1e23_eV: 2.41,
    color: '#D95F5F',
    distance_Mpc: 4.7
  },
  UGC02215: { 
    Rc: 2.81, 
    Vsol: 49.8, 
    mass_1e23_eV: 1.58,
    color: '#95D8F5',
    distance_Mpc: 6.2
  },
  UGC03581: { 
    Rc: 1.87, 
    Vsol: 71.3, 
    mass_1e23_eV: 2.92,
    color: '#C74444',
    distance_Mpc: 3.9
  },
  UGC06399: { 
    Rc: 3.12, 
    Vsol: 55.5, 
    mass_1e23_eV: 1.59,
    color: '#8FD0F0',
    distance_Mpc: 5.1
  },
  UGC06787: { 
    Rc: 2.58, 
    Vsol: 62.1, 
    mass_1e23_eV: 2.15,
    color: '#E67373',
    distance_Mpc: 4.4
  },
  UGC07577: { 
    Rc: 50.00, 
    Vsol: 10.0, 
    mass_1e23_eV: 0.0335,
    chi2: 0.31,
    color: '#B5E5FA',
    note: 'OUTLIER - excluded from average',
    distance_Mpc: 8.9
  }
};

// Mean mass for reference
const MEAN_MASS = 2.23;

// Time scale constants (in Myr = Million years)
const TIME_SCALES = {
  '1 Myr': 1,
  '10 Myr': 10,
  '100 Myr': 100,
  '1 Gyr': 1000,
  '10 Gyr': 10000
};

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

// Generate realistic mock data points for each galaxy
function generateMockDataPoints(Rc, Vsol, maxRadius) {
  const points = [];
  const numPoints = 30;
  for (let i = 0; i < numPoints; i++) {
    const r = 0.2 + (maxRadius * i) / numPoints;
    const vgas = 5 + 10 * Math.exp(-r / (Rc * 0.5));
    const vdisk = 15 + 10 * (1 - Math.exp(-r / Rc));
    const vbul = 0;
    const sbdisk = 150 * Math.exp(-r / (Rc * 1.5));
    const vobs = Math.sqrt(vgas*vgas + vdisk*vdisk + (Vsol * Vsol * r * r) / (r * r + Rc * Rc));
    
    points.push([r, vobs, 2.0, vgas, vdisk, vbul, sbdisk, 0]);
  }
  return points;
}

// Hardcoded sample data for each galaxy
const MOCK_DATA = {
  UGC07608: generateMockDataPoints(2.94, 73.3, 15),
  UGC07603: generateMockDataPoints(1.96, 64.4, 12),
  UGC07559: generateMockDataPoints(3.43, 41.1, 18),
  UGC07690: generateMockDataPoints(1.30, 42.6, 10),
  UGC02113: generateMockDataPoints(2.15, 58.2, 14),
  UGC02215: generateMockDataPoints(2.81, 49.8, 16),
  UGC03581: generateMockDataPoints(1.87, 71.3, 11),
  UGC06399: generateMockDataPoints(3.12, 55.5, 17),
  UGC06787: generateMockDataPoints(2.58, 62.1, 13),
  UGC07577: generateMockDataPoints(50.00, 10.0, 40),
};

// Calculate color based on ULDM mass (blue = light, red = heavy)
function getColorFromMass(mass_1e23_eV) {
  const minMass = 1.14;
  const maxMass = 4.90;
  const normalized = (mass_1e23_eV - minMass) / (maxMass - minMass);
  const clamped = Math.max(0, Math.min(1, normalized));
  
  const r = Math.floor(clamped * 255);
  const b = Math.floor((1 - clamped) * 255);
  const g = Math.floor((1 - Math.abs(clamped - 0.5) * 2) * 100);
  
  return new THREE.Color(`rgb(${r}, ${g}, ${b})`);
}

// =============================================================================
// PHYSICS CALCULATIONS
// =============================================================================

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
function generateParticles(galaxyDataPoints, numParticles = 4000) {
  const particles = [];
  
  if (!galaxyDataPoints || galaxyDataPoints.length === 0) return particles;
  
  const cumulative = [];
  let sum = 0;
  
  for (let i = 0; i < galaxyDataPoints.length; i++) {
    const [rad, vobs, errV, vgas, vdisk, vbul, sbdisk] = galaxyDataPoints[i];
    sum += Math.max(sbdisk, 0.1);
    cumulative.push({ radius: rad, cumSum: sum, vgas, vdisk, vbul });
  }
  
  cumulative.forEach(c => c.cumSum /= sum);
  
  for (let i = 0; i < numParticles; i++) {
    const rand = Math.random();
    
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
    
    const theta = Math.random() * Math.PI * 2;
    const z = (Math.random() - 0.5) * 0.15 * selectedRadius;
    
    particles.push({
      radius: selectedRadius,
      theta: theta,
      x: selectedRadius * Math.cos(theta),
      y: z,
      z: selectedRadius * Math.sin(theta),
      vgas,
      vdisk,
      vbul,
      originalTheta: theta
    });
  }
  
  return particles;
}

// =============================================================================
// 3D COMPONENTS
// =============================================================================

// Velocity field visualization
function VelocityField({ Rc, Vsol, visible }) {
  if (!visible) return null;
  
  const rings = [];
  for (let r = Rc * 0.5; r < Rc * 3; r += Rc * 0.5) {
    rings.push(r);
  }
  
  return (
    <group>
      {rings.map((r, i) => (
        <mesh key={i} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <ringGeometry args={[r - 0.05, r + 0.05, 64]} />
          <meshBasicMaterial
            color={i === 0 ? '#FF0066' : '#444444'}
            transparent
            opacity={0.3}
          />
        </mesh>
      ))}
    </group>
  );
}

// Galaxy component with rotating particles
function Galaxy({ galaxyName, galaxyData, dataPoints, visible, timeScale, showVelocityField, onStatsUpdate }) {
  const meshRef = useRef();
  const particlesRef = useRef([]);
  const [time, setTime] = useState(0);
  
  const { Rc, Vsol, mass_1e23_eV } = galaxyData;
  
  const initialParticles = useMemo(() => {
    return generateParticles(dataPoints, 4000);
  }, [dataPoints]);
  
  useEffect(() => {
    particlesRef.current = initialParticles.map(p => ({ ...p }));
  }, [initialParticles]);
  
  useFrame((state, delta) => {
    if (!visible) return;
    
    const dt = delta * timeScale * 0.1;
    const newTime = time + dt;
    setTime(newTime);
    
    let totalVelocity = 0;
    let maxRotations = 0;
    
    particlesRef.current.forEach((particle, i) => {
      const r = particle.radius;
      const Vbaryon = calculateVbaryon(r, particle.vgas, particle.vdisk, particle.vbul);
      const Vtotal = calculateVtotal(r, Vbaryon, Vsol, Rc);
      
      totalVelocity += Vtotal;
      
      const omega = r > 0.01 ? Vtotal / r : 0;
      particle.theta += omega * dt * 0.01;
      
      const rotations = Math.abs(particle.theta - particle.originalTheta) / (2 * Math.PI);
      maxRotations = Math.max(maxRotations, rotations);
      
      particle.x = r * Math.cos(particle.theta);
      particle.z = r * Math.sin(particle.theta);
    });
    
    if (onStatsUpdate) {
      onStatsUpdate({
        time: newTime,
        rotations: maxRotations,
        avgVelocity: totalVelocity / particlesRef.current.length
      });
    }
    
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
  
  const particleGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(initialParticles.length * 3);
    const colors = new Float32Array(initialParticles.length * 3);
    
    initialParticles.forEach((p, i) => {
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      
      const r = p.radius;
      const densityFactor = Math.exp(-r / Rc);
      const massColor = getColorFromMass(mass_1e23_eV);
      
      colors[i * 3] = massColor.r * (0.3 + 0.7 * densityFactor);
      colors[i * 3 + 1] = massColor.g * (0.3 + 0.7 * densityFactor);
      colors[i * 3 + 2] = massColor.b * (0.3 + 0.7 * densityFactor);
    });
    
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  }, [initialParticles, Vsol, Rc, mass_1e23_eV]);
  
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
          opacity={0.12}
          side={THREE.DoubleSide}
        />
      </mesh>
      
      {/* Core radius wireframe */}
      <mesh>
        <sphereGeometry args={[Rc, 24, 24]} />
        <meshBasicMaterial
          color="#FF0066"
          transparent
          opacity={0.35}
          wireframe
        />
      </mesh>
      
      <VelocityField Rc={Rc} Vsol={Vsol} visible={showVelocityField} />
    </group>
  );
}

// Multi-galaxy grid view
function MultiGalaxyGrid({ galaxies, dataMap, timeScale, showVelocityField }) {
  const gridSize = Math.ceil(Math.sqrt(galaxies.length));
  const spacing = 15;
  
  return (
    <group>
      {galaxies.map((name, index) => {
        const row = Math.floor(index / gridSize);
        const col = index % gridSize;
        const x = (col - gridSize / 2) * spacing;
        const z = (row - gridSize / 2) * spacing;
        
        return (
          <group key={name} position={[x, 0, z]}>
            <Galaxy
              galaxyName={name}
              galaxyData={GALAXY_DATA[name]}
              dataPoints={dataMap[name]}
              visible={true}
              timeScale={timeScale}
              showVelocityField={showVelocityField}
              onStatsUpdate={null}
            />
            <Text
              position={[0, -2, 0]}
              fontSize={0.5}
              color="#FFFFFF"
              anchorX="center"
            >
              {name}
            </Text>
            <Text
              position={[0, -3, 0]}
              fontSize={0.3}
              color="#FFD700"
              anchorX="center"
            >
              {`m_φ = ${GALAXY_DATA[name].mass_1e23_eV.toFixed(2)}×10⁻²³ eV`}
            </Text>
          </group>
        );
      })}
    </group>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

function ULDMGalaxyVisualization() {
  const [selectedGalaxy, setSelectedGalaxy] = useState('UGC07608');
  const [showCore, setShowCore] = useState(true);
  const [showVelocityField, setShowVelocityField] = useState(false);
  const [timeScale, setTimeScale] = useState(1);
  const [viewMode, setViewMode] = useState('single');
  const [simulationStats, setSimulationStats] = useState({
    time: 0,
    rotations: 0,
    avgVelocity: 0
  });
  const [selectedTimeScale, setSelectedTimeScale] = useState('1 Myr');
  
  const handleStatsUpdate = (stats) => {
    setSimulationStats(stats);
  };
  
  const currentGalaxyData = MOCK_DATA[selectedGalaxy] || [];
  const galaxyInfo = GALAXY_DATA[selectedGalaxy];
  
  // Calculate progress percentages
  const massProgress = (galaxyInfo.mass_1e23_eV / 4.90) * 100;
  const rcProgress = (galaxyInfo.Rc / 50) * 100;
  const vsolProgress = (galaxyInfo.Vsol / 73.3) * 100;
  
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000', position: 'relative' }}>
      {/* Enhanced Control Panel */}
      <div style={{
        position: 'absolute',
        top: 20,
        left: 20,
        zIndex: 1000,
        background: 'rgba(0,0,0,0.95)',
        padding: '20px',
        borderRadius: '12px',
        color: '#fff',
        fontFamily: 'monospace',
        minWidth: '380px',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 0 30px rgba(255,0,102,0.4)',
        border: '1px solid rgba(255,0,102,0.3)'
      }}>
        <h2 style={{ margin: '0 0 15px 0', color: '#FF0066', fontSize: '22px' }}>
          🌌 ULDM Galaxy Simulator
        </h2>
        
        {/* View Mode Toggle */}
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 'bold' }}>
            View Mode:
          </label>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => setViewMode('single')}
              style={{
                flex: 1,
                padding: '10px',
                background: viewMode === 'single' ? '#FF0066' : '#1a1a1a',
                color: '#fff',
                border: '1px solid ' + (viewMode === 'single' ? '#FF0066' : '#333'),
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 'bold',
                transition: 'all 0.3s'
              }}
            >
              Single Galaxy
            </button>
            <button
              onClick={() => setViewMode('grid')}
              style={{
                flex: 1,
                padding: '10px',
                background: viewMode === 'grid' ? '#FF0066' : '#1a1a1a',
                color: '#fff',
                border: '1px solid ' + (viewMode === 'grid' ? '#FF0066' : '#333'),
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 'bold',
                transition: 'all 0.3s'
              }}
            >
              Grid View (10)
            </button>
          </div>
        </div>
        
        {/* Galaxy Selector */}
        {viewMode === 'single' && (
          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 'bold' }}>
              Select Galaxy:
            </label>
            <select
              value={selectedGalaxy}
              onChange={(e) => setSelectedGalaxy(e.target.value)}
              style={{
                width: '100%',
                padding: '10px',
                background: '#1a1a1a',
                color: '#fff',
                border: '1px solid #333',
                borderRadius: '6px',
                fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              {Object.keys(GALAXY_DATA).map(name => (
                <option key={name} value={name}>
                  {name} (Rc: {GALAXY_DATA[name].Rc.toFixed(2)} kpc, m_φ: {GALAXY_DATA[name].mass_1e23_eV.toFixed(2)})
                </option>
              ))}
            </select>
          </div>
        )}
        
        {/* Time Scale Control */}
        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 'bold' }}>
            ⏱️ Time Evolution:
          </label>
          <select
            value={selectedTimeScale}
            onChange={(e) => {
              setSelectedTimeScale(e.target.value);
              setTimeScale(TIME_SCALES[e.target.value]);
            }}
            style={{
              width: '100%',
              padding: '10px',
              background: '#1a1a1a',
              color: '#fff',
              border: '1px solid #444',
              borderRadius: '6px',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            {Object.keys(TIME_SCALES).map(scale => (
              <option key={scale} value={scale}>{scale}</option>
            ))}
          </select>
          <div style={{ 
            marginTop: '8px', 
            padding: '8px', 
            background: 'rgba(76, 175, 80, 0.1)', 
            borderRadius: '4px',
            fontSize: '11px',
            color: '#4CAF50'
          }}>
            Speed: {TIME_SCALES[selectedTimeScale]}x normal
          </div>
        </div>
        
        {/* Real-time Simulation Stats */}
        {viewMode === 'single' && (
          <div style={{ marginBottom: '15px', padding: '12px', background: 'rgba(255,215,0,0.05)', borderRadius: '8px', border: '1px solid rgba(255,215,0,0.2)' }}>
            <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '10px', color: '#FFD700' }}>
              📊 Real-Time Simulation
            </div>
            <div style={{ fontSize: '12px', marginBottom: '6px' }}>
              Elapsed Time: <span style={{ color: '#4CAF50', fontWeight: 'bold' }}>{simulationStats.time.toFixed(2)} Myr</span>
            </div>
            <div style={{ fontSize: '12px', marginBottom: '6px' }}>
              Total Rotations: <span style={{ color: '#2196F3', fontWeight: 'bold' }}>{simulationStats.rotations.toFixed(2)}</span>
            </div>
            <div style={{ fontSize: '12px' }}>
              Avg Velocity: <span style={{ color: '#FF9800', fontWeight: 'bold' }}>{simulationStats.avgVelocity.toFixed(1)} km/s</span>
            </div>
          </div>
        )}
        
        {/* Galaxy Parameters with Progress Bars */}
        {viewMode === 'single' && (
          <div style={{ marginBottom: '15px' }}>
            <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '10px', color: '#FF0066' }}>
              Galaxy Parameters:
            </div>
            
            {/* Core Radius */}
            <div style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '12px' }}>
                <span>Core Radius (Rc):</span>
                <span style={{ color: '#FF0066', fontWeight: 'bold' }}>{galaxyInfo.Rc.toFixed(2)} kpc</span>
              </div>
              <div style={{ width: '100%', height: '6px', background: '#1a1a1a', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${rcProgress}%`, height: '100%', background: 'linear-gradient(90deg, #FF0066, #FF6699)', transition: 'width 0.5s' }}></div>
              </div>
            </div>
            
            {/* Soliton Velocity */}
            <div style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '12px' }}>
                <span>Soliton Velocity (Vsol):</span>
                <span style={{ color: '#2196F3', fontWeight: 'bold' }}>{galaxyInfo.Vsol.toFixed(1)} km/s</span>
              </div>
              <div style={{ width: '100%', height: '6px', background: '#1a1a1a', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${vsolProgress}%`, height: '100%', background: 'linear-gradient(90deg, #2196F3, #64B5F6)', transition: 'width 0.5s' }}></div>
              </div>
            </div>
            
            {/* ULDM Mass */}
            <div style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '12px' }}>
                <span>ULDM Mass (m<sub>φ</sub>):</span>
                <span style={{ color: '#FFD700', fontWeight: 'bold' }}>{galaxyInfo.mass_1e23_eV.toFixed(2)} × 10⁻²³ eV</span>
              </div>
              <div style={{ width: '100%', height: '6px', background: '#1a1a1a', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${massProgress}%`, height: '100%', background: 'linear-gradient(90deg, #FFD700, #FFA000)', transition: 'width 0.5s' }}></div>
              </div>
            </div>
            
            {/* Chi-squared */}
            {galaxyInfo.chi2 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '12px' }}>
                <span>Reduced χ²:</span>
                <span style={{ color: '#4CAF50', fontWeight: 'bold' }}>{galaxyInfo.chi2.toFixed(3)}</span>
              </div>
            )}
            
            {/* Distance */}
            {galaxyInfo.distance_Mpc && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '12px' }}>
                <span>Distance:</span>
                <span style={{ color: '#9C27B0', fontWeight: 'bold' }}>{galaxyInfo.distance_Mpc.toFixed(1)} Mpc</span>
              </div>
            )}
            
            {galaxyInfo.note && (
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                background: 'rgba(255, 215, 0, 0.1)', 
                borderRadius: '6px',
                fontSize: '11px',
                color: '#FFD700',
                border: '1px solid rgba(255, 215, 0, 0.3)'
              }}>
                ⚠️ {galaxyInfo.note}
              </div>
            )}
          </div>
        )}
        
        {/* Visualization Controls */}
        <div style={{ marginBottom: '15px', paddingTop: '15px', borderTop: '1px solid #333' }}>
          <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '10px' }}>
            Visualization Options:
          </div>
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', marginBottom: '8px', fontSize: '12px' }}>
            <input
              type="checkbox"
              checked={showCore}
              onChange={(e) => setShowCore(e.target.checked)}
              style={{ marginRight: '8px', cursor: 'pointer' }}
            />
            Show Soliton Core Sphere
          </label>
          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: '12px' }}>
            <input
              type="checkbox"
              checked={showVelocityField}
              onChange={(e) => setShowVelocityField(e.target.checked)}
              style={{ marginRight: '8px', cursor: 'pointer' }}
            />
            Show Velocity Field Rings
          </label>
        </div>
        
        {/* Mass Heatmap Legend */}
        <div style={{ marginBottom: '15px', paddingTop: '15px', borderTop: '1px solid #333' }}>
          <div style={{ marginBottom: '10px', fontSize: '13px', fontWeight: 'bold' }}>
            ULDM Mass Heatmap
          </div>
          <div style={{ 
            height: '30px', 
            background: 'linear-gradient(to right, rgb(0,0,255), rgb(64,0,192), rgb(128,0,128), rgb(192,0,64), rgb(255,0,0))',
            borderRadius: '6px',
            marginBottom: '6px',
            boxShadow: '0 2px 10px rgba(255,0,102,0.3)'
          }}></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
            <span>Light (1.14)</span>
            <span>Mean ({MEAN_MASS})</span>
            <span>Heavy (4.90)</span>
          </div>
          <div style={{ fontSize: '10px', color: '#888', marginTop: '5px', textAlign: 'center' }}>
            ×10⁻²³ eV
          </div>
        </div>
        
        {/* Info Section */}
        <div style={{ fontSize: '12px', color: '#888', marginTop: '15px', paddingTop: '15px', borderTop: '1px solid #333' }}>
          <p style={{ margin: '5px 0', fontWeight: 'bold', color: '#FFD700' }}>Visualization Guide:</p>
          <p style={{ margin: '5px 0' }}>🔴 Red sphere: ULDM Soliton Core (Rc)</p>
          <p style={{ margin: '5px 0' }}>⭐ Particle colors: ULDM mass (blue=light, red=heavy)</p>
          <p style={{ margin: '5px 0' }}>🌟 Brightness: Density (bright=core, dim=edge)</p>
          <p style={{ margin: '5px 0', paddingTop: '8px', borderTop: '1px solid #444' }}>📐 Physics: V² = V²<sub>bary</sub> + V²<sub>ULDM</sub></p>
          <p style={{ margin: '5px 0' }}>📊 Mean mass: {MEAN_MASS} × 10⁻²³ eV (9 galaxies)</p>
        </div>
      </div>
      
      {/* 3D Canvas */}
      <Canvas>
        <PerspectiveCamera 
          makeDefault 
          position={viewMode === 'grid' ? [0, 40, 60] : [0, 15, 25]} 
        />
        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          rotateSpeed={0.5}
          minDistance={5}
          maxDistance={viewMode === 'grid' ? 200 : 100}
        />
        
        <ambientLight intensity={0.4} />
        <pointLight position={[20, 20, 20]} intensity={0.6} />
        <pointLight position={[-20, -20, -20]} intensity={0.3} />
        
        <gridHelper args={[viewMode === 'grid' ? 200 : 80, viewMode === 'grid' ? 100 : 50, '#333333', '#1a1a1a']} />
        
        {viewMode === 'single' && showCore && (
          <Galaxy
            galaxyName={selectedGalaxy}
            galaxyData={galaxyInfo}
            dataPoints={currentGalaxyData}
            visible={true}
            timeScale={timeScale}
            showVelocityField={showVelocityField}
            onStatsUpdate={handleStatsUpdate}
          />
        )}
        
        {viewMode === 'grid' && (
          <MultiGalaxyGrid
            galaxies={Object.keys(GALAXY_DATA).filter(name => name !== 'UGC07577')}
            dataMap={MOCK_DATA}
            timeScale={timeScale}
            showVelocityField={showVelocityField}
          />
        )}
      </Canvas>
    </div>
  );
}

export default ULDMGalaxyVisualization;
