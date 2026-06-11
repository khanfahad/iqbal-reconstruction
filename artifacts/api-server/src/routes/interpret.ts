import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

router.post("/interpret", async (req, res) => {
  try {
    const { paragraph, lectureTitle, lectureId } = req.body;

    if (!paragraph || typeof paragraph !== "string") {
      res.status(400).json({ error: "Missing or invalid paragraph" });
      return;
    }

    const systemPrompt = `You are a reading companion helping modern readers understand Muhammad Iqbal's "The Reconstruction of Religious Thought in Islam" (1930). Paraphrase the given passage into plain, accessible English — preserving its core meaning but removing philosophical jargon and complexity. Write for an intelligent reader who is new to Islamic philosophy and Western idealism. Three sentences maximum. No headers, no bullet points, no commentary — just the paraphrase.`;

    const userPrompt = `Paraphrase this passage from Lecture ${lectureId} ("${lectureTitle ?? ""}") of Iqbal's Reconstruction in plain English:\n\n"${paragraph}"`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 280,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const interpretation =
      completion.choices[0]?.message?.content ?? "No interpretation available.";

    res.json({ interpretation });
  } catch (err) {
    console.error("Interpret error:", err);
    res.status(500).json({ error: "Failed to generate interpretation" });
  }
});

export default router;
