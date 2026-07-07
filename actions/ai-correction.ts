"use server"

import { generateText } from "ai"

export async function correctSpanishText(text: string): Promise<string> {
  if (!text || text.trim().length < 5) return text

  const { text: corrected } = await generateText({
    model: "openai/gpt-4.1-nano",
    system: `Eres un asistente que corrige y mejora textos técnicos en español escrito por técnicos de control de plagas en Chile.
Tu tarea: corregir ortografía, puntuación y gramática del texto dado.
Reglas estrictas:
- Mantén el significado exacto y el vocabulario técnico (ratón, cucaracha, cebo, estación, plaga, desratización, desinsectación, etc.)
- No agregues ni quites información
- No cambies el tono ni el estilo del técnico
- No uses negritas, cursivas ni formato markdown
- Responde SOLO con el texto corregido, sin explicaciones ni comillas`,
    messages: [{ role: "user", content: text }],
  })

  return corrected.trim()
}
