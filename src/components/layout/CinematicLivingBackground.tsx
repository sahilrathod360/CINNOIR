"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useCinnoirStore } from "@/store/useCinnoirStore";

export default function CinematicLivingBackground() {
  const mountRef = useRef<HTMLDivElement>(null);
  const { userSettings } = useCinnoirStore();

  const reduceMotion = userSettings.accessibility.reduceMotion;
  const animIntensity = userSettings.appearance.animationIntensity;

  useEffect(() => {
    // Check user preference or device support
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motionDisabled = prefersReduced || reduceMotion || animIntensity === "off";

    const currentMount = mountRef.current;
    if (!currentMount) return;

    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let renderer: THREE.WebGLRenderer;
    let particlesMesh: THREE.Points;
    let lightSweep: THREE.Mesh;
    let animationFrameId: number;
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let isVisible = true;

    try {
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
      );
      camera.position.z = 8;

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false, // Performance optimization
        powerPreference: "high-performance",
      });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      currentMount.appendChild(renderer.domElement);

      // Multi-depth cinematic celluloid dust particles
      const particleCount = animIntensity === "subtle" ? 280 : 550;
      const positions = new Float32Array(particleCount * 3);
      const scales = new Float32Array(particleCount);
      const colors = new Float32Array(particleCount * 3);

      const ivoryColor = new THREE.Color("#EDEAE3");
      const silverColor = new THREE.Color("#77777F");
      const champagneGold = new THREE.Color("#C5A46D");
      const burgundyAccent = new THREE.Color("#722D35");

      for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 32;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 22;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 18;

        scales[i] = Math.random() * 2.0 + 0.3;

        // Controlled cinematic balance: mostly ivory/silver with subtle gold & burgundy
        const mix = Math.random();
        const pColor =
          mix > 0.7
            ? silverColor
            : mix > 0.35
            ? ivoryColor
            : mix > 0.12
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

      // Circular particle texture
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const gradient = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
        gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
        gradient.addColorStop(0.3, "rgba(255, 255, 255, 0.7)");
        gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(8, 8, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      const particleTexture = new THREE.CanvasTexture(canvas);

      const particleMat = new THREE.PointsMaterial({
        size: 0.12,
        map: particleTexture,
        transparent: true,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.7,
      });

      particlesMesh = new THREE.Points(particleGeom, particleMat);
      scene.add(particlesMesh);

      const distantParticles = particlesMesh.clone();
      distantParticles.scale.setScalar(1.8);
      distantParticles.position.z = -4;
      (distantParticles.material as THREE.PointsMaterial).opacity = 0.3;
      scene.add(distantParticles);

      // Subtle atmospheric volumetric light sweep in the backdrop
      const lightGeom = new THREE.PlaneGeometry(16, 16);
      const lightMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color("#C5A46D"),
        transparent: true,
        opacity: 0.025,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      lightSweep = new THREE.Mesh(lightGeom, lightMat);
      lightSweep.position.set(-2, 3, -5);
      scene.add(lightSweep);

      // Mouse Parallax listener
      const handleMouseMove = (e: MouseEvent) => {
        targetMouseX = (e.clientX / window.innerWidth - 0.5) * 1.5;
        targetMouseY = (e.clientY / window.innerHeight - 0.5) * 1.5;
      };

      // Resize listener
      const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };

      // Visibility change to pause loop when tab is backgrounded
      const handleVisibilityChange = () => {
        isVisible = !document.hidden;
      };

      window.addEventListener("mousemove", handleMouseMove, { passive: true });
      window.addEventListener("resize", handleResize);
      document.addEventListener("visibilitychange", handleVisibilityChange);

      // Animation loop
      const timer = new THREE.Timer();
      timer.connect(document);

      const renderFrame = () => {
        if (!motionDisabled) animationFrameId = requestAnimationFrame(renderFrame);

        if (!isVisible) return;

        timer.update();
        const elapsedTime = timer.getElapsed();

        // Smooth mouse lerping
        mouseX += (targetMouseX - mouseX) * 0.04;
        mouseY += (targetMouseY - mouseY) * 0.04;

        // Subtle drifting rotation
        particlesMesh.rotation.y = elapsedTime * 0.015 + mouseX * 0.2;
        particlesMesh.rotation.x = elapsedTime * 0.008 + mouseY * 0.2;

        // Light sweep breathing pulsation
        lightSweep.rotation.z = Math.sin(elapsedTime * 0.15) * 0.1;
        lightSweep.position.x = -2 + Math.sin(elapsedTime * 0.2) * 1.5;

        renderer.render(scene, camera);
      };

      renderFrame();

      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("resize", handleResize);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        timer.disconnect();
        cancelAnimationFrame(animationFrameId);

        if (currentMount && renderer.domElement) {
          currentMount.removeChild(renderer.domElement);
        }
        particleGeom.dispose();
        particleMat.dispose();
        particleTexture.dispose();
        (distantParticles.material as THREE.PointsMaterial).dispose();
        renderer.dispose();
      };
    } catch (error) {
      console.error("CINNOIR cinematic background failed to initialize:", error);
    }
  }, [reduceMotion, animIntensity]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      {/* Three.js Living Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Deep Multi-Depth Vignette and Atmospheric Scrims */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/30 via-transparent to-[#09090B]/90" />
      <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-[#C5A46D]/[0.025] rounded-full blur-[140px]" />
      <div className="absolute bottom-1/4 left-10 w-[500px] h-[500px] bg-[#722D35]/[0.02] rounded-full blur-[120px]" />

      {/* Celluloid Film Grain Texture */}
      <div className="film-grain opacity-40" />
    </div>
  );
}
