# Metodología de compatibilidad

Cada regla versionada registra campo, operador permitido, valor o rango, ámbito, tipo, texto de evidencia y URL. Operadores iniciales: pertenencia a grupo, rango inclusivo o exclusivo, igualdad y combinaciones explícitas AND/OR. Las reglas se clasifican en obligatorias, preferenciales y sujetas a disponibilidad.

| Resultado | Condición |
| --- | --- |
| Convocatoria cerrada | Cierre respaldado por evidencia oficial o vencimiento inequívoco |
| No cumple uno o más requisitos conocidos | Falla comprobada de un requisito obligatorio no contradictorio |
| Requisitos pendientes de verificación | Evidencia insuficiente, conflicto o criterio sin formalizar que afecta la evaluación |
| Requiere información adicional | Falta una respuesta necesaria para evaluar una regla confirmada |
| Cumple los requisitos conocidos | Todos los requisitos obligatorios conocidos y revisados coinciden |
| Posiblemente elegible | Coincidencias confirmadas con variables de selección, prioridad o cupo aún abiertas |

La tabla propone precedencia, de arriba hacia abajo. Cuando una condición no puede evaluarse, el resultado explica el motivo y cita evidencia. Prioridad y cupos jamás equivalen a un requisito incumplido. Evitar probabilidades arbitrarias. La decisión de asignación corresponde a la entidad. Cierres sin hora mantienen precisión de día y se interpretan con la semántica confirmada de la fuente en America/Bogota. Los conflictos significativos se revisan antes de publicar un cambio.
