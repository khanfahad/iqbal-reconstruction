import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { ExplainTermBody } from "@workspace/api-zod";

const router = Router();

router.post("/explain", async (req, res) => {
  try {
    const parsed = ExplainTermBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    const { term, context, lectureId, category } = parsed.data;

    const categoryLabel =
      category === "person"
        ? "a person"
        : category === "islamic_concept"
          ? "an Islamic concept"
          : category === "philosophical_idea"
            ? "a philosophical idea"
            : category === "historical_event"
              ? "a historical event or movement"
              : "a term or idea";

    const systemPrompt = `You are a scholar and teacher guiding readers through Muhammad Iqbal's "The Reconstruction of Religious Thought in Islam" (1930). Your explanations are warm, precise, and accessible — written for an intelligent reader who is not yet a specialist in Islamic philosophy. You help readers grasp both the general significance of a term and, crucially, how Iqbal specifically engages with it.

Format your response in clean markdown with 2-3 short paragraphs. No headers or bullet points — flowing prose only. Keep total length under 300 words.`;

    const userPrompt = `The reader is on Lecture ${lectureId} of Iqbal's Reconstruction and has clicked on the term "${term}" (which is ${categoryLabel}).

Here is the surrounding passage:
---
${context}
---

Please explain:
1. Who or what "${term}" is in general (1-2 sentences of background)
2. Why Iqbal engages with "${term}" and what role it plays in his argument in this lecture

Do not use section headers. Write in warm, engaging scholarly prose.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 600,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const explanation =
      completion.choices[0]?.message?.content ?? "No explanation available.";

    res.json({
      term,
      category: category ?? "philosophical_idea",
      explanation,
    });
  } catch (err) {
    console.error("Explain error:", err);
    res.status(500).json({ error: "Failed to generate explanation" });
  }
});

export default router;
