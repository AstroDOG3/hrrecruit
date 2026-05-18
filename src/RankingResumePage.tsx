// src/RankingResumePage.tsx
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

/* ---------- Types ---------- */
type ExperienceLevel = "Fresh Grad" | "1-3 years" | "3-5 years" | "5+ years";
type WorkType = "Onsite" | "Hybrid" | "Remote";
type EmploymentType = "Full-time" | "Part-time" | "Contract" | "Internship";

interface JobRequirement {
  roleTitle?: string;
  department?: string;
  experience?: ExperienceLevel;
  education?: string;
  location?: string;
  workType?: WorkType;
  employmentType?: EmploymentType;
  mustHaveSkills?: string[];
  niceToHaveSkills?: string[];
  programmingSkills?: string[];
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  notes?: string;
}

export interface CandidateView {
  name: string;
  score: number;
  title?: string;
  location?: string;
  recommendation?: string;
  reason?: string;
  missingMustHaves?: string;
  candidateId?: string;
  runAt?: string;
  resumeLink?: string;
}

/* ---------- Helpers ---------- */
function safeParse(input: any) {
  if (input == null) return null;
  if (typeof input === "object") return input;
  if (typeof input === "string") {
    try {
      return JSON.parse(input);
    } catch {}
    try {
      return JSON.parse(JSON.parse(input));
    } catch {}
  }
  return null;
}

function extractCandidates(raw: any): any[] {
  if (!raw) return [];
  if (Array.isArray(raw) && raw.length && Array.isArray(raw[0]?.data)) return raw[0].data;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw)) return raw;
  return [];
}

function pickResumeLink(r: any): string | undefined {
  const link =
    r?.resume_link ??
    r?.resumeLink ??
    r?.resume ??
    r?.links?.resume ??
    r?.files?.resume ??
    "";
  return typeof link === "string" && link.trim() ? link.trim() : undefined;
}

function normalizeTop5(raw: any[]): CandidateView[] {
  return (raw || []).map((r) => ({
    candidateId: r.candidate_id ?? r.candidateId ?? "",
    name: r.full_name ?? r.name ?? "",
    score: Number(r.match_score ?? r.score ?? 0),
    recommendation: r.recommendation ?? "",
    reason: r.reason ?? "",
    missingMustHaves: r.missing_must_haves ?? "",
    location: r.location ?? "",
    title: r.title ?? "",
    runAt: r.run_at ?? "",
    resumeLink: pickResumeLink(r),
  }));
}

/* ---------- Page ---------- */
export default function RankingResumePage() {
  const navigate = useNavigate();
  const [requirement, setRequirement] = useState<JobRequirement | null>(null);
  const [top5, setTop5] = useState<CandidateView[]>([]);
  const [rawTop5String, setRawTop5String] = useState<string>("");

  useEffect(() => {
    const reqRaw = sessionStorage.getItem("jobapp:requirement");
    const top5Raw = sessionStorage.getItem("jobapp:top5");

    // 🔍 DEBUG: log what comes in from sessionStorage
    console.log("🔵 sessionStorage['jobapp:top5'] (raw string):", top5Raw);

    if (top5Raw) {
      try {
        const parsedOnce = JSON.parse(top5Raw);
        console.log("🟢 Parsed top5 JSON (1x JSON.parse):", parsedOnce);
      } catch (err) {
        console.error("❌ Failed to JSON.parse(top5Raw):", err);
      }
    } else {
      console.warn("⚠️ No 'jobapp:top5' found in sessionStorage");
    }

    if (reqRaw) {
      try {
        const parsedReq = JSON.parse(reqRaw);
        console.log("📘 Parsed requirement JSON:", parsedReq);
        setRequirement(parsedReq);
      } catch (err) {
        console.error("❌ Failed to parse requirement JSON:", err);
      }
    } else {
      console.warn("⚠️ No 'jobapp:requirement' found in sessionStorage");
    }

    setRawTop5String(String(top5Raw ?? ""));

    const parsed = safeParse(top5Raw);
    console.log("🟡 safeParse(top5Raw) result:", parsed);

    const arr = extractCandidates(parsed);
    console.log("🟠 extractCandidates(parsed) result:", arr);

    const normalized = normalizeTop5(arr);
    console.log("🔴 Final normalized top5 (CandidateView[]):", normalized);

    if (!normalized.length) {
      console.warn("⚠️ No ranking data found after normalization");
    }

    setTop5(normalized);
  }, []);

  const hasData = top5.length > 0;

  const handleClear = () => {
    sessionStorage.clear();
    navigate("/");
  };

  const summary = useMemo(() => {
    if (!requirement) return "No requirement found.";
    const d = requirement;
    return [
      `Role: ${d.roleTitle ?? "-"}`,
      `Experience: ${d.experience ?? "-"}`,
      `Education: ${d.education ?? "-"}`,
      `Location/Work Type: ${d.location ?? "-"} • ${d.workType ?? "-"}`,
      `Employment: ${d.employmentType ?? "-"}`,
    ].join("\n");
  }, [requirement]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-white text-gray-900">
      <header className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-6 shadow-md">
        <div className="max-w-5xl mx-auto flex justify-between items-center px-6">
          <h1 className="text-2xl font-bold">🏆 Ranking Resume</h1>
          <Link
            to="/"
            className="rounded-full bg-white/15 hover:bg-white/25 text-white px-4 py-2 text-sm"
          >
            Back to Qualifier
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-8 space-y-8">
        {/* Requirement Summary */}
        <section className="bg-white p-6 rounded-2xl shadow-lg">
          <h2 className="text-xl font-semibold text-indigo-700 mb-3">
            Job Requirement Summary
          </h2>
          <pre className="whitespace-pre-wrap text-sm text-gray-800">
            {summary}
          </pre>
        </section>

        {/* Top 5 Candidates */}
        <section className="bg-white p-6 rounded-2xl shadow-lg">
          <h2 className="text-xl font-semibold text-indigo-700 mb-4">
            Top 5 Candidates
          </h2>

          {!hasData && (
            <p className="text-sm text-gray-600">No ranking data found.</p>
          )}

          {hasData && (
            <div className="grid gap-4 md:grid-cols-2">
              {top5.map((c, i) => (
                <div
                  key={c.candidateId ?? i}
                  className="border rounded-xl p-4 shadow-sm hover:shadow-md"
                >
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">
                      #{i + 1} {c.name}
                    </h3>
                    <span className="bg-indigo-100 text-indigo-700 text-sm font-medium px-3 py-1 rounded-full">
                      Score: {Math.round(c.score)}
                    </span>
                  </div>

                  <div className="text-sm text-gray-600 mt-1">
                    {c.title || "Candidate"}{" "}
                    {c.location ? `• ${c.location}` : ""}
                  </div>

                  {c.recommendation && (
                    <p className="mt-2 text-sm">
                      <span className="font-medium">Recommendation:</span>{" "}
                      {c.recommendation}
                    </p>
                  )}
                  {c.reason && (
                    <p className="mt-1 text-sm text-gray-700">
                      <span className="font-medium">Reason:</span> {c.reason}
                    </p>
                  )}

                  {c.resumeLink ? (
                    <a
                      href={c.resumeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-white text-xs font-medium hover:bg-indigo-700"
                    >
                      See Resume
                    </a>
                  ) : (
                    <span className="mt-4 inline-block text-xs text-amber-700 bg-amber-100 px-2 py-1 rounded">
                      No resume link
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Debug */}
        <details className="bg-white p-4 rounded-xl text-xs text-gray-500 shadow-sm">
          <summary className="cursor-pointer">
            Debug: sessionStorage["jobapp:top5"]
          </summary>
          <pre className="whitespace-pre-wrap break-all mt-2 text-[10px]">
            {rawTop5String}
          </pre>
        </details>

        <div className="text-right">
          <button
            onClick={handleClear}
            className="mt-2 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            Clear & Back
          </button>
        </div>
      </main>
    </div>
  );
}
