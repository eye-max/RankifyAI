const Groq = require("groq-sdk");
const { CandidateSchema, ScoreSchema } = require("./schemas");

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

/**
 * Strips markdown code fences in case the model wraps JSON in ```json ... ```
 */
function cleanJson(text) {
  return text.replace(/```json|```/g, "").trim();
}

/**
 * Calls the Groq chat completion API with a strict "JSON only" instruction,
 * parses the response, and validates it against the given Zod schema.
 * Retries once if parsing/validation fails.
 */
async function callStructured(systemPrompt, userPrompt, schema) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const raw = completion.choices[0]?.message?.content || "";
    try {
      const parsed = JSON.parse(cleanJson(raw));
      return schema.parse(parsed);
    } catch (err) {
      if (attempt === 1) {
        throw new Error(
          `AI returned invalid structured output after retry: ${err.message}\nRaw: ${raw}`
        );
      }
      // On first failure, loop again and try once more.
    }
  }
}

/**
 * Extracts a structured candidate profile from raw resume text.
 */
async function extractCandidateProfile(resumeText) {
  const systemPrompt = `You are a resume parser. Extract structured candidate data from the resume text.
Respond with ONLY valid JSON, no preamble, no markdown fences, matching this exact shape:
{
  "name": string|null,
  "email": string|null,
  "phone": string|null,
  "years_of_experience": number|null,
  "education": [{ "degree": string|null, "institution": string|null, "year": string|null }],
  "skills": [string],
  "work_history": [{ "title": string|null, "company": string|null, "start_date": string|null, "end_date": string|null, "summary": string|null }]
}
If a field can't be found, use null (or an empty array for lists). Estimate years_of_experience from work history dates if not explicitly stated.`;

  return callStructured(systemPrompt, resumeText, CandidateSchema);
}

/**
 * Scores a structured candidate profile against a job description.
 */
async function scoreAgainstJobDescription(candidateProfile, jobDescription) {
  const systemPrompt = `You are an HR screening assistant. Compare the candidate profile against the job description.
Respond with ONLY valid JSON, no preamble, no markdown fences, matching this exact shape:
{
  "overall_score": number (0-100),
  "matched_skills": [string],
  "missing_skills": [string],
  "experience_fit": "under-qualified" | "good-fit" | "over-qualified",
  "red_flags": [string],
  "reasoning": string (2-4 sentences explaining the score, written for an HR reviewer)
}
Be specific and evidence-based. Do not penalize for formatting issues, only for substantive skill/experience gaps.`;

  const userPrompt = `JOB DESCRIPTION:
${jobDescription}

CANDIDATE PROFILE (JSON):
${JSON.stringify(candidateProfile, null, 2)}`;

  return callStructured(systemPrompt, userPrompt, ScoreSchema);
}

module.exports = { extractCandidateProfile, scoreAgainstJobDescription };
