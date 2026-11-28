"use client";

import Link from "next/link";
import { useState } from "react";
import { reviewCompatibility, type CompatibilityAnswer } from "../../services/compatibility";

type Program = { title: string; href: string; questions: readonly string[] };

const answerLabels = { yes: "Cumples según tu respuesta", no: "No cumples según tu respuesta", "": "Por verificar" };
const resultTitles = {
  unmet: "Hay requisitos que no cumples",
  incomplete: "Te quedan requisitos por verificar",
  matches: "Cumples los requisitos consultados",
};

function Questionnaire({ program }: { program: Program }) {
  const [answers, setAnswers] = useState<CompatibilityAnswer[]>(() => program.questions.map(() => ""));
  const [reviewed, setReviewed] = useState(false);
  const { outcome, requirements } = reviewCompatibility(program.questions, answers);

  return (
    <>
      <form className="directory-filters mt-5" onSubmit={(event) => { event.preventDefault(); setReviewed(true); }}>
        {program.questions.map((question, index) => (
          <label key={question}>{question}
            <select value={answers[index]} onChange={(event) => {
              const answer = event.target.value as CompatibilityAnswer;
              setAnswers((current) => current.map((previous, position) => position === index ? answer : previous));
              setReviewed(false);
            }}>
              <option value="">Sin responder</option>
              <option value="yes">Sí</option>
              <option value="no">No</option>
            </select>
          </label>
        ))}
        <p className="text-sm">{answers.filter(Boolean).length} de {program.questions.length} preguntas respondidas</p>
        <button className="filter-submit" type="submit">Revisar respuestas</button>
      </form>
      <div aria-live="polite" className="mt-4">
        {reviewed && (
          <div className="directory-notice">
            <h2 className="font-bold">{resultTitles[outcome]}</h2>
            <ul className="my-3 space-y-2">
              {requirements.map(({ question, answer }) => (
                <li key={question}><strong>{answerLabels[answer]}.</strong> {question}</li>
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
        <select className="rounded border border-[var(--line)] bg-white p-2 text-base" value={selected} onChange={(event) => setSelected(Number(event.target.value))}>
          {programs.map((program, index) => <option key={program.href} value={index}>{program.title}</option>)}
        </select>
      </label>
      <Questionnaire key={selected} program={programs[selected]} />
    </>
  );
}
