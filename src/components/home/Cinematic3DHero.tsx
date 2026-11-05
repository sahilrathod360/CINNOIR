"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import Link from "next/link";
import { Compass, Sparkles, Film, ArrowRight, Play, Eye, Sliders, Calendar } from "lucide-react";

export default function Cinematic3DHero() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglSupported, setWebglSupported] = useState<boolean>(true);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setWebglSupported(false);
      setIsLoaded(true);
      return;
    }

    const currentMount = mountRef.current;
    if (!currentMount) return;

    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let renderer: THREE.WebGLRenderer;
    let particlesMesh: THREE.Points;
    let projectorBeam: THREE.Mesh;
    let cinematicRing: THREE.Mesh;
    let secondaryRing: THREE.Mesh;
    let animationFrameId: number;
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    try {
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(
        55,
        currentMount.clientWidth / currentMount.clientHeight,
        0.1,
        1000
      );
      camera.position.z = 7.5;

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      currentMount.appendChild(renderer.domElement);

      // 1. DUAL-TONE CELLULOID PARTICLES (Silver, Ivory, and subtle Gold/Burgundy dust)
      const particleCount = 850;
      const positions = new Float32Array(particleCount * 3);
      const scales = new Float32Array(particleCount);
      const colors = new Float32Array(particleCount * 3);

      const ivoryColor = new THREE.Color("#EDEAE3");
      const silverColor = new THREE.Color("#77777F");
      const champagneGold = new THREE.Color("#C5A46D");
      const burgundyAccent = new THREE.Color("#722D35");

      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 26;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 18;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 16;

        scales[i] = Math.random() * 2.2 + 0.4;

        // Balanced palette: predominantly ivory & silver with champagne & burgundy highlights
        const mix = Math.random();
        const pColor =
          mix > 0.7
            ? silverColor
            : mix > 0.4
            ? ivoryColor
            : mix > 0.15
            ? champagneGold
            : burgundyAccent;

        colors[i * 3] = pColor.r;
        colors[i * 3 + 1] = pColor.g;
        colors[i * 3 + 2] = pColor.b;
      }

      const particleGeom = new THREE.BufferGeometry();
      particleGeom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      particleGeom.setAttribute("scale", new THREE.BufferAttribute(scales, 1));
      particleGeom.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      // Dynamic canvas circular soft particle texture
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
        gradient.addColorStop(0.3, "rgba(237, 234, 227, 0.7)");
        gradient.addColorStop(0.7, "rgba(119, 119, 127, 0.2)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 32, 32);
      }
      const particleTexture = new THREE.CanvasTexture(canvas);

      const particleMat = new THREE.PointsMaterial({
        size: 0.14,
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        map: particleTexture,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      particlesMesh = new THREE.Points(particleGeom, particleMat);
      scene.add(particlesMesh);

      // 2. VOLUMETRIC PROJECTOR BEAM (Atmospheric 35mm light cone)
      const coneGeom = new THREE.ConeGeometry(5.5, 14, 32, 1, true);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xedeae3,
        transparent: true,
        opacity: 0.025,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      projectorBeam = new THREE.Mesh(coneGeom, coneMat);
      projectorBeam.rotation.x = Math.PI / 2 + 0.3;
      projectorBeam.position.set(0, 3.5, -4);
      scene.add(projectorBeam);

      // 3. MINIMALIST CINEMATIC ORBITAL RINGS
      const ringGeom1 = new THREE.TorusGeometry(4.2, 0.007, 16, 120);
      const ringMat1 = new THREE.MeshBasicMaterial({
        color: 0xc5a46d,
        transparent: true,
        opacity: 0.12,
      });
      cinematicRing = new THREE.Mesh(ringGeom1, ringMat1);
      cinematicRing.rotation.x = Math.PI / 2.8;
      scene.add(cinematicRing);

      const ringGeom2 = new THREE.TorusGeometry(5.4, 0.005, 16, 120);
      const ringMat2 = new THREE.MeshBasicMaterial({
        color: 0x722d35,
        transparent: true,
        opacity: 0.14,
      });
      secondaryRing = new THREE.Mesh(ringGeom2, ringMat2);
      secondaryRing.rotation.y = Math.PI / 3.5;
      scene.add(secondaryRing);

      // Mouse Parallax listener with smooth damping
      const handleMouseMove = (e: MouseEvent) => {
        targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      window.addEventListener("mousemove", handleMouseMove, { passive: true });

      const handleResize = () => {
        if (!currentMount) return;
        camera.aspect = currentMount.clientWidth / currentMount.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
      };
      window.addEventListener("resize", handleResize);

      let isVisible = true;
      let animationFrameId: number | null = null;
      const startTimestamp = performance.now();

      const animate = () => {
        if (!isVisible) {
          animationFrameId = null;
          return;
        }

        animationFrameId = requestAnimationFrame(animate);
        const elapsed = (performance.now() - startTimestamp) * 0.001;

        // Smooth mouse dampening
        mouseX += (targetMouseX - mouseX) * 0.04;
        mouseY += (targetMouseY - mouseY) * 0.04;

        // Subtle slow atmospheric drift
        particlesMesh.rotation.y = elapsed * 0.012 + mouseX * 0.06;
        particlesMesh.rotation.x = elapsed * 0.008 + mouseY * 0.04;

        cinematicRing.rotation.z = elapsed * 0.02;
        cinematicRing.rotation.x = Math.PI / 2.8 + mouseY * 0.08;
        secondaryRing.rotation.y = Math.PI / 3.5 + mouseX * 0.08;

        projectorBeam.rotation.z = Math.sin(elapsed * 0.3) * 0.04 + mouseX * 0.05;

        // Subtle camera dampening
        camera.position.x += (mouseX * 0.4 - camera.position.x) * 0.02;
        camera.position.y += (-mouseY * 0.4 - camera.position.y) * 0.02;
        camera.lookAt(scene.position);

        renderer.render(scene, camera);
      };

      const handleVisibilityChange = () => {
        isVisible = !document.hidden;
        if (isVisible && animationFrameId === null) {
          animate();
        } else if (!isVisible && animationFrameId !== null) {
          cancelAnimationFrame(animationFrameId);
          animationFrameId = null;
        }
      };

      document.addEventListener("visibilitychange", handleVisibilityChange);

      animate();
      setIsLoaded(true);

      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("resize", handleResize);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        if (animationFrameId !== null) {
          cancelAnimationFrame(animationFrameId);
        }
        if (currentMount && renderer.domElement) {
          currentMount.removeChild(renderer.domElement);
        }
        particleGeom.dispose();
        particleMat.dispose();
        coneGeom.dispose();
        coneMat.dispose();
        ringGeom1.dispose();
        ringMat1.dispose();
        ringGeom2.dispose();
        ringMat2.dispose();
        renderer.dispose();
      };
    } catch {
      setWebglSupported(false);
      setIsLoaded(true);
    }
  }, []);

  return (
    <section className="relative w-full min-h-[92vh] flex items-center justify-center overflow-hidden border-b border-white/5 bg-[#09090B]">
      {/* 3D Canvas Mount */}
      <div
        ref={mountRef}
        className="absolute inset-0 z-0 pointer-events-none opacity-80"
        aria-hidden="true"
      />

      {/* Atmospheric Volumetric Scrims & Chiaroscuro Gradients */}
      <div className="absolute inset-0 pointer-events-none z-1 bg-gradient-to-b from-[#09090B]/60 via-transparent to-[#09090B]" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[400px] bg-[#C5A46D]/8 rounded-full blur-[150px] pointer-events-none z-1" />
      <div className="absolute bottom-10 left-12 w-[500px] h-[340px] bg-[#722D35]/12 rounded-full blur-[140px] pointer-events-none z-1" />

      {/* Hero Content */}
      <div className="relative z-10 max-w-5xl mx-auto px-6 py-24 text-center flex flex-col items-center">
        {/* Brand Kicker */}
        <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-white/10 bg-[#17171B]/80 backdrop-blur-md mb-8 shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] animate-ping" />
          <span className="text-[11px] font-medium tracking-[0.25em] text-[#EDEAE3] uppercase">
            A PREMIER CINEMATIC HAVEN
          </span>
        </div>

        {/* Master Tagline & Wordmark */}
        <h1 className="font-cinzel text-4xl sm:text-6xl md:text-7xl lg:text-8xl tracking-tight text-[#EDEAE3] leading-[1.08] mb-6">
          EVERY STORY <br />
          <span className="gold-gradient-text italic font-serif font-light">
            LEAVES A MARK.
          </span>
        </h1>

        {/* Subtitle Introduction */}
        <p className="max-w-2xl text-base sm:text-lg md:text-xl text-[#77777F] leading-relaxed mb-10 font-normal">
          CINNOIR is an evocative, non-derivative sanctuary for cinephiles. Discover masterworks, track releases and episodes with <strong className="text-[#EDEAE3]">NOIRTRACKER</strong>, explore your <strong className="text-[#EDEAE3]">Taste Analysis</strong> archetype, and participate in head-to-head cinematic debates.
        </p>

        {/* Primary Call-to-Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
          <Link
            href="/discover"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 py-4 rounded-xl bg-gradient-to-r from-[#DFCA9F] to-[#C5A46D] text-[#09090B] font-semibold text-sm tracking-wide hover:shadow-[0_0_30px_rgba(197,164,109,0.4)] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
          >
            <Compass className="w-4 h-4 text-[#09090B]" />
            <span>Discover Cinema</span>
            <ArrowRight className="w-4 h-4 text-[#09090B]" />
          </Link>

          <Link
            href="/noirtracker"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-8 py-4 rounded-xl border border-white/15 bg-[#17171B]/90 backdrop-blur-md text-[#EDEAE3] font-medium text-sm tracking-wide hover:bg-[#222228] hover:border-[#C5A46D] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
          >
            <Calendar className="w-4 h-4 text-[#C5A46D]" />
            <span>Open NOIRTRACKER</span>
          </Link>

          <Link
            href="/taste-analysis"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl text-xs uppercase tracking-wider text-[#77777F] hover:text-[#EDEAE3] transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" />
            <span>Taste Analysis</span>
          </Link>
        </div>

        {/* Subtle Feature Pillars */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 mt-16 pt-10 border-t border-white/8 max-w-3xl w-full text-center">
          <div>
            <div className="font-cinzel text-lg sm:text-xl text-[#EDEAE3] font-semibold">Discovery</div>
            <div className="text-[11px] text-[#77777F] uppercase tracking-wider mt-1">Curated Repertory</div>
          </div>
          <div>
            <div className="font-cinzel text-lg sm:text-xl text-[#C5A46D] font-semibold">NOIRTRACKER</div>
            <div className="text-[11px] text-[#77777F] uppercase tracking-wider mt-1">Live Countdowns & TV</div>
          </div>
          <div>
            <div className="font-cinzel text-lg sm:text-xl text-[#EDEAE3] font-semibold">Taste AI</div>
            <div className="text-[11px] text-[#77777F] uppercase tracking-wider mt-1">Archetype Engine</div>
          </div>
          <div>
            <div className="font-cinzel text-lg sm:text-xl text-[#EDEAE3] font-semibold">This or That</div>
            <div className="text-[11px] text-[#77777F] uppercase tracking-wider mt-1">Head-to-Head Arena</div>
          </div>
        </div>
      </div>
    </section>
  );
}
