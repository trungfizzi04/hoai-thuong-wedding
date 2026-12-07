import type { MonthlyReportData } from "@/server/dal/reports";

export interface GoogleAutomationConfig {
  webhookUrl: string | null;
  secret: string | null;
  sheetUrl: string | null;
  contractTemplateId: string | null;
}

export function getGoogleAutomationConfig(): GoogleAutomationConfig {
  return {
    webhookUrl: process.env.GOOGLE_AUTOMATION_WEBHOOK_URL?.trim() || null,
    secret: process.env.GOOGLE_AUTOMATION_SECRET?.trim() || null,
    sheetUrl: process.env.GOOGLE_SHEET_URL?.trim() || null,
    contractTemplateId: process.env.GOOGLE_CONTRACT_TEMPLATE_ID?.trim() || null,
  };
}

export function isGoogleAutomationConfigured(): boolean {
  const cfg = getGoogleAutomationConfig();
  return Boolean(cfg.webhookUrl && cfg.secret);
}

interface AppsScriptResponse {
  ok?: boolean;
  error?: string;
  syncedCount?: number;
  sheetUrl?: string;
  docUrl?: string;
  pdfUrl?: string;
  fileName?: string;
}

async function callAppsScript(payload: Record<string, unknown>): Promise<AppsScriptResponse> {
  const cfg = getGoogleAutomationConfig();
  if (!cfg.webhookUrl || !cfg.secret) {
    throw new Error(
      "Chưa cấu hình GOOGLE_AUTOMATION_WEBHOOK_URL và GOOGLE_AUTOMATION_SECRET trong .env.",
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);

  try {
    const res = await fetch(cfg.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, secret: cfg.secret }),
      redirect: "follow",
      signal: controller.signal,
    });

    const text = await res.text();
    let parsed: AppsScriptResponse;
    try {
      parsed = JSON.parse(text) as AppsScriptResponse;
    } catch {
      throw new Error("Google Apps Script không trả về JSON hợp lệ. Hãy kiểm tra lại quyền Deploy Web App (Anyone).");
    }

    if (!res.ok || !parsed.ok) {
      throw new Error(parsed.error || `Google Automation lỗi (HTTP ${res.status}).`);
    }

    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

export async function syncReportToGoogleSheet(report: MonthlyReportData) {
  const periodLabel =
    report.month === 0
      ? `Nam-${report.year}`
      : `Thang-${String(report.month).padStart(2, "0")}-${report.year}`;

  return callAppsScript({
    action: "sync_shows",
    period: periodLabel,
    summary: report.summary,
    shows: report.shows,
  });
}

export interface ContractTemplatePayload {
  showId: string;
  showTitle: string;
  gatherDateTime: string;
  endDateTime: string;
  address: string;
  district: string;
  clientName: string;
  clientPhone: string;
  requiredMale: number;
  requiredFemale: number;
  dressCode: string;
  totalRevenueText: string;
  notes: string;
}

export async function createGoogleDocsContract(data: ContractTemplatePayload) {
  const cfg = getGoogleAutomationConfig();
  return callAppsScript({
    action: "create_contract",
    templateId: cfg.contractTemplateId,
    data,
  });
}
