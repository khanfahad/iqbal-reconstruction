import { Router } from "express";
import { getLectureSummaries, getLectureById } from "../services/lectureExtractor";
import { GetLectureParams } from "@workspace/api-zod";

const router = Router();

router.get("/lectures", (_req, res) => {
  try {
    const summaries = getLectureSummaries();
    res.json(summaries);
  } catch (err) {
    res.status(500).json({ error: "Failed to load lectures" });
  }
});

router.get("/lectures/:id", (req, res) => {
  try {
    const parsed = GetLectureParams.safeParse({ id: Number(req.params.id) });
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid lecture id" });
      return;
    }

    const lecture = getLectureById(parsed.data.id);
    if (!lecture) {
      res.status(404).json({ error: "Lecture not found" });
      return;
    }

    res.json(lecture);
  } catch (err) {
    res.status(500).json({ error: "Failed to load lecture" });
  }
});

export default router;
