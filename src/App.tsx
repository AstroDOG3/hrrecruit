import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

// Use the proxy path so CORS is avoided in dev
const API_URL = "https://hrrecruiteiei.app.n8n.cloud/webhook/e442b263-377b-498d-8768-31e5a7eff9be";

export type ExperienceLevel = "Fresh Grad" | "1-3 years" | "3-5 years" | "5+ years";
export type WorkType = "Onsite" | "Hybrid" | "Remote";
export type EmploymentType = "Full-time" | "Part-time" | "Contract" | "Internship";

interface JobRequirement {
  roleTitle: string;
  department: string;
  experience: ExperienceLevel;
  experienceField?: string;
  education: string;
  location: string;
  workType: WorkType;
  employmentType: EmploymentType;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  programmingSkills: string[];
  salaryMin?: number;
  salaryMax?: number;
  currency: string;
  notes: string;
  managerId?: string;
}

function makeSummaryFromForm(d: JobRequirement): string {
  const parts: string[] = [];
  if (d.managerId) parts.push(`Hiring Manager ID: ${d.managerId}`);
  parts.push(`Role: ${d.roleTitle} (${d.department})`);
  parts.push(`Experience: ${d.experience}`);
  if (d.experienceField) parts.push(`Experience Field: ${d.experienceField}`);
  parts.push(`Education: ${d.education}`);
  parts.push(`Location/Work Type: ${d.location} • ${d.workType}`);
  parts.push(`Employment: ${d.employmentType}`);
  if (d.mustHaveSkills.length) parts.push(`Required skills: ${d.mustHaveSkills.join(", ")}`);
  if (d.programmingSkills.length) parts.push(`Programming: ${d.programmingSkills.join(", ")}`);
  if (d.niceToHaveSkills.length) parts.push(`Nice-to-have: ${d.niceToHaveSkills.join(", ")}`);
  if (d.salaryMin !== undefined || d.salaryMax !== undefined)
    parts.push(`Salary range: ${d.currency} ${d.salaryMin ?? "-"} - ${d.salaryMax ?? "-"}`);
  if (d.notes) parts.push(`Notes: ${d.notes}`);
  return parts.join("\n");
}

const TagInput: React.FC<{
  label: string;
  placeholder?: string;
  tags: string[];
  setTags: (tags: string[]) => void;
  helper?: string;
}> = ({ label, placeholder, tags, setTags, helper }) => {
  const [value, setValue] = useState("");

  const onKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const v = value.trim().replace(/,$/, "");
      if (v && !tags.includes(v)) setTags([...tags, v]);
      setValue("");
    }
    if (e.key === "Backspace" && !value && tags.length) setTags(tags.slice(0, -1));
  };

  const remove = (i: number) => setTags(tags.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-300 bg-white p-2 focus-within:ring-2 focus-within:ring-indigo-500">
        {tags.map((t, i) => (
          <span
            key={`${t}-${i}`}
            className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-3 py-1 text-sm text-indigo-700"
          >
            {t}
            <button
              type="button"
              onClick={() => remove(i)}
              className="rounded-full p-1 text-xs hover:bg-indigo-200"
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder || "Type and press Enter"}
          className="flex-1 border-none outline-none text-sm placeholder:text-gray-400"
        />
      </div>
      {helper && <p className="text-xs text-gray-500">{helper}</p>}
    </div>
  );
};

/** Map n8n array -> Top-5 candidate objects (and keep details) */
function mapN8NToCandidates(arr: any[]) {
  const scoreOf = (x: any) => Number(x?.match_score ?? x?.matchScore ?? 0);

  const top5 = [...arr]
    .sort((a, b) => scoreOf(b) - scoreOf(a))
    .slice(0, 5);

  const top5Detailed = top5.map((c) => ({
    name: String(c.full_name ?? "Unknown"),
    score: scoreOf(c),
    title: c.position || "",
    years: undefined,
    skills: [],
    location: "",
    recommendation: c.recommendation,
    reason: c.reason,
    missingMustHaves: c.missing_must_haves,
    qualification: c.qualification,
    candidateId: c.candidate_id,
    runAt: c.run_at,
    // keep both snake_case and camelCase
    resumeLink: c.resume_link || c.resumeLink || "",
  }));

  return { top5Detailed };
}

export default function App() {
  const navigate = useNavigate();

  const [data, setData] = useState<JobRequirement>({
    roleTitle: "Software Engineer",
    department: "Engineering",
    experience: "Fresh Grad",
    experienceField: "",
    education: "Bachelor's in Engineering",
    location: "Bangkok, Thailand",
    workType: "Hybrid",
    employmentType: "Full-time",
    mustHaveSkills: ["Programming", "Problem Solving"],
    niceToHaveSkills: ["TypeScript", "React"],
    programmingSkills: ["Python", "JavaScript"],
    salaryMin: 25000,
    salaryMax: 45000,
    currency: "THB",
    notes: "Strong eagerness to learn; good communication.",
    managerId: "",
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverMsg, setServerMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const set = <K extends keyof JobRequirement>(key: K, value: JobRequirement[K]) =>
    setData((d) => ({ ...d, [key]: value }));

  const summary = useMemo(() => makeSummaryFromForm(data), [data]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setServerMsg(null);
    setLoading(true);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          submittedAt: new Date().toISOString(),
          summary,
        }),
      });

      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {
        console.warn("⚠️ Response is not valid JSON, raw text:", text);
      }

      if (!res.ok) {
        throw new Error(json?.message || text || `HTTP ${res.status}`);
      }

      // 🌟 FIXED: correctly extract candidate list from n8n response
      const rawCandidates: any[] =
        // Case 1: [{ data: [...] }]
        Array.isArray(json) && Array.isArray(json[0]?.data)
          ? json[0].data
          // Case 2: { data: [...] }
          : Array.isArray(json?.data)
          ? json.data
          // Case 3: already an array of candidates
          : Array.isArray(json)
          ? json
          : [];

      if (!Array.isArray(rawCandidates)) {
        console.error("❌ Unexpected n8n response:", json);
        throw new Error("Unexpected n8n response; expected an array of candidates.");
      }

      const { top5Detailed } = mapN8NToCandidates(rawCandidates);

      // Save so RankingResumePage can read them (including resumeLink)
      sessionStorage.setItem("jobapp:requirement", JSON.stringify(data));
      sessionStorage.setItem("jobapp:top5", JSON.stringify(top5Detailed));

      setSubmitted(true);
      setServerMsg("Saved successfully via n8n ✅");
      navigate("/ranking");
    } catch (err: any) {
      console.error("❌ handleSubmit error:", err);
      setErrorMsg(err?.message || "Submit failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-white text-gray-900">
      <header className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-6 shadow-md">
        <div className="max-w-4xl mx-auto flex justify-between items-center px-6">
          <div className="font-semibold">HR Portal v1.0</div>
          <h1 className="text-2xl font-bold tracking-tight">Job Applicant Qualifier</h1>
          <span className="text-sm opacity-90">n8n Connected</span>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-8 p-8">
        <div className="bg-white p-6 rounded-2xl shadow-lg space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Hiring Manager ID
            </label>
            <input
              value={data.managerId}
              onChange={(e) => set("managerId", e.target.value)}
              className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-indigo-500"
              placeholder="e.g., MGR-001"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Role Title
              </label>
              <input
                value={data.roleTitle}
                onChange={(e) => set("roleTitle", e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g., Software Engineer"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Department
              </label>
              <input
                value={data.department}
                onChange={(e) => set("department", e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g., Engineering"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Experience Level
              </label>
              <select
                value={data.experience}
                onChange={(e) =>
                  set("experience", e.target.value as ExperienceLevel)
                }
                className="w-full rounded-lg border border-gray-300 p-3 text-sm bg-white focus:ring-2 focus:ring-indigo-500"
              >
                {(
                  ["Fresh Grad", "1-3 years", "3-5 years", "5+ years"] as ExperienceLevel[]
                ).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Experience Field
              </label>
              <input
                value={data.experienceField ?? ""}
                onChange={(e) => set("experienceField", e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g., Generative AI"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Education
              </label>
              <input
                value={data.education}
                onChange={(e) => set("education", e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g., Bachelor's in Engineering"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Location
              </label>
              <input
                value={data.location}
                onChange={(e) => set("location", e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:ring-2 focus:ring-indigo-500"
                placeholder="City, Country"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Work Type
              </label>
              <select
                value={data.workType}
                onChange={(e) => set("workType", e.target.value as WorkType)}
                className="w-full rounded-lg border border-gray-300 p-3 text-sm bg-white focus:ring-2 focus:ring-indigo-500"
              >
                {["Onsite", "Hybrid", "Remote"].map((wt) => (
                  <option key={wt} value={wt}>
                    {wt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Employment Type
              </label>
              <select
                value={data.employmentType}
                onChange={(e) =>
                  set("employmentType", e.target.value as EmploymentType)
                }
                className="w-full rounded-lg border border-gray-300 p-3 text-sm bg-white focus:ring-2 focus:ring-indigo-500"
              >
                {["Full-time", "Part-time", "Contract", "Internship"].map(
                  (et) => (
                    <option key={et} value={et}>
                      {et}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-lg space-y-4">
          <TagInput
            label="Required Skills"
            tags={data.mustHaveSkills}
            setTags={(t) => set("mustHaveSkills", t)}
          />
          <TagInput
            label="Programming Skills"
            tags={data.programmingSkills}
            setTags={(t) => set("programmingSkills", t)}
          />
          <TagInput
            label="Nice-to-have Skills"
            tags={data.niceToHaveSkills}
            setTags={(t) => set("niceToHaveSkills", t)}
          />
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-lg">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Additional Notes
          </label>
          <textarea
            value={data.notes}
            onChange={(e) => set("notes", e.target.value)}
            className="w-full rounded-lg border border-gray-300 p-3 text-sm min-h-[100px] focus:ring-2 focus:ring-indigo-500"
            placeholder="e.g., 'Fresh grad in Engineering with programming skills...'"
          />
        </div>

        <div className="flex justify-center">
          <button
            type="submit"
            disabled={loading}
            className="px-10 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-full shadow-lg font-semibold text-base transition transform hover:scale-105 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? "Submitting..." : "🚀 Submit Application"}
          </button>
        </div>

        {(serverMsg || errorMsg) && (
          <div
            className={`p-4 rounded-xl ${
              errorMsg ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"
            }`}
          >
            {errorMsg || serverMsg}
          </div>
        )}

        {submitted && (
          <div className="bg-white p-6 rounded-2xl shadow-lg">
            <h3 className="font-semibold text-lg text-indigo-700 mb-2">
              Summary
            </h3>
            <pre className="whitespace-pre-wrap text-sm text-gray-800">
              {summary}
            </pre>
          </div>
        )}
      </form>
    </div>
  );
}
