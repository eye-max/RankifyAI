const { z } = require("zod");

// Structured candidate profile extracted from resume text
const CandidateSchema = z.object({
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  years_of_experience: z.number().nullable(),
  education: z.array(
    z.object({
      degree: z.string().nullable(),
      institution: z.string().nullable(),
      year: z.string().nullable(),
    })
  ),
  skills: z.array(z.string()),
  work_history: z.array(
    z.object({
      title: z.string().nullable(),
      company: z.string().nullable(),
      start_date: z.string().nullable(),
      end_date: z.string().nullable(),
      summary: z.string().nullable(),
    })
  ),
});

// Score + match breakdown returned by the AI when comparing resume vs JD
const ScoreSchema = z.object({
  overall_score: z.number().min(0).max(100),
  matched_skills: z.array(z.string()),
  missing_skills: z.array(z.string()),
  experience_fit: z.enum(["under-qualified", "good-fit", "over-qualified"]),
  red_flags: z.array(z.string()),
  reasoning: z.string(),
});

module.exports = { CandidateSchema, ScoreSchema };
