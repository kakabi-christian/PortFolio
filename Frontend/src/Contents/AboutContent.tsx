import React, { useEffect, useState, useRef, useMemo } from "react";
import {
  FaGraduationCap,
  FaBriefcase,
  FaUserCheck,
  FaMapMarkerAlt,
  FaRocket,
  FaGamepad,
  FaPalette,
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

export default function AboutContent() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const isMobile = useIsMobile();

  // Accents recalculés selon le thème (contraste correct sur fond clair)
  const ACCENT = isDark ? "#38bdf8" : "#0284c7";
  const GREEN = isDark ? "#22c55e" : "#15803d";
  const RED = isDark ? "#ef4444" : "#b91c1c";

  // Fond principal : #020617 exact en dark (demande explicite), thème sinon
  const pageBg = isDark ? "#020617" : "var(--color-bg)";
  // Fond "encastré" des blocs internes (timeline, contact, expérience) :
  // en dark on garde #020617 (contraste net contre les cartes translucides),
  // en light on utilise une nuance de surface secondaire du thème
  const insetBg = isDark ? "#020617" : "var(--color-surface-2)";

  const cardShadowStrong = isDark
    ? "0 25px 50px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.1)"
    : "0 20px 40px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.6)";
  const cardShadowMed = isDark
    ? "0 15px 35px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.05)"
    : "0 12px 28px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.5)";
  const headerBadgeShadow = isDark
    ? "0 8px 32px rgba(0,0,0,0.3)"
    : "0 8px 24px rgba(15, 23, 42, 0.08)";

  // Étapes du parcours académique (affichées sur la frise verticale).
  // Pour ajouter une étape, ajoute simplement un objet à ce tableau.
  const academicSteps: Array<{
    period: string;
    title: string;
    place: string;
    color: string;
    current?: boolean;
    content: React.ReactNode;
  }> = [
    {
      period: "2023 – 2024 (Première année)",
      title: "Institut Universitaire de la Côte (IUC)",
      place: "Logbessou, Douala — Technologie de l'Informatique (TI)",
      color: GREEN,
      content: <>Réorientation réussie vers le numérique.</>,
    },
    {
      period: "2024 – 2025 (Deuxième année)",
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
      period: "2025 – 2026 (Troisième année)",
      title:
        "IUC - Concepteur Développeur Web Full-Stack (CDWFS)",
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
      period: "2026 – 2027 (Master 1 – En cours)",
      title:
        "3iL Ingénieurs - Expert en Architecture et Développement Logiciel (EADL)",
      place: "Limoges, France",
      color: ACCENT,
      current: true,
      content: (
        <>
        
        </>
      ),
    },
  ];

  useEffect(() => {
    AOS.init({
      duration: 1000,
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
      }}
    >
      {/* Styles de la frise verticale + avatar */}
      <style>{`
        /* ---------- Marge latérale de la page ---------- */
        .page-wrap.container-fluid {
          max-width: none;
          padding-left: 16px;
          padding-right: 16px;
        }
        @media (min-width: 768px) {
          .page-wrap.container-fluid {
            padding-left: 60px;
            padding-right: 60px;
          }
        }

        /* ---------- Carte d'identité : largeur ---------- */
        .profile-card-wrap {
          position: relative;
          width: 100%;
          max-width: 420px;
          margin: 0 auto;
        }
        @media (min-width: 992px) {
          .profile-card-wrap {
            max-width: none;
            margin: 0;
          }
        }

        /* ---------- Avatar KC ---------- */
        .avatar-ring {
          position: relative;
          width: 160px;
          height: 160px;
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
          inset: 6px;
          border-radius: 50%;
          background: ${insetBg};
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 3.2rem;
          font-weight: 800;
          letter-spacing: 2px;
          color: ${ACCENT};
          text-shadow: ${isDark ? `0 0 24px ${ACCENT}80` : "none"};
          z-index: 1;
        }
        @keyframes ringSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes avatarPulse {
          0%, 100% { box-shadow: 0 0 20px ${ACCENT}40; }
          50%      { box-shadow: 0 0 42px ${ACCENT}73; }
        }

        /* ---------- Frise verticale ---------- */
        .tl-wrap {
          position: relative;
          padding: 8px 0;
        }
        .tl-wrap::before {
          content: "";
          position: absolute;
          top: 0;
          bottom: 0;
          left: 20px;
          width: 2px;
          border-radius: 2px;
          background: linear-gradient(to bottom, ${GREEN}, ${ACCENT});
          opacity: 0.55;
        }
        .tl-item {
          position: relative;
          padding-left: 56px;
          margin-bottom: 32px;
        }
        .tl-item:last-child {
          margin-bottom: 0;
        }
        .tl-item::after {
          content: "";
          position: absolute;
          top: 32px;
          left: 32px;
          width: 24px;
          height: 2px;
          background: var(--tl-color);
          opacity: 0.4;
        }
        .tl-dot {
          position: absolute;
          top: 22px;
          left: 10px;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: var(--tl-color);
          border: 4px solid ${insetBg};
          box-shadow: 0 0 0 2px var(--tl-color), 0 0 14px var(--tl-color);
          z-index: 2;
        }
        .tl-dot.current {
          animation: tlPulse 2s infinite;
        }
        @keyframes tlPulse {
          0%   { box-shadow: 0 0 0 2px var(--tl-color), 0 0 0 0 var(--tl-color); }
          70%  { box-shadow: 0 0 0 2px var(--tl-color), 0 0 0 14px transparent; }
          100% { box-shadow: 0 0 0 2px var(--tl-color), 0 0 0 0 transparent; }
        }
        @media (min-width: 768px) {
          .tl-wrap::before {
            left: 50%;
            transform: translateX(-50%);
          }
          .tl-item {
            width: 50%;
            padding-left: 0;
            padding-right: 48px;
          }
          .tl-item.right {
            margin-left: 50%;
            padding-right: 0;
            padding-left: 48px;
          }
          .tl-item::after {
            left: auto;
            right: 0;
            width: 48px;
          }
          .tl-item.right::after {
            right: auto;
            left: 0;
          }
          .tl-dot {
            left: auto;
            right: -11px;
          }
          .tl-item.right .tl-dot {
            right: auto;
            left: -11px;
          }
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
        {/* En-tête de la page */}
        <div className="text-center mb-5" data-aos="fade-up">
          <h2
            className="fw-bold display-5 mb-2"
            style={{ color: "var(--color-text-main)", marginTop: "25px" }}
          >
            À propos de{" "}
            <span
              style={{
                color: ACCENT,
                textShadow: isDark ? `0 0 20px ${ACCENT}4d` : "none",
              }}
            >
              moi
            </span>
          </h2>
          <div
            className="mx-auto mb-3"
            style={{
              width: "80px",
              height: "4px",
              backgroundColor: GREEN,
              borderRadius: "2px",
              boxShadow: isDark ? `0 0 10px ${GREEN}` : "none",
            }}
          ></div>
          <p
            className="lead fs-6 mx-auto"
            style={{ color: "var(--color-text-muted)", maxWidth: "700px" }}
          >
            Découvrez mon parcours, mes compétences full-stack, mon sens du
            design UI/UX et ma passion pour l'innovation.
          </p>
        </div>

        {/* Section 1 : Profil et Informations */}
        <div className="row g-4 align-items-center mb-5">
          <div
            className="col-lg-5 text-center"
            data-aos="fade-right"
            data-aos-delay="100"
          >
            <div className="profile-card-wrap">
              {/* Halo flou derrière la carte */}
              <div
                className="position-absolute top-50 start-50 translate-middle rounded-4"
                style={{
                  width: "100%",
                  height: "100%",
                  background: `linear-gradient(135deg, ${ACCENT}4d, ${GREEN}33)`,
                  zIndex: 0,
                  filter: "blur(25px)",
                  transform: "scale(1.08)",
                }}
              ></div>

              {/* Carte d'identité */}
              <div
                className="p-4 rounded-4 position-relative shadow-2xl"
                style={{
                  backgroundColor: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  boxShadow: cardShadowStrong,
                  zIndex: 1,
                }}
              >
                <div className="avatar-ring mx-auto mb-4">
                  <div className="avatar-inner">KC</div>
                </div>

                <h3
                  className="fw-bold fs-4 mb-1"
                  style={{ color: "var(--color-text-main)" }}
                >
                  Kakabi Christian
                </h3>
                <p
                  className="small fw-semibold mb-3"
                  style={{ color: ACCENT }}
                >
                  Étudiant Master 1 – EADL
                </p>

                <div className="d-flex flex-wrap justify-content-center gap-2 mb-3">
                  <span
                    className="badge px-3 py-2"
                    style={{
                      backgroundColor: `${ACCENT}26`,
                      color: ACCENT,
                      border: `1px solid ${ACCENT}4d`,
                    }}
                  >
                    Software Engineer
                  </span>
                  <span
                    className="badge px-3 py-2"
                    style={{
                      backgroundColor: `${GREEN}26`,
                      color: GREEN,
                      border: `1px solid ${GREEN}4d`,
                    }}
                  >
                    UI/UX Figma
                  </span>
                </div>

                <div
                  className="d-flex align-items-center justify-content-center gap-2 small"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  <FaMapMarkerAlt style={{ color: RED }} />
                  <span>3iL Ingénieurs · Limoges, France</span>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-7" data-aos="fade-left" data-aos-delay="200">
            <div
              className="p-4 p-lg-5 rounded-4 h-100 position-relative shadow-2xl"
              style={{
                backgroundColor: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                boxShadow: cardShadowMed,
              }}
            >
              <h3
                className="fw-bold fs-4 mb-3 d-flex align-items-center gap-2"
                style={{ color: ACCENT }}
              >
                <FaUserCheck /> Profil & Vision Créative
              </h3>
              <p
                className="small lh-lg mb-3"
                style={{ color: "var(--color-text-main)" }}
              >
                Je m'appelle{" "}
                <strong style={{ color: ACCENT }}>Kakabi Christian</strong>,
                étudiant en Master 1 en informatique, en formation{" "}
                <strong style={{ color: ACCENT }}>
                  EADL (Expert en Architecture et Développement Logiciel)
                </strong>{" "}
                à <strong style={{ color: GREEN }}>3iL Ingénieurs</strong>
                en France dans la ville de{" "}
                <strong style={{ color: ACCENT }}>Limoges</strong>. Au
                quotidien, j'exerce ma passion pour le développement logiciel à
                travers des technologies comme{" "}
                <strong style={{ color: ACCENT }}>Laravel et React</strong>.
              </p>
              <p
                className="small lh-lg mb-3"
                style={{ color: "var(--color-text-muted)" }}
              >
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
              <div
                className="d-flex align-items-center gap-2 small p-3 rounded-3 mt-4 shadow-sm"
                style={{
                  backgroundColor: insetBg,
                  border: "1px solid var(--color-border)",
                }}
              >
                <FaMapMarkerAlt style={{ color: RED }} className="fs-5" />
                <span style={{ color: "var(--color-text-main)" }}>
                  Limoges-France | +33 758 772 936
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2 : Parcours Académique — frise verticale */}
        <div className="mb-5" data-aos="fade-up" data-aos-delay="300">
          <div
            className="p-4 p-lg-5 rounded-4 shadow-2xl"
            style={{
              backgroundColor: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              boxShadow: cardShadowMed,
            }}
          >
            <div className="row align-items-center mb-4">
              <div className="col-lg-7">
                <h3
                  className="fw-bold fs-4 m-0 d-flex align-items-center gap-2"
                  style={{ color: GREEN }}
                >
                  <FaGraduationCap /> Parcours Académique & International
                </h3>
              </div>
            </div>

            <div className="tl-wrap">
              {academicSteps.map((step, i) => {
                const isRight = i % 2 === 1;
                const aosType = isMobile
                  ? "fade-up"
                  : isRight
                    ? "fade-left"
                    : "fade-right";

                return (
                  <div
                    key={step.period}
                    className={`tl-item ${isRight ? "right" : ""}`}
                    style={{ ["--tl-color" as any]: step.color }}
                    data-aos={aosType}
                    data-aos-delay={350 + i * 100}
                  >
                    <span
                      className={`tl-dot ${step.current ? "current" : ""}`}
                    ></span>

                    <div
                      className="p-4 rounded-3 shadow-sm"
                      style={{
                        backgroundColor: insetBg,
                        border: step.current
                          ? `1px solid ${ACCENT}`
                          : "1px solid var(--color-border)",
                      }}
                    >
                      <span
                        className="badge mb-2 px-3 py-1"
                        style={
                          step.current
                            ? {
                                backgroundColor: ACCENT,
                                color: "#020617",
                                fontWeight: "bold",
                              }
                            : {
                                backgroundColor: "var(--color-surface-2)",
                                color: "var(--color-text-muted)",
                              }
                        }
                      >
                        {step.period}
                      </span>
                      <h4
                        className="fw-bold fs-6 mb-1"
                        style={{ color: "var(--color-text-main)" }}
                      >
                        {step.title}
                      </h4>
                      <p
                        className="small mb-2 fw-semibold"
                        style={{ color: step.color }}
                      >
                        {step.place}
                      </p>
                      <p
                        className="small mb-0"
                        style={{ color: "var(--color-text-muted)" }}
                      >
                        {step.content}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 3 : Expérience Professionnelle (Stage Levegi) */}
        <div
          className="row justify-content-center mb-5"
          data-aos="fade-up"
          data-aos-delay="500"
        >
          <div className="col-12">
            <div
              className="p-4 p-lg-5 rounded-4 shadow-2xl"
              style={{
                backgroundColor: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                boxShadow: cardShadowMed,
              }}
            >
              <div className="row align-items-center mb-4">
                <div className="col-lg-7">
                  <h3
                    className="fw-bold fs-4 m-0 d-flex align-items-center gap-2"
                    style={{ color: ACCENT }}
                  >
                    <FaBriefcase /> Expérience Professionnelle
                  </h3>
                </div>
              </div>

              <div
                className="p-4 rounded-3 shadow-sm"
                style={{
                  backgroundColor: insetBg,
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="d-flex flex-wrap justify-content-between align-items-center mb-2">
                  <h4
                    className="fw-bold fs-6 mb-0"
                    style={{ color: "var(--color-text-main)" }}
                  >
                    Stage Académique – LEVEGI
                  </h4>
                </div>
                <p
                  className="small mb-2"
                  style={{ color: "var(--color-text-muted)" }}
                >
                  <FaMapMarkerAlt className="me-1" style={{ color: RED }} />{" "}
                  Akwa, Douala
                </p>
                <p
                  className="small mb-3"
                  style={{ color: "var(--color-text-main)" }}
                >
                  Stage académique de deux mois effectué en vue de l'obtention
                  du DEC. Supervision technique assurée par{" "}
                  <strong style={{ color: "var(--color-text-main)" }}>
                    M. PAGOUEN KAWE Ragil
                  </strong>
                  .
                </p>
                <div className="d-flex flex-wrap gap-2 small">
                  <span
                    className="badge px-3 py-1"
                    style={{
                      backgroundColor: `${ACCENT}26`,
                      color: ACCENT,
                      border: `1px solid ${ACCENT}4d`,
                    }}
                  >
                    Programmation Application Mobile (PAM)
                  </span>
                  <span
                    className="badge px-3 py-1"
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
          </div>
        </div>
      </div>
    </section>
  );
}