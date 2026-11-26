import { describe, expect, it } from "vitest";
import { databaseUrl } from "../../src/config/database-env";

const pooled = "postgresql://app:password@localhost/catalogo";
const direct = "postgresql://app:password@localhost:5433/catalogo";

describe("databaseUrl", () => {
  it("usa la conexión principal para consultas", () => {
    expect(databaseUrl({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct }, "query")).toBe(pooled);
  });
  it("prefiere la conexión directa en migraciones y admite la principal", () => {
    expect(databaseUrl({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: direct }, "migration")).toBe(direct);
    expect(databaseUrl({ DATABASE_URL: pooled, DATABASE_URL_UNPOOLED: " " }, "migration")).toBe(pooled);
  });
  it("identifica la variable incorrecta sin desvelar su contenido", () => {
    expect(() => databaseUrl({ DATABASE_URL: "valor-privado-invalido" }, "query"))
      .toThrow(/^Configura DATABASE_URL con una URL PostgreSQL válida\.$/);
  });
});
