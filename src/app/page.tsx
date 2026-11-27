import Image from "next/image";
import Link from "next/link";

const topics = [
  { href: "/beneficios?tema=educacion", title: "Educación", text: "Cupos y financiación para estudiar.", className: "topic-education" },
  { href: "/beneficios?tema=emprendimiento", title: "Emprendimiento", text: "Convocatorias para crear o fortalecer un negocio.", className: "topic-business" },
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
          <Link href="/beneficios" className="hero-directory">Ver directorio</Link>
        </div>
        <div className="hero-image">
          <Image src="/images/laderas-de-medellin.webp" alt="Paisaje urbano ilustrativo inspirado en las laderas de Medellín" fill priority sizes="(max-width: 760px) 100vw, 48vw" />
          <span>Medellín, Antioquia · Imagen ilustrativa</span>
        </div>
      </section>
      <section className="home-topics" aria-labelledby="explorar">
        <h2 id="explorar" className="display-title">¿Qué estás buscando?</h2>
        <div className="topic-grid">
          {topics.map((topic) => (
            <Link href={topic.href} key={topic.title} className={`topic-card ${topic.className}`}>
              <h3>{topic.title}</h3><p>{topic.text}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
