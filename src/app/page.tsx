import Link from "next/link";
import hero480 from "../assets/laderas-de-medellin-480.webp";
import hero560 from "../assets/laderas-de-medellin-560.webp";
import hero768 from "../assets/laderas-de-medellin-768.webp";
import hero1080 from "../assets/laderas-de-medellin-1080.webp";

const topics = [
  { href: "/beneficios?tema=educacion", title: "Educación", text: "Cupos y financiación para estudiar.", className: "topic-education" },
  { href: "/beneficios?tema=emprendimiento", title: "Emprendimiento", text: "Convocatorias para crear o fortalecer un negocio.", className: "topic-business" },
  { href: "/beneficios?tema=vivienda", title: "Vivienda", text: "Subsidios para acceder a vivienda.", className: "topic-housing" },
  { href: "/fuentes", title: "Fuentes oficiales", text: "Consulta directamente a las entidades.", className: "topic-sources" },
];

export default function Home() {
  return (
    <>
      <section className="home-hero">
        <div className="hero-copy">
          <p className="eyebrow">Beneficios públicos en Colombia</p>
          <h1>Encuentra apoyo para lo que sigue.</h1>
          <p>Explora subsidios, créditos condonables y convocatorias, con fechas y enlaces de las entidades responsables.</p>
          <form method="get" action="/beneficios" className="hero-search">
            <label htmlFor="buscar-inicio" className="sr-only">Buscar beneficios</label>
            <input id="buscar-inicio" name="q" placeholder="Ej. Sapiencia o Fondo Emprender" maxLength={100} />
            <button type="submit">Buscar</button>
          </form>
          <div className="flex flex-wrap gap-x-4">
            <Link href="/beneficios" prefetch={false} className="hero-directory">Ver directorio</Link>
            <Link href="/beneficios?estado=accepting#resultados" prefetch={false} className="hero-directory">Ver abiertas o con cierre hoy</Link>
          </div>
        </div>
        <div className="hero-image">
          {/* eslint-disable-next-line @next/next/no-img-element -- Las variantes WebP se generan antes del despliegue. */}
          <img
            src={hero768.src}
            srcSet={`${hero480.src} 480w, ${hero560.src} 560w, ${hero768.src} 768w, ${hero1080.src} 1080w`}
            sizes="(max-width: 639px) calc(100vw - 2.5rem), (max-width: 760px) calc(100vw - 4rem), min(calc((100vw - 4rem) / 2.06), 33rem)"
            width={hero768.width}
            height={hero768.height}
            fetchPriority="high"
            alt="Paisaje urbano ilustrativo inspirado en las laderas de Medellín"
          />
          <span>Medellín, Antioquia · Imagen ilustrativa</span>
        </div>
      </section>
      <section className="home-topics" aria-labelledby="explorar">
        <h2 id="explorar" className="display-title">¿Qué estás buscando?</h2>
        <div className="topic-grid">
          {topics.map((topic) => (
            <Link href={topic.href} prefetch={topic.href.startsWith("/beneficios") ? false : undefined} key={topic.title} className={`topic-card ${topic.className}`}>
              <h3>{topic.title}</h3><p>{topic.text}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className="home-topics" aria-labelledby="estados-directorio">
        <h2 id="estados-directorio" className="display-title">Explora las ediciones por estado</h2>
        <p className="mb-5 max-w-3xl text-sm text-[var(--muted)]">
          El catálogo es parcial y reúne ediciones verificadas con fechas y enlaces oficiales; no es un censo de todos los apoyos disponibles en Colombia.
        </p>
        <div className="topic-grid">
          <Link href="/beneficios?estado=accepting#resultados" prefetch={false} className="topic-card topic-education">
            <h3>Ver oportunidades abiertas</h3><p>Incluye las que tienen cierre hoy, según las fechas publicadas.</p>
          </Link>
          <Link href="/beneficios?estado=scheduled#resultados" prefetch={false} className="topic-card topic-business">
            <h3>Ver próximas aperturas</h3><p>Consulta ediciones con inicio futuro registrado.</p>
          </Link>
          <Link href="/beneficios?estado=closed&orden=deadline_desc#resultados" prefetch={false} className="topic-card topic-housing">
            <h3>Ver cierres recientes</h3><p>Las ediciones cerradas aparecen primero por fecha de cierre.</p>
          </Link>
          <Link href="/beneficios#resultados" prefetch={false} className="topic-card topic-sources">
            <h3>Ver todo el directorio</h3><p>Explora las ediciones publicadas, abiertas o cerradas.</p>
          </Link>
        </div>
      </section>
    </>
  );
}
