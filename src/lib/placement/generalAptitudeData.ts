import { PlacementQuestion } from "./placementTypes";
import { GENERAL_APTITUDE_QUANT_AND_DI } from "./generalAptitudeQuant";
import { GENERAL_APTITUDE_LR_AND_VERBAL } from "./generalAptitudeVerbalLogic";

export const GENERAL_APTITUDE_QUESTIONS: PlacementQuestion[] = [
  ...GENERAL_APTITUDE_QUANT_AND_DI,
  ...GENERAL_APTITUDE_LR_AND_VERBAL,
];

export type GeneralAptitudeSectionKey =
  | "all"
  | "quantitative-aptitude"
  | "logical-reasoning"
  | "verbal-ability"
  | "data-interpretation";

export const GENERAL_APTITUDE_SECTIONS: Array<{
  id: GeneralAptitudeSectionKey;
  label: string;
  description: string;
}> = [
  {
    id: "all",
    label: "All Sections",
    description: "Complete 120-question general aptitude bank",
  },
  {
    id: "quantitative-aptitude",
    label: "Quantitative Aptitude",
    description: "Arithmetic, algebra, probability, time-work & speed",
  },
  {
    id: "logical-reasoning",
    label: "Logical Reasoning",
    description: "Series, syllogisms, seating, puzzles, clocks & calendars",
  },
  {
    id: "verbal-ability",
    label: "Verbal Ability",
    description: "Grammar, vocabulary, para jumbles & reading comprehension",
  },
  {
    id: "data-interpretation",
    label: "Data Interpretation",
    description: "Tables, bar charts, pie charts, line graphs & caselets",
  },
];

export function getGeneralAptitudeSection(
  q: PlacementQuestion
): Exclude<GeneralAptitudeSectionKey, "all"> {
  if (q.subtopic === "data-interpretation") {
    return "data-interpretation";
  }
  if (q.categoryId === "logical-reasoning") {
    return "logical-reasoning";
  }
  if (q.categoryId === "verbal-ability") {
    return "verbal-ability";
  }
  return "quantitative-aptitude";
}
