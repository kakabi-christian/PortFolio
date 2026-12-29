import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  FaGraduationCap,
  FaBriefcase,
  FaUserCheck,
  FaMapMarkerAlt,
  FaGamepad,
  FaPalette,
  FaPhoneAlt,
} from "react-icons/fa";
import { useTheme } from "../Context/ThemeContext";

// Déclaration de type pour contourner l'absence de types officiels dans 'aos'
//@ts-ignore
import AOS from "aos";
import "aos/dist/aos.css";

import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";

type GeometryKind = "icosahedron" | "torus" | "octahedron";

/* ============================================================
   HOOKS UTILITAIRES POUR LE FOND 3D
   ============================================================ */
function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState<boolean>(
    () => typeof window !== "undefined" && window.innerWidth < breakpoint,
  );
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < breakpoint);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [breakpoint]);
  return isMobile;
}

function useMousePosition() {
  const pos = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      pos.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pos.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("mousemove", handleMove);
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);
  return pos;
}

function useScrollDepth() {
  const depth = useRef(0);
  useEffect(() => {
    const handleScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      depth.current =
        max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  return depth;
}

/* ============================================================
   FOND 3D — Scène immersive interactive (identique aux autres pages)
   Accent recalculé en JS selon le thème : WebGL ne lit pas les CSS vars.
   ============================================================ */
function FloatingShape({
  position,
  geometry,
  speed,
  color,
}: {
  position: [number, number, number];
  geometry: GeometryKind;
  speed: number;
  color: string;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const current = useRef(new THREE.Color(color));
  const target = useMemo(() => new THREE.Color(color), [color]);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    mesh.rotation.x = t * speed * 0.3;
    mesh.rotation.y = t * speed * 0.5;
    mesh.position.y = position[1] + Math.sin(t * speed) * 0.4;
    current.current.lerp(target, 0.03);
    (mesh.material as THREE.MeshBasicMaterial).color.copy(current.current);
  });

  return (
    <mesh ref={meshRef} position={position}>
      {geometry === "icosahedron" && <icosahedronGeometry args={[1, 0]} />}
      {geometry === "torus" && <torusGeometry args={[0.8, 0.28, 16, 100]} />}
      {geometry === "octahedron" && <octahedronGeometry args={[1, 0]} />}
      <meshBasicMaterial color={color} wireframe transparent opacity={0.32} />
    </mesh>
  );
}

function SkillCore({ accent }: { accent: string }) {
  const ref = useRef<THREE.Mesh>(null);
  const current = useRef(new THREE.Color(accent));
  const target = useMemo(() => new THREE.Color(accent), [accent]);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    mesh.scale.setScalar(1 + Math.sin(t * 0.6) * 0.06);
    mesh.rotation.y = t * 0.15;
    mesh.rotation.x = t * 0.08;
    current.current.lerp(target, 0.03);
    (mesh.material as THREE.MeshBasicMaterial).color.copy(current.current);
  });

  return (
    <mesh ref={ref} position={[0, 0, -1.5]}>
      <icosahedronGeometry args={[1.6, 1]} />
      <meshBasicMaterial color={accent} wireframe transparent opacity={0.16} />
    </mesh>
  );
}

function ConnectionLines({
  points,
  accent,
}: {
  points: [number, number, number][];
  accent: string;
}) {
  const segments = useMemo(
    () =>
      points.map(
        (p) =>
          [p, [0, 0, -1.5] as [number, number, number]] as [
            [number, number, number],
            [number, number, number],
          ],
      ),
    [points],
  );
  return (
    <>
      {segments.map((seg, i) => (
        <Line
          key={i}
          points={seg}
          color={accent}
          transparent
          opacity={0.14}
          lineWidth={1}
        />
      ))}
    </>
  );
}

function Particles({ count, accent }: { count: number; accent: string }) {
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 16;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 8 - 4;
    }
    return arr;
  }, [count]);
  const ref = useRef<THREE.Points>(null);

  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.getElapsedTime() * 0.015;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        color={accent}
        size={0.03}
        transparent
        opacity={0.5}
        sizeAttenuation
      />
    </points>
  );
}

function SceneRig({
  children,
  mouse,
  scroll,
}: {
  children: React.ReactNode;
  mouse: React.MutableRefObject<{ x: number; y: number }>;
  scroll: React.MutableRefObject<number>;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(({ camera }) => {
    const group = groupRef.current;
    if (!group) return;
    group.rotation.y += (mouse.current.x * 0.15 - group.rotation.y) * 0.02;
    group.rotation.x += (-mouse.current.y * 0.1 - group.rotation.x) * 0.02;
    const targetZ = 8 - scroll.current * 1.4;
    camera.position.z += (targetZ - camera.position.z) * 0.03;
  });

  return <group ref={groupRef}>{children}</group>;
}

function AboutBackground3D({
  accent,
  green,
  isDark,
}: {
  accent: string;
  green: string;
  isDark: boolean;
}) {
  const isMobile = useIsMobile();
  const mouse = useMousePosition();
  const scroll = useScrollDepth();

  const shapePositions = useMemo<[number, number, number][]>(
    () => [
      [-5, 2, -3],
      [5, -2, -4],
      [3, 3, -5],
      [-4, -3, -3],
    ],
    [],
  );
  const visibleShapes = isMobile ? shapePositions.slice(0, 2) : shapePositions;
  const geometries: GeometryKind[] = [
    "icosahedron",
    "torus",
    "octahedron",
    "octahedron",
  ];

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}
    >
      <Canvas
        camera={{ position: [0, 0, 8], fov: 50 }}
        dpr={isMobile ? [1, 1] : [1, 1.5]}
      >
        <SceneRig mouse={mouse} scroll={scroll}>
          <SkillCore accent={accent} />
          <Particles
            count={isMobile ? 50 : isDark ? 140 : 90}
            accent={accent}
          />
          {visibleShapes.map((pos, i) => (
            <FloatingShape
              key={i}
              position={pos}
              geometry={geometries[i % geometries.length]}
              speed={0.4 + i * 0.12}
              color={i % 2 === 0 ? accent : green}
            />
          ))}
          {!isMobile && (
            <ConnectionLines points={visibleShapes} accent={accent} />
          )}
        </SceneRig>
      </Canvas>
    </div>
  );
}

/* ============================================================
   EN-TÊTE DE SECTION (numéro + titre à gauche)
   ============================================================ */
function SectionHead({
  index,
  icon,
  title,
  color,
}: {
  index: string;
  icon: React.ReactNode;
  title: string;
  color: string;
}) {
  return (
    <div className="sec-head">
      <span className="sec-index" style={{ color }}>
        {index}
      </span>
      <h3 className="sec-title" style={{ color: "var(--color-text-main)" }}>
        <span style={{ color }} className="me-2">
          {icon}
        </span>
        {title}
      </h3>
    </div>
  );
}

export default function AboutContent() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  // Accents recalculés selon le thème (contraste correct sur fond clair)
  const ACCENT = isDark ? "#38bdf8" : "#0284c7";
  const GREEN = isDark ? "#22c55e" : "#15803d";
  const RED = isDark ? "#ef4444" : "#b91c1c";

  // Fond principal : #020617 exact en dark (demande explicite), thème sinon
  const pageBg = isDark ? "#020617" : "var(--color-bg)";
  const insetBg = isDark ? "#020617" : "var(--color-surface-2)";

  // Étapes du parcours académique.
  // Pour ajouter une étape, ajoute simplement un objet à ce tableau.
  const academicSteps: Array<{
    year: string;
    period: string;
    title: string;
    place: string;
    color: string;
    current?: boolean;
    content?: React.ReactNode;
  }> = [
    {
      year: "2023",
      period: "2023 – 2024 · Première année",
      title: "Institut Universitaire de la Côte (IUC)",
      place: "Logbessou, Douala — Technologie de l'Informatique (TI)",
      color: GREEN,
      content: <>Réorientation réussie vers le numérique.</>,
    },
    {
      year: "2024",
      period: "2024 – 2025 · Deuxième année",
      title:
        "IUC - Programmation et Développement d'Applications Mobiles (PAM)",
      place: "Logbessou, Douala",
      color: GREEN,
      content: (
        <>
          Obtention du{" "}
          <strong style={{ color: "var(--color-text-main)" }}>
            Diplôme d'Études Collégiales (DEC)
          </strong>{" "}
          attestant de compétences avancées en programmation et technologies
          mobiles.
        </>
      ),
    },
    {
      year: "2025",
      period: "2025 – 2026 · Troisième année",
      title: "IUC - Concepteur Développeur Web Full-Stack (CDWFS)",
      place: "Logbessou, Douala",
      color: GREEN,
      content: (
        <>
          Maîtrise quotidienne de la stack{" "}
          <strong style={{ color: "var(--color-text-main)" }}>
            Laravel & React
          </strong>
          , conception UI/UX sur Figma.
        </>
      ),
    },
    {
      year: "2026",
      period: "2026 – 2027 · Master 1",
      title:
        "3iL Ingénieurs - Expert en Architecture et Développement Logiciel (EADL)",
      place: "Limoges, France",
      color: ACCENT,
      current: true,
    },
  ];

  useEffect(() => {
    AOS.init({
      duration: 900,
      once: true,
      easing: "ease-out-quart",
    });
  }, []);

  return (
    <section
      className="py-5 position-relative overflow-hidden"
      style={{
        backgroundColor: pageBg,
        minHeight: "100vh",
        color: "var(--color-text-main)",
        transition: "background-color 0.3s ease",
        // marginLeft:"-7%",
      }}
    >
      <style>{`
        /* ---------- Marge latérale de la page ---------- */
        .page-wrap.container-fluid {
          max-width: 1400px;
          padding-left: 16px;
          padding-right: 16px;
        }
        @media (min-width: 768px) {
          .page-wrap.container-fluid {
            padding-left: 60px;
            padding-right: 60px;
          }
        }

        /* ---------- HERO ---------- */
        .hero {
          display: grid;
          grid-template-columns: 1fr;
          gap: 40px;
          align-items: center;
          padding: 56px 0 72px;
        }
        @media (min-width: 992px) {
          .hero { grid-template-columns: 1.4fr 1fr; }
        }
        .hero-kicker {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-size: 0.78rem;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: ${GREEN};
          margin-bottom: 18px;
        }
        .hero-kicker::before {
          content: "";
          width: 36px;
          height: 2px;
          background: ${GREEN};
          box-shadow: ${isDark ? `0 0 10px ${GREEN}` : "none"};
        }
        .hero-name {
          font-weight: 800;
          line-height: 1.02;
          letter-spacing: -0.03em;
          font-size: clamp(2.6rem, 7vw, 5.4rem);
          margin: 0 0 18px;
          color: var(--color-text-main);
        }
        .hero-name .grad {
          background: linear-gradient(100deg, ${ACCENT}, ${GREEN});
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .hero-role {
          font-size: clamp(1rem, 2vw, 1.25rem);
          color: var(--color-text-muted);
          max-width: 560px;
          line-height: 1.6;
          margin-bottom: 26px;
        }
        .hero-role strong { color: var(--color-text-main); }

        /* ---------- Avatar KC ---------- */
        .avatar-wrap {
          position: relative;
          display: flex;
          justify-content: center;
        }
        .avatar-wrap::before {
          content: "";
          position: absolute;
          inset: 8%;
          border-radius: 50%;
          background: radial-gradient(circle, ${ACCENT}33, transparent 70%);
          filter: blur(40px);
        }
        .avatar-ring {
          position: relative;
          width: clamp(200px, 26vw, 280px);
          aspect-ratio: 1;
          border-radius: 50%;
          animation: avatarPulse 3s ease-in-out infinite;
        }
        .avatar-ring::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: conic-gradient(from 0deg, ${ACCENT}, ${GREEN}, ${ACCENT});
          animation: ringSpin 8s linear infinite;
        }
        .avatar-inner {
          position: absolute;
          inset: 8px;
          border-radius: 50%;
          background: ${insetBg};
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: clamp(3.4rem, 8vw, 5.4rem);
          font-weight: 800;
          letter-spacing: 3px;
          color: ${ACCENT};
          text-shadow: ${isDark ? `0 0 30px ${ACCENT}80` : "none"};
          z-index: 1;
        }
        @keyframes ringSpin { to { transform: rotate(360deg); } }
        @keyframes avatarPulse {
          0%, 100% { box-shadow: 0 0 24px ${ACCENT}40; }
          50%      { box-shadow: 0 0 56px ${ACCENT}73; }
        }

        /* ---------- Sections ---------- */
        .sec {
          display: grid;
          grid-template-columns: 1fr;
          gap: 28px;
          padding: 56px 0;
          border-top: 1px solid var(--color-border);
        }
        @media (min-width: 992px) {
          .sec { grid-template-columns: 300px 1fr; gap: 60px; }
        }
        .sec-head { position: sticky; top: 90px; align-self: start; }
        @media (max-width: 991.98px) { .sec-head { position: static; } }
        .sec-index {
          display: block;
          font-size: 0.85rem;
          font-weight: 800;
          letter-spacing: 0.2em;
          margin-bottom: 8px;
        }
        .sec-title {
          font-size: clamp(1.4rem, 2.6vw, 1.9rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          margin: 0;
          display: flex;
          align-items: center;
        }

        .about-text p {
          font-size: 1.02rem;
          line-height: 1.9;
          margin-bottom: 20px;
          max-width: 760px;
        }

        /* ---------- Frise du parcours (sans cartes) ---------- */
        .journey { position: relative; }
        .j-row {
          position: relative;
          display: grid;
          grid-template-columns: 170px 44px 1fr;
          grid-template-areas: "year rail body";
          align-items: start;
        }
        .j-year {
          grid-area: year;
          padding: 22px 0 22px;
          text-align: right;
          font-size: clamp(2.4rem, 5vw, 3.6rem);
          font-weight: 800;
          line-height: 1;
          letter-spacing: -0.03em;
          color: transparent;
          -webkit-text-stroke: 1.5px var(--tl-color);
          opacity: 0.55;
          transition: opacity 0.35s ease, color 0.35s ease,
            text-shadow 0.35s ease;
        }
        .j-row:hover .j-year,
        .j-row.current .j-year {
          opacity: 1;
          color: var(--tl-color);
          text-shadow: ${isDark ? "0 0 28px var(--tl-color)" : "none"};
        }

        .j-rail { grid-area: rail; position: relative; }
        .j-rail::before {
          content: "";
          position: absolute;
          left: 50%;
          top: 0;
          bottom: 0;
          width: 2px;
          transform: translateX(-50%);
          background: linear-gradient(to bottom, ${GREEN}, ${ACCENT});
          opacity: 0.45;
        }
        .j-row:first-child .j-rail::before { top: 34px; }
        .j-row:last-child .j-rail::before { bottom: auto; height: 34px; }
        .j-dot {
          position: absolute;
          left: 50%;
          top: 26px;
          width: 18px;
          height: 18px;
          transform: translateX(-50%);
          border-radius: 50%;
          background: var(--tl-color);
          border: 3px solid ${pageBg};
          box-shadow: 0 0 0 2px var(--tl-color),
            ${isDark ? "0 0 14px var(--tl-color)" : "0 0 0 transparent"};
          z-index: 2;
          transition: transform 0.3s ease;
        }
        .j-row:hover .j-dot { transform: translateX(-50%) scale(1.25); }
        .j-row.current .j-dot { animation: dotPulse 2s infinite; }
        @keyframes dotPulse {
          0%   { box-shadow: 0 0 0 2px var(--tl-color), 0 0 0 0 var(--tl-color); }
          70%  { box-shadow: 0 0 0 2px var(--tl-color), 0 0 0 16px transparent; }
          100% { box-shadow: 0 0 0 2px var(--tl-color), 0 0 0 0 transparent; }
        }

        .j-body {
          grid-area: body;
          position: relative;
          padding: 22px 0 34px 8px;
          transition: transform 0.35s ease;
        }
        .j-row:hover .j-body { transform: translateX(8px); }
        .j-body::before {
          content: "";
          position: absolute;
          left: -8px;
          top: 26px;
          bottom: 34px;
          width: 3px;
          border-radius: 3px;
          background: var(--tl-color);
          transform: scaleY(0);
          transform-origin: top;
          transition: transform 0.35s ease;
        }
        .j-row:hover .j-body::before,
        .j-row.current .j-body::before { transform: scaleY(1); }

        .j-period {
          display: inline-block;
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--color-text-muted);
          margin-bottom: 8px;
        }
        .j-pill {
          display: inline-block;
          margin-left: 10px;
          padding: 3px 10px;
          border-radius: 999px;
          font-size: 0.66rem;
          font-weight: 800;
          letter-spacing: 0.12em;
          background: ${ACCENT};
          color: #020617;
          vertical-align: middle;
        }
        .j-title {
          font-size: clamp(1.05rem, 1.8vw, 1.3rem);
          font-weight: 700;
          line-height: 1.35;
          margin: 0 0 6px;
          color: var(--color-text-main);
        }
        .j-place {
          font-size: 0.9rem;
          font-weight: 600;
          color: var(--tl-color);
          margin: 0 0 8px;
        }
        .j-text {
          font-size: 0.92rem;
          line-height: 1.7;
          color: var(--color-text-muted);
          margin: 0;
          max-width: 620px;
        }

        /* Mobile : frise en colonne */
        @media (max-width: 767.98px) {
          .j-row {
            grid-template-columns: 34px 1fr;
            grid-template-areas: "rail year" "rail body";
          }
          .j-year { text-align: left; padding: 18px 0 0 6px; font-size: 2.2rem; }
          .j-body { padding: 6px 0 30px 6px; }
          .j-row:hover .j-body { transform: none; }
          .j-body::before { display: none; }
          .j-dot { top: 24px; }
          .j-row:first-child .j-rail::before { top: 32px; }
          .j-row:last-child .j-rail::before { height: 32px; }
        }

        /* ---------- Expérience ---------- */
        .xp {
          position: relative;
          padding-left: 26px;
        }
        .xp::before {
          content: "";
          position: absolute;
          left: 0;
          top: 4px;
          bottom: 4px;
          width: 3px;
          border-radius: 3px;
          background: linear-gradient(to bottom, ${ACCENT}, ${GREEN});
        }
        .xp h4 {
          font-size: clamp(1.15rem, 2vw, 1.5rem);
          font-weight: 800;
          margin: 0 0 8px;
          color: var(--color-text-main);
        }

        /* ---------- Contact ---------- */
        .contact-strip {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          padding-top: 56px;
          border-top: 1px solid var(--color-border);
        }
        .contact-pill {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 12px 22px;
          border-radius: 999px;
          font-size: 0.92rem;
          font-weight: 600;
          color: var(--color-text-main);
          background: ${insetBg};
          border: 1px solid var(--color-border);
          transition: border-color 0.3s ease, transform 0.3s ease;
        }
        .contact-pill:hover {
          border-color: ${ACCENT};
          transform: translateY(-2px);
        }

        .tag {
          display: inline-block;
          padding: 6px 14px;
          border-radius: 999px;
          font-size: 0.78rem;
          font-weight: 600;
        }
      `}</style>

      {/* Fond 3D Interactif Three.js unifié */}
      <AboutBackground3D accent={ACCENT} green={GREEN} isDark={isDark} />

      {/* Éléments d'arrière-plan lumineux subtils */}
      <div
        className="position-absolute top-0 start-50 translate-middle-x rounded-circle"
        style={{
          width: "600px",
          height: "600px",
          background: `radial-gradient(circle, ${ACCENT}0d 0%, transparent 70%)`,
          filter: "blur(60px)",
          zIndex: 0,
          pointerEvents: "none",
        }}
      ></div>
      <div
        className="position-absolute bottom-0 end-0 rounded-circle"
        style={{
          width: "500px",
          height: "500px",
          background: `radial-gradient(circle, ${GREEN}0a 0%, transparent 70%)`,
          filter: "blur(50px)",
          zIndex: 0,
          pointerEvents: "none",
        }}
      ></div>

      <div
        className="container-fluid page-wrap py-4 position-relative"
        style={{ zIndex: 1 }}
      >
        {/* ===================== HERO ===================== */}
        <div className="hero">
          <div data-aos="fade-right">
            {/* <div className="hero-kicker">À propos de moi</div> */}
            <h1 className="hero-name">
              Kakabi
              <br />
              <span className="grad">Christian</span>
            </h1>
            <p className="hero-role">
              Étudiant en <strong>Master 1 EADL</strong> à{" "}
              <strong>3iL Ingénieurs</strong>, Limoges. Développeur full-stack
              passionné par la <strong>conception d'interfaces</strong>{" "}
              soignées et l'<strong>innovation</strong>.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <span
                className="tag"
                style={{
                  backgroundColor: `${ACCENT}26`,
                  color: ACCENT,
                  border: `1px solid ${ACCENT}4d`,
                }}
              >
                Software Engineer
              </span>
              <span
                className="tag"
                style={{
                  backgroundColor: `${GREEN}26`,
                  color: GREEN,
                  border: `1px solid ${GREEN}4d`,
                }}
              >
                Designer
              </span>
              <span
                className="tag"
                style={{
                  backgroundColor: `${RED}1f`,
                  color: RED,
                  border: `1px solid ${RED}4d`,
                }}
              >
                Student
                
              </span>
            </div>
          </div>

          <div className="avatar-wrap" data-aos="zoom-in" data-aos-delay="150">
            <div className="avatar-ring">
              <div className="avatar-inner">KC</div>
            </div>
          </div>
        </div>

        {/* ===================== 01 — PROFIL ===================== */}
        <div className="sec" data-aos="fade-up">
          <SectionHead
            index="01"
            icon={<FaUserCheck />}
            title="Profil & Vision Créative"
            color={ACCENT}
          />
          <div className="about-text">
            <p style={{ color: "var(--color-text-main)" }}>
              Je m'appelle{" "}
              <strong style={{ color: ACCENT }}>Kakabi Christian</strong>,
              étudiant en Master 1 en informatique, en formation{" "}
              <strong style={{ color: ACCENT }}>
                EADL (Expert en Architecture et Développement Logiciel)
              </strong>{" "}
              à <strong style={{ color: GREEN }}>3iL Ingénieurs</strong> en
              France dans la ville de{" "}
              <strong style={{ color: ACCENT }}>Limoges</strong>. Au quotidien,
              j'exerce ma passion pour le développement logiciel à travers des
              technologies comme{" "}
              <strong style={{ color: ACCENT }}>Laravel et React</strong>.
            </p>
            <p style={{ color: "var(--color-text-muted)" }}>
              Alliant mon expertise en{" "}
              <strong style={{ color: ACCENT }}>
                <FaPalette className="me-1" /> design UI/UX (Figma)
              </strong>{" "}
              et mon amour pour l'univers immersif des{" "}
              <strong style={{ color: GREEN }}>
                <FaGamepad className="me-1" /> jeux vidéo
              </strong>
              , je conçois des interfaces ergonomiques, fluides et esthétiques
              qui placent l'expérience utilisateur au cœur de chaque projet.
            </p>
          </div>
        </div>

        {/* ===================== 02 — PARCOURS ===================== */}
        <div className="sec" data-aos="fade-up">
          <SectionHead
            index="02"
            icon={<FaGraduationCap />}
            title="Parcours Académique & International"
            color={GREEN}
          />

          <div className="journey">
            {academicSteps.map((step, i) => (
              <div
                key={step.period}
                className={`j-row ${step.current ? "current" : ""}`}
                style={{ ["--tl-color" as any]: step.color }}
                data-aos="fade-up"
                data-aos-delay={i * 100}
              >
                <div className="j-year">{step.year}</div>

                <div className="j-rail">
                  <span className="j-dot"></span>
                </div>

                <div className="j-body">
                  <span className="j-period">
                    {step.period}
                    {step.current && <span className="j-pill">EN COURS</span>}
                  </span>
                  <h4 className="j-title">{step.title}</h4>
                  <p className="j-place">{step.place}</p>
                  {step.content && <p className="j-text">{step.content}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ===================== 03 — EXPÉRIENCE ===================== */}
        <div className="sec" data-aos="fade-up">
          <SectionHead
            index="03"
            icon={<FaBriefcase />}
            title="Expérience Professionnelle"
            color={ACCENT}
          />

          <div className="xp">
            <h4>Stage Académique – LEVEGI</h4>
            <p
              className="small mb-3"
              style={{ color: "var(--color-text-muted)" }}
            >
              <FaMapMarkerAlt className="me-1" style={{ color: RED }} /> Akwa,
              Douala
            </p>
            <p
              style={{
                color: "var(--color-text-main)",
                lineHeight: 1.8,
                maxWidth: 680,
              }}
            >
              Stage académique de deux mois effectué en vue de l'obtention du
              DEC. Supervision technique assurée par{" "}
              <strong>M. PAGOUEN KAWE Ragil</strong>.
            </p>
            <div className="d-flex flex-wrap gap-2">
              <span
                className="tag"
                style={{
                  backgroundColor: `${ACCENT}26`,
                  color: ACCENT,
                  border: `1px solid ${ACCENT}4d`,
                }}
              >
                Programmation Application Mobile (PAM)
              </span>
              <span
                className="tag"
                style={{
                  backgroundColor: `${GREEN}26`,
                  color: GREEN,
                  border: `1px solid ${GREEN}4d`,
                }}
              >
                UI/UX & Développement
              </span>
            </div>
          </div>
        </div>

        {/* ===================== CONTACT ===================== */}
        <div className="contact-strip" data-aos="fade-up">
          <span className="contact-pill">
            <FaMapMarkerAlt style={{ color: RED }} /> Limoges, France
          </span>
          <span className="contact-pill">
            <FaPhoneAlt style={{ color: ACCENT }} /> +33 758 772 936
          </span>
        </div>
      </div>
    </section>
  );
}