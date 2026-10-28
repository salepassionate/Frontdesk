'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Sparkles,
  Layers,
  Palette,
  RotateCw,
  Share2,
  Calendar,
  MessageCircle,
  Video,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Volume2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import { BRAND } from '@/config/brand';
import { useDashboard } from '../DashboardContext';

type ShowcaseConfig = {
  headline: string;
  tagline: string;
  themeColor: string;
  wireframe: boolean;
  rotationSpeed: number;
  particles: boolean;
};

const THEME_PRESETS = [
  { name: 'Cyan Neon', hex: '#06b6d4' },
  { name: 'Emerald Cyber', hex: '#10b981' },
  { name: 'Amber Gold', hex: '#f59e0b' },
  { name: 'Crimson Velvet', hex: '#f43f5e' },
  { name: 'Violet Nebula', hex: '#8b5cf6' },
];

export function Interactive3DShowcase({
  initialHeadline,
  initialTagline,
  initialService,
}: {
  initialHeadline?: string;
  initialTagline?: string;
  initialService?: { name: string; price: number; description?: string };
}) {
  const toast = useToast();
  const { business } = useDashboard();
  // Retail/shop businesses sell a catalog by chat, not by appointment — mirrors the same
  // check in Topbar.tsx.
  const isShop = business?.industry_id === 'fragrance' || business?.industry_id === 'retail';

  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const animIdRef = useRef<number | null>(null);
  const meshGroupRef = useRef<THREE.Group | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);

  const [config, setConfig] = useState<ShowcaseConfig>({
    headline: initialHeadline || `${business?.name || 'Exclusive Studio'} Flagship Experience`,
    tagline: initialTagline || 'Spin, zoom and explore before you buy.',
    themeColor: '#f59e0b',
    wireframe: true,
    rotationSpeed: 0.008,
    particles: true,
  });

  const [isAutoRotating, setIsAutoRotating] = useState(true);
  const [activeTab, setActiveTab] = useState<'preview' | 'customizer'>('preview');

  // Mouse parallax interaction
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      mouseRef.current.targetX = x * 0.5;
      mouseRef.current.targetY = y * 0.5;
    };

    const el = containerRef.current;
    if (el) el.addEventListener('mousemove', handleMouseMove);
    return () => {
      if (el) el.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  // Three.js Scene Setup & Render Loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 550;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 4.5;

    // 2. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    rendererRef.current = renderer;

    // Clean previous children
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(renderer.domElement);

    // 3. Central Mesh Group
    const group = new THREE.Group();
    scene.add(group);
    meshGroupRef.current = group;

    // Outer Geometric Icosahedron
    const outerGeo = new THREE.IcosahedronGeometry(1.6, 2);
    const outerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.themeColor),
      wireframe: config.wireframe,
      roughness: 0.2,
      metalness: 0.8,
      emissive: new THREE.Color(config.themeColor),
      emissiveIntensity: 0.15,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    group.add(outerMesh);

    // Inner Crystalline Sphere
    const innerGeo = new THREE.OctahedronGeometry(0.9, 2);
    const innerMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.9,
      ior: 1.5,
      transparent: true,
      opacity: 0.75,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    group.add(innerMesh);

    // 4. Orbiting Particle Cloud
    const particleCount = 350;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      const radius = 2.2 + Math.random() * 1.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      particlePositions[i] = radius * Math.sin(phi) * Math.cos(theta);
      particlePositions[i + 1] = radius * Math.sin(phi) * Math.sin(theta);
      particlePositions[i + 2] = radius * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: new THREE.Color(config.themeColor),
      size: 0.035,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    });
    const particleSystem = new THREE.Points(particleGeo, particleMat);
    scene.add(particleSystem);
    particlesRef.current = particleSystem;

    // 5. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
    dirLight.position.set(5, 5, 5);
    scene.add(dirLight);

    const pointLight = new THREE.PointLight(new THREE.Color(config.themeColor), 3, 10);
    pointLight.position.set(-3, -2, 2);
    scene.add(pointLight);

    // 6. Animation Loop
    const animate = () => {
      animIdRef.current = requestAnimationFrame(animate);

      // Smooth mouse parallax
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.05;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.05;

      if (group) {
        if (isAutoRotating) {
          group.rotation.y += config.rotationSpeed;
          group.rotation.x += config.rotationSpeed * 0.5;
        }
        group.rotation.y += (mouseRef.current.x - group.rotation.y) * 0.05;
        group.rotation.x += (-mouseRef.current.y - group.rotation.x) * 0.05;
      }

      if (particleSystem) {
        particleSystem.rotation.y -= config.rotationSpeed * 0.6;
      }

      renderer.render(scene, camera);
    };

    animate();

    // Resize Handler
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth;
      const newH = container.clientHeight;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animIdRef.current) cancelAnimationFrame(animIdRef.current);
      renderer.dispose();
      outerGeo.dispose();
      outerMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
    };
  }, [config.rotationSpeed, config.themeColor, config.wireframe, isAutoRotating]);

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}/dashboard/showcase`;
      navigator.clipboard.writeText(url);
      toast.success('3D Showcase link copied to clipboard!');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header & Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand/20 text-brand-bright">
              <Layers className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-xl font-bold text-white">3D Showcase</h2>
            <span className="rounded-full border border-brand/30 bg-brand/10 px-2.5 py-0.5 text-[10px] font-semibold text-brand-bright">
              Live
            </span>
          </div>
          <p className="mt-1 text-xs text-gray-400">
            An interactive 3D page customers can spin and explore — a shareable showroom for your storefront.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={activeTab === 'preview' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('preview')}
          >
            Live 3D Preview
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'customizer' ? 'primary' : 'secondary'}
            onClick={() => setActiveTab('customizer')}
          >
            <Palette className="h-3.5 w-3.5 mr-1" /> Style & 3D Controls
          </Button>
          <Button size="sm" variant="secondary" onClick={handleShare}>
            <Share2 className="h-3.5 w-3.5 mr-1" /> Share
          </Button>
        </div>
      </div>

      {/* Main 3D Canvas Container */}
      <div className="relative min-h-[560px] w-full overflow-hidden rounded-3xl border border-ink-750 bg-gradient-to-b from-ink-950 via-black to-ink-950 shadow-2xl">
        {/* WebGL Canvas Mount */}
        <div ref={containerRef} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />

        {/* Ambient Glow matching theme */}
        <div
          style={{ backgroundColor: config.themeColor }}
          className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full opacity-15 blur-3xl transition-colors duration-500"
        />

        {/* Overlaid UI Content */}
        <div className="relative z-10 flex h-full min-h-[560px] flex-col justify-between p-6 md:p-10 pointer-events-none">
          {/* Top Brand Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 pointer-events-auto rounded-full border border-white/10 bg-black/40 px-4 py-2 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full animate-ping" style={{ backgroundColor: config.themeColor }} />
              <span className="text-xs font-bold text-white tracking-wide uppercase">
                {business?.name || 'Luxury Studio'}
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-bright" />
            </div>

            {/* Orbit / Rotation Toggle */}
            <button
              type="button"
              onClick={() => setIsAutoRotating(!isAutoRotating)}
              className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-xs font-medium text-gray-300 hover:text-white backdrop-blur-md transition"
            >
              <RotateCw className={cn('h-3.5 w-3.5', isAutoRotating && 'animate-spin')} />
              <span>{isAutoRotating ? 'Pause Orbit' : 'Auto Orbit'}</span>
            </button>
          </div>

          {/* Central Hero Headlines */}
          <div className="max-w-xl space-y-3 pointer-events-auto mt-auto mb-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3.5 py-1 text-xs font-semibold text-brand-bright backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              <span>See it before you buy it</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-5xl drop-shadow-md">
              {config.headline}
            </h1>
            <p className="text-sm font-normal text-gray-300 leading-relaxed drop-shadow">
              {config.tagline}
            </p>

            {/* Featured Offering Pill */}
            {initialService && (
              <div className="mt-3 inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-black/50 p-3 backdrop-blur-md">
                <div>
                  <div className="text-xs font-bold text-white">{initialService.name}</div>
                  <div className="text-[11px] text-gray-400">{initialService.description || 'Premium Offering'}</div>
                </div>
                <div className="rounded-xl bg-brand/20 px-3 py-1 text-xs font-bold text-brand-bright">
                  {initialService.price} {business?.currency || 'ETB'}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                variant="primary"
                onClick={() => toast.success(isShop ? 'Order modal triggered!' : 'Booking modal triggered!')}
                className="shadow-lg shadow-brand/25"
              >
                {isShop
                  ? <><MessageCircle className="h-4 w-4 mr-2" /> Order on Telegram</>
                  : <><Calendar className="h-4 w-4 mr-2" /> Book Appointment</>}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  window.open('/dashboard/settings?tab=telegram', '_blank');
                }}
              >
                <MessageCircle className="h-4 w-4 mr-2" /> Talk with AI Salesperson
              </Button>
            </div>
          </div>

          {/* Bottom Bar Controls Info */}
          <div className="flex items-center justify-between text-[11px] text-gray-400">
            <span>🖱️ Click & drag, or move your cursor, to look around</span>
            <span className="flex items-center gap-1">
              Powered by {BRAND.name} <ExternalLink className="h-3 w-3" />
            </span>
          </div>
        </div>
      </div>

      {/* Style & 3D Controls Drawer / Customizer */}
      {activeTab === 'customizer' && (
        <div className="grid gap-6 rounded-2xl border border-ink-750 bg-ink-850/60 p-6 md:grid-cols-3">
          {/* Accent Color Palette */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-gray-300">Theme Palette</label>
            <div className="flex flex-wrap gap-2">
              {THEME_PRESETS.map((t) => (
                <button
                  key={t.hex}
                  type="button"
                  onClick={() => setConfig({ ...config, themeColor: t.hex })}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition',
                    config.themeColor === t.hex
                      ? 'border-white bg-white/10 text-white'
                      : 'border-ink-700 bg-ink-900/60 text-gray-400 hover:text-white',
                  )}
                >
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.hex }} />
                  <span>{t.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 3D Geometry Toggles */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-gray-300">3D Mesh & Wireframe</label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfig({ ...config, wireframe: !config.wireframe })}
                className={cn(
                  'rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
                  config.wireframe
                    ? 'border-brand bg-brand/20 text-brand-bright'
                    : 'border-ink-700 bg-ink-900 text-gray-400',
                )}
              >
                Holographic Wireframe: {config.wireframe ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Orbit Speed */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-gray-300">Orbit Speed: {config.rotationSpeed * 1000}</label>
            <input
              type="range"
              min="0"
              max="0.03"
              step="0.002"
              value={config.rotationSpeed}
              onChange={(e) => setConfig({ ...config, rotationSpeed: parseFloat(e.target.value) })}
              className="w-full accent-brand"
            />
          </div>
        </div>
      )}
    </div>
  );
}
