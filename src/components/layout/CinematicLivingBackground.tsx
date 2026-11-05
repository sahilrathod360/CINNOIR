"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useCinnoirStore } from "@/store/useCinnoirStore";

export default function CinematicLivingBackground() {
  const mountRef = useRef<HTMLDivElement>(null);
  const { userSettings } = useCinnoirStore();

  const reduceMotion = userSettings?.accessibility?.reduceMotion;
  const animIntensity = userSettings?.appearance?.animationIntensity || "cinematic";

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motionDisabled = prefersReduced || reduceMotion || animIntensity === "off";
    const isMobile = window.innerWidth < 768;
    const isLowPowerDevice =
      isMobile ||
      (typeof navigator !== "undefined" &&
        ((navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) ||
          ((navigator as Navigator & { deviceMemory?: number }).deviceMemory !== undefined &&
            (navigator as Navigator & { deviceMemory?: number }).deviceMemory! <= 4)));

    const currentMount = mountRef.current;
    if (!currentMount) return;

    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let renderer: THREE.WebGLRenderer;
    let mainParticles: THREE.Points;
    let foreDustMotes: THREE.Points;
    let projectorCone: THREE.Mesh;
    let projectorCone2: THREE.Mesh;
    let animationFrameId: number | null = null;
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let isVisible = true;
    let cleanupFn: (() => void) | null = null;
    const lookAtOrigin = new THREE.Vector3(0, 0, 0);

    // Defer WebGL setup to allow React DOM and initial page components to paint immediately
    const initTimer = setTimeout(() => {
      try {
        if (!mountRef.current) return;
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(
          60,
          window.innerWidth / window.innerHeight,
          0.1,
          1000
        );
        camera.position.z = 10;

        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: false,
          powerPreference: "high-performance",
        });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPowerDevice ? 1 : 1.5));
        currentMount.appendChild(renderer.domElement);

      // Create glowing radial circular particle texture
      const createParticleTexture = (size = 32) => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const center = size / 2;
          const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
          gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
          gradient.addColorStop(0.2, "rgba(237, 234, 227, 0.85)");
          gradient.addColorStop(0.5, "rgba(197, 164, 109, 0.4)");
          gradient.addColorStop(0.8, "rgba(114, 45, 53, 0.1)");
          gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(center, center, center, 0, Math.PI * 2);
          ctx.fill();
        }
        return new THREE.CanvasTexture(canvas);
      };

      const particleTexture = createParticleTexture(32);

      // 1. MIDGROUND CELLULOID PARTICLES
      const count = motionDisabled || isLowPowerDevice ? 180 : animIntensity === "subtle" ? 350 : 750;
      const positions = new Float32Array(count * 3);
      const scales = new Float32Array(count);
      const colors = new Float32Array(count * 3);

      const ivoryColor = new THREE.Color("#EDEAE3");
      const silverColor = new THREE.Color("#888892");
      const champagneGold = new THREE.Color("#C5A46D");
      const burgundyAccent = new THREE.Color("#8B323D");

      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 36;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 26;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 22;

        scales[i] = Math.random() * 0.4 + 0.35;

        const mix = Math.random();
        const pColor =
          mix > 0.65
            ? silverColor
            : mix > 0.3
            ? ivoryColor
            : mix > 0.1
            ? champagneGold
            : burgundyAccent;

        colors[i * 3] = pColor.r;
        colors[i * 3 + 1] = pColor.g;
        colors[i * 3 + 2] = pColor.b;
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geom.setAttribute("scale", new THREE.BufferAttribute(scales, 1));
      geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size: 0.55,
        map: particleTexture,
        transparent: true,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.85,
      });

      mainParticles = new THREE.Points(geom, mat);
      scene.add(mainParticles);

      // 2. FOREGROUND FLOATING LUMINOUS DUST MOTES
      const foreCount = motionDisabled || isLowPowerDevice ? 24 : 60;
      const forePos = new Float32Array(foreCount * 3);
      const foreColors = new Float32Array(foreCount * 3);

      for (let i = 0; i < foreCount; i++) {
        forePos[i * 3] = (Math.random() - 0.5) * 24;
        forePos[i * 3 + 1] = (Math.random() - 0.5) * 16;
        forePos[i * 3 + 2] = (Math.random() - 0.5) * 8 + 2;

        const pColor = Math.random() > 0.4 ? champagneGold : ivoryColor;
        foreColors[i * 3] = pColor.r;
        foreColors[i * 3 + 1] = pColor.g;
        foreColors[i * 3 + 2] = pColor.b;
      }

      const foreGeom = new THREE.BufferGeometry();
      foreGeom.setAttribute("position", new THREE.BufferAttribute(forePos, 3));
      foreGeom.setAttribute("color", new THREE.BufferAttribute(foreColors, 3));

      const foreMat = new THREE.PointsMaterial({
        size: 0.85,
        map: particleTexture,
        transparent: true,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.9,
      });

      foreDustMotes = new THREE.Points(foreGeom, foreMat);
      scene.add(foreDustMotes);

      // 3. VOLUMETRIC 35MM PROJECTOR LIGHT BEAM CONES
      const coneGeom = new THREE.ConeGeometry(8, 22, 32, 1, true);
      const coneMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color("#C5A46D"),
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      projectorCone = new THREE.Mesh(coneGeom, coneMat);
      projectorCone.rotation.x = Math.PI / 2 + 0.25;
      projectorCone.position.set(-6, 8, -8);
      scene.add(projectorCone);

      const coneMat2 = new THREE.MeshBasicMaterial({
        color: new THREE.Color("#722D35"),
        transparent: true,
        opacity: 0.035,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      projectorCone2 = new THREE.Mesh(coneGeom, coneMat2);
      projectorCone2.rotation.x = Math.PI / 2 - 0.2;
      projectorCone2.position.set(6, -6, -10);
      scene.add(projectorCone2);

      // Mouse Parallax listener
      const handleMouseMove = (e: MouseEvent) => {
        targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      };

      // Resize listener
      const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };

      const startTimestamp = performance.now();

      const renderFrame = () => {
        if (!isVisible || motionDisabled) {
          animationFrameId = null;
          return;
        }

        animationFrameId = requestAnimationFrame(renderFrame);

        const elapsedTime = (performance.now() - startTimestamp) * 0.001;

        // Smooth mouse lerping
        mouseX += (targetMouseX - mouseX) * 0.04;
        mouseY += (targetMouseY - mouseY) * 0.04;

        // Subtle drifting rotation and mouse parallax
        mainParticles.rotation.y = elapsedTime * 0.015 + mouseX * 0.15;
        mainParticles.rotation.x = elapsedTime * 0.008 + mouseY * 0.12;

        foreDustMotes.rotation.y = -elapsedTime * 0.025 + mouseX * 0.25;
        foreDustMotes.rotation.x = elapsedTime * 0.015 + mouseY * 0.2;

        // Projector light beam sweep
        projectorCone.rotation.z = Math.sin(elapsedTime * 0.2) * 0.1 + mouseX * 0.08;
        projectorCone.position.x = -6 + Math.sin(elapsedTime * 0.15) * 1.5;

        projectorCone2.rotation.z = -Math.cos(elapsedTime * 0.18) * 0.08 - mouseX * 0.06;

        camera.position.x += (mouseX * 0.3 - camera.position.x) * 0.02;
        camera.position.y += (-mouseY * 0.3 - camera.position.y) * 0.02;
        camera.lookAt(lookAtOrigin);

        renderer.render(scene, camera);
      };

      // Visibility change to pause loop when tab is backgrounded
      const handleVisibilityChange = () => {
        isVisible = !document.hidden;
        if (isVisible && !motionDisabled && animationFrameId === null) {
          renderFrame();
        } else if (!isVisible && animationFrameId !== null) {
          cancelAnimationFrame(animationFrameId);
          animationFrameId = null;
        }
      };

      window.addEventListener("mousemove", handleMouseMove, { passive: true });
      window.addEventListener("resize", handleResize);
      document.addEventListener("visibilitychange", handleVisibilityChange);

      if (motionDisabled) {
        // Render single static frame for reduced motion
        renderer.render(scene, camera);
      } else {
        renderFrame();
      }

      cleanupFn = () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("resize", handleResize);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        if (animationFrameId !== null) {
          cancelAnimationFrame(animationFrameId);
        }

        if (currentMount && renderer?.domElement && renderer.domElement.parentNode === currentMount) {
          currentMount.removeChild(renderer.domElement);
        }
        geom?.dispose();
        mat?.dispose();
        foreGeom?.dispose();
        foreMat?.dispose();
        coneGeom?.dispose();
        coneMat?.dispose();
        coneMat2?.dispose();
        particleTexture?.dispose();
        renderer?.dispose();
      };
    } catch (error) {
      console.error("CINNOIR cinematic background failed to initialize:", error);
    }
  }, 60);

  return () => {
    clearTimeout(initTimer);
    if (cleanupFn) cleanupFn();
  };
}, [reduceMotion, animIntensity]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      {/* Three.js Living Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Atmospheric Volumetric Scrims */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/40 via-transparent to-[#09090B]/80 pointer-events-none" />
      <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-[#C5A46D]/[0.03] rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/4 left-10 w-[450px] h-[450px] bg-[#722D35]/[0.025] rounded-full blur-[120px] pointer-events-none" />

      {/* Celluloid Film Grain Texture */}
      <div className="film-grain opacity-30 pointer-events-none" />
    </div>
  );
}
