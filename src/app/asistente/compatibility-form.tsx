"use client";

import Link from "next/link";
import { useState } from "react";
import { reviewCompatibility, type CompatibilityAnswer, type CompatibilityRequirement } from "../../services/compatibility";

type Program = { title: string; href: string; requirements: readonly CompatibilityRequirement[] };

const statusLabels = {
  met: "Cumplimiento positivo",
  unmet: "Requisito no cumplido",
  omitted: "Requisito omitido",
  contradictory: "Información contradictoria",
};
const resultTitles = {
  unmet: "Hay requisitos que no cumples",
  incomplete: "Te quedan requisitos por verificar",
  matches: "Cumples los requisitos consultados",
  contradictory: "Hay respuestas contradictorias",
};

function Questionnaire({ program }: { program: Program }) {
  const [answers, setAnswers] = useState<CompatibilityAnswer[]>(() => program.requirements.map(() => ""));
  const [reviewed, setReviewed] = useState(false);
  const { outcome, requirements } = reviewCompatibility(program.requirements, answers);
  const answeredCount = answers.filter(Boolean).length;

  return (
    <>
      <form aria-label="Cuestionario de compatibilidad" className="directory-filters mt-5" onSubmit={(event) => { event.preventDefault(); setReviewed(true); }}>
        {program.requirements.map((requirement, index) => (
          <label key={requirement.id}>{requirement.question}
            <select value={answers[index]} onChange={(event) => {
              const answer = event.target.value as CompatibilityAnswer;
              setAnswers((current) => current.map((previous, position) => position === index ? answer : previous));
              setReviewed(false);
            }}>
              <option value="">Omitir esta pregunta (opcional)</option>
              <option value="yes">Sí</option>
              <option value="no">No</option>
              <option value="contradictory">La evidencia es contradictoria</option>
            </select>
          </label>
        ))}
        <div>
          <p id="question-progress-label" role="status" className="text-sm">
            {answeredCount} de {program.requirements.length} preguntas respondidas. Puedes omitir cualquiera.
          </p>
          <progress
            aria-labelledby="question-progress-label"
            className="assistant-progress"
            value={answeredCount}
            max={program.requirements.length}
          />
        </div>
        <button className="filter-submit" type="submit">Revisar respuestas</button>
      </form>
      <div aria-live="polite" className="mt-4">
        {reviewed && (
          <div className="directory-notice">
            <h2 className="font-bold">{resultTitles[outcome]}</h2>
            <ul className="my-3 space-y-2">
              {requirements.map(({ id, question, explanation, status }) => (
                <li key={id}>
                  <strong>{statusLabels[status]}.</strong> {question}
                  <span className="block text-sm">{explanation}</span>
                </li>
              ))}
            </ul>
            <p>La entidad confirma la elegibilidad. Revisa los demás requisitos y el plazo antes de postularte.</p>
          </div>
        )}
      </div>
      <Link href={program.href} prefetch={false} className="font-semibold underline underline-offset-4">Ver ficha y requisitos oficiales</Link>
    </>
  );
}

export function CompatibilityForm({ programs, initialSelection }: { programs: readonly Program[]; initialSelection: number }) {
  const [selected, setSelected] = useState(initialSelection);

  return (
    <>
      <label className="mt-5 grid gap-1 font-semibold">Convocatoria
        <select className="w-full min-w-0 rounded border border-[var(--line)] bg-white p-2 text-base" value={selected} onChange={(event) => setSelected(Number(event.target.value))}>
          {programs.map((program, index) => <option key={program.href} value={index}>{program.title}</option>)}
        </select>
      </label>
      <Questionnaire key={selected} program={programs[selected]} />
    </>
  );
}
