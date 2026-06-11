import { Router, type IRouter } from "express";
import healthRouter from "./health";
import lecturesRouter from "./lectures";
import explainRouter from "./explain";
import interpretRouter from "./interpret";

const router: IRouter = Router();

router.use(healthRouter);
router.use(lecturesRouter);
router.use(explainRouter);
router.use(interpretRouter);

export default router;
